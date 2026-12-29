import "server-only";
import fs from "node:fs";
import path from "node:path";
import { getPayload } from "payload";
import config from "@payload-config";
import type { Post as CmsPost, Media } from "@/payload-types";
import type { Post } from "@/data/posts";
import type { Article, Block, Teaser } from "@/data/articles";
import { CATEGORY_TREE, parentIn, type Parent } from "@/lib/categories";

// ---------------------------------------------------------------------------
// Reads posts that were written in the CMS (saved in the database) and converts
// them into the Post / Article shapes the site's components already understand.
// ---------------------------------------------------------------------------

// Car photos used when a CMS post has no Hero Image, so a card is never blank. One is picked per post (stable, by slug).
const FALLBACKS = ["/images/bmw-i8.jpg", "/images/la-ferrari.jpg", "/images/alfa-red.jpg", "/images/art-chevy-hero.jpg", "/images/mercedes-interior.jpg"];
const fallbackFor = (slug: string) => FALLBACKS[[...slug].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7) % FALLBACKS.length];

const fmtDate = (iso?: string | null) =>
  new Date(iso ?? Date.now()).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

// stable colour for the gradient fallback when a post has no picture
const hueOf = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

// Uploaded files live in ./media. If a picture is listed in the database but its file is not on this computer
// (for example after moving to a new project folder), treat it as "no picture" so the fallback car photo shows.
const MEDIA_DIR = path.join(process.cwd(), "media");
const onDisk = (filename?: string | null) => {
  try {
    if (!fs.existsSync(MEDIA_DIR)) return true; // cloud storage / no local folder: trust the URL
    return !filename || fs.existsSync(path.join(MEDIA_DIR, filename));
  } catch {
    return true;
  }
};

const mediaUrl = (m: CmsPost["heroImage"]): { url?: string; alt?: string } => {
  if (!m || typeof m === "number") return {};
  const md = m as Media;
  if (!onDisk(md.filename)) return {};
  return { url: md.url ?? undefined, alt: md.alt };
};

export type CmsListPost = Post & { featured?: boolean; iso?: string };

function toPost(d: CmsPost): CmsListPost {
  const url = d.mmHeroUrl || mediaUrl(d.heroImage).url || fallbackFor(d.slug);
  return {
    slug: d.slug,
    title: d.title,
    cat: d.category,
    date: fmtDate(d.publishedAt ?? d.createdAt),
    excerpt: d.excerpt,
    hue: hueOf(d.slug),
    author: d.author ?? "Staff Writer",
    image: url,
    thumb: url,
    iso: d.publishedAt ?? d.createdAt,
    ...(d.featured ? { featured: true } : {}),
    ...(d.isVideo ? { video: true } : {}),
    ...(typeof d.score === "number" ? { score: d.score } : {}),
  };
}

// Lists only need title/excerpt/image, not the article body, so `full` is false unless one whole article is being read.
// (Loading every body made the homepage download megabytes from the database on each visit.)
async function find(where: Record<string, unknown>, limit: number, full = false) {
  const payload = await getPayload({ config });
  return payload.find({
    collection: "posts",
    where: { _status: { equals: "published" }, ...where, or: [{ publishedAt: { less_than_equal: new Date().toISOString() } }, { publishedAt: { exists: false } }] }, // future publish date = scheduled, not live yet
    sort: "-publishedAt",
    limit,
    depth: 1,
    draft: false,
    overrideAccess: false, // behave like the public: published posts only
    ...(full ? {} : { select: { content: false } as never }),
  });
}

/** The category tree saved in the database (Dashboard -> Categories). Falls back to lib/categories.ts if the DB has none or is unreachable. */
export async function getCategoryTree(): Promise<Parent[]> {
  try {
    const payload = (await getPayload({ config })) as any;
    const r = await payload.find({ collection: "categories", limit: 500, pagination: false, depth: 0, sort: "order", overrideAccess: true });
    const docs = r.docs as { id: string; name: string; slug: string; short?: string; description?: string; order?: number; parent?: string | { id: string } | null }[];
    const pid = (d: (typeof docs)[number]) => (d.parent && typeof d.parent === "object" ? d.parent.id : d.parent) || null;
    const tree: Parent[] = docs
      .filter((d) => !pid(d))
      .map((p) => ({
        name: p.name, slug: p.slug, short: p.short || p.name, desc: p.description ?? "",
        children: docs.filter((c) => pid(c) === p.id).map((c) => ({ name: c.name, slug: c.slug, desc: c.description ?? "" })),
      }));
    return tree.length ? tree : CATEGORY_TREE;
  } catch (e) {
    console.error("[cms] could not load categories:", e);
    return CATEGORY_TREE;
  }
}

/** Newest published posts from the CMS. Never throws: if the DB is unreachable the site still renders. */
export async function getCmsPosts(limit = 30): Promise<CmsListPost[]> {
  try {
    return (await find({}, limit)).docs.map(toPost);
  } catch (e) {
    console.error("[cms] could not load posts:", e);
    return [];
  }
}

/** Newest published posts of one category (e.g. "Racing"). Never throws. */
export async function getCmsPostsByCategory(category: string | string[], limit = 60): Promise<CmsListPost[]> {
  try {
    return (await find({ category: { in: Array.isArray(category) ? category : [category] } }, limit)).docs.map(toPost);
  } catch (e) {
    console.error("[cms] could not load category:", e);
    return [];
  }
}

