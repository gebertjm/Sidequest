# Tiny Village — phase 1 review record

Issue: [#3](https://github.com/gebertjm/Sidequest/issues/3).
Baseline inspected: `6206db1` on Sidequest `main`. This record covers design-only
work. No game implementation, physical-device benchmark or owner design approval
is implied by the checks below.

## Acceptance evidence

| Phase 1 criterion | Evidence | Status |
| --- | --- | --- |
| Design, story and architecture documents committed and discoverable | [Design hub](../TINY_VILLAGE_DESIGN.md), linked from README; [story](STORY.md), [architecture](ARCHITECTURE.md) and existing application architecture cross-link | Prepared; commit/PR receipt belongs in issue #3 |
| All phases have a concrete outcome; all chapters have an end condition | Design delivery table; story chapter contracts and `campaign.complete` | Documented and paper-reviewed |
| Finite opening inventory and consistent prerequisite graph | Eight building types, four residents, two destinations, seven main quests, four personal tasks; graph and ledgers below | Documented and paper-reviewed |
| Named fixtures/devices and numeric performance budgets | [Performance contract](PERFORMANCE.md); opening/midgame/late-game/finale fixtures | Specified, not measured |
| Owner review of major mechanics and visual direction | Review [design](../TINY_VILLAGE_DESIGN.md) and [original visual targets](visual-targets.svg) in the phase PR | Pending owner review; do not close the phase yet |

Phase 1 is complete only after the supporting PR is merged, applicable checks
and required review are recorded and the issue criteria are checked. A later
implementer updates issue #3 and the roadmap tracker #2 when closing it. A
shared GitHub identity or an agent review is not owner design acceptance.

## First five minutes: paper walkthrough

This is a proposed pacing walkthrough, not a timed observation.

| Approximate minute | Player action and payoff | Inventory W / S / F / G |
| --- | --- | --- |
| 0–1 | Read the letter and restore the cottage; first warm window; Jun arrives | Start 6 / 4 / 3 / 0 → 2 / 2 / 3 / 0 |
| 1–2 | Meet founding residents and Jun; Mara points out the workshop | 2 / 2 / 3 / 0 |
| 2–3 | Gather 2 W; restore workshop and unlock handcraft | 4 / 2 / 3 / 0 → 1 / 0 / 3 / 0 |
| 3–4 | Gather 2 W; restore garden; learn the safe-forage fallback | 3 / 0 / 3 / 0 → 1 / 0 / 3 / 0 |
| 4–5 | Inspect the journal's landing project, choose a next task or leave safely | 1 / 0 / 3 / 0 |

The player has improved three places, met the cast and learned the next goal.
Nothing requires idle time or background output. Actual reading/interaction time
must be observed in phase 7; revise the pacing if players feel rushed or bored.

## Complete opening chapter: conservative ledger

Assume no random bonus, background production, personal-task reward or optional
building. Both first story scouts are free and cannot withhold their clues.

| Step | Transition | Remaining W / S / F / G |
| --- | --- | --- |
| 1 | Starting supplies | 6 / 4 / 3 / 0 |
| 2 | Restore cottage | 2 / 2 / 3 / 0 |
| 3 | Eight wood gathers and four stone gathers, interleaved as desired | 18 / 10 / 3 / 0 |
| 4 | Restore workshop | 15 / 8 / 3 / 0 |
| 5 | Restore garden | 13 / 8 / 3 / 0 |
| 6 | Handcraft three goods, costing 6 W + 3 S | 7 / 5 / 3 / 3 |
| 7 | Restore landing, costing 4 W + 3 S + 1 G | 3 / 2 / 3 / 2 |
| 8 | Finish Willow Bank and Quarry Path in either order | 3 / 2 / 3 / 2 |
| 9 | Restore square, costing 2 W + 2 S + 2 G | 1 / 0 / 3 / 0 |
| 10 | Choose table or bench; lantern event; save `ch1.complete` | 1 / 0 / 3 / 0 |

Critical construction and its crafting inputs total **21 W + 12 S**. Starting
supplies leave a deficit of 15 W + 8 S; indivisible gathers provide 16 W + 8 S
in **12 gathering interactions**, leaving 1 W. This is below the proposed
30-interaction ceiling. Actual reward encounters should reduce gathering, not
become necessary for solvability.

For all eight restorations, direct costs sum to 24 W + 16 S + 5 G. Crafting the
five goods adds 10 W + 5 S, for **34 W + 21 S** in total. Starting supplies plus
14 wood gathers and 9 stone gathers give 34 W + 22 S, leaving **0 W, 1 S, 3 F,
0 G**. Even this completionist route needs only **23** no-cost gathers, with no
real-time wait. Bakery preparations are optional extra costs; they are not
included in either ledger. The largest resource balance stays below capacity 60.

The proposed full chapter contains onboarding, two three-encounter expeditions,
seven main quests, character conversations and a celebration. Aim for roughly
45–75 minutes including optional exploration, but do not claim that the ledger
proves an hour of enjoyable play. Phase 7 measures pacing and engagement.

## Reachability and recovery audit

- Both discovery orders and both table/bench choices produce `ch1.complete`.
  All four combinations use the same critical resource ledger.
- Four independent optional personal-task flags create 16 optional combinations.
  Their absence never blocks the main path: the graph remains reachable across
  all 64 combinations of task completion, discovery order and civic choice.
  This is a dependency argument, not 64 executed game tests.
- Cottage precedes workshop, which precedes crafted-goods demand. Free gather
  and forage are always available; neither requires a building, food or money.
- Main-quest clues are durable, deterministic flags. Optional finds have a
  recovery action; no exclusive dialogue, chance drop or cosmetic schedule can
  remove the only source of required information.
- Optional buildings cannot exhaust a finite source: gathering restores W/S,
  forage restores F and the workshop produces G. No upkeep debt is possible.
- Bridge/ferry in Chapter 2 both reach the same neighbor; both public-response
  choices in Chapter 3 retain the ledger truth; both project focuses in Chapter
  4 reach the balanced prototype. Legacy wording does not alter completion.
- The keeper's timeline, rescue and network solution are distinct; finding
  Elian does not skip Chapters 4–5. The finale resolves the mystery and gives
  control back to a persistent village.

## Independent review and corrections

A separate review agent was requested with model override `gpt-6.2-astra` under
AGENTS.md's other-model review instruction. It reviewed the design, story,
architecture, art specification and budgets. This is an independent agent
review, not Claude Code or owner identity approval. Its first pass identified:

1. Revision-only save checks could let a stale tab overwrite an imported backup.
   ADR TV-004 now requires a fresh slot generation on import/reset and compares
   both generation and revision transactionally.
2. Short visits and backward clocks had underspecified production semantics.
   ADR TV-005 now retains eligible sub-cycle work, settles old assignments first,
   maintains a monotonic watermark and explains explicit no-reward clock rebasing.
3. Cold entry could be confused with completion of the full opening precache.
   ADR TV-006 and the budgets now separate first input from explicit pack
   completion and require boot-load prioritization.
4. The Community tier table implied bakery/mill were compulsory. It now marks
   them optional, matching the critical quest graph and resource ledger.

The follow-up review found no blocking design findings remaining. It checked
the revised import, fractional-time, clock, cold-entry and optional-building
contracts and confirmed that both ledgers balance. The reviewer did not rerun
the reported checks or benchmark physical devices; owner acceptance remains
pending. The final PR/commit receipt is recorded in issue #3.

## Validation receipt

Executed in this Cloud workspace using Node 24.22.3 and npm 11.19.1:

- `npm ci --no-audit --no-fund`: passed using the existing lockfile.
- `npm run check`: **29 tests passed**, TypeScript/Vite build and dry-run Worker
  bundle passed. Set `XDG_CONFIG_HOME=/workspace/scratch/sidequest-xdg`,
  `WRANGLER_SEND_METRICS=false` and a writable `WRANGLER_LOG_PATH` because the
  default Wrangler configuration directory was unavailable in the sandbox.
- `npm run test:worker-preview`: passed with no live bindings; verifies static
  assets and fail-closed image API routing.
- `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm run test:e2e`:
  **8 browser tests passed**, including offline gallery, prompt generation,
  interrupted request recovery, import validation and storage failures.
- Checked **26 local documentation links**: all resolved. Parsed the SVG as
  XML, rendered it at 1440×1060 in headless Chromium and visually inspected the
  result; no clipped text was reported. It remains a schematic design reference.
- Independently summed the building costs and crafting inputs: critical path
  **21 W / 12 S**, all restorations **34 W / 21 S**, matching both paper ledgers.
- `git diff --check`: passed. No new runtime tests were added for documentation.

The Worker preview/browser runner needed local networking outside the command
sandbox. Tests used existing mocked/local behavior and did not invoke live AI.
No game implementation or device-performance tests were run because those
belong to later phases. No production deployment was attempted.
