import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findIn } from "@/lib/categories";
import { allPosts } from "@/data/posts";
import type { Post } from "@/data/posts";
import { getCmsCategoryPage, getCategoryTree } from "@/lib/cms";
import { Fragment } from "react";
import AdSlot from "@/components/AdSlot";

// Posts come from the database, so render on request.
export const dynamic = "force-dynamic";


// Small pictures have a smoothed, enlarged copy in public/images/hd, so they stay clean in the wide column.
const HD_DIR = path.join(process.cwd(), "public", "images", "hd");
const HD = new Set(fs.existsSync(HD_DIR) ? fs.readdirSync(HD_DIR) : []);
const pic = (src?: string) => {
  if (!src) return undefined;
  const f = path.basename(src);
  return src.startsWith("/images/") && !src.startsWith("/images/hd/") && HD.has(f) ? `/images/hd/${f}` : src;
};
const bg = (p: Post): CSSProperties => ({ "--h": p.hue, ...(pic(p.image) ? { backgroundImage: `url(${pic(p.image)})` } : {}) }) as CSSProperties;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const cat = findIn(await getCategoryTree(), (await params).slug);
  return { title: cat ? `${cat.name} - Fastest Tesla` : "Category - Fastest Tesla", description: cat?.desc, robots: { index: false, follow: true } };
}

export default async function CategoryPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }) {
  const cat = findIn(await getCategoryTree(), (await params).slug);
  const pageNo = Math.max(1, Math.min(1000, parseInt((await searchParams).page ?? "1", 10) || 1));
  if (!cat) notFound();
  const name = cat.name;

  // database posts first, then built-in demo posts of the same category; the same story never twice
  const { posts: cms, totalPages } = await getCmsCategoryPage(cat.names, pageNo, 30);
  const seen = new Set<string>();
  const posts: Post[] = [...cms, ...(pageNo === 1 ? allPosts.filter((p) => !p.demo && cat.names.includes(p.cat)) : [])].filter((p) => !seen.has(p.slug) && !!seen.add(p.slug));

  // sidebar: popular posts from other categories; never a story or a picture that is already in the list on the left
  const usedStory = new Set(posts.map((p) => p.slug));
  const usedPic = new Set(posts.map((p) => pic(p.image)));
  const pop: Post[] = [];
  for (const p of allPosts) {
    if (p.demo) continue;
    const src = pic(p.image);
    if (!src || usedStory.has(p.slug) || usedPic.has(src)) continue;
    usedStory.add(p.slug);
    usedPic.add(src);
    pop.push(p);
    if (pop.length === 8) break;
  }

  return (
    <div className="wrap">
      <div className="cat-head">
        {cat.kind === "child" ? (
          <span><Link href={`/category/${cat.parent.slug}`}>{cat.parent.name}</Link> › Category</span>
        ) : (
          <span>{cat.kind === "parent" ? "Main category" : "Category"}</span>
        )}
        <h1>{name}</h1>
        {cat.desc && <p className="cat-desc">{cat.desc}</p>}
        {cat.parent && (
          <nav className="cat-chips" aria-label="Child categories">
            {cat.kind === "child" && <Link href={`/category/${cat.parent.slug}`}>All {cat.parent.short}</Link>}
            {cat.parent.children.map((c) => (
              <Link key={c.slug} href={`/category/${c.slug}`} className={c.slug === cat.slug ? "on" : undefined}>{c.name}</Link>
            ))}
          </nav>
        )}
      </div>
      <div className="wrap"><AdSlot id="category-top-leaderboard" variant="wide" src="/images/ads/sample-728x90.png" alt="MagWP - Stunning Magazines, Blogs and Newspapers theme" /></div>
      <div className="cat-layout">
        <div className="cat-main">
          {posts.length === 0 && <p className="cat-empty">No stories in <b>{name}</b> yet. Check back soon.</p>}
          {posts.map((p, i) => (
            <Fragment key={p.slug}>
            {(i === 3 || (i > 3 && (i - 3) % 8 === 0)) && <AdSlot id="category-in-feed" variant="native" src="/images/ads/sample-native.png" alt="Sponsored" />}
            <article className="cat-post">
              <Link href={`/post/${p.slug}`} className="cat-pic" aria-label={p.title} style={bg(p)} />
              <span className="cat-tag">{p.cat}</span>
              <h2><Link href={`/post/${p.slug}`}>{p.title}</Link></h2>
              <div className="cat-meta">By <b>{p.author ?? "Paul Smith"}</b> <i>•</i> {p.date}</div>
              <p>{p.excerpt}</p>
              <Link href={`/post/${p.slug}`} className="cat-more">Continue reading</Link>
            </article>
            </Fragment>
          ))}
          {totalPages > 1 && (
            <nav className="cat-pager" aria-label="Pages" style={{ display: "flex", gap: 16, justifyContent: "center", margin: "24px 0" }}>
              {pageNo > 1 && <Link href={pageNo === 2 ? `/category/${cat.slug}` : `/category/${cat.slug}?page=${pageNo - 1}`} rel="prev">← Newer posts</Link>}
              <span>Page {pageNo} of {totalPages}</span>
              {pageNo < totalPages && <Link href={`/category/${cat.slug}?page=${pageNo + 1}`} rel="next">Older posts →</Link>}
            </nav>
          )}
        </div>

        <aside className="cat-side">
          <AdSlot id="category-sidebar-box" variant="box" src="/images/ad-magwp-box.jpg" alt="News & Magazine WordPress theme" />
          <h3 className="cat-sh">Popular posts</h3>
          <div className="cat-pgrid">
            {pop.slice(0, 4).map((p) => (
              <Link href={`/post/${p.slug}`} key={p.slug} className="cat-pcard">
                <span style={bg(p)} />
                <b>{p.title}</b>
                <small>{p.date}</small>
              </Link>
            ))}
          </div>
          <div className="cat-plist">
            {pop.slice(4).map((p) => (
              <Link href={`/post/${p.slug}`} key={p.slug} className="cat-prow">
                <span style={bg(p)} />
                <div><b>{p.title}</b><small>{p.date}</small></div>
              </Link>
            ))}
          </div>
        </aside>
      </div>
      <AdSlot id="category-sticky-footer" variant="sticky" src="/images/ads/sample-970x90.png" alt="MagWP - Stunning Magazines, Blogs and Newspapers theme" />
    </div>
  );
}
