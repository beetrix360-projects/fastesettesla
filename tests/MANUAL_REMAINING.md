# What no script can do: do these by hand, once, and write the result next to each line

## 1. Editor in /admin (Lexical) — 15 min, local throwaway DB
Create ONE post with all of this, in this order, then Publish and open it on the site:
- [ ] H2, paragraph, H3, bullet list (3 items), numbered list (3 items), quote, bold, italic, link to `/category/model-y`, external link
- [ ] Upload an image inline (jpg), then a png, then a webp; alt text enforced?
- [ ] Paste text copied from Word/Google Docs (stray styles? Check the article page)
- [ ] Paste a YouTube URL / `<script>alert(1)</script>` as text: must show as text, never run
- [ ] Undo/redo (Ctrl+Z / Ctrl+Y) and autosave: reload mid-edit, is the draft kept?
- [ ] Article page shows blocks in the SAME order, no missing image, no empty paragraphs
- [ ] Save Draft is invisible on the site; Publish visible immediately; scheduled date tomorrow is NOT visible
- [ ] Versions tab: restore the older version, site shows it
- [ ] Two browsers editing the same post: second save shows a clear message, not silent overwrite

## 2. Screen reader — 20 min (NVDA on Windows free / VoiceOver on Mac: Cmd+F5 / TalkBack on phone)
On home, one article, one category:
- [ ] Landmarks list (VO: rotor; NVDA: D key) shows banner, nav, main, footer
- [ ] Headings list (H key) is a sensible outline, one h1
- [ ] Every image is announced with meaningful alt (or skipped if decorative); hero slider tells you slide X of Y
- [ ] Ad: announced as "Advertisement", close button has a name, nothing reads as "link link link"
- [ ] Newsletter form: error message is announced, field has a label
- [ ] Mobile menu button announces expanded / collapsed

## 3. Real devices (DevTools emulation is not enough for these) — 10 min
- [ ] A real iPhone (Safari) and a real Android (Chrome): home, article, sticky ad, menu, form (iOS zooms in on inputs < 16px)
- [ ] Rotate to landscape; pinch-zoom works (viewport must not disable it)
- [ ] Slow network: DevTools > Network > "Slow 4G" + CPU 4x slowdown, Lighthouse Mobile on production build. Record: Perf / A11y / Best Practices / SEO

## 4. Deployed on Vercel — after `deployed-smoke` is green
- [ ] Env vars set in Vercel (Production scope): `PAYLOAD_SECRET` (long random), `DATABASE_URI`, `NEXT_PUBLIC_SITE_URL` (the real domain, no trailing slash). Redeploy after changing (NEXT_PUBLIC_* is baked in at build time)
- [ ] Atlas Network Access: Vercel has no fixed IPs, so Atlas needs 0.0.0.0/0 or Vercel's static-IP add-on / PrivateLink; the DB user must be least-privilege, strong password
- [ ] Media: Vercel's disk is read-only/ephemeral. Upload an image in production /admin, wait 10 min, redeploy, reload article. If it vanishes you need Vercel Blob or S3 storage
- [ ] Log in at /admin on the https URL, make a draft, publish, see it on the home page, delete it
- [ ] Vercel > Logs: no errors during your click-through; function region is near your MongoDB region (same continent!)
- [ ] Share a real article link in WhatsApp / LinkedIn / X: card with title + image
- [ ] Google Search Console: add property, submit /sitemap.xml, URL Inspection on one article
- [ ] Custom domain: www and non-www both work, one redirects to the other
- [ ] Forgot-password email: works or is hidden (needs email adapter)
- [ ] Change the seed password and confirm `deployed-smoke` "seed password" test passes

## 5. Fix list from the report you pasted (not tests, but they decide the result of the above)
Priority: author-editable `views` · author publish/feature without editor · user list readable by authors · CSP · CSRF origin list (`csrf: [...]` in buildConfig) · `poweredByHeader: false` in next.config
