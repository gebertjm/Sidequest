# Sidequest

A mobile-first React/Vite PWA with an image studio, offline gallery and image prompt generator. This is the dedicated [gebertjm/Sidequest](https://github.com/gebertjm/Sidequest) repository, imported from the Sidequest app in `PWA-App` and adapted for Cloudflare Workers Builds with Static Assets. DailyTTRPG remains in its original repository.

See [repository migration](docs/REPOSITORY_MIGRATION.md) for the import source, account separation and deployment handoff. The new Cloudflare account must be configured independently; generation starts disabled.

## Image studio

- Prompt → Generate → preview. A server-side Worker calls the **`AI`** Workers AI binding with **`@cf/black-forest-labs/flux-1-schnell`**, four steps, after backend setup and deliberate enablement.
- Images, original prompts and pending request IDs are saved in **IndexedDB**. Saved gallery viewing, import, export and deletion work offline after the shell is installed.
- Import JPEG, PNG or WebP up to 10 MB; the current prompt becomes the caption. Export image uses the iOS share sheet where available or downloads the image. Export prompt saves a companion JSON file. Delete removes the local image/prompt after confirmation.
- Enable the optional **Open Perchance** link in Settings. It opens `https://perchance.org/ai-text-to-image-generator` independently. Download there and import manually here. Sidequest does not send prompts to Perchance, call its APIs or scrape it.
- No automatic generation retries or background generation. Persistent request IDs prevent duplicate inference after double taps, reloads and interrupted responses. **Check request** only retrieves an existing result with GET; it cannot invoke AI.

## Image prompt generator

Open **My tools → Image prompt generator** to compose editable prompts for image models. This local tool works offline and makes no AI/API calls or image-generation charges. Choose a preset or set individual controls; Random fields vary while selected values stay fixed. A blank seed creates a fresh variation, and the same seed plus controls recreates the same text. This is a text-composition seed, not an image-model seed.

People are the default focus, with adult age, presentation, body type, skin tone, hair, pose, clothing, anatomical emphasis and opt-in nonsexual draped/nude figure studies. All generated human subjects are adults aged 25+. Animals, landscapes, objects, fantasy characters, styles, lighting, palettes and settings provide variety. Custom details are included verbatim. Negative prompts are separate for models that support them; Sidequest’s studio accepts only the positive prompt. Copy either output or choose **Use in image studio**, which fills the prompt without generating an image. Drafts and controls are saved on this device; export or copy anything important.

## Develop and verify

Tiny Village: Lanternfall is an offline village-building adventure in development
inside Sidequest. Start with the [game design and phase roadmap](docs/TINY_VILLAGE_DESIGN.md)
for the story, opening content, visual targets, architecture and performance
budgets. The village foundation, construction/resource economy, opening cast and
journal are implemented;
the full campaign remains planned. See [phase 2 implementation](docs/tiny-village/PHASE_2_IMPLEMENTATION.md)
for the save format and validation record.

Open **Games → Tiny Village: Lanternfall** to create a village, inspect its three
starting landmarks and resume your discoveries later. A world seed makes the
discoveries reproducible. The game loads separately from the studio and works
offline once Settings → Offline access reports Ready.

The village view now has touch/keyboard pan and zoom, a shared accessible place
list, reduced effects and a restoration appearance preview. See the
[renderer and asset-pipeline guide](docs/tiny-village/PHASE_3_IMPLEMENTATION.md)
for the original artwork, comparison method and physical-device profiling still
required before phase 3 can close.

Use the project board to gather supplies, review building costs, restore places
and assign optional workers. The mill improves harvests, the storehouse expands
capacity and the square hosts a community gathering. **My village** shows saved
building progress; the other appearance options are cosmetic previews. The
[phase 4 guide](docs/tiny-village/PHASE_4_IMPLEMENTATION.md) describes production,
overflow recovery and its original save schema 3.

**People and journal** introduces Mara, Ivo, Nell and Jun, records story goals,
and keeps conversations available while residents work. Jun's welcome changes
the later garden detail; helping Nell and Jun adds a small light and flowers.
The [phase 5 guide](docs/tiny-village/PHASE_5_IMPLEMENTATION.md) documents the
schema-4 migration and the two personal finds reserved for future expeditions.

Village backups are separate from gallery exports. Use **Export village backup**
before changing devices or origins. Imports are validated and previewed before
replacement; **Restore checkpoint** explicitly returns to the prior saved state.
If storage fails, retry saving or export the separately labeled unsaved recovery
backup. Local data has no cloud sync and is not partitioned by Access identity.

Use **Node.js 24** and npm. Tests/builds need no Cloudflare credentials.

```sh
npm ci
npm run dev
npm test
npm run build
npm run check:worker
npx playwright install chromium
npm run test:e2e
```

The development server runs only the UI. Generation fails safely without a configured Worker backend; import/gallery work normally. Production browser tests mock all AI responses and never contact Cloudflare or Perchance. To use an existing Chromium executable, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` before `test:e2e`.

`npm run check` runs unit tests, frontend/server TypeScript checks, the production Vite build and a dry-run Worker bundle. Browser tests run against that production build. In a restricted environment, set `WRANGLER_LOG_PATH` to a writable path and `WRANGLER_SEND_METRICS=false` if needed. Compilation does not deploy or invoke AI. The original Pages route adapters remain in `functions/` for reference; Workers Builds uses `src/worker.ts`.

Pull requests to `main` and pushes to `main` run three checks. **checks**
runs `npm run check`, **PWA JavaScript syntax** parses tracked JavaScript, and
**PWA offline and Worker preview** runs `npm run test:worker-preview` and
`npm run test:e2e` using the artifacts from **checks**. The Worker preview uses
local assets and no Cloudflare bindings. It verifies that the compiled Worker
serves the application and refuses image API calls without configuration.

## Deploy and install

The owner linked this repository to Worker **`sidequest`** in a different Cloudflare account, **`0bc166c8bee5a27f7305372022f21e1c`**. Workers Builds should run **`npm run build`**, followed by **`npx wrangler deploy`**, from the repository root on `main`. Wrangler runs the configured `npm run build` automatically, bundles `src/worker.ts` and uploads `dist` as Static Assets. The dashboard build command may be left empty to avoid building twice. Both generation flags are disabled and no D1 database is selected. Configure that account's D1 ledger, Access application and server-side secrets before deliberately enabling generation after Workers Free confirmation. Tests/builds never invoke live AI.

The earlier deployment at **https://pwa-app-bjc.pages.dev** still belongs to the original Cloudflare account and repository. Moving code here does not transfer its database, secrets, Access policy or browser storage.

See **[Cloudflare setup](docs/CLOUDFLARE_SETUP.md)** when maintaining or moving this deployment. Disable production generation before changing to an account whose Workers Free status has not been confirmed.

Once deployed, open the final Worker HTTPS URL in Safari, sign in to Access, and use **Share → Add to Home Screen**. Keep Open as Web App enabled if shown. Open the installed app online once and wait for Settings → Offline access → Ready. Generation needs a connection and a valid sign-in; the local gallery does not.

The old Sites/Pages origins and new Worker origin have separate browser storage. Export data before changing origins or clearing site data. Existing `sidequest-preferences-v1` preferences remain compatible when an origin is reused. IndexedDB can be evicted by browsers/iOS; export important images and prompts because offline storage is not a backup.

## Security, free usage and data

Read **[architecture and failure behavior](docs/ARCHITECTURE.md)**. API requests validate signed Cloudflare Access JWTs, issuer/audience/expiry and an explicit email allowlist. POSTs require the exact configured origin. Preview/alternate hosts fail closed. No secrets are exposed through Vite.

A D1 atomic SQL gate allows one attempt/user/30 seconds, 10 attempts/user/day, 20 attempts/app/day and one globally pending generation during its two-minute reservation window. Failed attempts count conservatively. Free quota exhaustion opens a shared circuit until midnight UTC. There is no paid fallback or automatic upgrade.

**Keep the account on Workers Free.** The code cannot inspect or enforce your Cloudflare billing plan. `WORKERS_FREE_PLAN_CONFIRMED` is an owner attestation; it is not a billing API check. Do not enable generation on a paid account. Other apps share the account’s free allocation.

Prompts go to Cloudflare only when you deliberately generate. IndexedDB images/prompts remain on this browser/device, without cloud gallery sync. D1 stores owner/request IDs, a prompt hash, status, and a temporary image for recovery; it does not store prompt text. Temporary images are unavailable after 24 hours and are cleaned on subsequent authenticated traffic. Metadata tombstones last seven days. Idle rows and D1 Time Travel backups can retain data longer; local Delete does not remove the temporary server copy. Anyone who can use this unlocked browser can view the local gallery.

| Path | Purpose |
| --- | --- |
| `src/App.tsx`, `src/styles.css` | Responsive shell, studio, gallery and settings |
| `src/client/` | IndexedDB, provider interface, import/export and PWA registration |
| `src/server/` | Access verification, Workers AI adapter, SQL gate and request handler |
| `src/worker.ts` | Workers entrypoint routing the image API and Static Assets |
| `functions/api/images/` | Original Pages route adapters, retained for reference |
| `migrations/` | D1 schema |
| `scripts/sw-template.js`, `vite.config.ts` | Versioned production precache; API excluded |
| `tests/` | Real SQLite/JWT/provider/IndexedDB tests and production browser checks |
