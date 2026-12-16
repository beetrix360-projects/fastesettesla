"""Module 11: content robustness - what happens with odd, hostile or numerous posts.

  - malformed rich text must never produce a 5xx
  - link filter (javascript:, data:, //host, /\\host, tab/space tricks ...)
  - scheduled posts, unpublish, delete
  - category page pagination (65 posts in one category)
  - concurrent visits / concurrent creates
  - HTML in names is escaped everywhere, including the dashboard
  - breadcrumb links for accented category names
"""
import re
import sys
from helpers import *

sys.setrecursionlimit(20000)
G = "content"
ctx = bootstrap()
admin, author, editor = ctx["admin"], ctx["author"], ctx["editor"]
anon = client()
db = mongo()


def create_post(title, status="published", c=None, **kw):
    return req(c or admin, "POST", "/api/posts", post_body(title, status, **kw))


def alive():
    return req(client(), "GET", "/")[0] == 200


# ------------------------------------------------------------------ malformed / hostile rich text
def nested(depth):
    node = {"type": "text", "version": 1, "text": "deep", "format": 0, "detail": 0, "mode": "normal", "style": ""}
    for _ in range(depth):
        node = {"type": "quote", "version": 1, "children": [node]}
    return {"root": {"type": "root", "version": 1, "children": [node]}}


cases = {
    "paragraph children is a string": {"root": {"type": "root", "version": 1, "children": [{"type": "paragraph", "version": 1, "children": "oops"}]}},
    "root is a string": {"root": "x"},
    "content is a plain string": "just text",
    "content is an empty list": [],
    "unknown node type": {"root": {"type": "root", "version": 1, "children": [{"type": "totally-new-node", "version": 1, "children": []}]}},
    "link node without url": {"root": {"type": "root", "version": 1, "children": [{"type": "paragraph", "version": 1, "children": [{"type": "link", "version": 1, "children": [text_node("x")]}]}]}},
    "upload node pointing at a missing file": {"root": {"type": "root", "version": 1, "children": [{"type": "upload", "version": 1, "value": {"id": "000000000000000000000000"}, "relationTo": "media"}]}},
    "very deep nesting (400 levels)": nested(400),
    "2 MB of text": lexical("x" * 2_000_000),
}
for i, (label, content) in enumerate(cases.items()):
    s, js, t, _ = create_post(f"Robust {i} {STAMP}", slug=f"robust-{i}-{STAMP}", content=content)
    ok_create = s < 500
    check(G, f"create post with {label}: no server error", ok_create, f"HTTP {s} {t[:100]}")
    if s == 201:
        ps, _, _, _ = req(client(), "GET", f"/post/robust-{i}-{STAMP}")
        check(G, f"  ...and its page renders without a 5xx ({label})", ps < 500, f"HTTP {ps}")
check(G, "homepage still renders after all the hostile posts", alive())

# ------------------------------------------------------------------ link filter
LINKS = [
    # (payload, should the href be rendered?)
    ("https://example.com/ok", True), ("http://example.com/ok", True), ("mailto:a@b.co", True),
    ("/post/welcome-from-the-cms", True), ("#top", True),
    ("javascript:alert(1)", False), ("JaVaScRiPt:alert(1)", False), ("  javascript:alert(1)", False),
    ("java\tscript:alert(1)", False), ("vbscript:msgbox(1)", False), ("data:text/html,<b>x</b>", False),
    ("file:///etc/passwd", False), ("//evil.example/x", False), ("\\\\evil.example/x", False),
    ("/\\evil.example/x", False),   # browsers read "/\" as "//": link to another site
    ("/%5Cevil.example/x", True),  # encoded backslash is harmless (kept as a path)
]
paras = [[text_node(f"[LNK{i}]({p})")] for i, (p, _) in enumerate(LINKS)]
s, js, t, _ = create_post("Links " + STAMP, slug="links-" + STAMP, content=lexical(*paras))
check(G, "post with 16 link variants can be created", s == 201, t[:120])
_, html, _ = html_get("/post/links-" + STAMP)
anchors = dict((m.group(2), m.group(1)) for m in re.finditer(r'<a [^>]*href="([^"]*)"[^>]*>(LNK\d+)</a>', html))
for i, (payload, allowed) in enumerate(LINKS):
    href = anchors.get(f"LNK{i}")
    label = repr(payload)
    if allowed:
        check(G, f"link allowed: {label}", href is not None and href.replace("&amp;", "&") == payload, f"href={href!r}")
    else:
        check(G, f"SECURITY: link blocked: {label}", href is None or href.strip().lower().startswith(("#", "/post")) , f"rendered href={href!r}")
