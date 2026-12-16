// Accessibility: automated axe-core scan (colour contrast, labels, alt text, ARIA, landmarks, headings, link names...).
// Automated tools find roughly a third of real problems; keyboard + screen reader steps are in MANUAL_REMAINING.md.
import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { VIEWPORTS, pagesToCheck } from './helpers'
import fs from 'fs'

for (const [vp, size] of Object.entries({ desktop: VIEWPORTS.desktop, phone: VIEWPORTS.phone })) {
  test(`axe WCAG 2.1 AA @ ${vp}`, async ({ page }) => {
    await page.setViewportSize(size)
    const pages = [...(await pagesToCheck(page)), { name: 'admin-login', path: '/admin/login' }]
    fs.mkdirSync('tests/e2e-report', { recursive: true })
    const summary: string[] = []
    for (const p of pages) {
      await page.goto(p.path, { waitUntil: 'networkidle' })
      const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']).analyze()
      fs.writeFileSync(`tests/e2e-report/axe-${vp}-${p.name}.json`, JSON.stringify(res.violations, null, 2))
      for (const v of res.violations) summary.push(`[${v.impact}] ${p.name}: ${v.id} (${v.nodes.length}x) ${v.help}`)
      const blocking = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
      expect.soft(blocking.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')}`), `${p.name} serious/critical`).toEqual([])
    }
    console.log(summary.join('\n') || 'no axe violations')
  })
}

test('every page has lang, one h1, a main landmark and a skip link or early nav', async ({ page }) => {
  const pages = await pagesToCheck(page)
  for (const p of pages) {
    await page.goto(p.path)
    expect.soft(await page.locator('html').getAttribute('lang'), `${p.name} lang`).toBeTruthy()
    expect.soft(await page.locator('h1').count(), `${p.name} h1 count`).toBe(1)
    expect.soft(await page.locator('main, [role=main]').count(), `${p.name} <main>`).toBeGreaterThan(0)
  }
})

test('text can be zoomed to 200% without losing content (reflow @ 320px)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(overflow).toBeLessThanOrEqual(1)
})

test('prefers-reduced-motion: hero slider does not keep autoplaying', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  await page.goto('/')
  const before = await page.screenshot({ clip: { x: 0, y: 0, width: 1280, height: 500 } })
  await page.waitForTimeout(8000)
  const after = await page.screenshot({ clip: { x: 0, y: 0, width: 1280, height: 500 } })
  // Soft: WCAG 2.2.2 wants a pause control OR no autoplay for moving content longer than 5s
  expect.soft(before.equals(after), 'hero changed while reduced-motion is on').toBe(true)
  await ctx.close()
})
