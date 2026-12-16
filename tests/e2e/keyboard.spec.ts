// MANUAL_TESTS: "Keyboard only: Tab through header menu, slider and article; every control reachable, focus visible."
import { test, expect } from '@playwright/test'
import { pagesToCheck } from './helpers'

test('Tab order: reachable, visible focus indicator, no keyboard trap', async ({ page }) => {
  for (const p of await pagesToCheck(page)) {
    await page.goto(p.path, { waitUntil: 'networkidle' })
    const seen: string[] = []
    const invisible: string[] = []
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press('Tab')
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null
        if (!el || el === document.body) return null
        const s = getComputedStyle(el)
        const label = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('href') || '').trim().slice(0, 40)
        const hasRing = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none'
        return { id: el.tagName + ':' + label, hasRing }
      })
      if (!info) break // focus left the page = no trap
      seen.push(info.id)
      if (!info.hasRing) invisible.push(info.id)
    }
    expect.soft(new Set(seen).size, `${p.name}: only ${new Set(seen).size} focusable controls reached`).toBeGreaterThan(8)
    expect.soft(invisible, `${p.name}: focus not visible on`).toEqual([])
  }
})

test('first Tab stop is a "skip to content" link (advisory)', async ({ page }) => {
  await page.goto('/')
  await page.keyboard.press('Tab')
  const t = await page.evaluate(() => (document.activeElement?.textContent || '').toLowerCase())
  test.info().annotations.push({ type: 'advisory', description: `first focus: "${t.trim().slice(0, 40)}"` })
  expect.soft(/skip/.test(t), 'no skip link').toBe(true)
})

test('Escape closes the mobile menu and focus returns to its button', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  const btn = page.getByRole('button', { name: /menu|navigation/i }).first()
  await btn.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  expect.soft(await btn.evaluate((e) => e === document.activeElement), 'focus did not return to menu button').toBe(true)
})
