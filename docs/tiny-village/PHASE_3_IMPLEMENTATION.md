# Tiny Village — phase 3 renderer and asset pipeline

Implementation for [issue #5](https://github.com/gebertjm/Sidequest/issues/5),
on top of merged phase 2 (`69f126a`). This delivers the reusable diorama and
interaction layer. **The phase remains open until physical-device performance
evidence required by the [performance contract](PERFORMANCE.md) is recorded.**
Desktop touch emulation and paint timings do not replace those measurements.

## Delivered behavior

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

Canvas is the initial implementation and renderer choice is provisional pending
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

## Validation receipt

Local unit/build/browser results, original restoration captures, comparison
measurements and independent review are attached to the completing PR/issue.
The checklist distinguishes implemented functional behavior from the remaining
physical presentation, process-memory and teardown-memory measurements.
