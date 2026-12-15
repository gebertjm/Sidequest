# Dedicated Sidequest repository

## Import scope and provenance

`gebertjm/Sidequest` is the dedicated Sidequest repository. The imported tree is
the Sidequest `main` branch of `gebertjm/PWA-App` at commit
`9fb5fa3b70f100fc9a447dda3e0491a22e1bf137`. Browser code, server handlers, icons,
migrations and existing browser/unit tests are copied without functional changes.
A Workers entrypoint and deployment-routing tests are added because the new
account uses Workers Builds rather than Pages. Repository documentation, the
local Worker preview and CI are adapted. The DailyTTRPG coordinator is excluded.

The destination repository is public and the source repository is private.
The import therefore uses a clean snapshot, preserving its source SHA here
rather than publishing the old repository's multi-app history, branches, PRs,
issues or private automation. No credentials, database contents, gallery data
or build artifacts are copied. The original repository remains intact.

The empty repository was initialized with a small README so the application
import could use a branch and pull request targeting `main`. Future changes
follow the PR rules in `AGENTS.md`.

## Repository configuration

- Integration branch: `main`; feature changes use separate branches and PRs.
- Runtime: Node 24, npm lockfile, build `npm run build`, output `dist`, Worker
  entrypoint `src/worker.ts`, deploy command `npx wrangler deploy`.
- CI: unit, TypeScript, production build, dry-run Worker bundling,
  JavaScript syntax, local Worker preview and offline browser checks.
- CI uses read-only repository permissions and no Cloudflare credentials.
- DailyTTRPG workflows and branches remain in `gebertjm/PWA-App`.
- No GitHub permissions, branch protection or Cloudflare settings are changed
  by the source import. Checks run on PRs and on `main`; enforcement through
  repository protection rules is an owner setting.

## New Cloudflare account

The owner's dashboard URL identifies Worker **`sidequest`** in account
**`0bc166c8bee5a27f7305372022f21e1c`**. This is Workers Builds, not Pages.
`wrangler.jsonc` pins that service and account so the old account is not an
implicit deployment target. Treat it as a fresh deployment, not an account transfer:

1. Configure the linked Worker deploy command to `npx wrangler deploy`,
   root to the repository root, Node to 24 and
   production branch to `main`. Confirm its final public URL in that dashboard.
   Wrangler runs `npm run build` through its custom build configuration, then
   bundles `src/worker.ts` and uploads `dist` via Static Assets; it
   does not depend on Pages Functions discovery.
2. Verify Workers Free in that account. Keep both generation flags false until
   the owner confirms it and the new backend has been validated.
3. Configure a new D1 ledger and its `IMAGE_DB` binding, then manually apply the
   existing numbered migration to that new database. Importing this repository
   does not run migrations or copy the original database's request ledger.
4. Create the new account's whole-app Cloudflare Access application and exact
   email allowlist. Configure the new `APP_ORIGIN`, `CF_ACCESS_TEAM_DOMAIN`,
   `CF_ACCESS_AUD` and `ACCESS_ALLOWED_EMAILS` server-side secrets. Never copy
   secret values into this public repository or chat.
5. Verify the deployment, unauthenticated login protection, API fail-closed
   behavior and preview isolation before deliberately enabling production AI.
   Follow [Cloudflare setup](CLOUDFLARE_SETUP.md) for the full checks.

The import has no database binding and false generation flags. The prompt
generator and local image import/gallery remain usable, and the image API
fails closed before inference while configuration is incomplete.

Production data, Access settings, secrets and enabling AI require the owner's
explicit approval under `AGENTS.md`. The original account's configured
Cloudflare credentials returned an authentication error for the new account,
so its build settings, billing status and deployed URL remain unverified.

## Installed apps and local data

The previous `https://pwa-app-bjc.pages.dev` deployment remains linked to the
old repository and account. It is not redirected, deleted or modified here.
An account change can produce a different URL. Confirm the final new URL
before replacing a Home Screen icon. Export important images and prompts from
the old origin first; IndexedDB, drafts, preferences and Access sessions do not
move between origins. Keep the old app until the new deployment is verified.
