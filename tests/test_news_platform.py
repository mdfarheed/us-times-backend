"""Comprehensive backend tests for The Biz Frontier news platform."""
import os
import time
import uuid
import pytest
import requests

def _read_env(key):
    try:
        with open('/app/frontend/.env') as f:
            for line in f:
                if line.strip().startswith(f"{key}="):
                    return line.split('=', 1)[1].strip().strip('"')
    except Exception:
        return None
    return None

BASE_URL = (os.environ.get('REACT_APP_BACKEND_URL') or _read_env('REACT_APP_BACKEND_URL')).rstrip('/')
API = f"{BASE_URL}/api"

ADMIN = {"email": "admin@newsplatform.com", "password": "Admin@12345"}
EDITOR = {"email": "editor@newsplatform.com", "password": "Editor@12345"}
AUTHOR = {"email": "author@newsplatform.com", "password": "Author@12345"}


def _login(creds):
    s = requests.Session()
    r = s.post(f"{API}/auth/login", json=creds, timeout=15)
    assert r.status_code == 200, f"Login failed: {r.status_code} {r.text}"
    j = r.json()
    assert j.get("success") is True
    assert s.cookies.get("ut_token"), "ut_token cookie not set"
    return s


# ---------------- Session fixtures (module scope -> reuse to avoid rate limit) ----------------
@pytest.fixture(scope="module")
def admin():
    return _login(ADMIN)

@pytest.fixture(scope="module")
def editor():
    return _login(EDITOR)

@pytest.fixture(scope="module")
def author():
    return _login(AUTHOR)


# ---------------- Auth ----------------
class TestAuth:
    def test_login_me_cookie(self, admin):
        r = admin.get(f"{API}/auth/me", timeout=10)
        assert r.status_code == 200
        d = r.json()["data"]
        assert d["email"] == ADMIN["email"]
        assert d["role"] in ("super_admin", "admin")

    def test_login_wrong_password(self):
        r = requests.post(f"{API}/auth/login",
                          json={"email": ADMIN["email"], "password": "WrongPass!1"}, timeout=10)
        assert r.status_code == 401

    def test_author_cannot_post_category(self, author):
        r = author.post(f"{API}/categories", json={"name": "Nope"}, timeout=10)
        assert r.status_code in (401, 403)

    def test_author_cannot_list_users(self, author):
        r = author.get(f"{API}/users", timeout=10)
        assert r.status_code in (401, 403)


# ---------------- Categories ----------------
@pytest.fixture(scope="module")
def category_tree(admin):
    """Create top -> child -> grandchild categories; cleanup at end."""
    suffix = uuid.uuid4().hex[:6]
    created = {}
    # top
    r = admin.post(f"{API}/categories",
                   json={"name": f"TEST_Top_{suffix}", "slug": f"test-top-{suffix}"}, timeout=10)
    assert r.status_code in (200, 201), r.text
    top = r.json()["data"]
    created["top"] = top
    # child
    r = admin.post(f"{API}/categories",
                   json={"name": f"TEST_Child_{suffix}", "slug": f"test-child-{suffix}",
                         "parent": top["_id"]}, timeout=10)
    assert r.status_code in (200, 201), r.text
    child = r.json()["data"]
    created["child"] = child
    # grandchild
    r = admin.post(f"{API}/categories",
                   json={"name": f"TEST_Grand_{suffix}", "slug": f"test-grand-{suffix}",
                         "parent": child["_id"]}, timeout=10)
    assert r.status_code in (200, 201), r.text
    created["grand"] = r.json()["data"]
    yield created
    # Cleanup (reverse order)
    for k in ("grand", "child", "top"):
        try:
            admin.delete(f"{API}/categories/{created[k]['_id']}", timeout=10)
        except Exception:
            pass


