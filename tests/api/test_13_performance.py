"""Module 13: performance and load behaviour (small, safe load - a few dozen requests).

Budgets are for a LOCAL production build (`npm run build && npm start`), so they are generous.
Do not run this against `npm run dev`: dev mode compiles on demand and is 10x slower.

  FAIL = over budget / errors under load;  WARN = optimisation advice (never fails the run).
"""
import re
import statistics
import time
from helpers import *

G = "perf"
ctx = bootstrap(need_users=False)
admin = ctx["admin"]

# a realistic amount of content: at least 40 published posts in one category
s, js, _, _ = req(admin, "POST", "/api/categories", {"name": "Perf " + STAMP})
cat_name, cat_slug = js["doc"]["name"], js["doc"]["slug"]
parallel(lambda i: req(admin, "POST", "/api/posts", post_body(f"Perf story {i:02d} {STAMP}", slug=f"perf-{STAMP}-{i:02d}", category=cat_name, featured=(i < 6)))[0], range(40))
PAGES = {"home": "/", "category": f"/category/{cat_slug}", "article": f"/post/perf-{STAMP}-00"}


def timed(path, n=15):
    out = []
    for _ in range(n):
        t0 = time.perf_counter()
        s, _, _, _ = req(client(), "GET", path)
        out.append((time.perf_counter() - t0, s))
    return out


# ------------------------------------------------------------------ latency (sequential)
for name, path in PAGES.items():
    timed(path, 2)  # warm-up
    r = timed(path)
    ts = sorted(t for t, _ in r)
    p50, p95 = statistics.median(ts), ts[int(len(ts) * 0.95) - 1]
    info(f"{name}: median {p50 * 1000:.0f} ms, p95 {p95 * 1000:.0f} ms")
    check(G, f"{name}: all 15 requests return 200", all(s == 200 for _, s in r))
    check(G, f"{name}: median latency under 500 ms", p50 < 0.5, f"{p50 * 1000:.0f} ms")
    check(G, f"{name}: p95 latency under 1500 ms", p95 < 1.5, f"{p95 * 1000:.0f} ms")

# ------------------------------------------------------------------ concurrency
for name, path in PAGES.items():
    t0 = time.perf_counter()
    codes = parallel(lambda _: req(client(), "GET", path)[0], range(60), workers=20)
    dt = time.perf_counter() - t0
    info(f"{name}: 60 requests / 20 parallel in {dt:.1f}s ({60 / dt:.0f} req/s)")
    check(G, f"{name}: no errors with 20 parallel visitors", set(codes) == {200}, {c: codes.count(c) for c in set(codes)})
check(G, "site is still healthy after the load", req(client(), "GET", "/")[0] == 200)
saves = parallel(lambda i: (req(admin, "POST", "/api/posts", post_body(f"Live save {i} {STAMP}", slug=f"live-{STAMP}-{i}"))[0]
                            if i % 3 == 0 else req(client(), "GET", list(PAGES.values())[i % 3])[0]), range(45), workers=15)
check(G, "visitors + editors at the same time: no 5xx", all(c < 500 for c in saves), {c: saves.count(c) for c in set(saves)})

# ------------------------------------------------------------------ payload size, compression, caching
s, raw, h = html_get("/")
check(G, "homepage HTML is under 300 KB", len(raw.encode()) < 300_000, f"{len(raw.encode()) // 1024} KB")
s, _, _, h = req(client(), "GET", "/", headers={"Accept-Encoding": "gzip"})
check(G, "homepage is served compressed (gzip/br)", (h.get("Content-Encoding") or "") in ("gzip", "br"), h.get("Content-Encoding"))
cc = (req(client(), "GET", "/")[3].get("Cache-Control") or "")
advise(G, "HTML pages are cacheable (CDN / ISR) instead of `no-store` on every view", "no-store" not in cc,
       f"Cache-Control: {cc}. The pages are `force-dynamic`: every visit costs 3-4 MongoDB queries. Consider revalidate = 60 and revalidateTag() when posts change.")

# images referenced by the homepage
urls = sorted(set(re.findall(r'(/(?:images|api/media/file)/[^"\')\s]+\.(?:jpg|jpeg|png|webp|gif))', raw)))
sizes = {}
for u in urls[:60]:
    s, _, _, hh = req(client(), "HEAD", u)
    if s == 200 and hh.get("Content-Length"):
        sizes[u] = int(hh["Content-Length"])
total = sum(sizes.values())
big = sorted(((v, k) for k, v in sizes.items() if v > 300_000), reverse=True)
info(f"homepage references {len(urls)} images, {total // 1024} KB measured")
advise(G, "no single homepage image is larger than 300 KB", not big, [f"{k} {v // 1024} KB" for v, k in big[:4]] + ["-> compress or serve through next/image"])
advise(G, "total homepage image weight is under 2.5 MB", total < 2_500_000, f"{total / 1e6:.1f} MB")
asset = next((u for u in urls if u.startswith("/images/")), None)
if asset:
    cc = req(client(), "HEAD", asset)[3].get("Cache-Control") or ""
    m = re.search(r"max-age=(\d+)", cc)
    advise(G, "static images are cached by browsers for at least a day", bool(m) and int(m.group(1)) >= 86400, f"{asset}: Cache-Control '{cc}'")

# ------------------------------------------------------------------ one expensive thing: REST list
t0 = time.perf_counter()
s, js, _, _ = req(client(), "GET", "/api/posts?limit=1000&depth=2")
dt = time.perf_counter() - t0
check(G, "REST /api/posts?limit=1000&depth=2 answers in under 3 s", s == 200 and dt < 3, f"{dt:.1f}s")
advise(G, "REST list size is capped by the server (maxLimit)", len(js["docs"]) <= 100 if js else True, f"returned {len(js['docs']) if js else '?'} docs for limit=1000")

sys.exit(summary())