/** One page of a category's published posts (newest first) + how many pages there are. Never throws. */
export async function getCmsCategoryPage(category: string | string[], page = 1, limit = 30): Promise<{ posts: CmsListPost[]; totalPages: number }> {
  try {
    const payload = await getPayload({ config });
    const r = await payload.find({
      collection: "posts",
      where: { _status: { equals: "published" }, category: { in: Array.isArray(category) ? category : [category] }, or: [{ publishedAt: { less_than_equal: new Date().toISOString() } }, { publishedAt: { exists: false } }] },
      sort: "-publishedAt", limit, page, depth: 1, draft: false, overrideAccess: false, select: { content: false } as never,
    });
    return { posts: r.docs.map(toPost), totalPages: r.totalPages || 1 };
  } catch (e) {
    console.error("[cms] could not load category page:", e);
    return { posts: [], totalPages: 1 };
  }
}

// ---- rich text (Lexical JSON) -> the site's Block[] ----
type LNode = { type: string; text?: string; format?: number | string; tag?: string; listType?: string; children?: LNode[]; fields?: { url?: string }; url?: string; value?: unknown };

function inlineText(nodes: LNode[] = []): string {
  return nodes.map((n) => {
    if (n.type === "linebreak") return " ";
    if (n.type === "link" || n.type === "autolink") {
      const href = n.fields?.url ?? n.url ?? "#";
      return `[${inlineText(n.children)}](${href})`;
    }
    if (n.type === "text") {
      const t = n.text ?? "";
      return typeof n.format === "number" && n.format & 1 && t.trim() ? `**${t}**` : t;
    }
    return inlineText(n.children);
  }).join("");
}

function toBlocks(root: unknown): Block[] {
  const kids = ((root as { root?: LNode })?.root?.children ?? []) as LNode[];
  const out: Block[] = [];
  for (const n of kids) {
    switch (n.type) {
      case "paragraph": {
        const text = inlineText(n.children).trim();
        if (text) out.push({ t: out.some((b) => b.t === "lead" || b.t === "p") ? "p" : "lead", text });
        break;
      }
      case "heading": {
        const text = inlineText(n.children).trim();
        if (text) out.push({ t: n.tag === "h1" || n.tag === "h2" ? "h2" : "h3", text });
        break;
      }
      case "list": {
        const items = (n.children ?? []).map((li) => inlineText(li.children).trim()).filter(Boolean);
        if (items.length) out.push({ t: n.listType === "number" ? "ol" : "ul", items });
        break;
      }
      case "quote": {
        const text = inlineText(n.children).trim();
        if (text) out.push({ t: "quote", text, by: "" });
        break;
      }
      case "upload": {
        const v = n.value as Media | undefined;
        if (v && typeof v === "object" && v.url) out.push({ t: "wide", src: v.url, alt: v.alt ?? "", caption: v.alt ?? "" });
        break;
      }
    }
  }
  return out;
}

export const crumbsFor = (cat: string, tree: Parent[]): [string, string][] => {
  const par = parentIn(tree, cat);
  if (!par) return [["News", "/#news"]];
  const slug = (n: string) => n.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return par.name === cat ? [[par.name, `/category/${par.slug}`]] : [[par.name, `/category/${par.slug}`], [cat, `/category/${slug(cat)}`]];
};
const teaser = (p: Post): Teaser => ({ slug: p.slug, title: p.title, cat: p.cat, date: p.date, image: p.image ?? fallbackFor(p.slug) });

/** One published post by slug, ready for <Article />. `extras` are static stories used to pad prev/next/related. */
export async function getCmsArticle(slug: string, extras: Post[]): Promise<{ post: Post; article: Article } | null> {
  let doc: CmsPost | undefined;
  let others: Post[] = [];
  try {
    doc = (await find({ slug: { equals: slug } }, 1, true)).docs[0];
    if (!doc) return null;
    others = (await find({ slug: { not_equals: slug } }, 6)).docs.map(toPost);
  } catch (e) {
    console.error("[cms] could not load post:", e);
    return null;
  }
  const post = toPost(doc);
  const pool = [...others, ...extras.filter((x) => x.image && x.slug !== slug)];
  const { url, alt } = mediaUrl(doc.heroImage);
  const article: Article = {
    crumbs: crumbsFor(post.cat, await getCategoryTree()),
    author: post.author ?? "Staff Writer",
    avatar: "/images/avatar-paul.jpg",
    comments: 0,
    bio: `${post.author ?? "Staff Writer"} writes for Fastest Tesla.`,
    hero: url ?? fallbackFor(slug),
    heroAlt: alt ?? post.title,
    body: toBlocks(doc.content),
    tags: (doc.tags ?? []).map((t) => t.tag).filter(Boolean),
    prev: teaser(pool[0]),
    next: teaser(pool[1]),
    related: pool.slice(2, 5).map(teaser),
  };
  return { post, article };
}

/** Adds 1 to a post's view counter. Direct $inc, so no new version is created. Never throws. */
export async function bumpViews(slug: string) {
  try {
    const payload = (await getPayload({ config })) as any;
    await payload.db.collections["posts"].updateOne({ slug }, { $inc: { views: 1 } });
  } catch (e) {
    console.error("[cms] views not counted:", e);
  }
}

/** A published pipeline article with its "mm" data, or null. Database errors are passed on. */
export async function getPipelineData(slug: string) {
  const payload = await getPayload({ config });
  const r = await payload.find({ collection: "posts", where: { slug: { equals: slug }, _status: { equals: "published" } }, limit: 1, depth: 0, draft: false });
  const doc = r.docs[0];
  if (!doc?.mm) return null;
  return { mm: doc.mm as any, tagList: (doc.tags ?? []).map((t) => t.tag) };
}
