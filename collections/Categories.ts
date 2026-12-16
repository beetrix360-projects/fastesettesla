import type { CollectionConfig, FieldHook, Where } from 'payload'
import { isEditor } from '../lib/access'

const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

const makeSlug: FieldHook = ({ value, data }) => {
  const v = typeof value === 'string' && value.trim() ? value : data?.name
  return typeof v === 'string' ? slugify(v) : value
}

// Categories live in the database, so they can be created, renamed and deleted from Dashboard -> Categories.
// Two levels: a main category (no parent) and its child categories. A post stores the NAME of its category.
export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: { singular: 'Category', plural: 'Categories' },
  admin: {
    group: false,
    useAsTitle: 'name',
    description: 'The 6 main categories. Child categories (Model 3, Model Y, ...) are not listed here.',
    // the list shows only main categories (no parent), so exactly the 6 main ones appear
    baseListFilter: () => ({ parent: { exists: false } }),
    defaultColumns: ['name', 'slug', 'color'],
    components: { views: { list: { Component: '/components/admin/ListRedirect#CategoriesList' } } },
  },
  defaultSort: 'order',
  access: { read: () => true, create: isEditor, update: isEditor, delete: isEditor },
  hooks: {
    // A category that still has children or posts cannot be deleted (it would leave them without a category).
    beforeDelete: [
      async ({ req, id }) => {
        const p = req.payload as any
        const self = await p.findByID({ collection: 'categories', id, depth: 0, overrideAccess: true }).catch(() => null)
        const kids = await p.find({ collection: 'categories', where: { parent: { equals: id } }, limit: 1, depth: 0, overrideAccess: true })
        if (kids.totalDocs) throw new Error(`"${self?.name ?? 'This category'}" has child categories. Delete or move them first.`)
        if (self?.name) {
          const used = await p.find({ collection: 'posts', where: { category: { equals: self.name } }, limit: 1, depth: 0, draft: true, overrideAccess: true })
          if (used.totalDocs) throw new Error(`"${self.name}" still has posts. Move them to another category first.`)
        }
      },
    ],
    // Posts keep the category name, so when a category is renamed its posts follow it.
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        if (operation !== 'update' || !previousDoc?.name || previousDoc.name === doc.name) return doc
        try {
          const db = (req.payload as any).db
          await db.collections?.posts?.updateMany({ category: previousDoc.name }, { $set: { category: doc.name } })
          await db.versions?.posts?.updateMany({ 'version.category': previousDoc.name }, { $set: { 'version.category': doc.name } })
        } catch (e) {
          console.error('[categories] could not move posts to the new category name:', e)
        }
        return doc
      },
    ],
  },
  fields: [
    { name: 'name', type: 'text', required: true, unique: true },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: { position: 'sidebar', description: 'URL: /category/<slug>. Leave empty to generate from the name.' },
      hooks: { beforeValidate: [makeSlug] },
    },
    {
      name: 'color',
      type: 'text',
      defaultValue: '#3498db',
      admin: { position: 'sidebar', description: 'Hex colour shown in the dashboard, e.g. #e67e22.' },
      validate: (v: string | null | undefined) => (!v || /^#[0-9a-f]{6}$/i.test(v) ? true : 'Use a hex colour like #e67e22'),
    },
    {
      name: 'parent',
      type: 'relationship',
      relationTo: 'categories',
      admin: { position: 'sidebar', description: 'Leave empty for a main category.' },
      // only main categories can be a parent, and never the category itself
      filterOptions: ({ id }) => {
        const where: Where[] = [{ parent: { exists: false } }]
        if (id) where.push({ id: { not_equals: id } })
        return { and: where }
      },
    },
    { name: 'short', type: 'text', admin: { description: 'Short name for the header menu (optional).' } },
    { name: 'description', type: 'textarea' },
    { name: 'order', type: 'number', defaultValue: 0, admin: { position: 'sidebar', description: 'Lower numbers come first.' } },
  ],
}