# Tiny Village — performance and accessibility contract

These are proposed acceptance budgets, **not measurements or claims of support**.
No renderer, fixture generator or physical-device benchmark exists in phase 1.
Phase 3 tests the opening scene and renderer choice; phase 8 tests scale; phase
11 repeats the complete release matrix. The [review record](PHASE_1_REVIEW.md)
distinguishes completed paper validation from those future measurements.

## Named target matrix

Versions below are frozen baseline candidates for reproducibility, not assertions
about the latest browser releases. Record exact installed build, OS, viewport,
power mode and thermal condition for each real run. If a named version/device
is unavailable, document a replacement and obtain review before changing a gate;
desktop emulation does not count as a physical iPhone result.

| Target | Device and browser version | Purpose |
| --- | --- | --- |
| A — baseline | iPhone SE, 2nd generation, 3 GB RAM; iOS 18.5 / Safari 18.5, browser and installed Home Screen | Constrained memory, small display, background/resume and offline behavior |
| B — mainstream iOS | iPhone 13, 4 GB RAM; iOS 18.5 / Safari 18.5, browser and Home Screen | Standard mobile quality and long-session reliability |
| C — Android | Pixel 6a, 6 GB RAM; Android 15 / Chrome 136.0.7103.125 | Midrange WebGL, touch, installation and memory behavior |
| D — repeatable automation | Linux Chromium bundled with the repository's locked Playwright version | Correctness, viewport sweeps and regression comparison; not a substitute for A–C |

Pin actual browser revisions in benchmark receipts rather than silently updating
these examples. Add one current iOS/Android release in phase 11 alongside the
baseline to find browser-update regressions. If retaining an old OS is impractical,
review and record a new minimum support baseline using measured results.

## Representative synthetic fixtures

Each future fixture uses seed `lanternfall-benchmark-v1`, stable placement and a
versioned command/state recipe. Counts include unloaded districts in world state.
The first slice has four residents/eight types; later fixtures intentionally
exercise more content and copies of housing without changing that slice contract.

| ID | Districts / buildings / residents | Stored completed quests | Visible workload |
| --- | --- | --- | --- |
| `tv-opening-v1` | 1 / 8 / 4 | 7 main + 4 personal | All eight buildings, four moving residents, 20 ambient sprites, water and lantern effects |
| `tv-midgame-v1` | 3 / 48 / 24 | 80 | One active district with 20 buildings, 12 moving residents, 50 ambient sprites |
| `tv-lategame-v1` | 5 / 120 / 60 | 250 | One active district with 32 buildings, 20 moving residents, 80 ambient sprites; other districts summarized |
| `tv-finale-v1` | Same world as late game | 250 | Wide panorama with simplified distant districts, 12 moving silhouettes and up to 60 simultaneous light effects |

Mid/late counts are performance ceilings to support, not promises of 250 authored
campaign quests. Generate filler completed records for scaling tests. Test an
eight-hour resume with full and empty stores, rapid district switches and ten
game enter/exit cycles. Record the visible and offscreen populations separately.

## Numeric budgets

Apply every baseline budget to A–C, all fixtures and low-effects mode. High
quality is optional on B/C; failure of a 60 fps tier must not impair gameplay.

