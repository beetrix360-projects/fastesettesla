import type { GlobalConfig } from 'payload'
import { isEditor } from '../lib/access'

const social = (name: string, label: string) => ({
  name,
  label,
  type: 'group' as const,
  fields: [
    { name: 'url', type: 'text' as const, label: 'Link URL' },
    { name: 'count', type: 'text' as const, label: 'Display Count (e.g. 1.2M)' },
  ],
})

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  admin: { group: false },
  access: { read: () => true, update: isEditor },
  fields: [
    { name: 'siteTitle', type: 'text' },
    { name: 'analyticsKey', type: 'text' },
    { name: 'enableAds', type: 'checkbox', defaultValue: true, label: 'Enable ads globally' },
    { name: 'metaTitle', type: 'text', maxLength: 60 },
    { name: 'metaDescription', type: 'textarea', maxLength: 160 },
    social('facebook', 'Facebook'),
    social('twitter', 'Twitter'),
    social('youtube', 'Youtube'),
    social('instagram', 'Instagram'),
  ],
}
