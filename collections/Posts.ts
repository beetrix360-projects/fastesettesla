import { isDeepStrictEqual } from 'node:util'
import { APIError, type CollectionConfig, type FieldHook } from 'payload'
import { hasRole, isEditor, isStaff } from '../lib/access'

// The category tree (main categories + child categories) lives in lib/categories.ts
import { ALL_CATEGORY_NAMES } from '../lib/categories'
export const CATEGORIES = ALL_CATEGORY_NAMES

const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

const makeSlug: FieldHook = ({ value, data }) => {
  const v = typeof value === 'string' && value.trim() ? value : data?.title
  return typeof v === 'string' ? slugify(v) : value
}

// Lexical JSON must be a tree of objects whose `children` are arrays, at most MAX_DEPTH levels deep (checked without recursion).
const MAX_DEPTH = 40
function lexicalProblem(root: unknown): string | null {
  const top = (root as any)?.root
  if (!top || typeof top !== 'object') return 'content must be rich text'
  const stack: [any, number][] = [[top, 1]]
  while (stack.length) {
    const [node, depth] = stack.pop()!
    if (!node || typeof node !== 'object' || Array.isArray(node)) return 'content has an invalid node'
    if (depth > MAX_DEPTH) return 'content is nested too deeply'
    if (node.children !== undefined) {
      if (!Array.isArray(node.children)) return 'content has an invalid children list'
      for (const c of node.children) stack.push([c, depth + 1])
    }
  }
  return null
}

// Articles sent by Agent 05 carry an "mm" object. Only the pipeline itself may change or delete them.
const MANAGED = ['title', 'slug', 'category', 'author', 'excerpt', 'content', 'mmHeroUrl', 'publishedAt', 'featured', '_status']
const managedError = () => new APIError('This article is managed by the Monetize Matrix pipeline.', 403, undefined, true)
const comparable = (key: string, v: unknown) => (key === 'publishedAt' && v ? new Date(v as string).getTime() : (v ?? null))

export const Posts: CollectionConfig = {
  slug: 'posts',
  labels: { singular: 'Post', plural: 'Posts' },
  admin: {
    group: false,
    useAsTitle: 'title',
    description: 'Create, edit, schedule, and publish your content.',
    defaultColumns: ['title', '_status', 'author', 'views', 'publishedAt'],
    listSearchableFields: ['title', 'slug', 'author'],
    components: { views: { list: { Component: '/components/admin/ListRedirect#PostsList' } } },
  },
  hooks: {
    beforeValidate: [
      ({ data }) => {
        const c = data?.content
        if (c && typeof c === 'object') {
          const problem = lexicalProblem(c)
          if (problem) throw new APIError(problem, 400, undefined, true)
        }
        return data
      },
    ],
    beforeChange: [
      ({ data, originalDoc, context }) => {
        if (originalDoc?.mm && context.mmPipeline !== true) {
          const changed = MANAGED.some((k) => k in data && !isDeepStrictEqual(comparable(k, data[k]), comparable(k, originalDoc[k])))
          if (changed) throw managedError()
        }
        return data
      },
    ],
    beforeDelete: [
      async ({ req, id }) => {
        const post = (await req.payload.findByID({ collection: 'posts', id, depth: 0, draft: true, disableErrors: true, req })) as any
        if (post?.mm) throw managedError()
      },
    ],
  },
  // Draft / Publish buttons. Only published posts are shown on the website.
  versions: { drafts: true },
  access: {
    create: isStaff,
    // admins/editors edit any post; authors only posts they created
    update: ({ req: { user } }) => {
      if (!user) return false
      if (hasRole(user, 'admin', 'editor')) return true
      return hasRole(user, 'author') ? { createdBy: { equals: user.id } } : false
    },
    delete: isEditor,
    readVersions: isStaff,
    read: ({ req: { user } }) => (user ? true : { _status: { equals: 'published' } }),
  },
  defaultSort: '-publishedAt',
  fields: [
    {
      name: 'createdBy',
      type: 'relationship',
      relationTo: 'users',
      admin: { hidden: true, readOnly: true },
      access: { update: () => false },
      hooks: { beforeChange: [({ value, operation, req }) => (operation === 'create' && req.user ? req.user.id : value)] },
    },
    { name: 'title', type: 'text', required: true },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: { position: 'sidebar', description: 'URL: /post/<slug>. Leave empty to generate from the title.' },
      hooks: { beforeValidate: [makeSlug] },
    },
    {
      name: 'category',
      type: 'text',
      required: true,
      defaultValue: 'Breaking News',
      admin: {
        position: 'sidebar',
        description: 'Pick a child category (e.g. Tesla Models › Model 3), or a main category.',
        components: { Field: '/components/admin/CategoryField#default' },
      },
      // the name must exist in Dashboard -> Categories
      validate: async (value: string | null | undefined, { req }: { req: any }) => {
        if (!value) return 'Choose a category'
        const r = await req.payload.find({ collection: 'categories', where: { name: { equals: value } }, limit: 1, depth: 0, overrideAccess: true })
        return r.docs.length ? true : `"${value}" is not a category. Create it in Dashboard → Categories first.`
      },
    },
    { name: 'author', type: 'text', defaultValue: 'Staff Writer', admin: { position: 'sidebar' } },
    {
      name: 'featured',
      type: 'checkbox',
      label: 'Show on homepage (Hero slider, Trending, Auto News, Recently News)',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description: 'Tick this to put the post at the top of the homepage blocks (the oldest story in each block rolls off). Unticked posts keep the homepage exactly as in the template and are still live at /post/<slug>.',
      },
    },
    {
      name: 'adOverrides',
      type: 'array',
      labels: { singular: 'Ad override', plural: 'Ad overrides' },
      admin: { hidden: true, description: 'Managed in Dashboard -> Ads Manager -> Article Page.' },
      fields: [
        { name: 'slotId', type: 'text', required: true },
        { name: 'enabled', type: 'checkbox', defaultValue: true },
        { name: 'snippet', type: 'textarea' },
      ],
    },
    { name: 'views', type: 'number', defaultValue: 0, min: 0, admin: { position: 'sidebar', description: 'Shown in the dashboard totals.' } },
    {
      name: 'publishedAt',
      type: 'date',
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } },
      hooks: {
        beforeChange: [({ value, siblingData }) => (!value && siblingData?._status === 'published' ? new Date().toISOString() : value)],
      },
    },
    { name: 'excerpt', type: 'textarea', required: true, admin: { description: 'Short summary shown on cards and the hero slider.' } },
    { name: 'heroImage', type: 'upload', relationTo: 'media', admin: { description: 'Cover picture. If empty, a colour gradient is used.' } },
    { name: 'content', type: 'richText', required: true },
    {
      type: 'row',
      fields: [
        { name: 'isVideo', type: 'checkbox', label: 'Show video badge' },
        { name: 'score', type: 'number', min: 0, max: 10, admin: { description: 'Review score out of 10 (optional).', step: 0.1 } },
      ],
    },
    { name: 'tags', type: 'array', fields: [{ name: 'tag', type: 'text', required: true }] },
    { name: 'mmHeroUrl', type: 'text', admin: { hidden: true } }, // public: cards need it
    {
      name: 'mm',
      type: 'json',
      admin: { hidden: true },
      access: { read: () => false, create: () => false, update: () => false }, // never in REST or GraphQL
    },
  ],
}
