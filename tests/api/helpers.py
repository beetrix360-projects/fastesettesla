"""Shared helpers for the API tests. Standard library only (+ optional pymongo).

ENV
  BASE        app URL                         default http://127.0.0.1:3000
  ADMIN_EMAIL / ADMIN_PASSWORD                default admin@example.com / change-me-123
  MONGO_URI / MONGO_DB   OPTIONAL. If set (and pymongo installed) the harness can promote the
                         seeded user to admin (see test_03_rbac) and unlock accounts.
SAFETY: these tests create users, posts, categories, media and change ads/settings.
        Run them ONLY against a throwaway database.
"""
import json, os, sys, time, re, urllib.request, urllib.error, http.cookiejar

BASE = os.environ.get("BASE", "http://127.0.0.1:3000").rstrip("/")
ADMIN = (os.environ.get("ADMIN_EMAIL", "admin@example.com"), os.environ.get("ADMIN_PASSWORD", "change-me-123"))
# SAFETY GUARD: these tests create/delete data. Refuse to run against anything but localhost unless you opt in.
from urllib.parse import urlparse as _urlparse
if _urlparse(BASE).hostname not in ("127.0.0.1", "localhost", "::1") and os.environ.get("ALLOW_REMOTE") != "1":
    sys.exit(f"Refusing to run against {BASE}: these tests create users/posts and change settings. "
             "Point BASE at a local throwaway instance, or set ALLOW_REMOTE=1 if you are SURE it is a disposable test deployment.")
PW = "Passw0rd!123"
STAMP = str(int(time.time()))
RESULTS = []


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def client():
    return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()), _NoRedirect)


def req(c, method, path, body=None, headers=None, raw=False):
    """-> (status, json_or_None, text, headers)"""
    h = {"Content-Type": "application/json"} if body is not None and not raw else {}
    h.update(headers or {})
    data = None if body is None else (body if raw else json.dumps(body).encode())
    r = urllib.request.Request(BASE + path, data=data, method=method, headers=h)
    try:
        try:
            resp = c.open(r, timeout=60)
        except urllib.error.HTTPError:
            raise
        except urllib.error.URLError as e:
            if isinstance(getattr(e, "reason", None), (BrokenPipeError, ConnectionResetError)):
                return 413, None, "connection closed by server (payload too large)", {}
            raise
        status, text, hdrs = resp.status, resp.read().decode("utf8", "replace"), resp.headers
    except urllib.error.HTTPError as e:
        status, text, hdrs = e.code, e.read().decode("utf8", "replace"), e.headers
    try:
        js = json.loads(text)
    except Exception:
        js = None
    return status, js, text, hdrs


