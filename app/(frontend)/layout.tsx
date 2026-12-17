import "./globals.css";
import "./ads-extra.css";
import "./a11y-fixes.css";
import type { Metadata } from "next";
import Header from "@/components/Header";
import ToTop from "@/components/ToTop";
import SiteFooter from "@/components/SiteFooter";
import { getCategoryTree } from "@/lib/cms";
import { getPopularPosts } from "@/lib/footer-posts";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  alternates: { canonical: "./" }, // each page points to its own URL
  title: "Fastest Tesla",
  description: "News, reviews and racing for the fastest Teslas on the road.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // menu + footer follow Dashboard -> Categories; footer posts follow Dashboard -> Posts
  const [tree, popularPosts] = await Promise.all([getCategoryTree(), getPopularPosts()]);
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo+Narrow:wght@400;500;600;700&family=Barlow+Condensed:wght@500;600;700&family=Roboto:wght@400;500;700&display=swap" />
      </head>
      <body>
        <a href="#main" className="skip-link">Skip to content</a>
        <Header tree={tree} />
        <main id="main" tabIndex={-1}>{children}</main>
        <SiteFooter tree={tree} popularPosts={popularPosts} />
        <ToTop />
      </body>
    </html>
  );
}