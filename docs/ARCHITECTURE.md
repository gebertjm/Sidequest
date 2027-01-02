# Architecture and failure behavior

For the proposed Tiny Village game, see the separate
[game architecture decisions](tiny-village/ARCHITECTURE.md) and
[implemented phase 2 foundation](tiny-village/PHASE_2_IMPLEMENTATION.md).
The [phase 3 renderer](tiny-village/PHASE_3_IMPLEMENTATION.md) is isolated from
simulation, saves and the server.
The [construction/economy guide](tiny-village/PHASE_4_IMPLEMENTATION.md) records
the schema-3 migration, transactional resource rules and bounded production.
The [villagers/narrative guide](tiny-village/PHASE_5_IMPLEMENTATION.md) describes
schema 4, persistent choices, one-time quest rewards and content graph validation.
The production image request and storage contracts below
remain the current application architecture.

## Request lifecycle

The UI persists a UUID and prompt in IndexedDB before POST `/api/images`. A synchronous lock suppresses double taps; inability to save the pending request prevents sending it. The Worker verifies the production origin, signed Access identity and email allowlist, then reads bounded JSON and validates the prompt. The provider/model/four steps are fixed server-side.

The dedicated repository uses Workers Builds. `src/worker.ts` routes POST `/api/images` and recovery GET `/api/images/:id` to the unchanged `imageHandler`, preserving signed identity, idempotency, limits and provider behavior. It sends non-API requests to the `ASSETS` binding; unknown API paths return JSON 404 with `no-store` instead of the SPA shell. Wrangler uploads `dist` as Static Assets with the existing security headers and service worker. The original Pages adapters remain for reference but are not the Workers entrypoint. See [repository migration](REPOSITORY_MIGRATION.md) for account separation and deployment setup.

Existing IDs replay their response; changed prompts with an old ID are rejected. A single D1 `INSERT … SELECT … WHERE … ON CONFLICT DO NOTHING` checks all limits and reserves the ID in one serialized SQL write. This prevents cross-isolate races without relying on in-memory or eventually consistent counters. The prompt is fingerprinted with SHA-256; its text is not stored in D1.

Only after reservation does the modular provider call `env.AI.run('@cf/black-forest-labs/flux-1-schnell', {prompt, steps:4})`, once. It decodes the documented base64 response and validates JPEG/PNG up to 1.8 MB, below D1’s 2 MB row limit. It saves the result in D1 before returning it. The UI atomically stores the blob/prompt and removes the pending job.

## Failures

| Situation | Behavior |
| --- | --- |
| Missing config/binding/free-plan confirmation | Fail closed before inference; import still works |
| Invalid/expired/forged JWT or disallowed email | 401, no inference; sign in online and check pending request |
| Cross-origin request or alternate/preview host | 403 before database or AI access |
| Concurrent duplicate ID | One reservation; others get pending or a replay |
| Recent request or global pending generation | 429 and local cooldown; no inference |
| App/user daily limit | 429 until next UTC day; failed attempts count |
| Cloudflare 3036 free quota | Durable shared circuit until next UTC midnight |
| Cloudflare 3040 capacity / generic 429 | Shared short cooldown; no automatic retry |
| Cloudflare 5035 paid-plan requirement | Unavailable; no upgrade or paid fallback |
| Provider error/invalid image | Failed request recorded; no inference on replay |
| Client timeout/disconnect/redirect | Pending job retained across reloads; no resubmission/polling |
| Worker termination or database save failure after inference | Pending/uncertain reservation preserved; same ID never repeats inference |
| IndexedDB save failure after result | In-memory preview with Export and Save again; durable pending ID can recover |
| Recovery result expired | 410; consult local gallery; no regeneration during tombstone retention |

**Check request** uses authenticated owner-scoped GET `/api/images/:id`. GET cannot reserve or invoke AI. It returns image, 202 pending, 409 failed, 410 expired or 404 absent. UI timers only update local cooldown display; they never poll. A stuck job may be explicitly removed after a warning; a deliberately new request may consume another attempt. Tombstones expire after seven days, so idempotency is bounded, not an eternal exactly-once promise.

Limits in `src/server/types.ts` are 30 seconds/user, 10 attempts/user/UTC day, 20 attempts/app/UTC day and one global pending request during a two-minute window. A crashed reservation ages out of the global concurrency gate after two minutes; its own ID still cannot restart. Other apps share the account’s neuron allowance. The code cannot inspect the billing plan: the free-plan flag is an owner attestation, and both enable flags default false. No code calls billing APIs, enables paid usage or creates subscriptions.

## Storage, privacy and PWA

The image prompt generator (`src/client/prompts.ts` and `PromptGenerator.tsx`) composes text locally from curated choices using a seeded PRNG. It never calls AI, D1 or an external service. Explicit controls stay fixed and random fields vary with the seed. Human subjects are adults aged 25+; nude/draped coverage is opt-in and nonsexual. Nonhuman subjects ignore human appearance/coverage controls. Editable outputs and validated controls are saved in `localStorage` under `sidequest-prompt-generator-v1`. A storage failure leaves the current tool usable with a visible draft-save notice. Studio handoff fills the positive prompt only and never sends an inference request; negative prompts are copied separately.

IndexedDB `sidequest-images` contains images, prompts, source/model, timestamps, pending jobs and cooldowns. Gallery rendering uses revocable blob URLs. Prompts render as React text, never HTML. Imports validate byte signatures, size, decoding and pixel dimensions; SVG/HTML are rejected. Export image and companion JSON preserve the image and prompt without depending on Photos metadata support.

D1 contains owner/request IDs, prompt hashes, status/error metadata and temporary image blobs. Images are unavailable after 24 hours; later authenticated traffic deletes expired blobs and seven-day tombstones. Idle databases may retain expired blobs longer until cleanup, and Time Travel backups retain earlier data. Local Delete does not remove a temporary D1 copy. No token, prompt text or provider secret is logged/stored there.

Gallery data is local to the browser, not partitioned by Access identity. Anyone using this unlocked device/browser can view it, including after account switches. Export valuable images/prompts because browser/iOS eviction can remove IndexedDB. Deleting a record does not remove exported copies.

The production service worker precaches the shell and exact hashed assets. Its build ID also fingerprints HTML, PWA public assets and its template. Updates wait for explicit acceptance. It excludes API, Access paths, non-GET and cross-origin requests. Navigation uses the network online so Access sign-in can run, with cached-root fallback offline. It never caches API/login responses. The API uses `Cache-Control: no-store`.

`ClientImageProvider` in `src/client/provider.ts` separates generation/recovery from UI/storage. `ImageProvider` in `src/server/provider.ts` separates Workers AI from the auth, validation, ledger and routing layers. Future adapters must preserve request semantics and an explicit free-only policy. No arbitrary outbound URL proxy, client API key, Perchance adapter or undocumented endpoint is included.
