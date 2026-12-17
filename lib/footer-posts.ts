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

export async function getPopularPosts(limit = 3): Promise<FooterPost[]> {
  const payload = await getPayload({ config });
  const { docs } = await payload.find({
    collection: "posts",
    sort: ["-views", "-publishedAt"], // most viewed first, newest as tie-breaker
    limit,
    depth: 1, // populates heroImage so we get its URL
  });

  return docs.map((p: any) => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    category: p.category ?? "",
    date: p.publishedAt
      ? new Date(p.publishedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
      : "",
    image: typeof p.heroImage === "object" && p.heroImage?.url ? p.heroImage.url : null,
  }));
}