| Metric | Initial gate | Measurement definition |
| --- | --- | --- |
| Rendering | Median >=30 fps; p95 presented-frame interval <=40 ms; p99 <=66.7 ms | Foreground 60-second scripted camera/resident workload after 10-second warmup; intended 30 Hz cap is permitted |
| Optional high tier | Median >=60 fps; p95 frame interval <=20 ms | Same script on B/C; explicitly label quality tier and capped pixel ratio |
| Main-thread work | No task >100 ms attributable to ordinary game interaction | Trace restore, dialogue, expedition return, tab resume and district switch separately |
| Input response | p95 input-to-visible-feedback <=100 ms | 50 samples of select, open journal and choose dialogue; saved confirmation may follow pending feedback |
| Save acknowledgment | p95 <=250 ms; p99 <=1 s | 50 durable commands at late-game save size; do not fake saved UI before commit |
| Resume/migrate | Ready <=1 s for same-schema late save; <=2 s for a supported migration | Cold game entry with assets already installed, including bounded eight-hour production |
| Game entry | <=5 s cold, <=2 s warm | From an already open Sidequest shell to first usable game control; cold: cleared game cache, 10 Mbit/s down, 80 ms RTT; warm: assets installed |
| Offline pack completion | <=20 s opening; <=45 s campaign | From explicit Download game to verified complete pack, cleared game cache, same network profile; separate from first input |
| Additional process footprint | <=150 MiB peak over the same Sidequest shell without the game | Platform process-memory trace, same device and run; includes game JS, decoded assets and renderer allocations where tool exposes them |
| Texture estimate | <=64 MiB baseline, <=128 MiB optional high tier | Width × height × 4 × mipmap factor, plus render targets; report this separately from process memory |
| Texture dimensions | <=2048×2048 per baseline atlas | Include decoded dimensions and active-atlas count; cap pixel ratio at 1.5 baseline / 2 high |
| Teardown drift | <=10 MiB retained above first settled exit after ten enter/exit cycles | Settle 10 s after each exit; use the same platform tool, report noise; no growing listener/loop/texture counts |
| Game JS/CSS transfer | <=350 KiB gzip total; <=5 KiB gzip increase to non-game entry | Production build, game chunks summed once; no embedded illustrative art in JS |
| First playable assets | <=3 MiB compressed transfer, in addition to game code | Minimum scene/UI assets before control; lazy-load the remaining optional pack |
| Opening game pack | <=12 MiB stored/downloaded | Include shared fonts, scene assets, opening encounters and sound effects |
| Complete campaign pack | <=35 MiB stored/downloaded | Sum of all game-required packs including shared assets; no double-counted compression saving |
| Save size | <=1 MiB serialized late-game envelope | Export UTF-8 byte count, excluding a separate recoverable checkpoint |

Use optimized images/atlases, restrained textures, recycled particles and visible
district loading before reducing readability. On memory pressure drop decorative
effects and distant detail. Never remove critical clues, text or progress to
meet a visual-performance budget. Thermal slowdown should keep the DOM controls
usable even if the optional high tier falls back to baseline.

First input must not wait for the entire 12 MiB opening or 35 MiB campaign pack.
Prioritize the boot group and measure game entry with actual background-download
behavior enabled; pack downloads must not compete with that first critical load.
Show distinct online-playable and complete-offline states. The full offline gate
still requires all campaign assets, not merely the first visible district.

## Profiling protocol and reporting

For each fixture run a 10-second warmup and three 60-second samples. Log each
sample and the worst sample against the gate; do not average away a failing
run. The script pans the full district, zooms twice, selects five buildings,
opens/closes the journal and returns from a completed expedition. Measure cold
entry, save and resume separately. Audio, motion and quality settings must be
recorded; use identical settings when comparing renderer candidates.

Use Safari Web Inspector and platform process-memory tooling for iOS, Chrome
remote DevTools/trace and process profiling for Android, and browser traces plus
Playwright for desktop. Heap-only measurements do not establish total memory.
If a platform cannot expose a metric, mark it unmeasured with the reason; do not
invent an equivalent JS API result or mark the gate passed. Report the texture
estimate and crash/pressure observations separately while resolving measurement.

Attach build SHA, fixture version, seed, device/OS/browser build, tool version,
network settings, thermal/power state, raw trace location, screenshots, observed
values and pass/fail/unmeasured for each metric. Document why any budget is
revised, its measured tradeoff and owner acceptance. No silent budget increase.
No production data, tokens or real gallery items are benchmark fixtures.

## Accessibility and mobile acceptance

Target WCAG 2.2 AA for menus, dialogue, journal and equivalent game controls.
Do not claim certification from automated checks alone. Phase 11 combines
automated auditing with manual keyboard, VoiceOver and TalkBack checks.

- Every essential canvas action has a labeled DOM equivalent and visible focus.
  Building/quest lists explain selection, costs, unmet conditions and saved state.
- Interactive targets are at least 44×44 CSS pixels. Provide buttons for zoom;
  no required pinch, dragging, precise pointing or timed gesture.
- Text scales to 200%; controls reflow at 320 CSS pixels without losing actions.
  The map may pan, but explanatory panels must not require horizontal scrolling.
- Text contrast is at least 4.5:1 (3:1 for qualifying large text); essential UI
  boundaries/icons meet 3:1. Color is paired with icons/text for requirements.
- Respect prefers-reduced-motion; independently disable particles, camera motion
  and flashes. Every cinematic can be skipped with the same persistent outcome.
- Dialogue has a readable transcript and user-paced advance. Sound is optional,
  muted until user initiation where required, with separate volume controls;
  no clue depends on hearing a bell or recognizing a voice.
- Modal focus returns to its opener; status announcements are concise and do
  not spam a screen reader for every background resource tick.
- Test portrait/landscape, safe-area insets, virtual-keyboard overlap and
  suspension/return. Cosmetic schedules never make a resident inaccessible.
