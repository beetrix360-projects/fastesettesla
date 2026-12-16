// MANUAL_TESTS A + B: layout on phone / tablet / desktop, console errors, broken images, no sideways scroll.
import { test, expect } from '@playwright/test'
import { VIEWPORTS, pagesToCheck, watch } from './helpers'

for (const [vp, size] of Object.entries(VIEWPORTS)) {
  test.describe(`layout @ ${vp} ${size.width}px`, () => {
    test.use({ viewport: size })

    test('home, article and category: no overflow, no console errors, no broken images', async ({ page }, info) => {
      const pages = await pagesToCheck(page)
      for (const p of pages) {
        const problems = await watch(page, async () => {
          await page.goto(p.path, { waitUntil: 'networkidle' })
        })
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        expect.soft(overflow, `${p.name}: page scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(1)
        expect.soft(problems, `${p.name}: ${problems.join(' | ')}`).toEqual([])
        // Images that finished loading but have no pixels = broken
        const broken = await page.$$eval('img', (imgs) => imgs.filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src))
        expect.soft(broken, `${p.name}: broken <img>`).toEqual([])
        await page.screenshot({ path: `tests/e2e-shots/${vp}-${p.name}-top.png` })
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
        await page.waitForTimeout(400)
        // Sticky footer ad must not hide footer links (look at this screenshot, MANUAL B)
        await page.screenshot({ path: `tests/e2e-shots/${vp}-${p.name}-bottom.png` })
        info.annotations.push({ type: 'shots', description: `tests/e2e-shots/${vp}-${p.name}-*.png` })
      }
    })

    test('footer links are not covered by a fixed element at the bottom of the page', async ({ page }) => {
      await page.goto('/', { waitUntil: 'networkidle' })
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      await page.waitForTimeout(400)
      const covered = await page.evaluate(() => {
        const out: string[] = []
        document.querySelectorAll('footer a').forEach((a) => {
          const r = a.getBoundingClientRect()
          if (r.width === 0 || r.bottom < 0 || r.top > innerHeight) return
          const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          if (top && !a.contains(top) && !top.contains(a)) out.push((a.textContent || '').trim() + ' covered by ' + top.tagName + '.' + top.className)
        })
        return out
      })
      expect(covered).toEqual([])
    })

    test('no layout shift from ads (CLS < 0.1)', async ({ page }) => {
      await page.addInitScript(() => {
        ;(window as any).__cls = 0
        new PerformanceObserver((l) => {
          for (const e of l.getEntries() as any[]) if (!e.hadRecentInput) (window as any).__cls += e.value
        }).observe({ type: 'layout-shift', buffered: true })
      })
      await page.goto('/', { waitUntil: 'networkidle' })
      await page.waitForTimeout(2500)
      const cls = await page.evaluate(() => (window as any).__cls)
      expect(cls, `CLS ${cls}`).toBeLessThan(0.1)
    })
  })
}

test('phone: mobile menu opens and closes', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS.phone)
  await page.goto('/')
  const btn = page.getByRole('button', { name: /menu|navigation/i }).first()
  await expect(btn, 'no button named menu/navigation found; adjust selector or add aria-label').toBeVisible()
  await btn.click()
  await expect(page.getByRole('link', { name: /model|cybertruck|news|reviews/i }).first()).toBeVisible()
  await btn.click()
})
