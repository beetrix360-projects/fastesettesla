import type { CollectionConfig } from 'payload'
import { isAdmin, isEditor } from '../lib/access'

// Newsletter sign-ups from the website form. Visitors never write here directly:
// they call POST /api/newsletter, which validates the address and then saves it with the server-side API.
// Only admins and editors can see the list (it holds visitors' email addresses).
export const Subscribers: CollectionConfig = {
  slug: 'subscribers',
  admin: {
    group: false, // the menu is the dashboard menu (components/admin/DashNav), not Payload's own list
    useAsTitle: 'email', defaultColumns: ['email', 'source', 'createdAt'],
    components: { views: { list: { Component: '/components/admin/ListRedirect#SubscribersList' } } },
  },
  access: { read: isEditor, create: () => false, update: isAdmin, delete: isAdmin },
  fields: [
    { name: 'email', type: 'email', required: true, unique: true, index: true },
    { name: 'source', type: 'text', admin: { description: 'Where the form was used (footer, article).' } },
  ],
}
