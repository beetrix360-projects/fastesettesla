import { describe, it, expect } from 'vitest'
import {
  safeHref, creativeHtml, cleanSpacing, cleanAppearance, cleanLayout, appearanceCss, parseSize,
  normalizeAd, isConfigured, recommendedSizes, effectiveSize,
} from '@/lib/ads'
import { rolesOf, hasRole } from '@/lib/access'

// Deterministic pseudo-random generator so a failure can always be reproduced.
function rng(seed: number) {
  let s = seed >>> 0
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32)
}
const R = rng(20261214)
const pick = <T,>(a: T[]): T => a[Math.floor(R() * a.length)]
const JUNK: any[] = [
  undefined, null, NaN, Infinity, -Infinity, 0, -1, 1e21, '', ' ', 'x'.repeat(5000), '0', '12abc', true, false, [], {}, [1, 2], { a: 1 },
  '<script>alert(1)</script>', '"><img src=x onerror=alert(1)>', "'; DROP TABLE ads;--", 'javascript:alert(1)', '\u0000', '\u202e', '🚗', '#ggg', '#12345', 'red', 'url(javascript:alert(1))', 'expression(1)',
]

// Inputs that respect the TypeScript contract (string | null | undefined) - what the database/forms really deliver.
const STR_JUNK: any[] = JUNK.filter((j) => typeof j === 'string' || j == null)

describe('safeHref - URL allow-list (React href/src props)', () => {
  const ok = ['https://example.com/a', 'http://example.com', '/relative/path', '/post/x?y=1#z', '  https://trimmed.example  ']
  const blocked = [
    'javascript:alert(1)', 'JaVaScRiPt:alert(1)', ' javascript:alert(1)', 'java\tscript:alert(1)', 'vbscript:x', 'data:text/html,x', 'file:///etc/passwd',
    '//evil.example', '\\\\evil.example', '', '   ', 'ftp://x.io', 'evil.example/path',
  ]
  for (const u of ok) it(`allows ${JSON.stringify(u)}`, () => expect(safeHref(u)).toBe(u.trim()))
  for (const u of blocked) it(`blocks ${JSON.stringify(u)}`, () => expect(safeHref(u)).toBe(''))
  it('handles null / undefined', () => { expect(safeHref(null)).toBe(''); expect(safeHref(undefined)).toBe('') })

  // KNOWN ISSUE: browsers treat "/\host" as "//host", so this is a link to another site.
  it('blocks "/\\evil.example" (backslash after the slash)', () => expect(safeHref('/\\evil.example')).toBe(''))
})

describe('creativeHtml - URLs inside the ad HTML string', () => {
  const link = (u: string) => creativeHtml({ format: 'banner', mediaUrl: '/a.png', clickUrl: u })
  it('keeps https click URLs', () => expect(link('https://x.io/a')).toContain('href="https://x.io/a"'))
  it('drops javascript: / data: click URLs', () => { expect(link('javascript:alert(1)')).not.toContain('href='); expect(link('data:text/html,x')).not.toContain('href=') })
  // KNOWN ISSUE: safeUrl() in lib/ads.ts uses /^(https?:\/\/|\/)/ which also accepts "//host" and "/\host".
  // safeHref() (same file) already excludes them; the two helpers should share one rule.
  it('drops protocol-relative "//evil.example" click URLs', () => expect(link('//evil.example/x')).not.toContain('href="//evil.example'))
  it('drops "/\\evil.example" click URLs', () => expect(link('/\\evil.example/x')).not.toContain('evil.example'))
  it('drops protocol-relative media URLs', () => expect(creativeHtml({ format: 'banner', mediaUrl: '//evil.example/x.png' })).not.toContain('src="//evil.example'))
})

describe('rolesOf - least privilege (KNOWN ISSUE)', () => {
  // lib/access.ts falls back to ['admin'] when roles is empty / missing / not an array.
  // That is a convenience for legacy users, but it means "no roles" == "full admin".
  // NOTE: tests/unit/access.test.ts currently asserts the OLD behaviour; update it together with the fix.
  const nobody = (roles: any) => ({ id: '1', roles })
  it('empty roles array is not admin', () => expect(hasRole(nobody([]), 'admin')).toBe(false))
  it('null roles is not admin', () => expect(hasRole(nobody(null), 'admin')).toBe(false))
  it('missing roles is not admin', () => expect(hasRole({ id: '1' }, 'admin')).toBe(false))
  it('a roles STRING ("author") is not admin', () => expect(hasRole(nobody('author'), 'admin')).toBe(false))
  it('unknown role names never grant anything', () => { expect(hasRole(nobody(['superuser']), 'admin', 'editor', 'author')).toBe(false) })
  it('a real role list is unchanged', () => expect(rolesOf(nobody(['editor', 'author']))).toEqual(['editor', 'author']))
})

