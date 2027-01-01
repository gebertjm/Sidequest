# Tiny Village — phase 3 renderer and asset pipeline

Implementation for [issue #5](https://github.com/gebertjm/Sidequest/issues/5),
on top of merged phase 2 (`69f126a`). This delivers the reusable diorama and
interaction layer. **The phase remains open until physical-device performance
evidence required by the [performance contract](PERFORMANCE.md) is recorded.**
Desktop touch emulation and paint timings do not replace those measurements.

## Delivered behavior

| Before restoration | Flourishing |
| --- | --- |
| ![The same village before restoration](art/before.png) | ![The same village with restored roofs, gardens and lanterns](art/flourishing.png) |

These are Linux browser captures at a phone-sized viewport, not captures from
the named physical reference devices. The [higher-density view](art/phone.png)
is also retained for inspection.

The village now uses an isolated Canvas 2D renderer with shared PNG atlases,
depth sorting, silhouette picking and viewport culling. React owns all menus,
selection controls and discoveries. Four ambient residents walk through the
scene; water, vegetation and light pools have restrained animation. The render
loop is capped near 30 paint callbacks per second and suspends while hidden.
Reduced effects draws still poses on demand instead of running a continuous
animation loop; the OS reduced-motion preference takes precedence.

The canvas supports drag/pinch, explicit zoom/pan/reset buttons, focused-canvas
arrow keys, +/−, Home and Escape. Ctrl-wheel zooms; ordinary wheel input still
scrolls the page. An eight-place DOM list shares selection with canvas input.
Existing discovery actions remain accessible below it. Context/asset failure
leaves those controls usable; camera controls disable until Retry succeeds.

Before restoration / Restored / Flourishing is an explicitly labeled visual
preview, not a construction action. It neither spends resources nor changes
building progress. Save format, migrations, image records and image API
contracts remain unchanged. Construction and functional resident behavior stay
in their planned later phases.

## Code and assets

| Path | Responsibility |
| --- | --- |
| `src/client/village/view/camera.ts` | World/screen transforms, bounded zoom/pan and point-in-polygon |
| `scene.ts` | Stable building IDs, ground anchors, shared draw list and interaction silhouettes |
| `assets.ts`, `assets/` | Same-origin bitmap loading, atlas metadata and PNGs |
| `renderer.ts` | Canvas drawing, culling, pointer/keyboard input, resize and lifecycle |
| `VillageView.tsx` | Accessible scene controls, shared selection, reduced-motion and recovery UI |
| `scripts/generate-village-assets.mjs` | Original SVG authoring and reproducible raster export |
| `benchmarks/village.ts`, `scripts/benchmark-village.mjs` | Isolated Canvas/PixiJS comparison, never imported by the app |

See [asset workflow and provenance](ART_ASSETS.md) for dimensions, pivots,
lighting, licensing status and export instructions. Atlas textures total 8.5 MiB
decoded before backing-store allocation. Canvas pixel ratio is capped at 1.5;
camera and reduced-effects changes reuse the renderer instead of reopening it.

## Teardown and compatibility

Each renderer instance owns its observers/listeners, AbortController, one
scheduled animation frame and three ImageBitmaps. Disposal aborts in-flight
fetches, closes successful partial loads, cancels animation, disconnects resize,
removes event listeners, releases pointer state and clears the backing canvas.
Late decode results are closed even after navigation. Constructor/image failure
is reported without resetting the saved village. Simulation is independent of
frame rate and visibility; scene updates never invoke simulation commands.

The existing exact-hash service worker includes the game chunk/CSS and three
atlas PNGs. No API/Access cache exclusions or update-acceptance guards change.
PixiJS and esbuild are pinned development-only benchmark tools; the production
renderer and game do not import PixiJS. There is no new Cloudflare binding,
credential, database migration, generation call or deployment-automation change.

## Renderer comparison and limitations

Run the local authoring benchmark with:

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/path/to/chromium npm run benchmark:village
```

The default performs one 10-second warmup plus three consecutive 60-second
segments for each renderer, sequentially. `-- --quick` is a smoke check only.
Both adapters consume the same atlas textures, eight building placements,
four resident walks, twenty ambient objects, camera path and selection pattern.
Reports are written under ignored `artifacts/village-renderer-benchmark/` with
browser/version, source hashes, raw intervals, paint costs and JS heap metrics.

Intervals are measured between rAF callbacks chosen for painting. They are a
**paint-scheduling proxy**, not compositor-presented frames. Draw cost is CPU
submission time; JS heap is not total process/GPU memory. The benchmark is the
phase-3 renderer workload, not the later journal/expedition/campaign interaction
script. Headless WebGL results do not establish real-device GPU performance.

The [raw Linux comparison receipt](benchmarks/linux-opening.json) records
Chromium **156.0.8078.79**, Node **24.22.3**, a **390 × 844** viewport, **1.5 DPR**
and the **390 × 500** benchmark canvas. It measured source commit
`13a41e4491357f5cabbeb7a49d3fc8a782840490`; source hashes were checked again
after collection. Neither renderer ran alongside another local browser test.

| Adapter | Median paint Hz, segments 1 / 2 / 3 | p95 callback interval, ms | p95 CPU paint submission, ms |
| --- | --- | --- | --- |
| Canvas 2D | 30.03 / 30.03 / 30.03 | 33.4 / 33.4 / 33.4 | 0.90 |
| PixiJS WebGL | 14.99 / 14.99 / 12.00 | 133.3 / 116.7 / 116.7 | 1.60 |

The production Canvas path is favored by this local comparison and has no
production renderer dependency. Headless WebGL behavior is environment-specific;
these results do not establish that PixiJS is slower on physical mobile GPUs.
The raw receipt includes every scheduling interval and paint cost, plus heap
samples before/after/settled. Those heap samples are **not** process-memory or
teardown-memory acceptance evidence. Both adapters use an 8,912,896-byte atlas
estimate and a 1,755,000-byte backing-store estimate for this benchmark canvas;
additional renderer/platform allocations are not measured by those estimates.

Canvas remains the initial implementation and renderer choice is provisional pending
physical A–C results. Keep the adapter/scene boundary so a measured future
change does not alter saves or React interactions. The local comparison receipt
must identify its environment and limitations instead of marking mobile gates
passed from desktop results.

## Physical verification still required

Use the named iPhone SE / iPhone 13 / Pixel 6a matrix and exact browser versions
in PERFORMANCE.md, or obtain explicit review of a measured replacement. Open
the actual `#village` view and record viewport, quality, power/thermal state,
build SHA and browser version. After warmup, perform three 60-second pan/zoom/
selection runs. Use platform frame traces for presented timing and process
profiling for memory. Repeat ten game enter/exit cycles and record settled
memory drift; bitmap/frame counts alone do not prove the memory budget.

If a tool cannot expose the metric, mark it unmeasured and keep the gate open.
No physical devices or platform memory tools were connected in this Cloud
environment. Do not close issue #5, alter budgets or describe mobile support as
certified because automated functional tests pass.

Record each real-device receipt using this table and attach the source traces:

| Field | Required record |
| --- | --- |
| Build / fixture | Commit, `tv-opening-v1`, scene appearance, selected place |
| Device / browser | Exact hardware, OS build, browser build, viewport, browser/Home Screen mode |
| Conditions | Power/thermal state, reduced effects/motion, pixel ratio and network profile |
| Presented frames | Three 60-second sample medians/p95/p99 after 10-second warmup; trace/tool version |
| Process memory | Shell baseline, game peak, measurement method and which GPU allocations it includes |
| Teardown | Ten enter/exit cycles; settled drift after 10 seconds, with method and raw values |
| Assets / latency | Transfer, decoded estimate, entry/save/input latency with definitions from PERFORMANCE.md |
| Outcome | Pass/fail/unmeasured per gate; limitations and reviewer |

## Validation receipt

Local unit/build/browser results, original restoration captures, comparison
measurements and independent review are attached to the completing PR/issue.
The checklist distinguishes implemented functional behavior from the remaining
physical presentation, process-memory and teardown-memory measurements.

- Unit/production checks: **58 tests**, TypeScript/Vite and Worker dry-run
  bundle passed. Local Worker preview passed with no live bindings.
- Browser coverage: the existing 14 flows plus five renderer flows. All 19
  passed in GitHub CI; the renderer file also passed a final local five-test run.
  Those cover pointer/keyboard, emulated touch in both orientations, reduced
  motion, context loss/retry, missing atlas fallback and ten enter/exit cycles.
- Teardown instrumentation found zero outstanding decoded bitmaps, scheduled
  animation frames, canvas listeners and resize observations after each exit.
  This checks owned resources, not the separate memory-drift budget.
- Atlas PNG transfer totals **1,005,628 bytes**; maximum atlas dimension is
  2048. Game code/CSS stay separate from the studio entry; no PixiJS code is
  imported into the production game.
- Independent code review identified the need to clear ready state after live
  context loss. It was corrected and tested; follow-up found no blocking code
  issues and reiterated the outstanding physical profiling gate.
- Restoration/phone captures were visually inspected; source PNG dimensions,
  frame bounds, pivots, source hashes and local documentation links are checked.

Unmeasured: physical A–C timing and touch behavior, compositor-presented frame
intervals, total process/GPU peak, settled teardown drift, and full later-game
interaction latency. **Issue #5 must remain open.** These are recorded gaps,
not passed gates, waived requirements or a mobile-performance certification.

## Correction after phone feedback: resident routes

The owner provided phone screenshots and reported smooth drag/pinch interaction.
The same screenshots exposed a real defect: circular ambient movement crossed
building footprints. A regression reproduced entry into the bakery at 4,700 ms.
This qualitative phone feedback does not establish the outstanding quantitative
device timing or memory budgets.

`view/layout.ts` now holds shared placements; the garden moves half a tile off
the central junction. `view/walking.ts` precomputes connected quarter-tile lanes
around ground-contact areas with foot clearance. Residents follow constant-speed
continuous return trips between forecourts; road painting uses the same routes.
Depth sorting remains intact for legitimate front/back perspective. The change
does not modify saves, resources or the camera.

Regression checks cover three minutes of all resident positions against artwork
footprints, continuous route-segment clearance of at least a 7.5-world-pixel foot
radius, connected paths, loop seams, movement and reduced-effects poses. The
original 13a41e4 timing receipt predates this route correction and remains a
historical baseline rather than a claim about the revised scene.