class TestCategories:
    def test_hierarchy_created(self, category_tree):
        assert category_tree["child"]["parent"] in (
            category_tree["top"]["_id"], category_tree["top"].get("id")
        )
        # path should reflect nesting
        grand_path = category_tree["grand"].get("path", "")
        assert "/" in grand_path or category_tree["grand"].get("level", 0) >= 2

    def test_slug_unique_per_parent(self, admin, category_tree):
        child = category_tree["child"]
        r = admin.post(f"{API}/categories",
                       json={"name": "Dup", "slug": child["slug"], "parent": child["parent"]},
                       timeout=10)
        assert r.status_code in (400, 409, 422), f"Expected conflict, got {r.status_code}"

    def test_slug_change_creates_redirect(self, admin, category_tree):
        top = category_tree["top"]
        old_slug = top["slug"]
        new_slug = old_slug + "-renamed"
        r = admin.put(f"{API}/categories/{top['_id']}", json={"slug": new_slug}, timeout=10)
        assert r.status_code == 200, r.text
        # revert mutation on fixture copy
        category_tree["top"]["slug"] = new_slug
        time.sleep(0.5)
        r = admin.get(f"{API}/redirects?limit=200", timeout=10)
        assert r.status_code == 200
        items = r.json()["data"].get("items", r.json()["data"]) if isinstance(r.json()["data"], dict) else r.json()["data"]
        found = any(old_slug in (it.get("fromPath", "") or "") for it in items)
        assert found, f"Redirect not created for old slug {old_slug}"

    def test_move_category(self, admin, category_tree):
        grand = category_tree["grand"]
        top = category_tree["top"]
        r = admin.patch(f"{API}/categories/{grand['_id']}/move",
                        json={"parent": top["_id"], "position": 0}, timeout=10)
        assert r.status_code == 200, r.text

    def test_delete_refuses_when_has_children(self, admin, category_tree):
        # top has child -> cannot delete
        r = admin.delete(f"{API}/categories/{category_tree['top']['_id']}", timeout=10)
        assert r.status_code in (400, 409), f"Expected refusal, got {r.status_code}: {r.text}"


# ---------------- Posts ----------------
@pytest.fixture(scope="module")
def test_post(admin, category_tree):
    grand = category_tree["grand"]
    payload = {
        "title": f"TEST Post {uuid.uuid4().hex[:6]}",
        "content": "<h2>Intro</h2><p>Hello <script>alert(1)</script> world</p><h2>More</h2><p>content</p>",
        "categories": [grand["_id"]],
        "category": grand["_id"],
        "status": "published",
        "excerpt": "test excerpt"
    }
    r = admin.post(f"{API}/posts", json=payload, timeout=15)
    assert r.status_code in (200, 201), r.text
    post = r.json()["data"]
    yield post
    try:
        admin.delete(f"{API}/posts/{post['_id']}", timeout=10)
    except Exception:
        pass


class TestPosts:
    def test_created_with_hierarchical_url(self, test_post, category_tree):
        url = test_post.get("url") or test_post.get("permalink") or ""
        # should include nested category path segments
        g_slug = category_tree["grand"]["slug"]
        assert g_slug in url, f"URL {url} missing category hierarchy"

    def test_content_sanitized_and_toc(self, test_post):
        content = test_post.get("content", "") or test_post.get("contentHtml", "")
        assert "<script" not in content.lower(), "Script tag was not sanitized"
        toc = test_post.get("toc", [])
        assert isinstance(toc, list) and len(toc) >= 1, "TOC not generated"

    def test_update_adds_revision_autosave_does_not(self, admin, test_post):
        pid = test_post["_id"]
        # count current revisions
        r = admin.get(f"{API}/posts/{pid}/revisions", timeout=10)
        assert r.status_code == 200
        before = len(r.json()["data"])
        # autosave
        admin.put(f"{API}/posts/{pid}?autosave=1",
                  json={"content": test_post["content"] + "<p>autosave</p>"}, timeout=10)
        r2 = admin.get(f"{API}/posts/{pid}/revisions", timeout=10)
        mid = len(r2.json()["data"])
        assert mid == before, f"Autosave created revision: {before}->{mid}"
        # normal update
        admin.put(f"{API}/posts/{pid}",
                  json={"content": test_post["content"] + "<p>normal</p>"}, timeout=10)
        r3 = admin.get(f"{API}/posts/{pid}/revisions", timeout=10)
        after = len(r3.json()["data"])
        assert after > mid, f"Normal update did not add revision: {mid}->{after}"

    def test_scheduled_requires_future(self, admin, test_post):
        past = "2020-01-01T00:00:00Z"
        r = admin.patch(f"{API}/posts/{test_post['_id']}/status",
                        json={"status": "scheduled", "scheduledAt": past}, timeout=10)
        assert r.status_code in (400, 422), f"Expected 400 for past date, got {r.status_code}"


