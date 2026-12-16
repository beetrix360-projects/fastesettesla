// MANUAL_TESTS D: dashboard screens for each role in a real browser. LOCAL THROWAWAY DB ONLY.
// Needs one user per role (create them in /dashboard/users or run the API tests first). Env:
//   ADMIN_EMAIL/ADMIN_PASSWORD  EDITOR_EMAIL/EDITOR_PASSWORD  AUTHOR_EMAIL/AUTHOR_PASSWORD
import { test, expect } from '@playwright/test'
import { login } from './helpers'

if (!/127\.0\.0\.1|localhost/.test(process.env.BASE_URL || 'http://127.0.0.1:3100') && process.env.ALLOW_REMOTE !== '1') {
  throw new Error('dashboard-roles clicks buttons and changes data: run it against a local throwaway instance only.')
}

const ROLES = ['ADMIN', 'EDITOR', 'AUTHOR'] as const
const ADMIN_ONLY = ['/dashboard/users', '/dashboard/permissions', '/dashboard/settings', '/dashboard/ads']
const DENIED = /not allowed|forbidden|denied|unauthori[sz]ed|permission|sign in|log ?in/i

for (const role of ROLES) {
  const email = process.env[`${role}_EMAIL`], pw = process.env[`${role}_PASSWORD`]
  test.describe(role, () => {
    test.skip(!email || !pw, `set ${role}_EMAIL and ${role}_PASSWORD`)

    test('can log in and every sidebar item opens without error', async ({ page }) => {
      await login(page, email!, pw!, '/admin/login')
      await page.goto('/dashboard')
      const links = await page.$$eval('nav a[href^="/dashboard"]', (a) => [...new Set(a.map((x) => (x as HTMLAnchorElement).getAttribute('href')!))])
      expect(links.length).toBeGreaterThan(2)
      for (const href of links) {
        const errors: string[] = []
        page.on('pageerror', (e) => errors.push(e.message))
        const r = await page.goto(href, { waitUntil: 'networkidle' })
        expect.soft(r?.status(), href).toBeLessThan(400)
        expect.soft(errors, `${href} JS errors`).toEqual([])
        await page.screenshot({ path: `tests/e2e-shots/dash-${role.toLowerCase()}-${href.replace(/\W+/g, '_')}.png` })
      }
    })

    if (role === 'AUTHOR') {
      test('admin-only URLs are blocked when typed directly (and hidden in the menu)', async ({ page }) => {
        await login(page, email!, pw!, '/admin/login')
        for (const url of ADMIN_ONLY) {
          const r = await page.goto(url, { waitUntil: 'networkidle' })
          const body = (await page.locator('body').innerText()).slice(0, 2000)
          const blocked = new URL(page.url()).pathname !== url
          expect.soft(blocked, `${role} could open ${url}`).toBe(true)
        }
        await page.goto('/dashboard')
        for (const url of ADMIN_ONLY) expect.soft(await page.locator(`nav a[href="${url}"]`).count(), `${url} visible in menu`).toBe(0)
      })
    }

    test('save buttons disable while saving (double-click safety) on Settings/Categories', async ({ page }) => {
      test.skip(role === 'AUTHOR', 'author has no settings page')
      await login(page, email!, pw!, '/admin/login')
      await page.goto('/dashboard/settings')
      const save = page.getByRole('button', { name: /^save/i }).first()
      if (!(await save.count())) test.skip(true, 'no Save button found')
      let posts = 0
      page.on('request', (r) => ['POST', 'PATCH', 'PUT'].includes(r.method()) && r.url().includes('/api/') && posts++)
      await save.dblclick()
      await page.waitForTimeout(1500)
      expect(posts, 'double-click sent more than one write').toBeLessThanOrEqual(1)
    })
  })
}

test('session expiry: logging out in tab B sends tab A to login, not a silent failure', async ({ browser }) => {
  test.skip(!process.env.ADMIN_EMAIL, 'needs ADMIN_EMAIL')
  const ctx = await browser.newContext()
  const a = await ctx.newPage(), b = await ctx.newPage()
  await login(a, process.env.ADMIN_EMAIL!, process.env.ADMIN_PASSWORD!, '/admin/login')
  await a.goto('/dashboard/posts')
  await b.request.post('/api/users/logout')
  await a.reload()
  await a.waitForLoadState('networkidle')
  expect(/login/.test(a.url()) || /sign in|log ?in/i.test(await a.locator('body').innerText())).toBe(true)
  await ctx.close()
})
