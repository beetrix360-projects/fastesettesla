"use client";
import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import type { Post } from "@/data/posts";
import { usePrefersReducedMotion } from "./useLoop";

const sq = (p: Post) =>
  ({ "--h": p.hue, ...((p.thumb ?? p.image) ? { backgroundImage: `url(${p.thumb ?? p.image})` } : {}) }) as CSSProperties;
const bg = (p: Post) =>
  ({ "--h": p.hue, ...(p.image ? { backgroundImage: `url(${p.image})` } : {}) }) as CSSProperties;

export default function Hero({ posts }: { posts: (Post & { author?: string })[] }) {
  const n = posts.length;
  const [i, setI] = useState(0);
  const [anim, setAnim] = useState(true);
  const reduce = usePrefersReducedMotion();
  const slides = [...posts, posts[0]]; // trailing copy of the first slide so the loop keeps sliding forward
  const a = i % n;

  useEffect(() => {
    if (reduce) return; // reduced motion: no autoplay, visitor uses the dots / list
    const t = setInterval(() => setI((v) => v + 1), 5000);
    return () => clearInterval(t);
  }, [a, reduce]); // restarts when the active story changes, so it stays in step with the gold bar

  // once the copy of slide 1 is in view, jump back to the real one without animating
  useEffect(() => {
    if (i < n) return;
    const t = setTimeout(() => { setAnim(false); setI(0); }, 900);
    return () => clearTimeout(t);
  }, [i, n]);

  useEffect(() => {
    if (anim) return;
    const r = requestAnimationFrame(() => requestAnimationFrame(() => setAnim(true)));
    return () => cancelAnimationFrame(r);
  }, [anim]);

  return (
    <section className="hero2" aria-label="Top stories">
      <div className="track" style={{ transform: `translateX(-${i * 100}%)`, transition: anim && !reduce ? undefined : "none" }}>
        {slides.map((p, k) => (
          <div className={k === i ? "hslide on" : "hslide"} key={`${p.slug}-${k}`}>
            <div className="hbg" style={bg(p)} />
            <div className="hcopy">
              <span className="htag">{p.cat}</span>
              <div className="hmeta">By <b>{p.author ?? "Staff Writer"}</b> - {p.date}</div>
              <h2><Link href={`/post/${p.slug}`}>{p.title}</Link></h2>
              <p>{p.excerpt}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="dots">
        {posts.map((_, k) => <i key={k} className={k === a ? "on" : ""} onClick={() => setI(k)} />)}
      </div>
      <div className="hlist">
        {posts.map((q, k) => [q, k] as const).reverse().map(([q, k]) => (
          <button key={q.slug} className={k === a ? "hitem on" : "hitem"} onClick={() => setI(k)}>
            <span className="t"><small>{q.cat}</small><h4 aria-level={3}>{q.title}</h4></span>
            <span className="im" style={sq(q)} />
          </button>
        ))}
      </div>
    </section>
  );
}
