# Tiny Village — phase 2 foundation

Historical phase-2 contract: [phase 4](PHASE_4_IMPLEMENTATION.md) now writes
schema 3 and migrates the earlier exports while preserving their contents.

Implements [issue #4](https://github.com/gebertjm/Sidequest/issues/4) from the
owner-accepted [design](../TINY_VILLAGE_DESIGN.md). Phase 1 was accepted in the
conversation, recorded on PR #14 and merged as `6b0ec08`; issue #3 is closed.
The earlier phase-1 review record describes its publication-time review state;
the issue/PR contain the subsequent acceptance and completion receipt.

## Implemented player flow

Games → Tiny Village (`#games` / `#village`) loads a separate game chunk and CSS.
Create a named village with an optional seed, inspect three landmarks, leave and
resume, export a backup or preview/confirm an import. The illustration is a
lightweight SVG scene with an equivalent accessible place list. There is no
canvas-only action, live image generation, new renderer dependency or full
economy/story implementation in this phase.

Discoveries are seeded, permanent, resource-free and idempotent. Initial supplies
match the design. Background/resume records bounded elapsed time but grants no
production rewards yet. Construction, production, resident relationships and
the campaign stay in their existing later issues.

## Code and persistence contract

| Module | Responsibility |
| --- | --- |
| `src/client/village/model.ts` | Pure deterministic create/transition functions and stable landmark IDs |
| `codec.ts` | Bounded strict validation, export format and pure migration |
| `storage.ts` | Independent IndexedDB database, atomic active/checkpoint writes and conflict tokens |
| `session.ts` | A page-lifetime session, committed/unsaved state separation, retry and lifecycle handling |
| `Village.tsx`, `content.ts`, `village.css` | Accessible game UI, introductory discoveries and small original scene |
| `src/client/villageGuard.ts` | Tiny shared update guard without an eager game import |

The database is **`sidequest-tiny-village`**, IndexedDB schema 1. Its `slots`
store holds `active` and `checkpoint` records with local generation, revision
and save envelope. No existing image database/store or localStorage key changes.

The first supported export is `format: "sidequest-tiny-village"`,
`schemaVersion: 2`, `contentVersion: 1`. It contains save ID/revision, village
name, seed/PRNG state, discoveries, supplies, clock watermark and up to 128 recent
command IDs. A documented prerelease schema-1 fixture uses `lastSeen` instead
of `clock`; validation migrates it in memory, and a subsequent acknowledged
command or import persists schema 2. This is migration infrastructure, not a
claim that schema 1 was previously released. Database and export versions are
independent. Future schema/content versions are rejected without resetting data.

Imports are at most 5 MiB, measured in file bytes and again before JSON parsing.
Validation rejects unknown fields/IDs, duplicate discoveries/commands, missing
properties, invalid bounds and unsupported versions. No content is evaluated as
code or inserted as HTML. Plain React text displays names and discoveries.
Previewing or canceling an import writes nothing. Replacement is explicit.

## Transaction, checkpoint and recovery semantics

Each command operates on the current generation/revision. The repository checks
both inside the same read/write transaction that writes the previous valid
save as checkpoint and commits the candidate as active. A failed put aborts
both writes. An imported save rotates generation even if its ID/revision equal
the replaced save. Advisory BroadcastChannel notifications are optional; the
transaction remains authoritative when notifications are unavailable or late.

Only a committed candidate appears as a saved discovery. A failed candidate is
kept separately in page memory with retry and an explicitly labeled unsaved
recovery export. It survives hash navigation and blocks update acceptance.
The browser may kill a page without honoring an unload warning: export recovery
before closing; memory recovery is not advertised as a durable save.

On an ordinary stale-tab conflict, load the winning committed state and ask for
the action to be retried. If a previously failed candidate conflicts on retry,
retain it for export and explicit discard; never silently drop or rebase an
entire imported village over another tab's progress. Retry is then disabled
until the player exports/discards and loads latest. Reimporting that backup
requires another reviewed replacement. A failed conflict reload also retains
the candidate and offers that same recovery path.

Damaged/future active saves and damaged slot metadata are exposed as errors
without automatic reset. Raw stored save data can be exported. An earlier valid
checkpoint is available only through confirmed replacement; an invalid current
save never replaces a good checkpoint. The checkpoint is the previous committed
snapshot, including harmless resume updates; it is not a multi-step history.

## Clock, navigation and service-worker behavior

Time is an explicit reducer input. Resume caps credited elapsed time at eight
hours, advances a monotonic watermark and refuses backward/repeated credit.
Explicit clock rebasing grants nothing. Production/fractional work remains
phase-4 work; the phase-1 contract specifies its future remainder semantics.
There are no attendance penalties or real-time waits in this foundation.

The session outlives the game component so a transaction or recovery draft is
not lost on hash navigation. Focus/visibility return can issue a resume command;
it cannot bypass revision checks or a pending recovery. Essential actions are
persisted as they happen, rather than relying on a final unload save.

Vite's existing exact-hash manifest includes the tiny lazy game chunk and CSS.
No shell/API/Access cache exclusions change. Successful full shell installation
therefore includes this entire small foundation, even before the first game
visit. Future larger art/district packs still follow ADR TV-006's boot/optional
pack split; this phase does not claim the unbuilt campaign is downloaded.

An update remains explicit. A shared guard prevents acceptance while a game
save is pending or an unsaved recovery exists, while preserving image guards.
After acceptance, new mutations/resume writes are locked and UI is inert until
activation/reload, preventing a delayed controllerchange from racing a new save.
Activation timeout releases the lock with feedback instead of reloading later
over active work. A defensive final guard check also prevents an unsafe reload.

## Verification and handoff

Tests cover deterministic replay, idempotent discoveries, bounds and legacy
migration; transactional failures/checkpoints; stale revisions and coincident
import revisions; damaged metadata; failed-recovery conflicts with/without a
successful reload; and update-time mutation locking. Production browser flows
exercise persistence/offline entry, validation/confirmation, migration, failed
writes/recovery export, explicit delayed update activation, stale tabs, checkpoint
recovery, preserved prompt drafts and responsive layouts.

Use Node 24 and run `npm run check`, `npm run test:worker-preview` and
`npm run test:e2e`. Record actual results, independent review and completing
PR/commit in issue #4. Close only after merge and its acceptance evidence.
Physical-device performance and the final painterly visual target belong to
later phases; this lightweight foundation is not a performance certification.

Local receipt (Node 24.22.3, existing unchanged npm lockfile):

- `npm run check`: **53 unit tests passed**, TypeScript/Vite and the dry-run
  Worker bundle passed. Used a writable XDG configuration/log directory and
  disabled Wrangler metrics as in phase 1.
- `npm run test:worker-preview`: passed without live bindings.
- `npm run test:e2e`: **14 tests passed** with installed Chromium, including all
  eight preexisting studio/prompt flows and six new village flows.
- Fifteen local documentation links resolved; whitespace checks passed. The
  desktop capture was visually inspected and browser checks found no horizontal
  page overflow at widths 320, 390 and 1280.
- Independent code review identified recovery-draft conflicts, an update-time
  race, damaged generation metadata and import focus handling. Fixes and their
  regression tests were reviewed again with no remaining blocker. The reviewer
  did not independently execute the suite or benchmark physical devices.

Production-browser tests use a temporary update-worker fixture in ignored
`dist/`, cleaned after each test. It uses the real shell manifest with delayed
activation to exercise the update race without changing production automation.
No live AI was called and no production infrastructure was modified.
