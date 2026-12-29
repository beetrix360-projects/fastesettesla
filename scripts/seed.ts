// npm run seed  ->  creates an admin user and one sample post (skips anything that already exists)
import { getPayload } from 'payload'
import config from '../payload.config'
import { ensureCategories } from '../lib/seed-categories'
import { isConfigured } from '../lib/ads'

const text = (t: string, format = 0) => ({ type: 'text', version: 1, text: t, format, detail: 0, mode: 'normal', style: '' })
const para = (...kids: object[]) => ({ type: 'paragraph', version: 1, direction: 'ltr', format: '', indent: 0, children: kids })
const head = (tag: string, t: string) => ({ type: 'heading', tag, version: 1, direction: 'ltr', format: '', indent: 0, children: [text(t)] })
const li = (i: number, t: string) => ({ type: 'listitem', value: i, version: 1, direction: 'ltr', format: '', indent: 0, children: [text(t)] })
const list = (items: string[]) => ({ type: 'list', listType: 'bullet', tag: 'ul', start: 1, version: 1, direction: 'ltr', format: '', indent: 0, children: items.map((t, i) => li(i + 1, t)) })
const root = (...children: { type: string; version: number }[]) => ({
  root: { type: 'root', version: 1, direction: 'ltr' as const, format: '' as const, indent: 0, children },
})

const email = process.env.SEED_EMAIL
const password = process.env.SEED_PASSWORD
if (!email || !password) {
  console.error('Set SEED_EMAIL and SEED_PASSWORD before running the seed.')
  process.exit(1)
}

const payload = await getPayload({ config })

const users = await payload.find({ collection: 'users', where: { email: { equals: email } }, limit: 1 })
if (!users.docs.length) {
  // FIX: the first user must be an admin, otherwise a fresh install has nobody who can manage users, ads, categories or settings
  await payload.create({ collection: 'users', data: { email, password, roles: ['admin'] } })
  console.log(`Created admin user ${email} / ${password}  (change this password!)`)
}

// the categories of lib/categories.ts, saved in the database (skips ones that exist)
const madeCats = await ensureCategories(payload as any)
if (madeCats) console.log(`Created ${madeCats} categories`)

const slug = 'welcome-from-the-cms'
const existing = await payload.find({ collection: 'posts', where: { slug: { equals: slug } }, limit: 1, draft: true })
if (!existing.docs.length) {
  await payload.create({
    collection: 'posts',
    draft: false,
    data: {
      title: 'Welcome from the CMS: this story lives in the database',
      slug,
      category: 'Breaking News',
      author: 'Paul Smith',
      excerpt: 'This post was written in the Payload admin, saved to the database and rendered by the Next.js frontend.',
      content: root(
        para(text('This story was created in the CMS admin panel and is stored in the database, not in a code file.')),
        head('h2', 'How it works'),
        para(text('Publish a post at '), text('/admin', 1), text(' and it appears on the homepage straight away.')),
        list(['Write in the admin panel', 'Saved to the database', 'Shown on the site']),
      ),
      tags: [{ tag: 'CMS' }, { tag: 'News' }],
      _status: 'published',
      publishedAt: new Date().toISOString(),
    },
  })
  console.log('Created sample post: /post/' + slug)
}