describe('fuzz: sanitisers never throw and always return safe, in-range values', () => {
  const N = 3000
  it('cleanSpacing: integers in 0..80 for any input', () => {
    for (let i = 0; i < N; i++) {
      const out = cleanSpacing({ padX: pick(JUNK), padY: pick(JUNK), marginX: pick(JUNK), marginY: pick(JUNK) } as any)
      for (const v of Object.values(out)) { expect(Number.isInteger(v)).toBe(true); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(80) }
    }
  })
  it('cleanAppearance: enums and colours are always from the allow-list', () => {
    for (let i = 0; i < N; i++) {
      const a = cleanAppearance({ borderStyle: pick(JUNK), borderWidth: pick(JUNK), borderColor: pick(JUNK), borderRadius: pick(JUNK), background: pick(JUNK), shadow: pick(JUNK) } as any)
      expect(['none', 'solid', 'dashed', 'dotted']).toContain(a.borderStyle)
      expect(['none', 'sm', 'md', 'lg']).toContain(a.shadow)
      expect(a.borderWidth).toBeLessThanOrEqual(12); expect(a.borderRadius).toBeLessThanOrEqual(60)
      expect(a.borderColor).toMatch(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
      expect(a.background).toMatch(/^(transparent|#([0-9a-f]{3}|[0-9a-f]{6}))$/i)
    }
  })
  it('appearanceCss never contains characters that can break out of a CSS value', () => {
    for (let i = 0; i < N; i++) {
      const css = appearanceCss({ borderStyle: pick(JUNK), borderWidth: pick(JUNK), borderColor: pick(JUNK), borderRadius: pick(JUNK), background: pick(JUNK), shadow: pick(JUNK) } as any)
      for (const v of Object.values(css)) expect(String(v)).not.toMatch(/[;{}<>]|url\(|expression|javascript/i)
    }
  })
  it('cleaning is idempotent', () => {
    for (let i = 0; i < 500; i++) {
      const a = cleanAppearance({ borderStyle: pick(JUNK), borderWidth: pick(JUNK), borderColor: pick(JUNK), background: pick(JUNK) } as any)
      expect(cleanAppearance(a)).toEqual(a)
      const l = cleanLayout({ desktop: { padX: pick(JUNK) }, mobile: { marginY: pick(JUNK) } } as any)
      expect(cleanLayout(l)).toEqual(l)
    }
  })
  it('parseSize / recommendedSizes / effectiveSize / normalizeAd / isConfigured never throw', () => {
    for (let i = 0; i < N; i++) {
      expect(() => parseSize(pick(STR_JUNK))).not.toThrow()
      expect(() => recommendedSizes(String(pick(STR_JUNK)))).not.toThrow()
      expect(() => effectiveSize({ mobile: pick(STR_JUNK), desktop: pick(STR_JUNK) }, recommendedSizes('X'), 'mobile')).not.toThrow()
      const ad: any = { format: pick(STR_JUNK), snippet: pick(STR_JUNK), mediaUrl: pick(STR_JUNK), native: { title: pick(STR_JUNK), excerpt: pick(STR_JUNK) } }
      expect(() => normalizeAd(ad)).not.toThrow()
      expect(() => isConfigured(ad)).not.toThrow()
    }
  })
  it('creativeHtml: junk in any field never yields an unescaped tag or a dangerous URL in banner/video/native', () => {
    for (let i = 0; i < N; i++) {
      const out = creativeHtml({
        format: pick(['banner', 'video', 'native'] as const), name: pick(STR_JUNK), mediaUrl: pick(STR_JUNK), clickUrl: pick(STR_JUNK),
        native: { title: pick(STR_JUNK), excerpt: pick(STR_JUNK), sponsorName: pick(STR_JUNK), sponsorLabel: pick(STR_JUNK), image: pick(STR_JUNK) },
      } as any)
      expect(out).not.toMatch(/<script/i)
      // look only inside real tags, and ignore quoted attribute values (escaped text such as alt="x onerror=y" is harmless)
      for (const tag of out.match(/<[a-z][^>]*>/gi) ?? []) expect(tag.replace(/"[^"]*"/g, '""')).not.toMatch(/\son\w+\s*=/i)
      expect(out).not.toMatch(/(?:src|href)="\s*(?:javascript|data|vbscript):/i)
    }
  })
})
