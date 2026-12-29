import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import Card from "@/components/Card";
import { posts, allPosts } from "@/data/posts";
import { articles } from "@/data/articles";
import Article from "@/components/Article";
import type { Metadata } from "next";
import { getCmsArticle, getPipelineData, bumpViews } from "@/lib/cms";
import { headers } from "next/headers";
import PipelineArticle from "@/components/pipeline/PipelineArticle";
import { siteOrigin } from "@/lib/pipeline/v1/config";

// Posts come from the database, so render on request.
export const dynamic = "force-dynamic";

// Some of our articles must not be served in certain countries.
async function checkRegion(render: any = {}) {
  const code = (await headers()).get("cf-ipcountry");
  const country = !code || code === "XX" || code === "T1" ? null : code;
  if (country ? render.regional_restrictions?.includes(country) : render.regional_fail_closed) notFound();
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const hit = await getCmsArticle(slug, allPosts);
  const p = hit?.post ?? allPosts.find((x) => x.slug === slug);
  if (!p) return { title: "Not found - Fastest Tesla", robots: { index: false } };
  const title = `${p.title} - Fastest Tesla`;
  const pipeline = hit ? await getPipelineData(slug) : null;
  if (pipeline) {
    const { mm } = pipeline;
    await checkRegion(mm.render);
    const url = `${siteOrigin()}/post/${slug}`;
    return {
      title,
      description: p.excerpt,
      robots: mm.render?.robots,
      alternates: { canonical: url, languages: { [mm.language]: url } },
      openGraph: { type: "article", publishedTime: mm.first_published_at, title, description: p.excerpt, url, images: [mm.media.hero.url] },
      twitter: { card: "summary_large_image", title, description: p.excerpt },
    };
  }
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
  const pipeline = fromCms ? await getPipelineData(slug) : null;
  if (fromCms && pipeline) {
    const { mm } = pipeline;
    await checkRegion(mm.render);
    await bumpViews(slug);
    const ld = {
      "@context": "https://schema.org", "@type": "NewsArticle", headline: fromCms.post.title, description: fromCms.post.excerpt,
      datePublished: mm.first_published_at, dateModified: mm.updated_at, image: [mm.media.hero.url],
      author: { "@type": "Organization", name: fromCms.post.author }, mainEntityOfPage: `${siteOrigin()}/post/${slug}`,
    };
    return (
      <>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
        <PipelineArticle post={{ ...fromCms.post, tagList: pipeline.tagList }} mm={mm} />
      </>
    );
  }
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
