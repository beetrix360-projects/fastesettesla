import Link from "next/link";
import type { CSSProperties } from "react";
import type { Post } from "@/data/posts";

export default function Card({ p, small }: { p: Post; small?: boolean }) {
  const href = `/post/${p.slug}`;
  return (
    <article className={small ? "card sm" : "card"}>
      {/* The picture link repeats the title link below, so hide it from keyboard and screen readers.
          This also fixes the "visible text is not part of the accessible name" error (the tag/score text). */}
      <Link href={href} className="thumb" tabIndex={-1} aria-hidden="true" style={{ "--h": p.hue, ...(p.image ? { backgroundImage: `url(${p.image})` } : {}) } as CSSProperties}>
        <span className="tag">{p.sub ?? p.cat}</span>
        {p.score && <b className="score">{p.score.toFixed(1)}</b>}
        {p.video && <em className="play">▶</em>}
      </Link>
      <div>
        <h4><Link href={href}>{p.title}</Link></h4>
        <small>{p.date}</small>
      </div>
    </article>
  );
}
