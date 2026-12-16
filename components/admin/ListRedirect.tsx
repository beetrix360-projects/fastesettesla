import { redirect } from 'next/navigation'

// The list pages of the Payload admin (/admin/collections/<name>) are replaced by the Montelo-style dashboard pages.
// Creating and editing a single item (/admin/collections/<name>/create or /<id>) still uses the Payload form.
export const PostsList = async () => redirect('/dashboard/posts')
export const CategoriesList = async () => redirect('/dashboard/categories')
export const AdsList = async () => redirect('/dashboard/ads')
export const MediaList = async () => redirect('/dashboard/media')
export const UsersList = async () => redirect('/dashboard/users')
export const SubscribersList = async () => redirect('/dashboard/subscribers')
// the admin home too
export const AdminHome = async () => redirect('/dashboard')