def check(group, name, ok, detail=""):
    RESULTS.append((group, name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + f"[{group}] {name}" + (f"  -> {detail}" if (detail and not ok) else ""))


ADVISORIES = []


def advise(group, name, ok, detail=""):
    """Best-practice check. Prints PASS or WARN but never fails the run (exit code unaffected)."""
    ADVISORIES.append((group, name, bool(ok), detail))
    print(("PASS " if ok else "WARN ") + f"[{group}] {name}" + (f"  -> {detail}" if (detail and not ok) else ""))


def info(msg):
    print("     INFO", msg)


def lexical(*paras):
    """Build Payload/Lexical rich text. A para is a string or a list of Lexical child nodes."""
    kids = []
    for p in paras:
        ch = p if isinstance(p, list) else [text_node(p)]
        kids.append({"type": "paragraph", "version": 1, "direction": "ltr", "format": "", "indent": 0, "children": ch})
    return {"root": {"type": "root", "version": 1, "direction": "ltr", "format": "", "indent": 0, "children": kids}}


def text_node(t):
    return {"type": "text", "version": 1, "text": t, "format": 0, "detail": 0, "mode": "normal", "style": ""}


def post_body(title, status="published", **kw):
    d = {"title": title, "excerpt": "excerpt", "category": "Breaking News", "content": lexical("Hello world"), "_status": status}
    d.update(kw)
    return d


def login(email, pw):
    c = client()
    s, js, _, _ = req(c, "POST", "/api/users/login", {"email": email, "password": pw})
    return c, s, js


def mongo():
    """Return the pymongo database or None."""
    uri = os.environ.get("MONGO_URI")
    if not uri:
        return None
    try:
        from pymongo import MongoClient
        return MongoClient(uri, serverSelectionTimeoutMS=4000)[os.environ.get("MONGO_DB", "ft-test")]
    except Exception as e:
        info(f"pymongo unavailable: {e}")
        return None


def bootstrap(need_users=True):
    """Log in as admin (promoting the seed user if MONGO_URI is set), create an author and an editor.
    Returns dict: admin, author, editor (clients), ids {author, editor}."""
    ctx = {}
    c, s, js = login(*ADMIN)
    if s != 200:
        sys.exit(f"Cannot log in as {ADMIN[0]} (status {s}). Run `npm run seed` or set ADMIN_EMAIL/ADMIN_PASSWORD.")
    _, me, _, _ = req(c, "GET", "/api/users/me")
    roles = me["user"].get("roles") or []
    if "admin" not in roles:
        db = mongo()
        if db is None:
            sys.exit(f"'{ADMIN[0]}' has roles {roles}, not 'admin' (known seed bug). Set MONGO_URI to let the tests promote it, "
                     "or give the user the admin role yourself.")
        db.users.update_one({"email": ADMIN[0]}, {"$set": {"roles": ["admin"]}})
        info("promoted the seed user to admin in the test database")
        c, s, js = login(*ADMIN)
    ctx["admin"] = c
    if need_users:
        ctx["ids"] = {}
        for role in ("author", "editor"):
            email = f"{role}{STAMP}@t.io"
            s, js, t, _ = req(c, "POST", "/api/users", {"email": email, "password": PW, "roles": [role], "name": role})
            if s != 201:
                sys.exit(f"could not create {role}: {s} {t[:200]}")
            ctx["ids"][role] = js["doc"]["id"]
            ctx[role], ls, _ = login(email, PW)
    return ctx


def summary():
    fails = [r for r in RESULTS if not r[2]]
    print(f"\n{len(RESULTS) - len(fails)}/{len(RESULTS)} passed, {len(fails)} failed")
    for g, n, _, d in fails:
        print(f"  FAIL [{g}] {n}  :: {d}")
    warns = [a for a in ADVISORIES if not a[2]]
    if ADVISORIES:
        print(f"{len(ADVISORIES) - len(warns)}/{len(ADVISORIES)} advisory checks ok, {len(warns)} warnings (do not affect the exit code)")
        for g, n, _, d in warns:
            print(f"  WARN [{g}] {n}  :: {d}")
    return 1 if fails else 0


# ---------------------------------------------------------------- extra helpers (modules 10-13)
import struct, zlib, threading
from concurrent.futures import ThreadPoolExecutor

TINY_PNG = bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082")


def png_bytes(w, h):
    """A valid solid-colour PNG of any size (tiny on the wire, huge when decoded)."""
    def ch(t, d):
        c = struct.pack(">I", len(d)) + t + d
        return c + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    row = b"\x00" + b"\x10\x20\x30" * w
    z = zlib.compressobj(9)
    data = b"".join(z.compress(row) for _ in range(h)) + z.flush()
    return b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + ch(b"IDAT", data) + ch(b"IEND", b"")


def upload_media(c, fname, ctype, content, **fields):
    b = "----ftb" + STAMP
    fields = {"alt": "test", **fields}
    out = f'--{b}\r\nContent-Disposition: form-data; name="_payload"\r\n\r\n{json.dumps(fields)}\r\n'.encode()
    out += f'--{b}\r\nContent-Disposition: form-data; name="file"; filename="{fname}"\r\nContent-Type: {ctype}\r\n\r\n'.encode() + content + f"\r\n--{b}--\r\n".encode()
    return req(c, "POST", "/api/media", out, raw=True, headers={"Content-Type": f"multipart/form-data; boundary={b}"})


def parallel(fn, items, workers=8):
    with ThreadPoolExecutor(workers) as ex:
        return list(ex.map(fn, items))


def html_get(path, c=None):
    """-> (status, html, headers) as an anonymous visitor unless a client is given."""
    s, _, t, h = req(c or client(), "GET", path)
    return s, t, h
