import { APIError, type CollectionConfig } from 'payload'
import { hasRole, isAdmin } from '../lib/access'

export const Users: CollectionConfig = {
  slug: 'users',
  admin: { group: 'Menu', useAsTitle: 'email', defaultColumns: ['email', 'name', 'roles'], components: { views: { list: { Component: '/components/admin/ListRedirect#UsersList' } } } },
  auth: { useAPIKey: true },
  hooks: {
    beforeValidate: [
      ({ data, operation }) => {
        const pw = data?.password
        if ((typeof pw === 'string' && pw.length > 0) || operation === 'create') {
          const weak = typeof pw !== 'string' || pw.length < 10 || !/[a-z]/i.test(pw) || !/\d/.test(pw) || ['password', '12345678'].includes(pw.toLowerCase())
          if (weak) throw new APIError('Password must be at least 10 characters and contain letters and a number.', 400, undefined, true)
        }
        return data
      },
    ],
  },
  access: {
    read: ({ req: { user } }) => !!user,
    create: isAdmin,
    delete: isAdmin,
    update: ({ req: { user }, id }) => hasRole(user, 'admin') || (!!user && String(user.id) === String(id)),
  },
  fields: [
    { name: 'name', type: 'text' },
    {
      name: 'roles',
      type: 'select',
      hasMany: true,
      defaultValue: ['author'],
      options: [
        { label: 'Admin', value: 'admin' },
        { label: 'Editor', value: 'editor' },
        { label: 'Author', value: 'author' },
      ],
      access: { update: ({ req: { user } }) => hasRole(user, 'admin') },
      admin: { description: 'Admin: everything. Editor: manage content, ads and settings. Author: write posts and upload media.' },
    },
  ],
}
