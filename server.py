# Thin pass-through: the real backend is the Express app in ./src (Node.js).
# Supervisor in this environment can only launch uvicorn, so this file spawns Express and proxies /api to it.
import os
import subprocess
import httpx
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.responses import Response

ROOT = Path(__file__).parent
EXPRESS_PORT = "8002"
TARGET = f"http://127.0.0.1:{EXPRESS_PORT}"
HOP = {"content-length", "transfer-encoding", "connection", "keep-alive"}

app = FastAPI()
client = httpx.AsyncClient(base_url=TARGET, timeout=60.0)
proc = None


@app.on_event("startup")
async def start_express():
    global proc
    subprocess.run(["pkill", "-f", "node --watch --env-file=.env src/server.js"], check=False)
    log = open("/var/log/supervisor/express.log", "a")
    proc = subprocess.Popen(
        ["node", "--watch", "--env-file=.env", "src/server.js"],
        cwd=str(ROOT), stdout=log, stderr=log,
    )


@app.on_event("shutdown")
async def stop_express():
    if proc:
        proc.terminate()


@app.api_route("/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"])
async def proxy(path: str, request: Request):
    headers = {k: v for k, v in request.headers.items() if k.lower() not in HOP and k.lower() != "host"}
    headers.setdefault("accept-encoding", "identity")
    headers["x-forwarded-host"] = request.headers.get("host", "")
    body = await request.body()
    req = client.build_request(request.method, "/" + path, params=request.query_params.multi_items(), headers=headers, content=body)
    try:
        r = await client.send(req, stream=True)
    except httpx.ConnectError:
        return Response('{"success":false,"message":"Backend is starting"}', status_code=503, media_type="application/json")
    content = b"".join([c async for c in r.aiter_raw()])
    await r.aclose()
    resp = Response(content=content, status_code=r.status_code)
    for k, v in r.headers.multi_items():
        if k.lower() not in HOP:
            resp.headers.append(k, v)
    return resp
