import { describe, it, expect } from 'vitest'
import { NAV, STAFF_ONLY, dashHrefForAdminPath } from '../../lib/dash-nav'
import { toCsv, csvCell } from '../../lib/csv'

describe('dashboard menu', () => {
  it('has Subscribers, and it is hidden from authors', () => {
    expect(NAV.some(([l, h]) => l === 'Subscribers' && h === '/dashboard/subscribers')).toBe(true)
    expect(STAFF_ONLY).toContain('/dashboard/subscribers')
  })
  it('every staff-only item exists in the menu', () => {
    for (const h of STAFF_ONLY) expect(NAV.some(([, href]) => href === h)).toBe(true)
  })
  it('highlights the right item on editor screens', () => {
    expect(dashHrefForAdminPath('/admin/collections/posts/create')).toBe('/dashboard/posts')
    expect(dashHrefForAdminPath('/admin/collections/posts/abc123')).toBe('/dashboard/posts')
    expect(dashHrefForAdminPath('/admin/collections/subscribers')).toBe('/dashboard/subscribers')
    expect(dashHrefForAdminPath('/admin/globals/site-settings')).toBe('/dashboard/settings')
    expect(dashHrefForAdminPath('/admin/account')).toBeUndefined()
  })
})

describe('csv', () => {
  it('quotes commas, quotes and newlines', () => {
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('x\ny')).toBe('"x\ny"')
  })
  it('neutralises spreadsheet formulas', () => {
    expect(csvCell('=HYPERLINK("http://evil")')).toBe(`"'=HYPERLINK(""http://evil"")"`)
    expect(csvCell('+1555')).toBe("'+1555")
    expect(csvCell('@sum')).toBe("'@sum")
  })
  it('writes a header, rows, and a BOM', () => {
    const out = toCsv(['email', 'source'], [['a@b.co', 'site']])
    expect(out.startsWith('\uFEFF')).toBe(true)
    expect(out).toContain('email,source\r\na@b.co,site\r\n')
  })
})
