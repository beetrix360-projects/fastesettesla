"use client";
import { useEffect, useState } from "react";

// True when the visitor's system asks for less motion. Sliders must not autoplay then (WCAG 2.2.2 / 2.3.3).
export function usePrefersReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const f = () => setReduce(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return reduce;
}

// Endless forward-sliding index. `i` can reach `n` (a trailing copy of slide 0), then jumps back to 0 without animating.
export function useLoop(n: number, ms: number) {
  const [i, setI] = useState(0);
  const [anim, setAnim] = useState(true);
  const a = i % n;
  const reduce = usePrefersReducedMotion();

  useEffect(() => {
    if (reduce) return; // no autoplay; dots and buttons still work
    const t = setInterval(() => setI((v) => v + 1), ms);
    return () => clearInterval(t);
  }, [a, ms, reduce]);

  useEffect(() => {
    if (i < n) return;
    const t = setTimeout(() => { setAnim(false); setI(0); }, 750);
    return () => clearTimeout(t);
  }, [i, n]);

  useEffect(() => {
    if (anim) return;
    const r = requestAnimationFrame(() => requestAnimationFrame(() => setAnim(true)));
    return () => cancelAnimationFrame(r);
  }, [anim]);

  return { i, a, anim, go: setI };
}
