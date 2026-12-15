# Handover: moving to Vicky's accounts

Every item bound to an account, and who holds it. The rule (loop 11, D12): no project ref, URL or key in code; settings
are env, config or migrations applied by script or CI.

## Moved to Vicky's accounts (2026-12-10, loop 28)

Both Supabase projects and the Vercel project moved in place. Refs, API URLs, keys, database passwords, users, files and
the app address `https://gq-projects-crm.vercel.app` are unchanged. Current owners and plans: `docs/environments.md`.

| Item | Status | Method |
|---|---|---|
| Supabase live database `gq-crm-prod` | Done: org "GQ Projects" (Pro) | Dashboard, project settings, General, **Transfer project** |
| Supabase test copy `gq-crm-dev` | Done: org "GQ Projects Dev" (Free) | Same |
| Storage bucket `attachments` and its files | Done, with its project | Bucket and policies come from `supabase/migrations/20261114160000_storage_attachments.sql`. Files are shown through signed links made with `SUPABASE_SERVICE_ROLE_KEY` |
| Vercel project, env vars (including `ALLOWED_EMAIL_DOMAINS`) and domain | Done: team `gq-projects1` (Pro) | Claim link from a transfer request, accepted into her team. Git auto-deploy kept working |
| Supabase auth redirect allow-list | Done: preview URLs of the new team | Repo variable `AUTH_DEV_REDIRECT_URLS`, then `gh workflow run auth-config.yml` |

## Still with Tong Sheng

| Item | What moves | Steps |
|---|---|---|
| GitHub repo `ngtongsheng/gqp-office` | The repo, its Actions secrets and variables (names in `docs/environments.md`), and the Vercel git link | Transfer the repo, check the secrets and variables are still set, reconnect it under the Vercel project's Git settings, and replace `ngtongsheng` in `scripts/agent/` and `.claude/skills/`. `SUPABASE_ACCESS_TOKEN` is his token: replace it with the new owner's (`gh secret set`) |
| Private dev repo `ngtongsheng/gq-dev-private` | The repo, its collaborator list and `crm/.env.dev` (keys `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DEV_DB_URL`, test copy only) | Transfer the repo to the new GitHub owner or create it there and add Vicky as a collaborator. Change `OWNER` in `scripts/agent/session-sync.mjs` and the repo path in `scripts/agent/dev-keys.mjs` if the owner login changes. Never put live app values in it |
| GCP OAuth client (Google sign-in) | GCP project `gqp-office` (owner's personal Google account, no organisation): the Web OAuth client "GQP Office" and External consent screen "GQP Office" | Move the project into Vicky's Google Workspace org (IAM and Admin, Migrate project). If the client is recreated, add each Supabase project's `https://<ref>.supabase.co/auth/v1/callback` as a redirect URI, `gh secret set GOOGLE_OAUTH_CLIENT_ID` and `GOOGLE_OAUTH_CLIENT_SECRET`, then `gh workflow run auth-config.yml` |

## Supabase keep-alive (`health.yml`), for the test copy

Supabase Free may pause a project after 7 days of low activity (https://supabase.com/docs/guides/platform/pausing).
Only the test copy is on Free. `.github/workflows/health.yml` sends it one request through its REST API twice a week,
using `SUPABASE_DEV_PROJECT_REF` and `SUPABASE_DEV_PUBLISHABLE_KEY`. Keep the workflow while the test copy is on Free.
It also checks the live database (`SUPABASE_PROD_PROJECT_REF`, `SUPABASE_PROD_PUBLISHABLE_KEY`) and
`SUPABASE_ACCESS_TOKEN`, so leave those secrets set.

## Code-bound project refs and unused values

- `src/lib/supabase/test-copy.ts` holds the test copy and live app project refs (`DEV_PROJECT_REF`,
  `PROD_PROJECT_REF`) on purpose: it is the guard that keeps example data, one-click sign-in and the test-copy scripts
  away from the live app (decision in `docs/decisions.md`, loop 11 task 15). The 2026-12-10 transfer kept both refs. If
  a project is ever recreated, edit the two constants and `src/lib/supabase/test-copy.test.ts` to the new refs.
- `PROD_ADMIN_TEST_PASSWORD` in the owner's `.env.local` is no longer read by any code and can be removed.
