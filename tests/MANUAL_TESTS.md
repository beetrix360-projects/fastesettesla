# Manual UI checklist (browser)
Tick each box. Test on desktop (≥1200px), tablet (768px) and phone (375px) using dev-tools device mode. Use a test database.

## A. Public site
- [ ] Home loads; hero slider autoplays, arrows/dots work, pauses on hover (if designed to)
- [ ] Header menu: every main category opens `/category/<slug>`; child dropdowns work; mobile menu opens/closes
- [ ] "Latest News" tabs switch content; Feed "load more"/pagination works; Popular slider works
- [ ] Newsletter form: invalid email shows error, valid email shows thank-you (no real subscription yet)
- [ ] Back-to-top button appears after scrolling and works
- [ ] Article page: hero, author, tags, prev/next, related, share bar, breadcrumbs all correct; no broken images
- [ ] A post with no hero image shows the fallback photo; a post whose media file is missing also falls back
- [ ] Category page: empty category shows "No stories…"; in-feed ad appears after the 3rd post
- [ ] Browser console: no red errors on /, /post/<slug>, /category/<slug>; Network: no 404 images
- [ ] Lighthouse: no layout shift from ads (reserve space), page usable with ads disabled

## B. Ads on the site
- [ ] Each of the 4 formats (HTML, banner, video, native) renders; label "Advertisement" shown/hidden per setting
- [ ] Close button hides the ad and (check Dashboard) the "closes" counter increases
- [ ] Sticky footer ad stays at the bottom on scroll and does not cover content/footer links on mobile
- [ ] Impression counted once when ≥50% visible; click on banner counted
- [ ] Per-device sizes (desktop/tablet/mobile) actually change at the breakpoints; padding/margin/border/shadow apply
- [ ] Turning ads off (global, per position, per article) removes them with no empty gap

## C. Payload admin (/admin)
- [ ] Log in/out; wrong password message; forgot-password flow (needs email config – note result)
- [ ] Create post: Save Draft vs Publish; drafts invisible on site; publish makes it visible immediately
- [ ] Rich-text editor: headings, lists, quote, bold, link, image upload – all render on the article page in the right order
- [ ] Category picker only offers existing categories; slug auto-fills; duplicate slug error is readable
- [ ] Post versions: restore an older version
- [ ] Upload image (jpg/png/webp); alt text required; huge/odd files give a clear error

## D. Dashboard (/dashboard) – repeat as Admin, Editor, Author
- [ ] Each menu item opens; items a role should not use are hidden **and** blocked if you type the URL (Author → /dashboard/users, /permissions, /settings, /ads)
- [ ] Dashboard totals (posts, drafts, published, views) match the Posts list
- [ ] Posts: search, sort, bulk delete (confirm dialog), delete as Author is refused with a message
- [ ] Categories: create main + child, rename (posts follow), delete blocked when it has posts/children, colour validation
- [ ] Media: upload, grid/list, delete; imported site pictures are hidden
- [ ] Ads Manager: Preview, Edit (format, code, sizes, spacing, appearance), Remove, enable/disable toggle; "Article Page" overrides per post; saved values appear on the live page after refresh
- [ ] Users: create/edit/delete as Admin; cannot delete or demote yourself/last admin (check!)
- [ ] Permissions page shows the right matrix and matches real behaviour
- [ ] Tokens: generate shows key once; revoke works; key authenticates `curl -H "Authorization: users API-Key <key>" /api/users/me`
- [ ] Settings: save, reload, values persist; light/dark theme toggle persists after reload
- [ ] Every save button shows success/error feedback and disables while saving (try double-click)

## E. Failure handling
- [ ] Stop MongoDB: site still renders (demo content) and dashboard shows an error rather than a blank page
- [ ] Open a deleted post URL → 404 page; open `/category/zzz` → 404
- [ ] Session expiry: after logout in another tab, dashboard actions redirect to login instead of failing silently

## F. Before go-live
- [ ] `PAYLOAD_SECRET` is long and random; seed password changed; `.env` not committed/shared; Atlas IP allow-list tightened
- [ ] HTTPS, security headers (CSP, X-Frame-Options, nosniff, Referrer-Policy) configured
- [ ] Backups of MongoDB and `media/` (uploads live on local disk – lost on redeploy unless persistent storage/S3 is used)


## Added: things only a browser can confirm
- [ ] Permissions page: untick every role for a test user and save. Expected: refused. (Today that user becomes a full admin.)
- [ ] Open an article that contains a link written as `[x](/\\evil.example)`: hover shows the real target; it must not leave the site.
- [ ] Share an article URL in WhatsApp/LinkedIn/X: a preview card with title + image should appear (needs Open Graph tags).
- [ ] Google Search Console -> URL Inspection on an article: canonical, title and description should be the article's own.
- [ ] Lighthouse (Chrome DevTools) on `/` and an article on a **production build**: record Performance, SEO, Accessibility; goal >= 90 each.
- [ ] Keyboard only: Tab through the header menu, slider and article; every control reachable, focus visible.
- [ ] Set a post's publish date to tomorrow in /admin and publish: it should NOT be visible yet.
