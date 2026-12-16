"use client";
import { useState } from "react";

// Real share actions. The page address is read when a button is clicked.
const NETS: [string, string, (u: string, t: string) => string][] = [
  ["f", "Facebook", (u) => `https://www.facebook.com/sharer/sharer.php?u=${u}`],
  ["X", "X", (u, t) => `https://twitter.com/intent/tweet?url=${u}&text=${t}`],
  ["t", "Tumblr", (u, t) => `https://www.tumblr.com/widgets/share/tool?canonicalUrl=${u}&title=${t}`],
  ["in", "LinkedIn", (u) => `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
];

export default function ShareBar({ className }: { className: string }) {
  const [msg, setMsg] = useState("");
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 2000); };

  const open = (make: (u: string, t: string) => string) => {
    const u = encodeURIComponent(window.location.href);
    const t = encodeURIComponent(document.title);
    window.open(make(u, t), "_blank", "noopener,noreferrer,width=640,height=520");
  };

  const more = async () => {
    const data = { title: document.title, url: window.location.href };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(data.url);
      flash("Link copied");
    } catch { /* share sheet dismissed */ }
  };

  return (
    <div className={className} role="group" aria-label="Share this article">
      {NETS.map(([g, l, make]) => (
        // The icon letter is decorative; the readable name is the hidden text, so no aria-label mismatch.
        <button key={l} type="button" onClick={() => open(make)}>
          <span aria-hidden="true">{g}</span>
          <span className="sr-only">Share on {l}</span>
        </button>
      ))}
      <button type="button" onClick={more}>
        <span aria-hidden="true">+</span>
        <span className="sr-only">More sharing options</span>
      </button>
      <span className="share-msg" role="status">{msg}</span>
    </div>
  );
}
