function sendResponse(res, { status = 200, message = 'OK', data = null, meta } = {}) {
  const body = { success: status < 400, message, data };
  if (meta) body.meta = meta;
  return res.status(status).json(body);
}

const ok = (res, data, message = 'OK', meta) => sendResponse(res, { data, message, meta });
const created = (res, data, message = 'Created') => sendResponse(res, { status: 201, data, message });

module.exports = { sendResponse, ok, created };