// default ad positions (slotId must match <AdSlot id="..."> on the site).
// The new positions start with a sample ad so you can see them; replace or remove it in Dashboard -> Ads Manager.
const BRANDS = [
  { title: 'Charge at home in 3 hours', excerpt: 'Voltra smart wall charger with free installation. Plug in tonight, drive away fully charged.', sponsorName: 'Voltra' },
  { title: 'EV insurance from $29 a month', excerpt: 'Nova Cover includes battery protection and roadside help. Get a quote in two minutes.', sponsorName: 'Nova Cover' },
  { title: 'Tyres built for EV torque', excerpt: 'Apex Tyres are quieter and last longer on heavy electric cars. Free fitting at 400 centres.', sponsorName: 'Apex Tyres' },
  { title: 'Never run out of range', excerpt: 'Gridline has over 10,000 fast chargers. See live availability along your route.', sponsorName: 'Gridline' },
]
const nat = (_label: string, k: number) => ({ ...BRANDS[k - 1], image: `/images/ads/demo-native-${k}.png`, sponsorLabel: 'Sponsored' })
const ads: Record<string, any>[] = [
  { slotId: 'top-leaderboard', name: 'Top Leaderboard Ad (ATF — Desktop 728×90 / Tablet 468×60 / Mobile 320×50)', description: 'Above the fold, highest visibility', page: 'homepage', sizes: { desktop: '728x90', tablet: '468x60', mobile: '320x50' }, format: 'banner', mediaUrl: '/images/ads/demo-728x90.png' },
  { slotId: 'sticky-footer', name: 'Sticky Footer Ad (Desktop 970×90 / Tablet 468×60 / Mobile 320×50)', description: 'Persistent at bottom of page', page: 'homepage', sizes: { desktop: '970x90', tablet: '468x60', mobile: '320x50' }, showClose: true, format: 'banner', mediaUrl: '/images/ads/demo-970x90.png' },
  { slotId: 'category-in-feed', name: 'In-Feed Ad (Native Responsive (Matches Card Style)) — Repeating', description: 'Repeats every 8 posts', page: 'category', format: 'native', native: nat('Category', 3), clickUrl: '/' },
  { slotId: 'article-sidebar-box', name: 'Article Sidebar Box (571×483)', description: 'Box in the article page sidebar', page: 'article' },
  { slotId: 'left-skyscraper', name: 'Left Skyscraper (Desktop 364×1079)', description: 'Left page margin, follows the first section while scrolling', page: 'homepage', format: 'banner', mediaUrl: '/images/ads/demo-364x1079.png' },
  { slotId: 'between-review-racing', name: 'Wide Leaderboard (between Review and Racing)', description: 'Full-width banner inside the content column', page: 'homepage', format: 'banner', mediaUrl: '/images/ads/demo-728x90-c.png' },
  { slotId: 'sidebar-box', name: 'Sidebar Box (571×483)', description: 'Sidebar box next to the news feed', page: 'homepage', format: 'banner', mediaUrl: '/images/ads/demo-571x483.png' },
  { slotId: 'category-sidebar-box', name: 'Category Sidebar Box (571×483)', description: 'Box in the category page sidebar', page: 'category', format: 'banner', mediaUrl: '/images/ads/demo-571x483.png' },
  { slotId: 'category-top-leaderboard', name: 'Top Leaderboard (ATF — Desktop 728×90 / Tablet 468×60 / Mobile 320×50)', description: 'Above the fold', page: 'category', sizes: { desktop: '728x90', tablet: '468x60', mobile: '320x50' }, format: 'banner', mediaUrl: '/images/ads/demo-728x90-c.png' },
  { slotId: 'category-sticky-footer', name: 'Sticky Footer Ad (Desktop 970×90 / Tablet 468×60 / Mobile 320×50)', description: 'Persistent at bottom', page: 'category', sizes: { desktop: '970x90', tablet: '468x60', mobile: '320x50' }, showClose: true, format: 'banner', mediaUrl: '/images/ads/demo-970x90.png' },
  { slotId: 'article-top-leaderboard', name: 'Article Top Leaderboard (Desktop 728×90 / Tablet 468×60 / Mobile 320×50)', description: 'Above the story, under the breadcrumb', page: 'article', sizes: { desktop: '728x90', tablet: '468x60', mobile: '320x50' }, format: 'banner', mediaUrl: '/images/ads/demo-728x90-b.png' },
  { slotId: 'article-in-content', name: 'In-Article Banner (after the 2nd paragraph)', description: 'Inside the story text, after the 2nd paragraph', page: 'article', sizes: { desktop: '728x90', tablet: '468x60', mobile: '320x50' }, format: 'banner', mediaUrl: '/images/ads/demo-728x90-c.png' },
  { slotId: 'article-after-content', name: 'End-of-Article Banner', description: 'After the last paragraph, before the tags', page: 'article', sizes: { desktop: '728x90', tablet: '468x60', mobile: '320x50' }, format: 'banner', mediaUrl: '/images/ads/demo-728x90.png' },
  { slotId: 'article-sticky-footer', name: 'Sticky Footer Ad (Desktop 970×90 / Tablet 468×60 / Mobile 320×50)', description: 'Persistent at bottom of the story page', page: 'article', sizes: { desktop: '970x90', tablet: '468x60', mobile: '320x50' }, showClose: true, format: 'banner', mediaUrl: '/images/ads/demo-970x90.png' },
  { slotId: 'home-native-1', name: 'In-Feed Native 1 (Native Responsive (Matches Card Style))', description: 'Featured Insights (Section A)', page: 'homepage', format: 'native', native: nat('Featured', 1), clickUrl: '/' },
  { slotId: 'home-native-2', name: 'In-Feed Native 2 (Native Responsive (Matches Card Style))', description: 'Latest Articles (Section C)', page: 'homepage', format: 'native', native: nat('Latest', 2), clickUrl: '/' },
  { slotId: 'home-native-3', name: 'In-Feed Native 3 (Native Responsive (Editor\'s Picks Carousel))', description: 'Editor\'s Picks Carousel (Section B)', page: 'homepage', format: 'native', native: nat('Editor\'s pick', 3), clickUrl: '/' },
  { slotId: 'home-native-4', name: 'In-Feed Native 4 (Native Responsive (Expert Reviews))', description: 'Expert Reviews (Section G)', page: 'homepage', format: 'native', native: nat('Review', 4), clickUrl: '/' },
  { slotId: 'home-native-5', name: 'In-Feed Native 5 (Native Responsive (Explore Topics))', description: 'Explore Topics (Section H)', page: 'homepage', format: 'native', native: nat('Explore', 1), clickUrl: '/' },
  { slotId: 'home-native-x', name: 'In-Feed Native X (Native Responsive (Matches Card Style)) — Repeating', description: 'Design Deep Dive (Section E)', page: 'homepage', format: 'native', native: nat('Deep dive', 2), clickUrl: '/' },
  { slotId: 'sidebar-sticky', name: 'Sidebar Sticky (Desktop 300×600 / Tablet/Mobile 300×250)', description: 'Homepage sidebar, follows scroll', page: 'homepage', sizes: { desktop: '300x600', tablet: '300x250', mobile: '300x250' }, format: 'banner', mediaUrl: '/images/ads/demo-300x600.png' },
  { slotId: 'section-g-overlay', name: 'Section G Image Overlay (Desktop 380×480 / Tablet 320×400 / Mobile 300×380)', description: 'Animated overlay on Expert Reviews image (synced with sidebar)', page: 'homepage', sizes: { desktop: '380x480', tablet: '320x400', mobile: '300x380' }, showClose: true, format: 'banner', mediaUrl: '/images/ads/demo-380x480.png' },
  { slotId: 'between-sections-banner', name: 'Between Sections Banner (Desktop 728×90 / Tablet 468×60 / Mobile 320×50)', description: 'Banner ad between Section A and Section B', page: 'homepage', sizes: { desktop: '728x90', tablet: '468x60', mobile: '320x50' }, format: 'banner', mediaUrl: '/images/ads/demo-728x90-b.png' },
]
// sample pictures from the first version were small and looked blurry; swap them for the sharp ones, but only if an editor has not replaced them
const isOld = (u?: string | null) => !u || u.startsWith('/images/ads/sample-') || u.startsWith('/images/ad-magwp') || u.startsWith('/images/ad-mag2car')
for (const a of ads) {
  const found = await (payload as any).find({ collection: 'ads', where: { slotId: { equals: a.slotId } }, limit: 1 })
  if (!found.docs.length) { await (payload as any).create({ collection: 'ads', data: { format: 'html', enabled: true, ...a } }); console.log('Created ad position', a.slotId); continue }
  const doc = found.docs[0]
  const patch: Record<string, any> = {}
  // names and descriptions follow the Montelo wording
  if (a.name && doc.name !== a.name) patch.name = a.name
  if (a.description && doc.description !== a.description) patch.description = a.description
  if (a.mediaUrl && isOld(doc.mediaUrl)) patch.mediaUrl = a.mediaUrl
  // positions created earlier kept the default "html" format with no code, so they showed as Not Configured: give them the sample's format
  if (a.format && doc.format !== a.format && !isConfigured(doc)) patch.format = a.format
  if (a.native && isOld(doc.native?.image)) patch.native = a.native
  if (Object.keys(patch).length) { await (payload as any).update({ collection: 'ads', id: doc.id, data: patch }); console.log('Made-up sample ad for', a.slotId) }
}
await (payload as any).updateGlobal({ slug: 'site-settings', data: { siteTitle: 'Fastest Tesla', enableAds: true } }).catch(() => {})
process.exit(0)
