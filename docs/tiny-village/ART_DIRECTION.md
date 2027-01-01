# Tiny Village — art direction and original targets

The phase-3 [asset workflow and provenance](ART_ASSETS.md) now provide original
terrain/building/resident atlases based on these targets. See the
[implementation and remaining profiling gates](PHASE_3_IMPLEMENTATION.md).

The visual goal is a lived-in miniature: textured roofs, expressive silhouettes,
warm windows and residents doing recognizable work. Composition and restoration
detail should make the village immersive before adding particles or filters.
This is the [phase 1 design](../TINY_VILLAGE_DESIGN.md), not a production asset pack.

![Original Lanternfall reference board: three restoration states, material palette and a phone interaction layout](visual-targets.svg)

The [editable SVG reference board](visual-targets.svg) is an original schematic
drawn for this design. It establishes composition, value relationships and UI
hierarchy. Its vector surfaces are not a claim that final painterly sprites have
been produced. Phase 3 must demonstrate textured production art at the agreed
quality and performance targets.

## Reference language

Use broad craft references rather than reproducing another game's assets:
gouache on warm paper for edge texture, handmade wooden architectural models
for readable massing, and miniature stage lighting for pools of warmth. Palette,
building construction and board composition below are original design choices.
No external reference image, protected game screenshot or downloaded asset is
included in this phase.

Buildings use a 2:1 isometric ground diamond, with near-parallel verticals and
a consistent three-quarter camera. Door heights, roof pitches and wooden joins
share a scale. Roofs can be slightly uneven; walls have repaired sections and
handmade details, not random distortion that obscures interaction boundaries.
Keep the camera fixed in rotation; only pan and zoom in the first campaign.

## Materials, palette and light

| Role | Color target | Application |
| --- | --- | --- |
| Deep river | `#223E4A` | Water, distant dusk and restrained scene shadows |
| Moss | `#526C54` | Ground/vegetation middle values |
| Sage | `#A4B18A` | New growth and flourishing details |
| Warm plaster | `#DDD0B0` | Repaired walls and inviting surfaces |
| Weathered timber | `#84634E` | Framing, paths and contrast around doors |
| Clay roof | `#AA6750` | Repaired focal buildings, muted when damaged |
| Lantern gold | `#F2BE69` | Small pools of activity and landmark rewards |
| Paper / ink | `#F6F0E3` / `#243B40` | Readable UI; verify contrast at implementation |

Palette samples are art targets, not preapproved UI contrast pairs. Use ink on
paper for most text and verify actual rendered colors. Gold is an accent, not
small body text on paper. Interactive outlines use both a shape and a label.

One soft key light comes from upper left; cast shadows align across atlases.
Lanterns add local warmth without flattening all scene values to orange. Dusk
stays readable: ground, roofs, doors and characters remain separable without
raising screen brightness. Fog sits behind essential silhouettes and can be
disabled. Water reflections use a small recycled animation, not full-scene
real-time reflection rendering.

## Restoration as storytelling

All eight opening structures receive damaged, repaired and flourishing designs
with the same footprint and interaction anchor. A state must be legible at
normal phone zoom without relying only on a tint.

| State | Required visual changes | Emotional reading |
| --- | --- | --- |
| Damaged | Missing trim, dark window, overgrowth, stalled equipment | Neglected, repairable, never hostile |
| Repaired | Patched roof, straight door, useful tools, a warm interior | Safe, useful, someone can work here |
| Flourishing | Resident-specific object, tended plants, communal activity | Belongs to particular people, connected to the village |

For example, Mara's workshop gains a clean bench on repair and her marked tool
rack after her personal task. The mill's wheel turns only when functional.
The square's table/bench choice must change its silhouette and resident poses.
Do not hide a milestone behind a tooltip while leaving the world unchanged.

## Characters and atmosphere

Residents use a compact silhouette scale with distinguishable clothing shapes:
Mara's tool apron, Ivo's broad river coat, Nell's satchel and Jun's garden wrap.
Use varied skin tones, builds and adult ages. Each has an idle, walk, work and
conversation pose set. A distinctive object and activity communicate identity
even when small facial features cannot be seen. Selection shows a readable
portrait and name in the DOM panel.

Opening routines are a few meaningful paths between home, work and the square.
Carrying wood should end at a workshop; meal gatherings should appear near the
bakery/table. Avoid disconnected decorative movement. Offscreen routines can
be summarized; visual detail never controls quest availability.

Atmospheric layers are ordered: terrain → buildings → residents → restrained
vegetation/water motion → lanterns → optional fog/weather. Rain, footsteps and
distant bells are optional environmental sound effects, with readable visual
equivalents for important events. Phase 1 supplies no audio or music asset.

## Mobile composition and accessibility

At normal zoom, at least three meaningful landmarks fit above the action panel.
The primary panel has one title, one sentence of context, a readable cost and
one main action. Secondary actions go below it. Keep the resource strip short;
the journal is one tap away. Never cover a selected building with its own panel.

Use the existing Sidequest visual language for navigation and basic controls;
the scene carries the game's distinct atmosphere. The schematic phone on the
board indicates hierarchy, not a replacement app shell. Phase 3 must test the
same selection through touch, keyboard and the accessible village list.

The first warm cottage window, first turning wheel and communal lantern event
are the three opening visual payoffs. Present each with a brief optional focus
move and a summary. Reduced motion uses a still before/after transition.
The finale uses simple distant silhouettes and staged lights rather than
rendering every district at full detail simultaneously.

## Production pipeline and rights

Author source files separately from optimized runtime atlases. Use stable asset
keys and documented footprints, pivot points, collision/selection bounds and
animation frames. Export shared lighting layers and small animation loops;
follow the [atlas and download budgets](PERFORMANCE.md). Check state alignment
by overlaying silhouettes at the same anchor before accepting an export.

| Asset | Origin / source | Rights and release status |
| --- | --- | --- |
| `visual-targets.svg` | Original assistant-authored SVG geometry, text and texture parameters for this phase | No third-party source material; review asset under the owner's chosen repository distribution terms. No separate asset license is asserted. |
| Palette and written specifications | Original design assembled from this proposal | Project design material; no external illustration or game asset copied |
| Production sprites, portraits and environmental sound | Not yet produced | Each future asset needs an origin/creator, source file, license or permission evidence, required attribution and edit record before release |

The repository currently has no project license file. This phase does not add a
license or infer one from public visibility. Do not import a reference because
it is available online. If generated artwork is later used, record the tool,
date and prompt/source references and review consistency and applicable terms;
generation is an authoring step, never a live gameplay requirement.

Phase 3 acceptance includes a representative final-quality scene, actual device
captures, the restoration-state comparison and an updated provenance inventory.
These schematic references allow that work to be reviewed concretely.
