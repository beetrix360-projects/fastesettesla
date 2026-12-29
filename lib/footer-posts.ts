import "server-only";
import { getPayload } from "payload";
import config from "@payload-config";

export type FooterPost = {
  id: string | number;
  title: string;
  slug: string;
  category: string;
  date: string;
  image: string | null;
};

/**
 * Top posts for the footer's "Popular Post" column (most viewed first, newest as tie-breaker).
 * Same rules as lib/cms.ts: published only, not scheduled for the future, no article body.
 * Never throws: it runs inside the root layout, so a database hiccup must not take the whole site down.
 */
export async function getPopularPosts(limit = 3): Promise<FooterPost[]> {
  try {
    const payload = await getPayload({ config });
    const { docs } = await payload.find({
      collection: "posts",
      where: {
        _status: { equals: "published" },
        and: [
          { or: [{ heroImage: { exists: true } }, { mmHeroUrl: { exists: true } }] }, // the footer shows thumbnails, so skip posts without a picture
          { or: [{ publishedAt: { less_than_equal: new Date().toISOString() } }, { publishedAt: { exists: false } }] }, // future publish date = scheduled, not live yet
        ],
      },
      sort: ["-views", "-publishedAt"],
      limit,
      depth: 1, // populates heroImage so we get its URL
      draft: false,
      overrideAccess: false, // behave like the public: published posts only
      select: { content: false } as never, // the footer never needs the article body
    });

    return docs.map((p: any) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      category: p.category ?? "",
      date: p.publishedAt
        ? new Date(p.publishedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
        : "",
      image: p.mmHeroUrl || (typeof p.heroImage === "object" && p.heroImage?.url ? p.heroImage.url : null),
    }));
  } catch (e) {
    console.error("[footer] could not load popular posts:", e);
    return [];
  }
}