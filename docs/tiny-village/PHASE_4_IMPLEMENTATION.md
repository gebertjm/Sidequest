# Tiny Village — construction and economy

Historical phase-4 format: [phase 5](PHASE_5_IMPLEMENTATION.md) writes schema 4
and preserves schema-3 economy state during migration.

Implements [phase 4 / issue #6](https://github.com/gebertjm/Sidequest/issues/6)
on the merged renderer and walking fix (`069328b`). Phase 3's physical-device
profiling remains open; the owner explicitly requested the next gameplay phase.
This change does not claim that those measurements are complete.

## Player loop and tuning

Players gather wood/stone, forage food, restore the cottage and then choose
workshop/garden projects. The eight fixed building lots use the approved costs
in TINY_VILLAGE_DESIGN.md. Review/confirm precedes spending. All costs and unmet
prerequisites are visible. Already-restored buildings cannot charge again.

Workshop handcrafting costs 2 wood + 1 stone per good and is immediate. Optional
queued work reserves those inputs upfront, holds at most ten goods and completes
one good/minute while Mara is assigned. Cancellation returns only unfinished
inputs; completed work is settled first. There is no upkeep or attendance debt.

Jun can tend the garden actively or produce one food/minute while assigned.
Restoring the mill doubles both yields and animates its wheel. The storehouse
raises per-resource storage from 60 to 100. The bakery saves one nonstacking
prepared-provisions tag for a future expedition, costing 2 food + 1 wood.
Expedition execution remains phase 6; the tag cannot be consumed yet.

The project board suggests a useful next step. Cottage restoration unlocks
Shelter; restoring the landing and square reaches Community. A free village
gathering gives restored places their flourishing appearance. It is an early
community event, not the chapter-1 story ending or a completed lighthouse plot.
Resident dialogue/relationship quests remain phase 5.

The default scene now shows actual saved building states. Appearance studies
remain explicitly cosmetic overrides; selecting My village returns to real
progress. Render updates reuse the existing renderer and keep walking lanes.

## Persistence and bounded time

Save schema **3** adds restored IDs, community status, assignments, reserved
work queue, sub-cycle work, prepared provisions and pending resource rewards.
Schemas 1/2 migrate without losing discoveries, seed, identity or supplies.
Legacy quantities above 60 move into pending storage; schema 3 strictly enforces
60/100 inventory capacity. The existing independent IndexedDB transaction,
generation/revision conflict checks, checkpoint and recovery-export flow remain.
Old app builds reject newer backups; update the app rather than reset the save.

Every economy command carries an explicit timestamp. Eligible work is settled
under the previous assignment/rate before spending, upgrading, pausing or
cancelling. Credited-through time advances atomically with the candidate.
Resume credits at most eight hours, never loops through missed ticks, and never
lowers its watermark for backward clocks. Explicit clock rebasing grants no work.

Garden remainder is fractional food measured in food-milliseconds (60,000 earns
one food), so a partial minute at the old mill rate is retained without applying
the new rate retroactively. Workshop remainder is milliseconds toward its
current reserved good. Pausing retains earned partial work. Full storage stops
new work and discards blocked elapsed time; it does not bank hours for later.
Completed work settles on return, on economy actions or Collect completed work.
No production poller or live backend is needed.

Manual reward overflow is never discarded: it stays claimable in pending
quantities. Claims transfer only available room and subtract exactly that amount.
Pending quantities are bounded at 10,000 per resource; reaching that limit rejects
additional grants atomically. Gather/forage are always available, so optional
spending cannot permanently remove the route to a main project.

## Verification and review

`tests/economy.test.ts` covers exact costs, restoration replay, all eight buildings
through 23 free gather interactions without advancing time, overflow/partial
claims, worker pause/resume, fractional rate changes, queue reservation/refund,
eight-hour limits, backward/repeated timestamps, storage blocking, provisions,
legacy migration and invalid current inventories.

Production browser tests cover a cancelable confirmation and focus return, the
five-building critical route, the community gathering, reload persistence,
restoration save failure/retry and schema-2 excess-stock import. The automated
walkthrough demonstrates useful cottage/workshop/garden actions within five
minutes and no mandatory timed wait; it is not a human pacing or engagement study.
Owner play review remains necessary before phase completion.

Local validation passed on Node 24: `npm run check` (71 unit tests, TypeScript,
production build and Worker dry-run), `npm run test:e2e` (21 browser tests), and
`npm run test:worker-preview` (local Worker routing and static assets). No live AI
was called. These checks do not replace phase 3's physical-device profiling or
the owner's phase 4 pacing review.

Independent code review identified over-capacity schema-3 imports and premature
gather-success text; both were corrected, with a migration regression added.
Confirmation cancellation now returns keyboard focus. Follow-up review found no
remaining blocker, without independently executing the suites.

The first CI run exposed a fault-injection fixture race: installing a write
failure immediately after clicking Start could intercept creation instead of
restoration. The fixture now waits for committed creation and targets only the
cottage-restoration candidate; the unchanged assertions still verify the saved
balance before failure and exactly one restoration after retry.

This is a major-mechanics PR under AGENTS.md: request manual owner review, keep
it out of auto-merge, record all actual test results in the PR/issue and leave
issue #6 open until review, required checks and merge are complete. No backend,
credentials, production bindings, billing or deployment automation changes.
