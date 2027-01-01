# Lanternfall — reusable scene assets

Phase 3 extends the [art direction](ART_DIRECTION.md) with original, reproducible
terrain, buildings and resident sprites. No external illustration, font, audio
or game screenshot is used. The artwork is authored as procedural SVG geometry
with restrained paper grain, then rasterized once; play uses PNG atlases rather
than executing SVG filters every frame.

| Atlas | Raster dimensions | Contents | Decoded RGBA estimate |
| --- | --- | --- | --- |
| Buildings | 2048 × 768 | Eight types × damaged/repaired/flourishing, 256 × 256 cells | 6 MiB |
| Terrain | 2048 × 256 | Grass, path, water, tree, shrub, light pool, boat, flowers | 2 MiB |
| Characters | 512 × 256 | Four residents × eight 64 × 64 walking frames | 0.5 MiB |

Total decoded atlas estimate: **8.5 MiB**, excluding the canvas backing store.
This is a texture estimate, not measured browser/process/GPU memory. Each atlas
stays at or below the 2048-pixel dimension budget. Production transfer sizes and
local timings are recorded separately in the [phase 3 receipt](PHASE_3_IMPLEMENTATION.md).

## Authoring and export

The editable master is `scripts/generate-village-assets.mjs`. It writes the
reviewable source SVGs under `docs/tiny-village/art/source/`, raster PNGs and
`atlas.json` under `src/client/village/view/assets/`. All these outputs are tracked.

Run with Node 24 and the existing Playwright dependency:

```sh
npm ci
npx playwright install chromium
npm run assets:village
```

For an existing browser, prefix the export command with
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/path/to/chromium`. The manifest records the
rasterizer version and source SHA-256 values. Raster output can differ across
browser versions; regenerate the complete set together, review visual differences
and update the manifest rather than silently mixing revisions. CI validates
tracked PNG dimensions, frame bounds, pivots and source hashes; it does not need
to regenerate artwork or call an external provider.

## Coordinates, lighting and alignment

Building cells share pivot **(128, 212)** and are drawn at half scale in world
coordinates. Ground tile pivots are **(128, 160)**. Terrain objects use
**(128, 212)**; resident frames use **(32, 56)**. Manifest rectangles are
`[x, y, width, height]` in source pixels. World isometric projection is
`((column-row)*64, (column+row)*32)`: one tile is 128 × 64 world pixels.

All restoration states retain their footprint and pivot. Damaged roofs include
missing boards/dark windows; repaired states have patched clay roofs and warmth;
flourishing states add planted boxes, flowers and personal exterior details.
Top-left lighting and shaded right walls remain consistent. The atlas itself
contains no labels; React supplies the accessible place names.

Ground is drawn before the selection footprint, then buildings, vegetation and
residents are depth-sorted by their ground anchor. Light pools are a final
transparent layer. Picking uses authored silhouettes for roofed structures and
compact polygons for flat garden/landing sites, with reverse depth order.
They are interaction silhouettes, not physical collision or pathfinding meshes.

The four character rows use distinct clothing and skin palettes. Frame zero is
the still pose in reduced-effects mode. Current walks are ambient visualization;
resident work, relationships and dialogue remain phase-5 systems. Future work
poses or portraits must add manifest entries and provenance without repurposing
stable content IDs. The mill's wheel is a visual asset here; functional repair
and its production behavior belong to phase 4.

## Provenance and distribution

| Material | Creator/source | Rights record |
| --- | --- | --- |
| Generator, three source SVGs and exported PNG atlases | Original assistant-authored geometry, colors, poses and seeded texture parameters for Sidequest | No third-party source material; retained as project art under the owner's chosen distribution terms |
| Palette and building-state reference | Existing owner-accepted phase-1 design | Same project design material; no copied game assets |
| PixiJS benchmark adapter | Project code using the pinned PixiJS development dependency | Dependency's own license remains in its package; PixiJS is not a production game dependency |

No new project/asset license is asserted by this change: the repository still
has no license file. Keep source, provenance and exports together when editing
or commissioning replacements. The generator uses no live AI or paid service.
