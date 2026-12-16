// One menu for both the /dashboard pages and the Payload editor screens (/admin/...), so the two always match.
export const NAV: [label: string, href: string, icon: string][] = [
  ['Dashboard', '/dashboard', 'grid'], ['Posts', '/dashboard/posts', 'file'], ['Categories', '/dashboard/categories', 'tag'],
  ['Ads Manager', '/dashboard/ads', 'mega'], ['Media', '/dashboard/media', 'image'], ['Subscribers', '/dashboard/subscribers', 'mail'],
  ['Users', '/dashboard/users', 'users'], ['Permissions', '/dashboard/permissions', 'shield'], ['API Tokens', '/dashboard/tokens', 'key'],
  ['Settings', '/dashboard/settings', 'cog'],
]

// Menu items that authors do not see.
export const STAFF_ONLY = ['/dashboard/ads', '/dashboard/subscribers', '/dashboard/users', '/dashboard/permissions', '/dashboard/settings']

const ADMIN_TO_DASH: Record<string, string> = {
  posts: '/dashboard/posts', categories: '/dashboard/categories', ads: '/dashboard/ads', media: '/dashboard/media',
  subscribers: '/dashboard/subscribers', users: '/dashboard/users',
}

// Which menu item is "on" for a Payload admin address, e.g. /admin/collections/posts/create -> /dashboard/posts
export function dashHrefForAdminPath(path: string): string | undefined {
  const m = path.match(/^\/admin\/collections\/([^/?#]+)/)
  if (m) return ADMIN_TO_DASH[m[1]]
  if (/^\/admin\/globals\/site-settings(\/|$)/.test(path)) return '/dashboard/settings'
  return undefined
}
