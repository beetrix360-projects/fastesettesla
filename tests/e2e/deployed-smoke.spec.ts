// READ-ONLY checks for the DEPLOYED site (Vercel). Creates/changes nothing.
//   BASE_URL=https://your-site.vercel.app npx playwright test deployed-smoke
// Optional: DEPLOY_ADMIN_EMAIL / DEPLOY_ADMIN_PASSWORD -> one real login to verify the Secure cookie flags.
import { test, expect, request } from '@playwright/test'

const SITE = process.env.BASE_URL || ''
test.skip(!/^https:\/\//.test(SITE), 'set BASE_URL to the https:// URL of the deployed site')

test('http redirects to https', async () => {
  const ctx = await request.newContext({ maxRedirects: 0 })
  const r = await ctx.get(SITE.replace('https://', 'http://'))
  expect([301, 302, 307, 308]).toContain(r.status())
  expect(r.headers()['location']).toMatch(/^https:/)
})

test('security headers', async () => {
  const ctx = await request.newContext()
  const h = (await ctx.get(SITE + '/')).headers()
  expect.soft(h['content-security-policy'], 'CSP missing (known open item)').toBeTruthy()
  expect.soft(h['strict-transport-security'], 'HSTS missing').toBeTruthy()
  expect.soft(h['x-content-type-options']).toBe('nosniff')
  expect.soft(h['x-frame-options'] || h['content-security-policy']?.includes('frame-ancestors'), 'clickjacking protection').toBeTruthy()
  expect.soft(h['referrer-policy']).toBeTruthy()
  expect.soft(h['x-powered-by'], 'X-Powered-By still sent').toBeUndefined()
})

test('URLs in HTML, canonical, sitemap and robots use the live host, not localhost', async ({ page }) => {
  await page.goto('/')
  const post = await page.locator('a[href^="/post/"]').first().getAttribute('href')
  for (const p of ['/', post!]) {
    await page.goto(p)
    const canon = await page.locator('link[rel=canonical]').getAttribute('href')
    const og = await page.locator('meta[property="og:image"]').getAttribute('content')
    const ogUrl = await page.locator('meta[property="og:url"]').getAttribute('content')
    for (const [n, v] of Object.entries({ canon, og, ogUrl })) {
      if (!v) { expect.soft(v, `${p}: ${n} missing`).toBeTruthy(); continue }
      expect.soft(v, `${p}: ${n}=${v} (NEXT_PUBLIC_SITE_URL wrong?)`).not.toMatch(/localhost|127\.0\.0\.1/)
      expect.soft(v).toMatch(/^https:\/\//)
    }
  }
  const ctx = await request.newContext()
  const sm = await (await ctx.get(SITE + '/sitemap.xml')).text()
  const rb = await (await ctx.get(SITE + '/robots.txt')).text()
  expect.soft(sm).not.toMatch(/localhost|127\.0\.0\.1/)
  expect.soft(rb).not.toMatch(/localhost|127\.0\.0\.1/)
  expect.soft(rb, 'robots.txt blocks everything (Vercel preview?)').not.toMatch(/Disallow:\s*\/\s*$/m)
})

test('seed password does not work in production', async () => {
  const ctx = await request.newContext()
  const r = await ctx.post(SITE + '/api/users/login', { data: { email: 'admin@example.com', password: 'change-me-123' } })
  expect(r.status(), 'DEFAULT SEED LOGIN WORKS ON PRODUCTION').toBeGreaterThanOrEqual(400)
})

test('login cookie is Secure + HttpOnly + SameSite (needs real credentials)', async () => {
  test.skip(!process.env.DEPLOY_ADMIN_EMAIL, 'set DEPLOY_ADMIN_EMAIL / DEPLOY_ADMIN_PASSWORD')
  const ctx = await request.newContext()
  const r = await ctx.post(SITE + '/api/users/login', { data: { email: process.env.DEPLOY_ADMIN_EMAIL, password: process.env.DEPLOY_ADMIN_PASSWORD } })
  expect(r.status()).toBe(200)
  const cookie = r.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie').map((h) => h.value).find((v) => /payload-token/.test(v)) || ''
  expect(cookie).toMatch(/Secure/i)
  expect(cookie).toMatch(/HttpOnly/i)
  expect(cookie).toMatch(/SameSite=(Lax|Strict)/i)
  await ctx.post(SITE + '/api/users/logout')
})

test('uploaded images survive: every image on home + one article returns 200 (Vercel disk is ephemeral)', async ({ page }) => {
  const bad: string[] = []
  page.on('response', (r) => r.request().resourceType() === 'image' && r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`))
  await page.goto('/', { waitUntil: 'networkidle' })
  await page.goto((await page.locator('a[href^="/post/"]').first().getAttribute('href'))!, { waitUntil: 'networkidle' })
  expect(bad).toEqual([])
})

test('drafts, API and admin exposure', async () => {
  const ctx = await request.newContext()
  const posts = await (await ctx.get(SITE + '/api/posts?limit=100')).json().catch(() => ({ docs: [] }))
  expect((posts.docs || []).filter((d: any) => d._status === 'draft')).toEqual([])
  const users = await ctx.get(SITE + '/api/users')
  expect([401, 403]).toContain(users.status())
  expect((await ctx.get(SITE + '/api/graphql-playground')).status(), 'GraphQL playground public').toBeGreaterThanOrEqual(400)
  expect((await ctx.get(SITE + '/admin')).status()).toBeLessThan(500)
  expect((await ctx.get(SITE + '/does-not-exist-' + Date.now())).status()).toBe(404)
})

test('cold-start / TTFB on Vercel (advisory)', async () => {
  const ctx = await request.newContext()
  const times: number[] = []
  for (const p of ['/', '/', '/']) { const t = Date.now(); await ctx.get(SITE + p); times.push(Date.now() - t) }
  test.info().annotations.push({ type: 'ttfb-ms', description: times.join(', ') })
  expect.soft(Math.min(...times), 'best of 3 home loads').toBeLessThan(1500)
})
