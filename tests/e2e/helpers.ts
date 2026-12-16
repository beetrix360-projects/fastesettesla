import { Page, expect } from '@playwright/test'

export const VIEWPORTS = {
  phone: { width: 375, height: 812 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1280, height: 800 },
}

/** Finds a real article and category link from the home page so no slug has to be hard-coded. */
export async function discover(page: Page) {
  await page.goto('/')
  const post = await page.locator('a[href^="/post/"]').first().getAttribute('href')
  const category = await page.locator('a[href^="/category/"]').first().getAttribute('href')
  expect(post, 'home page has no /post/ link').toBeTruthy()
  expect(category, 'home page has no /category/ link').toBeTruthy()
  return { post: post!, category: category! }
}

export async function pagesToCheck(page: Page) {
  const { post, category } = await discover(page)
  return [
    { name: 'home', path: '/' },
    { name: 'article', path: post },
    { name: 'category', path: category },
  ]
}

/** Collects console errors and failed/404 image requests while the callback runs. */
export async function watch(page: Page, fn: () => Promise<void>) {
  const problems: string[] = []
  page.on('console', (m) => {
    if (m.type() !== 'error') return
    if (/status of 429/.test(m.text())) return // rate limiter reacting to fast test traffic, not a site bug
    problems.push('console: ' + m.text())
  })
  page.on('pageerror', (e) => problems.push('exception: ' + e.message))
  page.on('response', (r) => {
    if (r.status() >= 400 && r.request().resourceType() === 'image') problems.push(`image ${r.status()}: ${r.url()}`)
  })
  await fn()
  return problems
}

export async function login(page: Page, email: string, password: string, _path?: string) {
  // API login: sets the session cookie without the admin UI's redirect racing the next goto
  const res = await page.request.post('/api/users/login', { data: { email, password } })
  expect(res.status(), 'login failed for ' + email).toBe(200)
}
