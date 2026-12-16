'use client'
import { usePathname } from 'next/navigation'
import { useAuth } from '@payloadcms/ui'
import { I } from '../dash/ui'
import { NAV, STAFF_ONLY, dashHrefForAdminPath } from '../../lib/dash-nav'
import { hasRole } from '../../lib/access'

// The sidebar of the Payload editor screens (new post, edit post...), the same menu as the /dashboard pages.
// Links are plain <a> because /dashboard and /admin are separate layouts.
export default function DashNav() {
  const path = usePathname() || ''
  const { user } = useAuth()
  const staff = hasRole(user, 'admin', 'editor')
  const on = dashHrefForAdminPath(path)
  return (
    <div className="ft-dnav">
      <a href="/dashboard" className="ft-dnav__brand"><I n="bolt" size={18} /> <span><b>Fastest</b>Tesla</span></a>
      <div className="ft-dnav__label">Menu</div>
      {NAV.filter(([, href]) => staff || !STAFF_ONLY.includes(href)).map(([label, href, icon]) => (
        <a key={href} href={href} className={on === href ? 'ft-dnav__link ft-dnav__link--on' : 'ft-dnav__link'}><I n={icon} />{label}</a>
      ))}
    </div>
  )
}
