# Fastest Tesla

A car-news website with a built-in CMS. The public site is built with **Next.js 15** and **React 19**, the content lives in **MongoDB**, and editing is done through **Payload CMS 3** (Lexical rich-text editor). There is also a custom dashboard at `/dashboard` for day-to-day management (posts, categories, media, ads, subscribers, users, permissions, settings).

## Tech stack

| Layer | Tool |
| --- | --- |
| Frontend | Next.js 15 (App Router), React 19, TypeScript |
| CMS / admin | Payload CMS 3.94 + Lexical editor |
| Database | MongoDB (Atlas recommended) via `@payloadcms/db-mongodb` |
| Images | `sharp` |
| Email | Nodemailer via `@payloadcms/email-nodemailer` (SMTP, optional) |
| Tests | Vitest (unit), Python scripts (API / security), Playwright (browser) |

## Features

- Blog posts written in the CMS, with draft / publish workflow (drafts never appear on the site)
- Homepage hero slider, Auto News block with category tabs, Recently News feed, Trending
- Categories managed from the database (two levels: main category and child)
- Ads Manager with ad positions across the homepage, article and category pages. Formats: HTML code, image banner, video and native. Per-device sizes, padding, border and shadow, plus impression / click / close tracking
- Site settings global (including an on/off switch for all ads)
- Newsletter sign-up: the footer and article forms save addresses to the **Subscribers** collection (CSV export from the dashboard)
- Footer "Popular Post" column follows the CMS (most viewed published posts); the "Popular Category" column follows Dashboard → Categories
- Role-based access: **Admin**, **Editor**, **Author**
- Two admin UIs: standard Payload editor at `/admin`, custom dashboard at `/dashboard`

## Requirements

- Node.js 22.23.5+ or 24.22.3+ (Payload 3.94 prints an engine warning on older versions)
- A MongoDB database (a free MongoDB Atlas cluster works fine)
- Python 3 with `pymongo` (only for the API tests)

## Getting started

```bash
# 1. Clone and install
git clone <repo-url>
cd fastest-tesla
npm install

# 2. Create your environment file
cp .env.example .env
# then edit .env: set DATABASE_URI and PAYLOAD_SECRET

# 3. Seed the database (admin user, categories, ad positions, site settings, 1 sample post)
npm run seed

# 4. (Optional) copy the built-in demo posts into the database
npm run import:existing

# 5. Run it
npm run dev
```

| URL | What |
| --- | --- |
| http://localhost:3000 | Public website |
| http://localhost:3000/dashboard | Custom dashboard |
| http://localhost:3000/admin | Payload admin (write posts, upload media, manage users) |

The seed creates the first user as **admin**. Set `SEED_EMAIL` and `SEED_PASSWORD` in your environment file first, or the seed stops with an error.

## Environment variables

Copy `.env.example` to `.env` (or `.env.local`; Next.js reads both and `.env.local` wins, which is handy for settings that only apply to your own computer). Never commit either file.

| Variable | Needed | What it does |
| --- | --- | --- |
| `DATABASE_URI` | yes | MongoDB connection string |
| `PAYLOAD_SECRET` | yes | Long random string used to sign logins and tokens |
| `NEXT_PUBLIC_SITE_URL` | yes, at build time | Public address of the site, e.g. `https://example.com` (no trailing slash). Must be set when `npm run build` runs, because it is built into the pages. Used for canonical links, `sitemap.xml`, `robots.txt` and the link in password-reset emails. Defaults to `http://localhost:3000` |
| `TRUST_PROXY` | behind a proxy | Set to `1` when the app runs behind your own reverse proxy such as nginx. The ad counters and the newsletter rate limit then use the visitor's real IP (the last `X-Forwarded-For` entry, added by your proxy). Leave unset when the app is reached directly, because that header can be faked. Without it behind a proxy, all visitors share one rate-limit bucket |
| `SMTP_HOST` | for email | Switches email on. If it is empty the app still runs and emails are only written to the console |
| `SMTP_PORT` | no | Default `587` |
| `SMTP_SECURE` | no | Set to `1` (or `true`) for port 465 (implicit TLS). Leave empty for 587 |
| `SMTP_USER` / `SMTP_PASS` | if your server needs login | SMTP credentials |
| `EMAIL_FROM` / `EMAIL_FROM_NAME` | no | Sender address and name. Defaults: `no-reply@example.com` / `Fastest Tesla` |

Email is currently used for password-reset messages.

### Self-hosted MongoDB

Atlas is not required. To use your own MongoDB (for example on the same server), point `DATABASE_URI` at it, e.g. `mongodb://127.0.0.1:27017/fastest-tesla`. Payload uses database transactions, so run MongoDB as a single-node replica set (start `mongod` with `--replSet rs0` and run `rs.initiate()` once) and add `?replicaSet=rs0` to the connection string. Back up the database and the `media/` folder together, because uploaded files are stored on disk, not in MongoDB.

## MM-SITE-API-v1.0

Signed API for the publishing service. Settings: `MM_PIPELINE_KEYS` (JSON `{"<key-id>":"<secret>"}`), `MM_PIPELINE_SITE_ID` and `PUBLIC_SITE_ORIGIN` (`https://` address, no trailing slash).

Local testing (throwaway local database, replica set):

```bash
npm run seed
node --env-file=.env tests/pipeline/setup-local.mjs        # categories and test ads
npm run dev
# second terminal; use your own made-up pair from MM_PIPELINE_KEYS
MM_KEY_ID=local MM_SECRET=local-secret node tests/pipeline/site-check.mjs
```