ext = re.findall(r'<a [^>]*href="https?://[^"]*"[^>]*>', html)
check(G, "external links carry rel=noopener", all("noopener" in a for a in ext if "example.com" in a), ext[:2])

# ------------------------------------------------------------------ scheduling, unpublish, delete
s, js, _, _ = create_post("Scheduled " + STAMP, slug="sched-" + STAMP, publishedAt="2031-01-01T00:00:00.000Z")
check(G, "post with a FUTURE publishedAt is not public yet (admin text says 'schedule')", req(client(), "GET", "/post/sched-" + STAMP)[0] == 404,
      "it is live immediately: lib/cms.ts find() does not filter publishedAt <= now")
s, js, _, _ = create_post("Lifecycle " + STAMP, slug="life-" + STAMP)
pid = js["doc"]["id"]
check(G, "published post is public", req(client(), "GET", "/post/life-" + STAMP)[0] == 200)
# NOTE: PATCH ?draft=true only saves a draft *version* and leaves the live post published (that is correct and is
# covered in module 4). To really unpublish, set _status=draft WITHOUT the draft flag.
req(admin, "PATCH", f"/api/posts/{pid}", {"_status": "draft"})
check(G, "unpublished post disappears from the site", req(client(), "GET", "/post/life-" + STAMP)[0] == 404)
check(G, "unpublished post is gone from the REST list for the public", all(d["slug"] != "life-" + STAMP for d in req(client(), "GET", "/api/posts?limit=200")[1]["docs"]))
req(admin, "PATCH", f"/api/posts/{pid}", {"_status": "published"})
check(G, "re-publishing brings it back", req(client(), "GET", "/post/life-" + STAMP)[0] == 200)
req(admin, "DELETE", f"/api/posts/{pid}")
check(G, "deleted post returns 404", req(client(), "GET", "/post/life-" + STAMP)[0] == 404)

# hero image that was deleted afterwards
s, js, t, _ = upload_media(admin, f"hero{STAMP}.png", "image/png", TINY_PNG)
mid = js["doc"]["id"] if s == 201 else None
s, js, t, _ = create_post("Hero " + STAMP, slug="hero-" + STAMP, heroImage=mid)
check(G, "post with a hero image renders", req(client(), "GET", "/post/hero-" + STAMP)[0] == 200)
if mid:
    req(admin, "DELETE", f"/api/media/{mid}")
check(G, "post still renders after its hero image was deleted", req(client(), "GET", "/post/hero-" + STAMP)[0] == 200)

# ------------------------------------------------------------------ category pagination
s, js, t, _ = req(admin, "POST", "/api/categories", {"name": "Pager " + STAMP})
cat_name, cat_slug = js["doc"]["name"], js["doc"]["slug"]
N = 65
slugs = [f"pg-{STAMP}-{i:03d}" for i in range(N)]
codes = parallel(lambda i: create_post(f"Pager story {i:03d} {STAMP}", slug=slugs[i], category=cat_name,
                                        publishedAt=f"2026-10-{1 + i % 28:02d}T{i % 24:02d}:00:00.000Z")[0], range(N))
