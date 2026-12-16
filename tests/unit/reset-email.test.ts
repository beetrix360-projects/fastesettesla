import { describe, it, expect } from 'vitest'
import { Users } from '../../collections/Users'

describe('reset email link', () => {
  const gen = (Users.auth as any).forgotPassword.generateEmailHTML
  const req = (h: Record<string, string>) => ({ headers: new Headers(h) })
  it('uses NEXT_PUBLIC_SITE_URL when set', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://site.example.com/'
    expect(gen({ req: req({ host: 'localhost:43300' }), token: 'T' })).toContain('href="https://site.example.com/admin/reset/T"')
  })
  it('falls back to forwarded host + https', () => {
    delete process.env.NEXT_PUBLIC_SITE_URL
    expect(gen({ req: req({ host: 'localhost:43300', 'x-forwarded-host': 'site.example.com' }), token: 'T' })).toContain('https://site.example.com/admin/reset/T')
  })
})
