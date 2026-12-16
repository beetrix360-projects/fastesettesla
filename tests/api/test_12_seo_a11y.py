"""Module 12: SEO, crawlability and basic accessibility of the PUBLIC site.

A news site lives on search traffic, so these are functional requirements rather than nice-to-haves.
FAIL = missing/incorrect; WARN = improvement (does not change the exit code).
"""
import html as htmllib
import re
from helpers import *

G = "seo"
ctx = bootstrap(need_users=False)
admin = ctx["admin"]
anon = client()


def title(h):
    m = re.search(r"<title[^>]*>(.*?)</title>", h, re.S)
    return htmllib.unescape(m.group(1)).strip() if m else None


def meta(h, key):
    """content of <meta name|property=key>, either attribute order"""
    for pat in (rf'<meta[^>]+(?:name|property)="{re.escape(key)}"[^>]*content="([^"]*)"',
                rf'<meta[^>]+content="([^"]*)"[^>]*(?:name|property)="{re.escape(key)}"'):
        m = re.search(pat, h)
        if m:
            return htmllib.unescape(m.group(1))
    return None


def canonical(h):
    m = re.search(r'<link[^>]+rel="canonical"[^>]*href="([^"]*)"', h) or re.search(r'<link[^>]+href="([^"]*)"[^>]*rel="canonical"', h)
    return m.group(1) if m else None


def jsonld(h):
    out = []
    for m in re.finditer(r'<script[^>]+application/ld\+json[^>]*>(.*?)</script>', h, re.S):
        try:
            out.append(json.loads(m.group(1)))
        except Exception:
            out.append(None)
    return out


def visible(h):
    return re.sub(r"<script.*?</script>|<style.*?</style>", "", h, flags=re.S)


# two fresh, distinct posts + one draft
long_excerpt = "A clear, specific summary of this particular story that a search engine can show under the blue link. " * 1
s, a, _, _ = req(admin, "POST", "/api/posts", post_body("Tesla Model Y range test " + STAMP, "published", slug="seo-a-" + STAMP, excerpt="Range test A: " + long_excerpt, category="Model Y"))
s, b, _, _ = req(admin, "POST", "/api/posts", post_body("Cybertruck towing test " + STAMP, "published", slug="seo-b-" + STAMP, excerpt="Towing test B: " + long_excerpt, category="Cybertruck"))
req(admin, "POST", "/api/posts?draft=true", post_body("Secret draft " + STAMP, "draft", slug="seo-draft-" + STAMP))
_, ha, _ = html_get("/post/seo-a-" + STAMP)
_, hb, _ = html_get("/post/seo-b-" + STAMP)
_, home, _ = html_get("/")
_, cat, _ = html_get("/category/model-y")

# ------------------------------------------------------------------ titles & descriptions
check(G, "article <title> contains the article's own title", "Model Y range test" in (title(ha) or ""), f"title={title(ha)!r}: every post uses the site-wide title (no generateMetadata in app/(frontend)/post/[slug]/page.tsx)")
check(G, "two different articles do not share a <title>", title(ha) != title(hb), f"both are {title(ha)!r}")
check(G, "article <title> is at most 65 characters", len(title(ha) or "") <= 65, len(title(ha) or ""))
da, db_ = meta(ha, "description"), meta(hb, "description")
check(G, "article meta description is specific to the article", bool(da) and da != meta(home, "description") and da != db_, f"description={da!r}")
check(G, "article meta description length is 50-160 characters", 50 <= len(da or "") <= 160, len(da or ""))
check(G, "homepage has a <title> and meta description", bool(title(home)) and bool(meta(home, "description")))
check(G, "category page has its own <title>", "Model Y" in (title(cat) or ""), title(cat))
check(G, "category page has a meta description", bool(meta(cat, "description")))

# ------------------------------------------------------------------ canonical / social / structured data
for label, h in (("article", ha), ("category", cat), ("homepage", home)):
    check(G, f"{label}: canonical URL", bool(canonical(h)), "no <link rel=canonical>: add metadataBase + alternates.canonical")
for key in ("og:title", "og:description", "og:type", "og:url", "og:image", "twitter:card"):
    check(G, f"article: <meta {key}>", bool(meta(ha, key)), "missing: links shared on social media will have no preview")
ld = [x for x in jsonld(ha) if x]
news = next((x for x in ld if (x.get("@type") in ("NewsArticle", "Article", "BlogPosting"))), None)
check(G, "article: JSON-LD NewsArticle present", bool(news), "no structured data")
if news:
    for k in ("headline", "datePublished", "author", "image"):
        check(G, f"article JSON-LD has {k}", bool(news.get(k)), list(news))
