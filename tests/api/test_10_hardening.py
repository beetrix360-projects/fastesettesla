"""Module 10: privilege and account hardening.

Covers things the first 9 modules do not: roles that end up empty/null, ownership of posts between
authors, password strength, session lifetime/cookies, CORS/CSRF posture, information leaks, and abuse
of the ad-tracking rate limiter.

  FAIL = a real problem (security or a broken promise in the README).
  WARN = best practice; does not change the exit code.
"""
import base64
import re
from helpers import *

G = "hardening"
ctx = bootstrap()
admin, author, editor, ids = ctx["admin"], ctx["author"], ctx["editor"], ctx["ids"]
anon = client()


def mk_user(roles, label):
    email = f"{label}{STAMP}@t.io"
    s, js, t, _ = req(admin, "POST", "/api/users", {"email": email, "password": PW, "roles": roles, "name": label})
    return (email, js["doc"]["id"]) if s == 201 else (None, None)


def can_create_admin_user(c, label):
    """True if the logged-in client is able to create users (an admin-only action)."""
    s, _, _, _ = req(c, "POST", "/api/users", {"email": f"{label}{STAMP}@t.io", "password": PW, "roles": ["author"]})
    return s == 201


# ------------------------------------------------------------------ roles that end up empty
# lib/access.ts rolesOf(): "no roles saved => admin". That is meant for very old users, but it also means
# that un-ticking every box on the Permissions page, or an API call with roles [] / null, makes a user a full admin.
email, uid = mk_user(["author"], "emptyroles")
s, _, t, _ = req(admin, "PATCH", f"/api/users/{uid}", {"roles": []})
if s == 200:
    c, _, _ = login(email, PW)
    powerful = can_create_admin_user(c, "viaempty")
    check(G, "SECURITY: emptying a user's roles must not turn them into an admin", not powerful,
          "user with roles=[] was able to create users (rolesOf() falls back to 'admin')")
else:
    check(G, "emptying a user's roles is rejected (good)", s in (400, 422), s)

s, js, t, _ = req(admin, "POST", "/api/users", {"email": f"nullroles{STAMP}@t.io", "password": PW, "roles": None})
if s == 201:
    c, _, _ = login(f"nullroles{STAMP}@t.io", PW)
    powerful = can_create_admin_user(c, "vianull")
    check(G, "SECURITY: a user created with roles=null must not be an admin", not powerful,
          f"stored roles={js['doc'].get('roles')} -> full admin powers")
else:
    check(G, "user with roles=null rejected (good)", s in (400, 422), s)

check(G, "unknown role value rejected", req(admin, "POST", "/api/users", {"email": f"br{STAMP}@t.io", "password": PW, "roles": ["superuser"]})[0] in (400, 422))
check(G, "editor cannot create an admin via /api/users/first-register style call",
      req(editor, "POST", "/api/users/first-register", {"email": f"fr{STAMP}@t.io", "password": PW})[0] in (400, 401, 403, 404))

# ------------------------------------------------------------------ ownership between authors
# README: "Author - Write and edit own posts". Collection access is isStaff for update (any staff, any post).
a2_email, a2_id = mk_user(["author"], "author2_")
a2, _, _ = login(a2_email, PW)
s, js, _, _ = req(author, "POST", "/api/posts", post_body("Owned by author one " + STAMP, "published", slug="own1-" + STAMP))
pid = js["doc"]["id"]
s, _, t, _ = req(a2, "PATCH", f"/api/posts/{pid}", {"title": "hijacked by author two " + STAMP})
check(G, "author cannot edit another author's post (README: authors edit OWN posts)", s in (401, 403, 404), f"status {s}: any author can rewrite any post")
s, _, _, _ = req(a2, "DELETE", f"/api/posts/{pid}")
check(G, "author cannot delete another author's post", s in (401, 403, 404), s)

s, js, _, _ = req(author, "POST", "/api/posts", post_body("Author views " + STAMP, "draft", slug="av-" + STAMP, views=987654))
advise(G, "author cannot set the 'views' counter by hand (it feeds dashboard totals)", s != 201 or js["doc"].get("views") != 987654, "views is writable by any author")
s, js, _, _ = req(author, "POST", "/api/posts", post_body("Author featured " + STAMP, "published", slug="af-" + STAMP, featured=True))
advise(G, "author cannot publish + feature a post on the homepage without an editor", s != 201, "authors can publish and feature directly")

# ------------------------------------------------------------------ passwords
for pw in ("abc", "password", "12345678"):
    s, _, t, _ = req(admin, "POST", "/api/users", {"email": f"pw{pw}{STAMP}@t.io", "password": pw, "roles": ["author"]})
    check(G, f"weak password '{pw}' is rejected", s in (400, 422), f"status {s}: Payload's default minimum is only 3 characters; add a validate() rule (>= 10 chars)")

