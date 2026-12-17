import path from 'path'
import { fileURLToPath } from 'url'
import { buildConfig } from 'payload'
import { mongooseAdapter } from '@payloadcms/db-mongodb'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Posts } from './collections/Posts'
import { Ads } from './collections/Ads'
import { Subscribers } from './collections/Subscribers'
import { Categories } from './collections/Categories'
import { SiteSettings } from './globals/SiteSettings'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    user: Users.slug,
    avatar: 'default',
    importMap: { baseDir: path.resolve(dirname) },
    meta: { titleSuffix: ' - Fastest Tesla CMS' },
    components: {
      graphics: { Logo: '/components/admin/Logo#default', Icon: '/components/admin/Icon#default' },
      views: { dashboard: { Component: '/components/admin/ListRedirect#AdminHome' } },
      beforeNavLinks: ['/components/admin/DashNav#default'],
      afterNavLinks: ['/components/admin/ViewSite#default'],
    },
  },
  collections: [Posts, Categories, Media, Users, Ads, Subscribers],
  globals: [SiteSettings],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
  // The database: MongoDB (e.g. MongoDB Atlas). Everything created in the CMS is saved here.
  // Set DATABASE_URI in .env, e.g. mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/fastest-tesla
  db: mongooseAdapter({
    url: process.env.DATABASE_URI || '',
  }),
  // Email (password reset). Only switched on when SMTP_HOST is set, so the app still runs before email is connected.
  // Do NOT set `serverURL` here: Payload would then put that origin in every image URL (the "https://localhost" bug).
  // The reset link gets its domain from NEXT_PUBLIC_SITE_URL instead (see collections/Users.ts).
  ...(process.env.SMTP_HOST
    ? {
        email: nodemailerAdapter({
          defaultFromAddress: process.env.EMAIL_FROM || 'no-reply@example.com',
          defaultFromName: process.env.EMAIL_FROM_NAME || 'Fastest Tesla',
          transportOptions: {
            host: process.env.SMTP_HOST,
            port: Number(process.env.SMTP_PORT || 587),
            secure: process.env.SMTP_SECURE === '1' || process.env.SMTP_SECURE === 'true', // set to 1 (or true) for port 465
            auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
          },
        }),
      }
    : {}),
  hooks: {
    // Two requests that write the same thing at the same moment (e.g. two posts with one slug) collide inside MongoDB:
    // either on the unique index (E11000 / code 11000) or as a transaction write conflict (code 112, TransientTransactionError).
    // Without this the loser gets a generic 500. Answer with a clean 4xx instead.
    afterError: [
      ({ error }) => {
        const e = error as { code?: number; message?: string; errorLabels?: string[]; cause?: { code?: number; message?: string } }
        const code = e?.code ?? e?.cause?.code
        const text = `${e?.message ?? ''} ${e?.cause?.message ?? ''}`
        if (code === 11000 || /E11000|duplicate key/i.test(text)) {
          return { response: { errors: [{ message: 'That value already exists. It must be unique.' }] }, status: 400 }
        }
        if (code === 112 || e?.errorLabels?.includes('TransientTransactionError') || /write ?conflict/i.test(text)) {
          return { response: { errors: [{ message: 'Another change to the same item was in progress. Please try again.' }] }, status: 409 }
        }
      },
    ],
  },
  sharp,
})