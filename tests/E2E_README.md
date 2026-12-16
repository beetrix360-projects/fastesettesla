# E2E, accessibility, deployed and ops tests (the previously untested part)

## Install (project root)
```bash
npm i -D @playwright/test @axe-core/playwright
npx playwright install chromium webkit      # webkit ~ Safari engine
# copy playwright.config.ts to the project root, tests/e2e + tests/ops + tests/*.md into tests/
```
Add to package.json scripts: `"test:e2e": "playwright test"`.

## 1. Local production build (throwaway DB)  — covers MANUAL A, B, D, a11y, keyboard
```bash
export DATABASE_URI="mongodb://127.0.0.1:27017/ft-test"
KEEP_SERVER=1 bash tests/run_all.sh api          # builds, seeds, leaves the server on :3100
export BASE_URL=http://127.0.0.1:3100
npx playwright test responsive a11y keyboard
# role screens (create or reuse one user per role):
ADMIN_EMAIL=.. ADMIN_PASSWORD=.. EDITOR_EMAIL=.. EDITOR_PASSWORD=.. AUTHOR_EMAIL=.. AUTHOR_PASSWORD=.. \
  npx playwright test dashboard-roles
npx playwright show-report tests/e2e-report      # screenshots in tests/e2e-shots/, axe JSON in tests/e2e-report/
```
## 2. MongoDB down + seed/import scripts (MANUAL E)
```bash
bash tests/ops/db-down.sh                    # stops/restarts the Docker container ft-mongo
IMPORT_CMD="npm run import" bash tests/ops/seed-idempotency.sh
```
## 3. The deployed Vercel site (read-only, safe on production)
```bash
BASE_URL=https://YOUR-SITE.vercel.app npx playwright test deployed-smoke
# optional, to verify the Secure cookie with one real login:
DEPLOY_ADMIN_EMAIL=.. DEPLOY_ADMIN_PASSWORD=.. BASE_URL=https://... npx playwright test deployed-smoke
```
Only `dashboard-roles` and the API tests write data; never run those on production.

## Assumptions to adjust (I could not see the app's source)
Selectors are generic: mobile menu = button named /menu|navigation/, sidebar = `nav a[href^="/dashboard"]`, login = /admin/login and /dashboard/login
with labels Email / Password and a Log in button, `payload-token` cookie, `_status` on posts. If a test fails on a selector, fix the selector, not the test.
Then work through MANUAL_REMAINING.md for what needs human eyes.
