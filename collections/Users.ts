import { APIError, type CollectionConfig } from 'payload'
import { hasRole, isAdmin } from '../lib/access'

export const Users: CollectionConfig = {
  slug: 'users',
  admin: { group: false, useAsTitle: 'email', defaultColumns: ['email', 'name', 'roles'], components: { views: { list: { Component: '/components/admin/ListRedirect#UsersList' } } } },
  auth: {
    useAPIKey: true,
    forgotPassword: {
      // The reset link must use the PUBLIC https address, not the address the app sees behind nginx.
      generateEmailHTML: (args) => {
        const req = args?.req
        const env = (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/+$/, '')
        const host = req?.headers?.get('x-forwarded-host') || req?.headers?.get('host') || ''
        const proto = req?.headers?.get('x-forwarded-proto') || 'https'
        const base = env || (host ? `${proto}://${host}` : '')
        const link = `${base}/admin/reset/${args?.token}`
        return `<p>You asked to reset your password for the Fastest Tesla CMS.</p><p><a href="${link}">Choose a new password</a></p><p>If the button does not work, copy this address into your browser:<br>${link}</p><p>If you did not ask for this, you can ignore this email.</p>`
      },
      generateEmailSubject: () => 'Reset your Fastest Tesla CMS password',
    },
  },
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
