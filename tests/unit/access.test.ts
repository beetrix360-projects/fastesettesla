import { describe, it, expect } from 'vitest'
import { rolesOf, hasRole, isAdmin, isEditor, isStaff } from '../../lib/access'

const u = (roles?: any) => ({ roles })
const call = (fn: any, user: any) => fn({ req: { user } })

describe('rolesOf', () => {
  it('returns saved roles', () => expect(rolesOf(u(['editor']))).toEqual(['editor']))
  it('users with no roles have no permissions', () => { expect(rolesOf(u([]))).toEqual([]); expect(rolesOf(u(undefined))).toEqual([]); expect(rolesOf(u(null))).toEqual([]) })
  it('non-array roles give no permissions', () => expect(rolesOf(u('author'))).toEqual([]))
  it('unknown role values are dropped', () => expect(rolesOf(u(['superuser', 'editor']))).toEqual(['editor']))
})
describe('hasRole', () => {
  it('false without a user', () => { expect(hasRole(null, 'admin')).toBe(false); expect(hasRole(undefined, 'admin', 'editor', 'author')).toBe(false) })
  it('matches any allowed role', () => expect(hasRole(u(['author']), 'editor', 'author')).toBe(true))
  it('author is not editor', () => expect(hasRole(u(['author']), 'admin', 'editor')).toBe(false))
})
describe('access functions', () => {
  it('isAdmin', () => { expect(call(isAdmin, u(['admin']))).toBe(true); expect(call(isAdmin, u(['editor']))).toBe(false); expect(call(isAdmin, null)).toBe(false) })
  it('isEditor', () => { expect(call(isEditor, u(['editor']))).toBe(true); expect(call(isEditor, u(['admin']))).toBe(true); expect(call(isEditor, u(['author']))).toBe(false) })
  it('isStaff', () => { for (const r of ['admin', 'editor', 'author']) expect(call(isStaff, u([r]))).toBe(true); expect(call(isStaff, null)).toBe(false) })
  it('multi-role user gets the highest permission', () => expect(call(isAdmin, u(['author', 'admin']))).toBe(true))
})