# ------------------------------------------------------------------ sessions & cookies
c = client()
r = urllib.request.Request(BASE + "/api/users/login", data=json.dumps({"email": ADMIN[0], "password": ADMIN[1]}).encode(),
                           headers={"Content-Type": "application/json", "Origin": "https://evil.example"}, method="POST")
resp = c.open(r)
cookie = resp.headers.get("Set-Cookie", "")
token = re.search(r"payload-token=([^;]+)", cookie).group(1)
check(G, "session cookie is HttpOnly", "httponly" in cookie.lower(), cookie[:80])
check(G, "session cookie has SameSite", "samesite" in cookie.lower(), cookie[:80])
if BASE.startswith("https"):
    check(G, "session cookie is Secure over HTTPS", "secure" in cookie.lower(), "set auth.cookies.secure = true in collections/Users.ts for production")
else:
    info("BASE is http: skipping the 'Secure' cookie check. In production set auth: { cookies: { secure: true } } on Users.")
try:
    p = json.loads(base64.urlsafe_b64decode(token.split(".")[1] + "=="))
    lifetime = p["exp"] - p["iat"]
    check(G, "JWT lifetime is at most 24 h", lifetime <= 86400, f"{lifetime}s")
except Exception as e:
    check(G, "JWT can be decoded for the lifetime check", False, e)
check(G, "login response does not allow other origins (no wildcard CORS)", resp.headers.get("Access-Control-Allow-Origin") in (None, ""), resp.headers.get("Access-Control-Allow-Origin"))
s, _, _, h = req(anon, "OPTIONS", "/api/users/login", headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"})
check(G, "CORS pre-flight from another origin is not allowed", h.get("Access-Control-Allow-Origin") in (None, ""), h.get("Access-Control-Allow-Origin"))
advise(G, "cookie-authenticated write from a foreign Origin is refused (csrf allow-list)",
       req(admin, "POST", "/api/categories", {"name": "csrf" + STAMP}, headers={"Origin": "https://evil.example"})[0] in (401, 403),
       "no `csrf: [...]` list in payload.config.ts; only SameSite=Lax protects you")

req(c, "POST", "/api/users/logout")
s, js, _, _ = req(client(), "GET", "/api/users/me", headers={"Cookie": "payload-token=" + token})
check(G, "a token copied before logout stops working after logout", not (js or {}).get("user"), "old JWT still valid")

# no user enumeration through password reset
a = req(client(), "POST", "/api/users/forgot-password", {"email": ADMIN[0]})
b = req(client(), "POST", "/api/users/forgot-password", {"email": f"nobody{STAMP}@nowhere.io"})
check(G, "forgot-password answers identically for known and unknown emails", (a[0], a[2]) == (b[0], b[2]), f"{a[0]} vs {b[0]}")

# ------------------------------------------------------------------ information exposure
s, js, t, _ = req(anon, "POST", "/api/graphql", {"query": "{ Users { docs { email } } Posts(limit:100){ docs { title _status } } }"})
check(G, "GraphQL does not leak users/drafts to anonymous callers", s in (401, 403, 404) or ("@t.io" not in t and "draft" not in t), t[:120])
s, js, _, _ = req(author, "GET", "/api/users?limit=100")
others = [u for u in (js or {}).get("docs", []) if u.get("email") != f"author{STAMP}@t.io"]
advise(G, "an author cannot list every user's email and role", not others, f"author can read {len(others)} other accounts (users.read = any logged-in user)")
s, _, _, h = req(anon, "GET", "/")
advise(G, "X-Powered-By header is not sent", "X-Powered-By" not in h, h.get("X-Powered-By"))

# ------------------------------------------------------------------ ad statistics can be inflated by rotating X-Forwarded-For
slot = "sidebar-box"
def clicks():
    _, js, _, _ = req(admin, "GET", f"/api/ads?where[slotId][equals]={slot}&limit=1")
    return ((js["docs"][0].get("stats") or {}).get("clicks") or 0) if js and js.get("docs") else None
before = clicks()
octet = int(STAMP[-3:]) % 200 + 20
accepted = 0
for i in range(30):
    s, _, _, _ = req(client(), "POST", "/api/ads/track", {"slotId": slot, "event": "click"}, headers={"X-Forwarded-For": f"10.{octet}.{i}.7"})
    accepted += s == 200
after = clicks()
gained = None if before is None or after is None else after - before
check(G, "SECURITY(low): rotating X-Forwarded-For cannot defeat the click rate limit", accepted <= 12,
      f"{accepted}/30 clicks from one machine were counted (counter +{gained}). Read the client IP from the trusted proxy header only.")

sys.exit(summary())
