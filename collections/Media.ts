import path from 'path'
import { fileURLToPath } from 'url'
import type { CollectionConfig } from 'payload'
import { isEditor, isStaff, hasRole } from '../lib/access'

const dirname = path.dirname(fileURLToPath(import.meta.url))

export const Media: CollectionConfig = {
  slug: 'media',
  admin: { group: false, components: { views: { list: { Component: '/components/admin/ListRedirect#MediaList' } } } },
  access: { read: () => true, create: isStaff, update: isStaff, delete: isEditor }, // images must be public so the site can show them
  upload: { staticDir: path.resolve(dirname, '../media') },
  fields: [
    { name: 'alt', type: 'text', required: true },
    // 'upload' = added by a person (shown in Dashboard -> Media, like Montelo). 'import' = site pictures copied in by `npm run import:existing`
    // (posts still use them, but they are not listed in the Media Library).
    {
      name: 'source',
      type: 'select',
      defaultValue: 'upload',
      options: [{ label: 'Uploaded', value: 'upload' }, { label: 'Imported site picture', value: 'import' }],
      admin: { position: 'sidebar', readOnly: true },
      hooks: {
        // FIX: readOnly is only a UI hint. This hook makes the server enforce it:
        // scripts (no user, e.g. import:existing) and admins may set it; everyone else always gets 'upload' (or keeps the old value).
        beforeChange: [
          ({ value, operation, originalDoc, req }) => {
            if (!req.user || hasRole(req.user, 'admin')) return value
            return operation === 'create' ? 'upload' : originalDoc?.source ?? 'upload'
          },
        ],
      },
    },
  ],
}