check(G, f"created {N} posts in one category", codes.count(201) == N, f"{codes.count(201)} created")
found = set()
for page in ("", "?page=2", "?page=3"):
    _, h, _ = html_get(f"/category/{cat_slug}{page}")
    found |= set(re.findall(r'href="/post/(pg-' + STAMP + r'-\d{3})"', h))
check(G, f"every one of the {N} posts is reachable from its category page (or ?page=2...)", len(found) == N,
      f"only {len(found)}/{N} found. lib/cms.ts caps a category at 60 and there is no pagination: older posts are orphaned")

# ------------------------------------------------------------------ concurrency
s, js, _, _ = create_post("Concurrent " + STAMP, slug="conc-" + STAMP)
cid = js["doc"]["id"]
codes = parallel(lambda _: req(client(), "GET", "/post/conc-" + STAMP)[0], range(30), workers=15)
check(G, "30 simultaneous visits all succeed", set(codes) == {200}, set(codes))
views = req(admin, "GET", f"/api/posts/{cid}")[1].get("views")
check(G, "view counter is exact under concurrency (no lost updates)", views == 30, f"views={views}")

res = parallel(lambda _: create_post("Race " + STAMP, slug="race-" + STAMP)[0], range(6), workers=6)
check(G, "6 simultaneous creates with the same slug: exactly one wins", res.count(201) == 1, res)
check(G, "...and the losers get a clean 4xx, not a 5xx", all(r < 500 for r in res), res)

s, _, _, _ = req(client(), "HEAD", "/post/conc-" + STAMP)
after = req(admin, "GET", f"/api/posts/{cid}")[1].get("views")
advise(G, "a HEAD request (uptime monitor / link checker) does not count as a view", after == 30, f"views went 30 -> {after}")

# ------------------------------------------------------------------ names with HTML are escaped everywhere
X = f"<img src=x onerror=alert({STAMP})>"
req(admin, "POST", "/api/categories", {"name": f"Cat{STAMP}{X}"})
create_post(f"T {X}", slug="xss-" + STAMP, author=X, excerpt=X, tags=[{"tag": X}], category="Breaking News")
req(admin, "POST", "/api/users", {"email": f"xssu{STAMP}@t.io", "password": PW, "roles": ["author"], "name": X})
upload_media(admin, f"x{STAMP}.png", "image/png", TINY_PNG, alt=X)
mark = f"onerror=alert({STAMP})"
for path in ["/", "/post/xss-" + STAMP, "/category/" + cat_slug]:
    _, h, _ = html_get(path)
    check(G, f"public page {path[:28]}: injected HTML is escaped", f"<img src=x {mark}" not in h)
for path in ["/dashboard", "/dashboard/posts", "/dashboard/users", "/dashboard/permissions", "/dashboard/categories", "/dashboard/media", "/dashboard/tokens"]:
    _, h, _ = html_get(path, admin)
    check(G, f"dashboard {path}: injected HTML is escaped", f"<img src=x {mark}" not in h)

# ------------------------------------------------------------------ breadcrumbs for accented category names
parent = req(admin, "GET", "/api/categories?where[parent][exists]=false&limit=1")[1]["docs"][0]
s, js, _, _ = req(admin, "POST", "/api/categories", {"name": f"Café Racers {STAMP}", "parent": parent["id"]})
child_name, child_slug = js["doc"]["name"], js["doc"]["slug"]
create_post("Crumb test " + STAMP, slug="crumb-" + STAMP, category=child_name)
_, h, _ = html_get("/post/crumb-" + STAMP)
crumbs = set(re.findall(r'href="(/category/[^"]*)"', h))
broken = [c for c in crumbs if req(client(), "GET", c)[0] == 404]
check(G, "every /category/... link on an article page leads to a real page", not broken,
      f"broken: {broken} (real slug is '{child_slug}'). lib/cms.ts crumbsFor() re-derives the slug from the name with a simpler slugify; read the stored slug instead")

sys.exit(summary())
