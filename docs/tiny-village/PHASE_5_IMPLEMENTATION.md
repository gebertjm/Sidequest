# Tiny Village — villagers and narrative systems

Implements the narrative system for [phase 5 / #7](https://github.com/gebertjm/Sidequest/issues/7).
This branch includes phase 4 as a dependency. PR #18 remains unmerged pending
manual owner review: the request to build the next phase did not authorize its
release. Do not merge this dependent phase as a way around that review.
Phase 3's physical-device profiling and phase 4's human pacing evidence remain
separate, open requirements.

## Playable scope

Mara, Ivo and Nell can be introduced immediately. Jun arrives after cottage
repair. Their voices and needs follow STORY.md: practical shelter, safe crossings,
curiosity about the delayed letter, and shared responsibility for provisions.
Conversations never depend on time of day or work assignments. The fixed four
walking routes remain cosmetic, collision-safe and cheap; offscreen residents
have no pathfinding or persistent schedule simulation. The real village hides
Jun's sprite until the cottage is repaired; cosmetic appearance studies retain
the renderer's original comparison fixture.

The four implemented main goals are `q1.roof`, `q1.tools`, `q1.roots` and
`q1.crossing`. Completion is an explicit journal action with objective checks
and a visible one-time reward. Introductory conversations, the cottage letter,
lens and seed packet have stable IDs. Essential information is independent of
optional help. Next goals unlock only after their prerequisites; future mystery
answers never appear in the journal.

Nell's practice lantern and Jun's salvaged-seed task are playable now. Nell's
task costs one crafted good exactly once, retaining the lens; Jun's costs no
supplies. Their tasks earn the named **Trusted** relationship beat, an extra
cottage light and garden flowers. Other residents remain **Introduced** and
react to their restored workplace or discovered letter. There is no affection
meter, ongoing gift requirement or relationship decay. The later **Resolved**
arcs remain campaign work.

`personal.mara.tool` and `personal.ivo.boat` are authored, explicitly deferred
personal tasks. Their guaranteed finds belong to phase 6's Quarry Path and
Willow Bank. They cannot be completed or claimed in this build, and the journal
says why. The reusable systems are ready for those sources; expeditions, their
clues, the last three main quests and the chapter-ending civic choice are not
implemented here.

Jun's welcome branches into a shared harvest or quiet seed exchange. A review
step explains the immediate consequence before confirmation. Both options keep
all required progress available. After garden restoration the chosen sign/shelf
and contextual conversation persist through reload, alongside the original
choice in shared history. This is distinct from phase 7's table/bench choice.

## Contracts and saves

`storyContent.ts` defines stable IDs, plain-text localization keys, the cast,
observations, quests, prerequisites, objectives and costs/rewards. `narrative.ts`
is a pure transition helper with an allowlisted condition/action vocabulary.
It does not evaluate authored code or query browser time. UI labels and initial
English prose are not a claim of completed localization.

Save schema **4** adds `narrative`: introduced residents, obtained evidence,
exclusive choices and completed quest IDs. Schemas 1–3 migrate in memory,
preserving resources, overflow, jobs, partial production, discoveries and clocks.
Legacy saves get an empty journal: already repaired buildings satisfy objectives,
but introductions and letter-reading are not invented or auto-rewarded.
Content version stays 1; the database version and transaction protocol stay 1.
Older builds reject schema 4 instead of resetting it. Export before changing
origins or deliberately rolling back the app.

The reducer validates every action and computes a cloned candidate. Quest ID,
one-time spending and rewards commit in the same existing IndexedDB transaction.
Persistent completed IDs prevent replay after the short command history expires.
Overflow uses the existing bounded pending-reward ledger; a full pending ledger
rejects the entire candidate. Failed writes retain the last committed scene and
journal, expose a recovery backup, and offer an explicit retry. Generation and
revision checks still protect against stale tabs/imports. Dialogue and font-size
presentation are ephemeral; committed choices are not.
Replacing a backup remounts the story and project panels using the slot's new
generation, including same-ID imports, so an old welcome or spending confirmation
cannot carry into the replacement village.

## Content and accessibility checks

`npm run validate:village` runs during `npm run check`. It checks unique IDs,
text keys, references, resource quantities, prerequisite cycles, incompatible
conditions, choice ownership and reachable sources. A fixed-point audit derives
choices from available introductions, requires every mandatory quest on both
welcome branches with all personal tasks skipped, and every non-deferred personal
task on at least one full branch. Required evidence cannot be gated indirectly
by optional help.
Deferred expedition tasks are explicitly excluded from playable reachability;
they cannot hide a blocked mandatory quest. This small finite vocabulary must be
extended and retested when later phases add encounters or new choices.

The DOM resident list and journal work when canvas assets fail. Conversations
support keyboard entry, confirmation and focus return; all text is immediate,
with a skip-to-summary control and no timed responses. Story text has three
sizes and wraps on phones. System reduced motion remains supported by the
scene. Place selection, camera state and dialogue presentation do not write a
save or rebuild the renderer's texture pack.

Validation includes real schema-3 migration, malformed story-state rejection,
branch persistence, replay beyond the command-history window, reward overflow,
objective/cost enforcement and deliberately broken content graphs. Browser
checks exercise both welcomes, keyboard focus, optional task payoffs, large text,
offline reload and failed reward save/retry. Run results are recorded on the PR
and phase issue. Human characterization/pacing review and major-mechanics owner
review remain required before release; this phase is kept out of auto-merge.

Two source reviews covered mechanics, compatibility and player flow, including
a second-model review. Findings corrected before handoff: choice ownership and
reachability, playable personal-task reachability, optional-task independence,
and stale confirmations after backup replacement. The mobile large-text browser
check also exposed full-width worker checkboxes; their controls now fit the card
while retaining a 44-pixel label target. Reviewers did not independently rerun
the complete browser suite.

Local validation on Node 24 passed: `npm run check` (content audit, 86 unit
tests, TypeScript, production build and Worker dry-run), the full then-current
24-test browser suite, all four narrative browser cases after the final review
fixes, and `npm run test:worker-preview`. The final CI suite contains 25 browser
cases. No live AI was called. Preview assets were checked on loopback and the
machine's network interface; no physical-device performance claim is made.
