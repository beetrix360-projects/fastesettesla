"use client";
import { useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { bg, sq } from "./bg";
import type { Post } from "@/data/posts";

function Head({ title, tabs, more, t, setT }: { title: string; tabs: string[]; more?: string[]; t: string; setT: (x: string) => void }) {
  return (
    <div className="bh">
      <h3>{title}</h3>
      <div className="tabs">
        {["All", ...tabs].map((x) => <button key={x} className={x === t ? "on" : ""} onClick={() => setT(x)}>{x}</button>)}
        {more && (
          <span className={more.includes(t) ? "more on" : "more"}>
            <button type="button" aria-haspopup="true">More <i className="caret" /></button>
            <ul>{more.map((x) => <li key={x}><button className={x === t ? "on" : ""} onClick={() => setT(x)}>{x}</button></li>)}</ul>
          </span>
        )}
      </div>
    </div>
  );
}

function Rev({ p, sm, lead }: { p: Post; sm?: boolean; lead?: boolean }) {
  const href = `/post/${p.slug}`;
  return (
    <article className={sm ? "nf sm" : lead ? "nf lead" : "nf"}>
      <Link href={href} className="thumb" style={bg(p)} tabIndex={-1} aria-hidden="true">
        <span className="stag">{p.sub ?? p.cat}</span>
        {p.score && <b className="rscore" style={{ "--s": p.score * 10 } as CSSProperties}>{p.score.toFixed(1)}</b>}
      </Link>
      <div className="nmeta">By <b>{p.author ?? "Staff Writer"}</b> - {p.date}</div>
      <h4><Link href={href}>{p.title}</Link></h4>
      <p>{p.excerpt}</p>
    </article>
  );
}

// `ad` is the Expert Reviews ad card (Section G): it takes the top of the left column, like in the Montelo template
export function ReviewBlock({ title = "Reviews", posts, tabs, more, filler, ad }: { title?: string; posts: Post[]; tabs: string[]; more?: string[]; filler?: Post[]; ad?: ReactNode }) {
  const [t, setT] = useState("All");
  const picked = posts.filter((p) => (p.brand ?? p.sub) === t);
  const list = t === "All" ? posts : filler && picked.length ? [picked[0], ...filler] : picked;
  const [big, ...rest] = list;
  return (
    <section id="reviews" className="blk">
      <Head title={title} tabs={tabs} more={more} t={t} setT={setT} />
      {big ? (
        <div className="rgrid">
          <div className="rleft">{ad}{rest.slice(0, 2).map((p) => <Rev key={p.slug} p={p} sm />)}</div>
          <div>
            <Rev p={big} lead />
            <div className="rlist">
              {rest.slice(2, 6).map((p) => (
                <article className="nl" key={p.slug}>
                  <Link href={`/post/${p.slug}`} className="thumb" style={sq(p)} aria-label={p.title} />
                  <div>
                    <div className="nmeta"><b>{p.sub ?? p.cat}</b> - {p.date}</div>
                    <h4><Link href={`/post/${p.slug}`}>{p.title}</Link></h4>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      ) : <p className="empty">No stories in this tab yet.</p>}
    </section>
  );
}

export function RacingBlock({ posts, tabs, tabData }: { posts: Post[]; tabs: string[]; tabData?: Record<string, Post[]> }) {
  const [t, setT] = useState("All");
  const list = (t === "All" ? posts : tabData?.[t] ?? posts.filter((p) => (p.brand ?? p.sub) === t)).slice(0, 5);
  return (
    <section id="racing" className="blk">
      <Head title="Racing" tabs={tabs} t={t} setT={setT} />
      <div className="rg">
        {list.map((p) => (
          <article className="vc" key={p.slug}>
            <Link href={`/post/${p.slug}`} className="vlink" style={bg(p)} aria-label={p.title} />
            {p.duration ? <span className="vdur"><i />{p.duration}</span> : p.video && <i className="vplay" aria-hidden="true" />}
            <div className="vcopy">
              <div className="nmeta"><b>{p.sub ?? p.cat}</b> - {p.date}</div>
              <h4><Link href={`/post/${p.slug}`}>{p.title}</Link></h4>
            </div>
          </article>
        ))}
        {!list.length && <p className="empty">No stories in this tab yet.</p>}
      </div>
    </section>
  );
}
