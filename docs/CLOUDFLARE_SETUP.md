# Cloudflare Workers setup

These are the initial setup and maintenance steps for the repository owner. The owner linked `gebertjm/Sidequest` to Worker `sidequest` in account `0bc166c8bee5a27f7305372022f21e1c` using Workers Builds. This repository starts with generation disabled and no D1 database binding. Configure that account independently; the old Pages project `pwa-app` at `https://pwa-app-bjc.pages.dev` belongs to the original account. Its Workers Free confirmation, database and Access secrets do not transfer. No paid subscriptions or upgrades are required.

See [repository migration](REPOSITORY_MIGRATION.md) for the import and handoff.

When setting up a different account or deployment, disable generation first and follow the checks below.

## Confirm the free account

Select the new account that owns Worker `sidequest`. Confirm **Workers Free**, including Workers AI and D1 free allowances. Do not subscribe to Workers Paid, configure paid overages, enroll in a paid Zero Trust seat plan or add paid AI providers/Gateway fallbacks. If the model is no longer available free, leave generation disabled and use imports.

Workers AI currently provides 10,000 neurons/day with a 00:00 UTC reset, shared across the account. Sidequest’s limit of 20 attempts/day is an additional ceiling, not a measurement of remaining account quota. An application flag cannot prevent billing on a paid account: **do not enable this feature on a paid account**.

## Select the linked Worker

Select **Workers & Pages → sidequest → Settings → Build** in the new account. The repository and Worker are already linked by the owner. Review/merge the import PR when ready. Configure:

| Setting | Value |
| --- | --- |
| Framework | Vite / React |
| Build command | Empty (Wrangler runs `npm run build` via its custom build configuration), or `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Static assets directory | `dist` (in Wrangler configuration) |
| Worker entrypoint | `src/worker.ts` |
| Root | Repository root |
| Production branch | `main` |
| Node | `24` (`NODE_VERSION=24` if required) |

`wrangler.jsonc` pins the new account and Worker name. The deploy command bundles the Worker and uploads `dist` as Static Assets. `src/worker.ts` routes the existing image API handler; Workers Builds does not discover the old `functions/` directory automatically. Uploading only `dist` does not deploy the API. The previously published `chatgpt.site` app and old Pages deployment remain separate.

## Create the D1 ledger

In **Storage & databases → D1 → Create database**, create `sidequest-images` on the new free account. Add this binding to `wrangler.jsonc` using the new database's actual ID:

```json
"d1_databases": [{
  "binding": "IMAGE_DB",
  "database_name": "sidequest-images",
  "database_id": "<new-account-database-id>",
  "migrations_dir": "migrations"
}]
```

Do not use the old account's database ID. Open the new database's D1 console and execute `migrations/0001_image_requests.sql`. Alternatively, after authenticating Wrangler to the intended account, deliberately run:

```sh
npx wrangler d1 migrations apply sidequest-images --remote
```

This is a manual database operation, not a build step. Missing D1 binding/schema or exhausted D1 quotas fail closed before AI. No R2, KV, Durable Objects, paid database or external storage subscription is needed.

## Bindings and server configuration

`wrangler.jsonc` is the source of truth for Worker bindings. It declares **Workers AI `AI`**; add **D1 `IMAGE_DB`** only after the new database is configured above. After deploying, confirm them under **Worker sidequest → Settings → Bindings**; binding changes need a redeploy. In a dashboard-managed project without a Wrangler source of truth, the equivalents are **Add binding → Workers AI**, name `AI`, and **D1 database**, name `IMAGE_DB`. Do not mix conflicting dashboard bindings with checked-in Wrangler configuration.

Keep both checked-in flags false initially: `AI_GENERATION_ENABLED` and `WORKERS_FREE_PLAN_CONFIRMED`.

Add these **Production server-side secrets** in **Worker sidequest → Settings → Variables and Secrets**. Some values are identifiers rather than credentials; storing them as secrets keeps server configuration out of the browser build. Never use `VITE_` names, expose Access assertions to client code, or commit tokens.

| Secret | Value |
| --- | --- |
| `APP_ORIGIN` | Exact final HTTPS Worker origin or custom domain; no trailing slash/path |
| `CF_ACCESS_TEAM_DOMAIN` | Zero Trust team origin, e.g. `https://your-team.cloudflareaccess.com` |
| `CF_ACCESS_AUD` | Access application Audience (AUD) tag |
| `ACCESS_ALLOWED_EMAILS` | Comma-separated emails permitted to generate |

