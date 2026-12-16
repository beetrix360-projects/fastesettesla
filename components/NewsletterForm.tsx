"use client";
import { useState } from "react";

// Email field with validation. On submit it posts to /api/newsletter, which saves the address in the CMS
// (Admin -> Subscribers). Nothing is sent to an email provider yet.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function NewsletterForm({ className = "nlf", button = "Subscribe", source = "site" }: { className?: string; button?: string; source?: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "bad" | "busy" | "err" | "ok">("idle");

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (state === "busy") return;
    if (!EMAIL_RE.test(email.trim())) return setState("bad");
    // hidden honeypot field: people never see it, simple bots fill it in
    const website = (new FormData(e.currentTarget).get("website") as string) || "";
    setState("busy");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), source, website }),
      });
      setState(res.ok ? "ok" : res.status === 400 ? "bad" : "err");
    } catch {
      setState("err");
    }
  };

  if (state === "ok") return <p className={`${className} nf-ok`} role="status">Thanks! You are subscribed.</p>;
  return (
    <form className={className} onSubmit={onSubmit} noValidate>
      <input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setState("idle"); }}
        placeholder="you@example.com" aria-label="Email address" aria-invalid={state === "bad"} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true"
        style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }} />
      <button type="submit" className="btn" disabled={state === "busy"}>{state === "busy" ? "..." : button}</button>
      {state === "bad" && <span className="nf-err" role="alert">Please enter a valid email address.</span>}
      {state === "err" && <span className="nf-err" role="alert">Something went wrong. Please try again in a moment.</span>}
    </form>
  );
}