check(G, "article exposes its publish date to crawlers (article:published_time or JSON-LD)", bool(meta(ha, "article:published_time")) or bool(news and news.get("datePublished")))

# ------------------------------------------------------------------ robots / sitemap
s, robots, _ = html_get("/robots.txt")
check(G, "/robots.txt exists", s == 200, f"HTTP {s}: add app/robots.ts")
if s == 200:
    check(G, "robots.txt points to the sitemap", re.search(r"(?im)^sitemap:\s*https?://", robots) is not None)
    check(G, "robots.txt keeps crawlers out of /admin, /dashboard and /api", all(re.search(rf"(?im)^disallow:\s*{p}", robots) for p in ("/admin", "/dashboard", "/api")), robots[:200])
s, sm, _ = html_get("/sitemap.xml")
check(G, "/sitemap.xml exists", s == 200, f"HTTP {s}: add app/sitemap.ts (published posts + categories)")
if s == 200:
    check(G, "sitemap lists published articles", "seo-a-" + STAMP in sm)
    check(G, "sitemap does NOT list drafts", "seo-draft-" + STAMP not in sm)
    check(G, "sitemap has lastmod dates", "<lastmod>" in sm)
    check(G, "sitemap has fewer than 50,000 URLs", sm.count("<loc>") < 50000)

# ------------------------------------------------------------------ indexing rules
s, nf, _ = html_get("/post/this-does-not-exist-" + STAMP)
check(G, "unknown URL returns a real 404", s == 404, s)
check(G, "404 page is noindex", "noindex" in (meta(nf, "robots") or ""))
s, login, h = html_get("/admin/login")
check(G, "admin login page is not indexable", "noindex" in (meta(login, "robots") or "") or "noindex" in h.get("X-Robots-Tag", ""), "add `robots: noindex` to the Payload admin metadata")
s, _, _, h = req(anon, "GET", "/dashboard")
advise(G, "dashboard responses carry X-Robots-Tag: noindex", "noindex" in (h.get("X-Robots-Tag") or ""), "add it in next.config.mjs headers() for /dashboard/:path*")

# ------------------------------------------------------------------ document structure & accessibility
for label, h in (("homepage", home), ("article", ha), ("category", cat)):
    body = visible(h)
    check(G, f"{label}: exactly one <h1>", len(re.findall(r"<h1[\s>]", body)) == 1, len(re.findall(r"<h1[\s>]", body)))
    check(G, f"{label}: <html lang> is set", re.search(r"<html[^>]+lang=\"[a-z]{2}", h) is not None)
    check(G, f"{label}: viewport meta present", meta(h, "viewport") is not None)
    imgs = re.findall(r"<img\b[^>]*>", body)
    no_alt = [i for i in imgs if not re.search(r"\balt=", i)]
    check(G, f"{label}: every <img> has an alt attribute", not no_alt, f"{len(no_alt)} of {len(imgs)} images: {no_alt[:1]}")
    no_dim = [i for i in imgs if not (re.search(r"\bwidth=", i) and re.search(r"\bheight=", i))]
    advise(G, f"{label}: images declare width and height (prevents layout shift / CLS)", len(no_dim) <= len(imgs) * 0.2, f"{len(no_dim)} of {len(imgs)} images lack them")
    bad_blank = [m for m in re.findall(r"<a\b[^>]*target=\"_blank\"[^>]*>", body) if "noopener" not in m]
    check(G, f"{label}: target=_blank links use rel=noopener", not bad_blank, bad_blank[:1])
    empty_links = re.findall(r"<a\b(?![^>]*aria-label)[^>]*>\s*</a>", body)
    advise(G, f"{label}: no empty links without an aria-label", not empty_links, f"{len(empty_links)} found")

# ------------------------------------------------------------------ internal link crawl
seen, queue, broken = set(), ["/", "/category/model-y", "/post/seo-a-" + STAMP], []
SKIP = ("/_next", "/images", "/api", "/admin", "/dashboard", "/media")
while queue and len(seen) < 120:
    p = queue.pop(0)
    if p in seen:
        continue
    seen.add(p)
    s, _, t, _ = req(client(), "GET", p)
    if s != 200:
        broken.append((p, s))
        continue
    for m in re.findall(r'href="(/[^"#?]*)"', t):
        if m not in seen and not m.startswith(SKIP) and m not in queue:
            queue.append(m)
check(G, f"internal link crawl: {len(seen)} pages visited, none broken", not broken, broken[:6])

sys.exit(summary())
