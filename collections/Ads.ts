import type { CollectionConfig } from 'payload'
import { isEditor } from '../lib/access'

// One document per ad position on the website. `slotId` matches the id used by <AdSlot id="..."/> in the frontend.
export const Ads: CollectionConfig = {
  slug: 'ads',
  labels: { singular: 'Ad position', plural: 'Ad positions' },
  admin: {
    group: false, useAsTitle: 'name', defaultColumns: ['name', 'page', 'enabled'],
    components: { beforeListTable: ['/components/admin/AdsTabs#default'], views: { list: { Component: '/components/admin/ListRedirect#AdsList' } } },
  },
  // FIX: read was open to everyone (ad code, click URLs and stats were public at /api/ads).
  // The website itself reads ads through the server-side local API, which bypasses this rule, so the site is not affected.
  access: { read: ({ req }) => Boolean(req.user), create: isEditor, update: isEditor, delete: isEditor },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'slotId', type: 'text', required: true, unique: true, admin: { description: 'Must match an <AdSlot id="…"> on the site, e.g. sticky-footer.' } },
    {
      name: 'page',
      type: 'select',
      required: true,
      defaultValue: 'homepage',
      options: [
        { label: 'Homepage', value: 'homepage' },
        { label: 'Article Page', value: 'article' },
        { label: 'Category Page', value: 'category' },
        { label: 'Static/Legal Pages', value: 'static' },
      ],
    },
    { name: 'description', type: 'text' },
    {
      name: 'format',
      type: 'select',
      defaultValue: 'html',
      options: [
        { label: 'HTML / script code', value: 'html' },
        { label: 'Image banner', value: 'banner' },
        { label: 'Direct video', value: 'video' },
        { label: 'Native feed ad', value: 'native' },
      ],
    },
    { name: 'mediaUrl', type: 'text', label: 'Image / video URL', admin: { condition: (_: unknown, d: any) => d?.format === 'banner' || d?.format === 'video' } },
    { name: 'clickUrl', type: 'text', label: 'Click-through URL', admin: { description: 'Where a click on the banner, video or native ad goes.' } },
    {
      name: 'native',
      type: 'group',
      label: 'Native feed ad content',
      admin: { condition: (_: unknown, d: any) => d?.format === 'native' },
      fields: [
        { name: 'title', type: 'text' }, { name: 'excerpt', type: 'textarea' }, { name: 'image', type: 'text', label: 'Image URL' },
        { name: 'sponsorName', type: 'text' }, { name: 'sponsorLabel', type: 'text', defaultValue: 'Sponsored' },
      ],
    },
    {
      name: 'sizes',
      type: 'group',
      label: 'Ad size per device (width x height)',
      fields: [
        { name: 'desktop', type: 'text', admin: { placeholder: '728x90' } },
        { name: 'tablet', type: 'text', admin: { placeholder: '468x60' } },
        { name: 'mobile', type: 'text', admin: { placeholder: '320x50' } },
      ],
    },
    // Dashboard -> Ads Manager -> Edit Ad -> Sizing: space around the ad on each device (the ad's own width/height is `sizes` above)
    {
      name: 'layout',
      type: 'group',
      label: 'Padding and margin per device',
      admin: { description: 'Set from Ads Manager -> Edit Ad -> Sizing.' },
      fields: [
        { name: 'desktop', type: 'group', label: 'Desktop', fields: [
          { name: 'padX', type: 'number', defaultValue: 0, min: 0, max: 80, label: 'Padding horizontal (px)' }, { name: 'padY', type: 'number', defaultValue: 0, min: 0, max: 80, label: 'Padding vertical (px)' },
          { name: 'marginX', type: 'number', defaultValue: 0, min: 0, max: 80, label: 'Margin horizontal (px)' }, { name: 'marginY', type: 'number', defaultValue: 0, min: 0, max: 80, label: 'Margin vertical (px)' },
        ] },
        { name: 'tablet', type: 'group', label: 'Tablet', fields: [
          { name: 'padX', type: 'number', defaultValue: 0, min: 0, max: 80, label: 'Padding horizontal (px)' }, { name: 'padY', type: 'number', defaultValue: 0, min: 0, max: 80, label: 'Padding vertical (px)' },
          { name: 'marginX', type: 'number', defaultValue: 0, min: 0, max: 80, label: 'Margin horizontal (px)' }, { name: 'marginY', type: 'number', defaultValue: 0, min: 0, max: 80, label: 'Margin vertical (px)' },
        ] },
        { name: 'mobile', type: 'group', label: 'Mobile', fields: [
          { name: 'padX', type: 'number', defaultValue: 0, min: 0, max: 80, label: 'Padding horizontal (px)' }, { name: 'padY', type: 'number', defaultValue: 0, min: 0, max: 80, label: 'Padding vertical (px)' },
          { name: 'marginX', type: 'number', defaultValue: 0, min: 0, max: 80, label: 'Margin horizontal (px)' }, { name: 'marginY', type: 'number', defaultValue: 0, min: 0, max: 80, label: 'Margin vertical (px)' },
        ] },
      ],
    },
    // Dashboard -> Ads Manager -> Edit Ad -> Appearance
    {
      name: 'appearance',
      type: 'group',
      label: 'Appearance (border, background, shadow)',
      admin: { description: 'Set from Ads Manager -> Edit Ad -> Appearance.' },
      fields: [
        { name: 'borderStyle', type: 'select', defaultValue: 'none', options: [{ label: 'None', value: 'none' }, { label: 'Solid', value: 'solid' }, { label: 'Dashed', value: 'dashed' }, { label: 'Dotted', value: 'dotted' }] },
        { name: 'borderWidth', type: 'number', defaultValue: 0, min: 0, max: 12, label: 'Border width (px)' },
        { name: 'borderColor', type: 'text', defaultValue: '#e5e5e5' },
        { name: 'borderRadius', type: 'number', defaultValue: 0, min: 0, max: 60, label: 'Border radius (px)' },
        { name: 'background', type: 'text', defaultValue: 'transparent', label: 'Background colour', admin: { description: 'transparent or a hex colour such as #ffffff' } },
        { name: 'shadow', type: 'select', defaultValue: 'none', label: 'Box shadow', options: [{ label: 'None', value: 'none' }, { label: 'Small', value: 'sm' }, { label: 'Medium', value: 'md' }, { label: 'Large', value: 'lg' }] },
      ],
    },
    { name: 'showLabel', type: 'checkbox', defaultValue: true, label: 'Show "Advertisement" label' },
    { name: 'labelText', type: 'text', defaultValue: 'Advertisement' },
    { name: 'showClose', type: 'checkbox', defaultValue: false, label: 'Show a close button' },
    {
      name: 'stats',
      type: 'group',
      label: 'Statistics (filled in automatically)',
      admin: { readOnly: true },
      fields: [
        { name: 'impressions', type: 'number', defaultValue: 0 },
        { name: 'clicks', type: 'number', defaultValue: 0 },
        { name: 'closes', type: 'number', defaultValue: 0 },
      ],
    },
    { name: 'snippet', type: 'textarea', label: 'Ad code (HTML / script)', admin: { description: 'Paste the ad tag (AdSense, GAM, a banner <a><img>, ...). Empty = position is Not Configured.' } },
    { name: 'enabled', type: 'checkbox', defaultValue: true, label: 'Visible on website' },
  ],
}
