# Tiny Village — architecture decisions

Design for future phases; no runtime changes are introduced by phase 1.
See the [design hub](../TINY_VILLAGE_DESIGN.md),
[current application architecture](../ARCHITECTURE.md) and
[performance budgets](PERFORMANCE.md).

## ADR TV-001: deterministic local simulation

Use plain TypeScript state transitions independent of React, IndexedDB, clocks
and the renderer. An adapter supplies validated commands with explicit command
IDs, expected revision, time and seeded random state. A transition returns next
state plus durable events. Replaying a seed and the same commands gives the
same result. Do not call Date.now, Math.random or browser APIs inside the reducer.

Suggested future modules are `src/client/village/model/`, `content/`, `storage/`,
`view/` and `Village.tsx`; paths are proposals, not present implementation.
Commands include RestoreBuilding, Craft, AssignWork, AdvanceTime, ChooseDialogue,
StartExpedition, ChooseEncounter and ClaimReward. Validate prerequisites and
costs inside the model. Disabled buttons alone do not enforce consistency.

A quest flag and its completion reward commit in the same transition. Pending
rewards store remaining quantities so capacity-limited partial claims cannot
duplicate the original grant. Story evidence is a set of durable IDs. Civic
choices use a single enum value per decision, never incompatible booleans.

Prefer a pure reducer over an entity-component framework for the first game:
the fixed-lot simulation is small and rules remain easy to inspect. Reconsider
only after a measured workload justifies more complexity. No server simulation,
live AI call or new production binding is required.

## ADR TV-002: React for interaction, dedicated renderer for the world

React owns navigation, selection panels, dialogue, journal, settings and the
accessible village list. A lazily loaded 2D renderer owns the scene, camera,
depth sorting and bounded visual effects. Both read the same selected entity
and committed view model. Canvas text never becomes the only source of a cost,
requirement, clue or action. Pause presentation while the page is hidden; do
not block simulation correctness on requestAnimationFrame.

**Preferred candidate: PixiJS**, because sprite batching, atlases, scene transforms
and filters suit an isometric diorama. It is not added as a dependency in phase
1. Compare its minimal sprite scene with Canvas 2D in phase 3 using exactly the
same fixture, gestures and asset sizes. Accept PixiJS only if the baseline
device, memory, teardown and download budgets are met. Canvas 2D is the fallback;
do not add a second full engine or switch to 3D for decorative depth alone.

Cap device pixel ratio, use shared atlases, cull offscreen objects and keep
particles/shadows optional. Track and dispose textures, listeners, animation
loops and observers on exit. If the canvas/context is unavailable or lost,
retain the DOM village list and actions with clear scene-recovery feedback.

## ADR TV-003: structured, versioned authored content

Stable IDs identify building types, lots, residents, quests, encounters, clues,
districts and civic decisions. Definitions contain text keys, costs, conditions,
effects and asset keys. Save files store IDs/state, not duplicated full prose
or serialized renderer objects. Schema version and content version are separate.

Use a small allowlisted condition/effect vocabulary. Never evaluate content as
JavaScript or render imported HTML. A future build validator checks references,
unique IDs, resource bounds, quest prerequisite cycles, reachable main-quest
branches, required clue availability and asset manifest entries. Text is plain
text with React escaping. Localization keys are stable even before translation.

Later district definitions must reuse the same model and render adapter. New
chapter cost/encounter inventories remain required authored work in their phases;
the story bible alone is insufficient to claim implementation completeness.
Renaming an ID requires a tested migration, not an implicit reset.

## ADR TV-004: independent, transactional local saves

Proposed IndexedDB database: `sidequest-tiny-village`; versioned stores for current
snapshot, last-known-good checkpoint and metadata. Keep it separate from
`sidequest-images`, pending image jobs and `sidequest-prompt-generator-v1`.
Version 1 supports one village slot. Multiple slots and remote sync are deferred.

An export envelope contains format ID, schema version, content version, save ID,
revision, seed/PRNG state, logical world state and last credited work timestamp.
Local slot metadata also has a generation token that is never restored from an
import: every import/reset rotates it, even if an imported save ID/revision
matches the current village.
Exclude canvas resources, DOM state, Access tokens and secrets. Validate data
types, finite integers, bounds, IDs and size before migration. Start with a
5 MiB import limit and revise only against a measured late-game save fixture.