# ---------------- Settings & review mode ----------------
class TestReviewMode:
    def test_author_cannot_publish_when_review_on(self, admin, author, category_tree):
        # turn review mode on
        r = admin.put(f"{API}/settings", json={"reviewMode": True}, timeout=10)
        assert r.status_code == 200, r.text
        try:
            payload = {
                "title": f"TEST Author Pub {uuid.uuid4().hex[:5]}",
                "content": "<p>hi</p>",
                "categories": [category_tree["grand"]["_id"]],
                "status": "published",
            }
            r = author.post(f"{API}/posts", json=payload, timeout=10)
            # Author posting with status=published while reviewMode=true should be either rejected (400/403) OR downgraded
            if r.status_code in (200, 201):
                data = r.json()["data"]
                assert data.get("status") != "published", "Author published despite reviewMode"
                admin.delete(f"{API}/posts/{data['_id']}", timeout=10)
            else:
                assert r.status_code in (400, 401, 403), f"Unexpected {r.status_code}: {r.text[:200]}"
        finally:
            admin.put(f"{API}/settings", json={"reviewMode": False}, timeout=10)


# ---------------- Public endpoints ----------------
class TestPublic:
    def test_home(self):
        r = requests.get(f"{API}/public/home", timeout=10)
        assert r.status_code == 200
        j = r.json()
        assert j.get("success") is True
        assert "data" in j

    def test_categories_tree(self):
        r = requests.get(f"{API}/public/categories/tree", timeout=10)
        assert r.status_code == 200
        assert isinstance(r.json()["data"], list)

    def test_resolve_category(self):
        r = requests.get(f"{API}/public/resolve/technology", timeout=10)
        assert r.status_code == 200
        j = r.json()["data"]
        assert j.get("type") in ("category", "post", "page"), j
        assert "seo" in j or j.get("type") == "page"

    def test_search(self):
        r = requests.get(f"{API}/public/search?q=the", timeout=10)
        assert r.status_code == 200

    def test_sitemap_index(self):
        r = requests.get(f"{API}/public/sitemap/index", timeout=10)
        assert r.status_code == 200
        assert "<sitemap" in r.text.lower() or "<urlset" in r.text.lower()

    def test_sitemap_news(self):
        r = requests.get(f"{API}/public/sitemap/news", timeout=10)
        assert r.status_code == 200
        assert "xml" in r.text.lower()

    def test_rss_global(self):
        r = requests.get(f"{API}/public/rss/global", timeout=10)
        assert r.status_code == 200
        assert "<rss" in r.text.lower() or "<feed" in r.text.lower()

    def test_response_envelope(self):
        r = requests.get(f"{API}/public/latest", timeout=10)
        assert r.status_code == 200
        j = r.json()
        for k in ("success", "message", "data"):
            assert k in j, f"missing {k} in envelope"


# ---------------- Media (Cloudinary not configured) ----------------
class TestMedia:
    def test_upload_returns_503(self, admin):
        # 1x1 PNG
        png = bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c636000010000000500010d0a2db40000000049454e44ae426082")
        files = {"file": ("test.png", png, "image/png")}
        r = admin.post(f"{API}/media/upload", files=files, timeout=15)
        # Expected to be 503 since Cloudinary keys are empty
        assert r.status_code == 503, f"Expected 503, got {r.status_code}: {r.text[:200]}"
        assert "cloudinary" in r.text.lower()
