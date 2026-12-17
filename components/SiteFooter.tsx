import Link from "next/link";
import NewsletterForm from "./NewsletterForm";
import type { Parent } from "@/lib/categories";
import type { FooterPost } from "@/lib/footer-posts";

const links = [["Home", "/"], ["Latest News", "/#news"], ["Models", "/category/tesla-models"], ["Charging", "/category/charging-battery-tech"], ["About Us", "/#about"]];

// Heading tags stay the same so the styling is unchanged; aria-level fixes the order for screen readers (h3 -> 4 -> 5, no skipped level).
export default function SiteFooter({ tree, popularPosts }: { tree: Parent[]; popularPosts: FooterPost[] }) {
  const cats: [string, string][] = tree.map((c) => [c.name, c.slug]);
  return (
    <footer className="sf">
      <div className="sf-top">
        <h3>Want more news like this?</h3>
        <p>Sign up to receive our weekly email newsletter and never miss an update!</p>
        <NewsletterForm className="sf-form" source="footer" />
      </div>
      <div className="sf-photo">
      <div className="wrap sf-cols">
        <div id="about">
          <h5 aria-level={4}><span>About</span> us</h5>
          <p>Fastest Tesla is a news and guides site for Tesla drivers and anyone thinking of becoming one. We cover the models, software updates, charging, prices and everyday ownership in plain language.</p>
          <div className="soc-c" aria-hidden="true"><i>f</i><i>X</i><i>in</i><i>▶</i></div>
          <p><span className="acc">Fastest Tesla</span> | EV News &amp; Reviews. Prototype build.</p>
        </div>
        <div>
          <h5 aria-level={4}><span>Popular</span> post</h5>
          {popularPosts.map((p) => (
            <article className="nl" key={p.id}>
              <Link
                href={`/post/${p.slug}`}
                className="thumb"
                aria-label={p.title}
                style={{
                  backgroundImage: p.image ? `url(${p.image})` : "linear-gradient(135deg,#1a1a1a,#e8490f)",
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              />
              <div>
                <div className="nmeta"><b>{p.category}</b> - {p.date}</div>
                <h4 aria-level={5}><Link href={`/post/${p.slug}`}>{p.title}</Link></h4>
              </div>
            </article>
          ))}
        </div>
        <div>
          <h5 aria-level={4}><span>Useful</span> links</h5>
          <ul className="sf-links">{links.map(([l, h]) => <li key={l}><Link href={h}>{l}</Link></li>)}</ul>
        </div>
        <div>
          <h5 aria-level={4}><span>Popular</span> category</h5>
          <ul className="sf-cat">{cats.map(([c, slug]) => <li key={c}><Link href={`/category/${slug}`}>{c}</Link></li>)}</ul>
        </div>
      </div>
      <div className="sf-bar wrap">
        <span className="logo">Fastest <span>Tesla</span></span>
        <nav aria-label="Footer"><Link href="/#news">News</Link><Link href="/category/tesla-models">Models</Link><Link href="/category/charging-battery-tech">Charging</Link></nav>
      </div>
      </div>
    </footer>
  );
}