Compute a transition from the current slot generation and revision. In one short
IndexedDB transaction verify both expected values, persist the next snapshot and update
the recoverable checkpoint/metadata. Only then acknowledge irreversible actions
as saved. Serialize local commands and record applied command IDs with the
relevant transaction state. Export committed state by default; if storage fails,
clearly offer an unsaved recovery export without claiming it is durable.

BroadcastChannel signals other tabs, but transaction generation/revision checks
remain authoritative if messages are late or missing. The generation check
prevents a stale tab from overwriting an imported backup whose revision happens
to match. A stale tab reloads the committed
revision and asks the player to retry an uncommitted action; no last-writer-wins
overwrite. Do not rely on unload events or navigator locks alone. Coalesce
cosmetic camera changes separately from durable gameplay transitions.

Migrate an imported save in memory; verify it completely, ask before replacing
the active village, then commit atomically. On failure keep the previous village.
Reject future schemas with a useful message and preserve the input for export.
Recovery/reset require explicit user action. New builds must never silently
reset an unknown save, and older rollback builds must refuse newer schemas.

Storage is device/origin-local and can be evicted by the browser. Show export
help and real write failures. Changing an Access identity does not partition
local game data; match the existing local-gallery privacy explanation.

## ADR TV-005: time and scale as bounded events

Use explicit elapsed-time commands rather than continuous full-world ticks.
Time affects optional workplace output, never required clue availability or
relationships. Persist a credited-through wall-clock watermark and each
worksite's sub-cycle productive seconds. Two eligible 30-second intervals must
produce the same result as one 60-second interval. Settle work under the old
assignment/recipe before changing assignments, inputs or output multipliers.

For a timestamp at or above the watermark, clamp the elapsed interval to eight
hours and available capacity/inputs. Advance the watermark to the supplied
timestamp in the same transaction as rewards, including when capped. A blocked
worksite discards blocked time rather than banking hours of future output; at
most a sub-cycle remainder from eligible work is retained. A backward timestamp
grants nothing and does not lower the watermark or erase an existing remainder.
Returning to the same timestamp must not credit it twice. Test short visits,
assignment swaps, full storage and backward-then-forward clock sequences.

After a large clock correction, offer an explained Reset production clock
action if the watermark is in the future. It rebases the watermark to now and
grants no elapsed output; required gameplay remains available meanwhile.
Wall-clock manipulation is not an adversarial security problem for a local
single-player game; consistency is still required.

At scale, index active work by next event and summarize offscreen districts.
Residents have lightweight role/routine state, not expensive offscreen pathfinding.
Use the same rules for visible and invisible production. Limit recalculation to
changed dependencies; never scan all historical quests each frame.

## ADR TV-006: game assets and the existing PWA lifecycle

Add a Games entry and a `#village` screen following current hash navigation.
Lazy-load its code so opening the studio does not initialize the game. For the
small initial shell, extend the existing hashed manifest with a minimal game
boot group and keep explicit update acceptance; do not silently activate a
waiting worker. First input can occur online before a complete game pack is
cached. Shell ready, playable online and full game offline ready are separate
states. Reserve the cold-entry network budget for the boot group; start larger
optional downloads only after first input or an explicit Download game action.

When opening content exceeds the boot budget in phase 3, introduce a versioned
optional opening asset pack. Before multi-district expansion, split it into
district packs with sizes/hashes and an explicit Download game action. Separate
shell readiness from game-pack readiness. Do not label the full campaign offline
ready until all campaign-required assets are verified locally. A player may
play downloaded portions online while the rest downloads; incomplete packs show
their status and retry without destroying the installed version.

Keep an active compatible pack until the replacement pack and save transition
are safe. A failed update must leave a usable old pack; never mix asset keys
from one content version with another. In-flight durable actions must finish or
fail clearly before update/reload. Do not bypass an unsaved-image guard when
adding a game save guard. Preserve API/Access cache exclusions and no-store
responses. No cache of login pages, authenticated image results or credentials.

## Phase boundaries and compatibility checks

Phase 2 builds persistence and the minimal screen; phase 3 validates rendering;
phases 4–6 implement model/content systems; phase 7 proves the slice; phase 8
tests expanded districts and asset packs. This ordering keeps engine complexity
behind a working small game.

Every schema/content change needs synthetic old-save fixtures, migration and
future-version rejection checks, interruption/resume tests and a documented
rollback expectation. Browser flows retain studio import/export, gallery,
prompt drafts, pending request recovery and explicit update acceptance. Required
repository CI stays intact. Phase 1 changes only documentation and references.