Use one canonical origin, including if you select a custom domain. Alternate and preview hosts cannot generate. Leave Preview secrets absent and generation disabled. Do not bind Preview to the live production database or enable live preview inference. If configuring non-production Workers Builds deployments, use the disabled `preview` environment and isolate its bindings. Ensure enabled Production flags do not propagate to Preview.

**Do not run local AI inference** with `wrangler pages dev --ai AI` or live bindings while developing: Workers AI uses the actual account even in local development. Unit tests use mocks/SQLite and browser tests intercept the API, so no local inference is needed.

## Configure Cloudflare Access

Use Zero Trust’s free tier for this personal app. Under **Zero Trust → Access → Applications**, add a **Self-hosted** application for the production hostname with **all paths** protected. Add an **Allow** policy restricted to your exact email(s), matching `ACCESS_ALLOWED_EMAILS`, using your identity provider or supported one-time PIN. Do not use Allow Everyone or Bypass.

Copy the application’s **Audience (AUD)** and team domain into the Production secrets. Protect the production `workers.dev` hostname and any custom-domain entry points. Preview restrictions alone do not protect production. The Worker independently verifies token signatures, issuer, audience, expiry and email allowlist even if the gateway policy is missing. It does not trust an email/user-ID header alone. The old account's Access application does not protect the new hostname.

Whole-app Access protection provides a top-level Safari login. The worker never caches login pages or API responses. The installed Home Screen app may need its own online sign-in; Safari and installed apps can have distinct session/storage behavior.

## Enable deliberately, then validate

Deploy once with generation disabled. Confirm auth blocks unauthorized API access and that the account remains Workers Free. Only then change the two flags to string `"true"` **in the reviewed Production Wrangler configuration**, commit that deliberate change and redeploy. Keep Preview false. Do not rely on dashboard text variables to override checked-in `vars`.

The PR performs none of this enablement. You may keep AI disabled and use manual imports indefinitely.

After enabling, make one intentional request while signed in. Wait for its save confirmation, go offline, reopen Gallery and export the image/prompt. Test deletion with a disposable image. After a lost connection use **Check request**, not Generate again. Cloudflare error 3036 blocks generation until the next UTC reset; 5035 is treated as unavailable, never as a reason to upgrade.

## Install and maintain

Open the final URL in Safari → Share → Add to Home Screen → keep Open as Web App on if shown → Add. Open the new icon online and wait for Settings → Offline access → Ready. Reopen online to renew expired Access sessions, then check pending requests. Gallery viewing stays available offline.

Monitor Workers AI, D1 and Worker free usage. Set `AI_GENERATION_ENABLED` false and redeploy if the free-plan status changes. Never enable paid automatic overages. Preserve the request/circuit tables; deleting rows to bypass limits undermines duplicate/quota protection.

Temporary result copies are unavailable after 24 hours, lazily deleted on later authenticated traffic; seven-day tombstones are also cleaned then. Idle data persists until another request. For stricter retention delete expired blobs manually in D1; Time Travel backups follow Cloudflare retention. Local image deletion does not delete that temporary recovery copy.

The old Sites/Pages URLs and new Worker origin have separate browser storage. Export valuable data before changing origins or clearing site data. The earlier shell had no gallery, but future migrations should export images and companion prompt JSON.

## Official references

- [FLUX.1 schnell schema and response](https://developers.cloudflare.com/workers-ai/models/flux-1-schnell/)
- [Free allowance and pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)
- [Workers AI errors](https://developers.cloudflare.com/workers-ai/platform/errors/)
- [Worker bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/)
- [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/)
- [Validate Access JWTs](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)
- [D1 limits](https://developers.cloudflare.com/d1/platform/limits/)
