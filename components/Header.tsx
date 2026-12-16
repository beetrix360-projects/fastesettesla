"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Parent } from "@/lib/categories";

type Item = { label: string; href?: string; items?: string[][] };
// Main menu = the 6 main categories; each dropdown lists "All <category>" and its child categories (see lib/categories.ts)
const navOf = (tree: Parent[]): Item[] => tree.map((p) => ({
  label: p.short,
  items: [[`All ${p.short}`, `/category/${p.slug}`], ...p.children.map((c) => [c.name, `/category/${c.slug}`])],
}));

const SearchIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" />
  </svg>
);
const UserIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z" />
  </svg>
);

export default function Header({ tree }: { tree: Parent[] }) {
  const nav = navOf(tree);
  const [open, setOpen] = useState(false);
  const [login, setLogin] = useState(false);
  const [search, setSearch] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [hide, setHide] = useState(false);
  const [shut, setShut] = useState(false); // dropdowns stay closed after a click, until the mouse leaves the menu

  // Template behaviour: header slides away while scrolling down, comes back as soon as you scroll up
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setStuck(y > 80);
      if (y < 120) setHide(false);
      else if (y > last + 4) setHide(true);
      else if (y < last - 4) setHide(false);
      last = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <header className={`hdr${stuck ? " stuck" : ""}${hide && !open && !search ? " hide" : ""}`}>
        <div className="hdr-in">
          <Link href="/" className="logo"><span>Fastest</span>Tesla</Link>
          <nav aria-label="Main" className={`nav${open ? " open" : ""}${shut ? " shut" : ""}`} onMouseLeave={() => setShut(false)}>
            {nav.map((n) =>
              n.items ? (
                <div className="dd" key={n.label}>
                  <span tabIndex={0}>{n.label}</span>
                  <ul>{n.items.map(([l, h]) => <li key={l}><Link href={h} onClick={() => { setShut(true); setOpen(false); (document.activeElement as HTMLElement | null)?.blur(); }}>{l}</Link></li>)}</ul>
                </div>
              ) : (
                <Link key={n.label} href={n.href!} onClick={() => { setShut(true); setOpen(false); }}>{n.label}</Link>
              )
            )}
          </nav>
          <div className="tools">
            <button className="ico" onClick={() => setSearch(!search)} aria-label="Search"><SearchIcon /></button>
            <button className="lg" onClick={() => setLogin(true)}><UserIcon /> Login</button>
          </div>
          <button className="burger" onClick={() => setOpen(!open)} aria-label="Toggle menu" aria-expanded={open}>☰</button>
        </div>
        {search && (
          <div className="sbar"><input autoFocus type="search" placeholder="Search stories" aria-label="Search stories" /></div>
        )}
      </header>
      {login && (
        <div className="modal" onClick={() => setLogin(false)}>
          <div className="box" role="dialog" aria-modal="true" aria-label="Log in" onClick={(e) => e.stopPropagation()}>
            <h3>Log in</h3>
            <label>Email or username<input type="text" /></label>
            <label>Password<input type="password" /></label>
            <button className="btn" onClick={() => setLogin(false)}>Log in</button>
          </div>
        </div>
      )}
    </>
  );
}
