# Tiny Village: Lanternfall — game design

Phase 1 specification for [issue #3](https://github.com/gebertjm/Sidequest/issues/3)
in the [delivery roadmap #2](https://github.com/gebertjm/Sidequest/issues/2).
Status: phase 1 accepted by the owner and merged in PR #14. The
[phase 2 foundation](tiny-village/PHASE_2_IMPLEMENTATION.md) implements game entry,
local saves and first discoveries; the remaining systems are future work.
The [phase 3 renderer](tiny-village/PHASE_3_IMPLEMENTATION.md) adds the reusable
visual scene; its physical-device acceptance gate remains open.
Numerical tuning below is an initial hypothesis, not playtest data.

| Companion | Purpose |
| --- | --- |
| [Story bible](tiny-village/STORY.md) | Cast, full mystery, chapter gates and choice graph; contains spoilers |
| [Art direction](tiny-village/ART_DIRECTION.md) | Original visual targets, palette, restoration states and asset rights |
| [Architecture](tiny-village/ARCHITECTURE.md) | Simulation, rendering, content, saves and PWA integration decisions |
| [Performance and accessibility](tiny-village/PERFORMANCE.md) | Named devices, fixtures, numeric budgets and measurement protocol |
| [Phase 1 review](tiny-village/PHASE_1_REVIEW.md) | Paper walkthroughs, dependency audit, validation and acceptance status |

## Player promise

Restore an abandoned riverside village beneath an extinguished lighthouse.
Build a home, give people reasons to stay and discover why the beacon failed.
Every permanent progression unlock changes either a visible place or someone's
life. A busier number alone is not an adequate upgrade reward.

The game is a single-player, local-save adventure within Sidequest. Its core
campaign works offline after installation. Authored writing and reusable art
make the world coherent; play does not depend on live AI or a game server.
There are no daily attendance rewards, destructive building decay, paid skips,
missed-day penalties or irreversible losses for being away. The advancing dusk
is a story state, never a countdown to failure.

## Sessions and interaction

The repeating loop is notice a need → choose a project → gather or explore →
restore something → meet the consequences. On return, show a short village
summary and one suggested next action, with the journal always available.

A five-minute visit should support one meaningful improvement or discovery.
A longer session should support an expedition, a character beat and progress
toward a landmark. Menus explain costs, effects and missing requirements before
commitment. Irreversible story choices use confirmation with a plain-language
summary of the immediate tradeoff; hidden long-term outcomes are not spoiled.

Touch selects a building, a DOM panel presents actions, and dragging pans the
village. No action requires precise dragging or a timed response. Keyboard and
screen-reader users can select the same places through a village list.
Conversations and landmark sequences can be paused or skipped into a summary.

## Progression

| Tier | Core unlock | Visible milestone | Story connection |
| --- | --- | --- | --- |
| Shelter | Restore cottage, workshop and garden | First warm window; repaired roofs and planted rows | The keeper's delayed letter suggests a deliberate departure |
| Community | Shared square and resident roles; optional bakery/mill projects | Lanterns light the square; optional projects add meals and a moving wheel | Chapter 1 ends with a community worth protecting |
| Connection | Second district, trade, new expedition routes | Open ferry/bridge, arrivals, neighboring settlement recovering | Chapters 2–3 expose what the old beacon cost the valley |
| Legacy | Cooperative projects and distributed beacons | Lantern routes connect districts; final valley panorama | Chapters 4–5 resolve the mystery and leave optional restoration |

Do not gate a tier only by a population number or by repeating a recipe hundreds
of times. Gate it with a small set of understandable projects and story events.
Short-term rewards are materials and useful information; medium-term rewards
are functions and relationships; long-term rewards are districts and landmarks.

## Opening content contract

The complete slice in phase 7 has **one rendered district (Village Center), four
named residents, eight building types, two expedition destinations, seven main
quests, four resident introductions and four optional personal tasks**. Additional
travelers may appear as unnamed background figures. The player is not counted
as a resident NPC. The lighthouse is a distant scenery landmark in this slice,
not a ninth interactive building.

The village has twelve fixed building lots, with terrain, paths and small decor
sockets between them. Eight lots hold the eight unique functional structures;
four are reserved for later housing/decor variation. Fixed lots keep placement
readable on phones. Freeform terrain sculpting is outside the first campaign.

The founding residents are Mara, Ivo and Nell; Jun arrives after roof repair.
Willow Bank and Quarry Path are illustrated encounter destinations, both
entered from Village Center. They do not add streamed village districts.

### Initial economy

Use four shared inventory resources: **wood (W), stone (S), food (F), crafted
goods (G)**. Story clues, relationships and civic choices are durable flags or
journal entries, never expendable inventory. No gold, energy meter or premium
currency is needed for the slice.

Starting inventory is **6 W, 4 S, 3 F, 0 G**. Each resource initially has a
capacity of 60, raised to 100 by the storehouse. Preview capacity before a
reward; retain overflow in a claimable pending reward, never discard it.
Claiming a partial reward reduces only the pending quantity actually received.

| Source/recipe | Result | Restriction |
| --- | --- | --- |
| Village-edge gather interaction | Choose 2 W or 2 S | Repeatable; no cost, exhaustion, quota or real-time cooldown |
| Safe forage interaction | 1 F | Repeatable; always accessible even without the garden |
| Workshop handcraft | Spend 2 W + 1 S for 1 G | Available immediately after workshop restoration |
| Garden tending | 1 F | Complete a short, untimed interaction; repeatable |
| Garden resident work | 1 F per 60 seconds | Optional background convenience; no upkeep |
| Restored mill | Garden tending/work yields 2 F instead of 1 F | Abstracts milling the plot's grain; no separate grain/flour inventories |
| Bakery departure preparation | Spend 2 F + 1 W for a prepared-expedition tag | Optional; tag applies to one departure and improves an optional reward |

Gathering/foraging uses short location choices with contextual text and several
visual variants, not a rapid-tapping challenge. It is a recovery floor, not the
desired long-term play loop. Opening main quests must require no more than 30
such interactions in the conservative paper route; reduce costs or add authored
rewards if observed play becomes repetitive.

Food represents usable provisions. Mill improvements increase the output of
the garden rather than converting food back into itself. Bakery preparation is
a trip modifier, not a fifth currency or an infinitely recyclable recipe.
Prepared status is consumed once when starting a trip and does not stack.

### Construction and upgrades

| Building ID | Restoration cost | Function and visible payoff |
| --- | --- | --- |
| `cottage` | 4 W, 2 S | Home, first traveler trigger; patched roof and warm window |
| `storehouse` | 2 W, 2 S | Capacity 60 → 100; repaired shelving and labeled crates |
| `workshop` | 3 W, 2 S | Handcraft recipe and Mara's role; bench, tools and activity |
| `garden` | 2 W | Tending and optional Jun production; planted rows and growth |
| `mill` | 4 W, 3 S, 1 G | Doubles garden yields; waterwheel and irrigation channel run |
| `bakery` | 3 W, 2 S, 1 G | Optional expedition preparation; oven glow and meal gathering |
| `landing` | 4 W, 3 S, 1 G | Safe expedition departures and Ivo's role; repaired planks and ropes |
| `lantern-square` | 2 W, 2 S, 2 G | Chapter ending and shared gathering; warm lights and choice-specific decor |

Restoration is an immediate, transactional action with a brief skippable reveal.
Only deduct costs if both placement and prerequisites are valid. Repeated input
must not buy the same restoration twice. In the slice each structure has three
visual states: damaged, repaired, flourishing. Repaired grants the core function;
flourishing is earned by one resident task or community event, adds visible
details and a contextual interaction, and costs no further resources.

Critical path: cottage → workshop/garden → Jun's safe-foraging introduction →
landing → both discoveries → lantern square. The storehouse, mill and bakery
are optional depth. The player can finish Chapter 1 before restoring them;
all remain available afterward. Flourishing does not increase output again.

Later functional upgrades add a new behavior (communal breakfast, expedition
support, trade storage) and a distinct art state. Phase 1 does not invent costs
for unimplemented later content: each chapter's phase must tune its own table
against the same recovery and pacing rules.

### Work, time and absence

Assign at most one resident per workplace and one job per resident. Essential
dialogue and quest availability do not depend on a cosmetic daily schedule or
work assignment. Residents do not consume ongoing food or lose relationships
when idle. Optional work halts cleanly at capacity; it never creates debt.

Apply at most eight hours of elapsed background work on return, bounded by
capacity and available inputs. Negative elapsed time yields zero work; unusually
large clock changes are clamped to that cap. Reopening twice cannot claim the
same interval. Use event arithmetic, not thousands of missed ticks. Explain the
cap in player help and report results once. All required tasks have an active,
untimed path; no chapter requires the real-world clock to advance.

## Expeditions, relationships and choices

An expedition has preparation → one or more untimed encounters → discovery →
return. Each of the two opening routes has three authored encounters, one
optional fork and a guaranteed critical clue. First story-scout departures cost
zero food; repeat resource trips cost 1 F, with safe forage always available.
The bakery improves a bonus, never the chance of obtaining a required clue.

Willow Bank yields the keeper's marked conduit fragment and establishes Ivo's
connection to the river. Quarry Path reveals a maintenance rubbing showing a
network of smaller lights. A cautious route trades a smaller bonus for an easier
story interaction; a prepared route improves materials. There is no combat,
reflex failure or death in the opening slice. Interrupted trips resume at their
current encounter; costs, choices and rewards apply once.

Relationships use named beats—introduced, trusted, resolved—not a hidden
affection grind. Each initial resident has one optional personal task. Completing
it adds a concrete village detail and dialogue; an alternate nonexclusive route
always preserves access to required information. See the story bible for tasks.

At the first lantern celebration choose **a communal table** or **a quiet garden
bench**. Both are free, end the chapter and support later progress. The table
adds communal-meal scenes; the bench adds quiet conversation scenes. Both can
later have cosmetic counterparts, but the original civic choice remains in the
journal. The later bridge/ferry decision changes trade opportunities and scenery;
both routes reach the same required neighboring settlement.

## Recovery rules and scope boundaries

Required resource sources are renewable and accessible before their first cost.
No mandatory clue can be sold, spent, missed, randomly withheld or locked behind
an exclusive relationship. Declining an optional quest leaves a journal entry
that can be resumed. Main-quest structures cannot be demolished; relocating
supported noncritical decor is free. Choices never remove the only food source.

Keep this first campaign finite and authored. Multiplayer, cloud saves, live
generated quests, combat, procedural infinite terrain, monetization and seasonal
attendance events are outside it. Future expansion must preserve old saves and
the campaign's real ending. Optional legacy tasks decorate and restore the world;
they do not reopen the resolved mystery as an endless treadmill.

## Delivery mapping

| Phase / issue | Player-facing outcome |
| --- | --- |
| 1 / [#3](https://github.com/gebertjm/Sidequest/issues/3) | A coherent plan for a village worth returning to; review before implementation |
| 2 / [#4](https://github.com/gebertjm/Sidequest/issues/4) | Start, leave, resume and back up a village safely |
| 3 / [#5](https://github.com/gebertjm/Sidequest/issues/5) | Explore a readable, atmospheric miniature village on a phone |
| 4 / [#6](https://github.com/gebertjm/Sidequest/issues/6) | Build and improve a useful settlement with recoverable resource choices |
| 5 / [#7](https://github.com/gebertjm/Sidequest/issues/7) | Recognize residents and see relationships react to progress |
| 6 / [#8](https://github.com/gebertjm/Sidequest/issues/8) | Undertake two short adventures with persistent discoveries |
| 7 / [#9](https://github.com/gebertjm/Sidequest/issues/9) | Finish a polished opening chapter and light the village square |
| 8 / [#10](https://github.com/gebertjm/Sidequest/issues/10) | Expand across districts while retaining a responsive, reliable village |
| 9 / [#11](https://github.com/gebertjm/Sidequest/issues/11) | Reconnect the valley and discover the old beacon's cost |
| 10 / [#12](https://github.com/gebertjm/Sidequest/issues/12) | Resolve the keeper's story, relight the valley and enjoy the village afterward |
| 11 / [#13](https://github.com/gebertjm/Sidequest/issues/13) | Play the verified campaign accessibly, offline and on the supported mobile targets |
