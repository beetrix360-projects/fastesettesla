import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import Card from "@/components/Card";
import { posts, allPosts } from "@/data/posts";
import { articles } from "@/data/articles";
import Article from "@/components/Article";
import type { Metadata } from "next";
import { getCmsArticle, bumpViews } from "@/lib/cms";

// Posts come from the database, so render on request.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const hit = await getCmsArticle(slug, allPosts);
  const p = hit?.post ?? allPosts.find((x) => x.slug === slug);
  if (!p) return { title: "Not found - Fastest Tesla", robots: { index: false } };
  const title = `${p.title} - Fastest Tesla`;
  return {
    title,
    description: p.excerpt,
    alternates: { canonical: `/post/${slug}` },
    openGraph: { type: "article", publishedTime: (p as { iso?: string }).iso, title, description: p.excerpt, url: `/post/${slug}`, images: p.image ? [p.image] : undefined },
    twitter: { card: "summary_large_image", title, description: p.excerpt },
  };
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  // 1) A post written in the CMS?
  const fromCms = await getCmsArticle(slug, allPosts);
  if (fromCms) {
    await bumpViews(slug); // adds 1 to the post's view counter (shown in the dashboard)
    const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const ld = {
      "@context": "https://schema.org", "@type": "NewsArticle", headline: fromCms.post.title, description: fromCms.post.excerpt,
      datePublished: (fromCms.post as { iso?: string }).iso, author: { "@type": "Person", name: fromCms.post.author ?? "Staff Writer" },
      image: fromCms.post.image ? [new URL(fromCms.post.image, base).toString()] : undefined, mainEntityOfPage: `${base}/post/${slug}`,
    };
    return (
      <>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
        <Article post={fromCms.post} a={fromCms.article} />
      </>
    );
  }

  // 2) Otherwise fall back to the built-in demo stories
  const p = allPosts.find((x) => x.slug === slug);
  if (!p) notFound();
  const full = articles[p.slug];
  if (full) return <Article post={p} a={full} />;
  const more = posts.filter((x) => x.slug !== p.slug && x.cat === p.cat).slice(0, 3);
  return (
    <article className="wrap post">
      <div className="post-hero" style={{ "--h": p.hue } as CSSProperties}>
        <span className="tag">{p.cat}</span>
        <h1>{p.title}</h1>
        <small>By Staff Writer, {p.date}</small>
      </div>
      <div className="body">{[1, 2, 3].map((n) => <p key={n}>{p.excerpt}</p>)}</div>
      {more.length > 0 && (
        <>
          <h3>More in {p.cat}</h3>
          <div className="grid">{more.map((m) => <Card key={m.slug} p={m} />)}</div>
        </>
      )}
    </article>
  );
}