## Newsletter and Subscribers

The sign-up forms (footer and article pages) send `POST /api/newsletter` with `{ email, source, website }`:

- `email` is validated; an invalid address gets a `400` response.
- `source` is free text (up to 40 characters) that records where the person signed up: `footer`, `article`, or `site` when not set.
- `website` is a hidden honeypot field. Real visitors never fill it in; bots that do get an OK answer and nothing is saved.
- At most 5 sign-ups per IP per minute (per server instance), then `429`.
- An address that is already subscribed gets the same OK answer as a new one, so nobody can tell who is on the list.

Addresses are saved in the **Subscribers** collection. Only admins and editors can see the list (`/dashboard/subscribers`), and `/dashboard/subscribers/export` downloads it as CSV. Visitors cannot write to the collection directly, only through the endpoint. Nothing is sent to an email provider yet.

## Serving images behind nginx

`docs/nginx-images.conf.example` is a sample nginx config to put in front of the app. It sends everything to the app with the real host, protocol and client IP passed along, allows image uploads up to 25 MB, and serves the demo pictures in `public/images/` straight from disk. Copy it and change the domain, certificate paths, project path and port. The example uses port `43301`, the one the staging deploy workflow uses, so change it if your app listens elsewhere. Set `TRUST_PROXY=1` when running behind it.

Do not serve `/api/media/file/` from nginx and do not block `/api/`: uploaded pictures are delivered by the app itself at `/api/media/file/<name>`.


## Roles

| Role | Can do |
| --- | --- |
| Admin | Everything, including users and roles |
| Editor | Manage posts, categories, ads and site settings. Cannot create users or grant roles |
| Author | Write and edit own posts, upload media. No access to users, permissions, settings or ads pages |

## Project structure

```
app/
  (frontend)/     public site (home, post/[slug], category/[slug])
  (payload)/      Payload admin + REST/GraphQL API
  (dashboard)/    custom dashboard (/dashboard/*)
  api/ads/track/  ad impression / click / close tracking
  api/newsletter/ newsletter sign-up endpoint
collections/      Posts, Categories, Media, Users, Ads, Subscribers
globals/          SiteSettings
components/       site, admin and dashboard UI components
lib/              CMS queries, access control (roles), ads and category helpers
data/             built-in demo posts and articles
scripts/          seed, import and image scripts
docs/             deployment examples (nginx)
tests/            unit tests, API / security tests, browser (Playwright) tests, manual checklist
public/images/    static site images
media/            CMS uploads (git-ignored)
payload.config.ts Payload + MongoDB configuration
```

## Writing a post

Go to `/admin` → Posts → Create New, fill it in and press **Publish** (Save Draft keeps it hidden). Published posts appear in the Auto News block, the Recently News feed and the category tabs. Tick **Featured** to show a post in the hero slider and Trending. Pages render on request, so a published post shows up immediately.

## Testing

```bash
npm install -D vitest@2      # once
npm run test:unit            # unit tests, no database or server needed
```

The API / security tests run against a **running app and a throwaway database**.

> **Warning:** these tests create users, posts, categories and uploads, change ads and site settings, and lock an account. Never run them against production or against your real data.
>
> The app reads `DATABASE_URI` from `.env` unless the variable is set in your terminal. So **always run the test server in its own terminal with `DATABASE_URI` pointing at a separate database (for example `ft-test`)**, and do your normal development in a different terminal with no exports. Before the tests, check which database the server will use: `echo $DATABASE_URI` must show the test database.

```bash
# Terminal 1 (TEST): app on a test database (these override .env)
export DATABASE_URI="mongodb+srv://USER:PASSWORD@HOST/ft-test?retryWrites=true&w=majority"
export PAYLOAD_SECRET=test-secret
npm run seed
npm run dev

# Terminal 2 (TEST): tests
export BASE=http://localhost:3000
export MONGO_URI="mongodb+srv://USER:PASSWORD@HOST/?retryWrites=true&w=majority"
export MONGO_DB=ft-test
pip install pymongo
npm run test:api             # or: python3 tests/api/run_all.py
```

Each run leaves test data (posts, users, categories) in the test database. That does not affect the real site. When it gets full, drop the test database and run `npm run seed` again.

| File | Covers |
| --- | --- |
| `test_01_public` | public pages, 404s, anonymous access, security headers |
| `test_02_auth` | login, lockout, forged tokens, injection |
| `test_03_rbac` | admin / editor / author permissions, dashboard role gates |
| `test_04_posts` | drafts, slugs, validation, XSS, view counter |
| `test_05_categories` | tree rules, rename cascade, delete protection |
| `test_06_ads_tracking` | tracking endpoint and abuse resistance |
| `test_07_ads_site` | ad rendering, on/off switches, URL and CSS injection |
| `test_08_media` | uploads, file-type and size limits, path traversal |
| `test_09_tokens_settings` | API keys and site settings |

Browser tests use Playwright (`tests/e2e`, config in `playwright.config.ts`) and the Chrome installed on your computer. They talk to `BASE_URL` (default `http://127.0.0.1:3100`), so start the app on that port, or set `BASE_URL`, then run `npx playwright test`. The same warning applies: use a throwaway database. The HTML report is written to `tests/e2e-report`.

`tests/MANUAL_TESTS.md` is a checklist for things that need a browser (layout on desktop / tablet / phone, dashboard screens per role, behaviour when MongoDB is down).

Known expected results: the `content-security-policy` header check fails while the policy is in Report-Only mode, and the "default seed password" check fails until the password is changed.