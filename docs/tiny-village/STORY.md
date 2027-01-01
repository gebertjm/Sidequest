# Lanternfall — story bible

Companion to the [game design](../TINY_VILLAGE_DESIGN.md). Full campaign spoilers.
These are authored content contracts, not implemented quests.

## Place, tone and the truth

Merewick is a small village beside the River Mere. A lighthouse on the headland
once kept an unnatural dusk away from its streets. Now the lantern is dark,
most families have left and three residents keep a few buildings habitable.
The player arrives with a delayed letter from Elian, the missing keeper, offering
the cottage and asking for help making the settlement a home again.

Warmth, practical kindness and curiosity lead the story. The dusk is unsettling
but not horror. Nobody starves, ages out of a quest or dies because the player
stops playing. Conflict comes from understandable loyalties and past decisions,
not a secretly evil resident. Small domestic successes matter alongside discovery.

**Canonical truth:** the original network circulated light through many small
river beacons. An earlier council centralized it in Merewick's lighthouse. The
village stayed bright while neighboring settlements grew dim. Elian discovered
the imbalance and shut the central intake down to prevent further harm. A storm
then severed the headland crossing. Elian is alive in the upland signal house,
keeping a damaged relay stable; leaving before isolation would send its remaining
surge downstream. The player can reach and safely isolate it in Chapter 3.
The keeper's rescue does not itself solve the valley-wide problem.

The solution is shared smaller lights maintained by cooperating communities.
The ending changes infrastructure and relationships instead of restoring the
old arrangement with a larger resource bill. Forgiveness of Elian is optional;
the practical solution never requires every resident to agree about the past.

## Timeline and cast

Thirty-five days before arrival, Elian finds the old ledger. Twenty-eight days
before arrival, they stop the intake and send the player a letter through the
river post. Twenty-five days before arrival, the storm breaks the crossing and
Elian becomes isolated at the signal house. The disrupted post reaches the
player only at the start. Letter, ledger and relay logs use this same ordering.

| Resident | Need, conflict and voice | Relationship arc | Optional opening task and payoff |
| --- | --- | --- | --- |
| Mara, carpenter | Keep people housed; distrusts landmark spending after the council ignored repairs. Direct, dryly funny, attentive to materials. | Learns that repairing homes and reconnecting the valley support each other; builds the shared lantern frames. | Recover her marked tool at Quarry Path; workshop gains a personal tool rack and Mara shares a family memory. |
| Ivo, former ferryman | Reopen the water safely; ashamed he carried the council's equipment and dismissed early complaints. Patient, precise, avoids one shore. | Admits his role, returns to the dimmed settlement and helps design a fair crossing. | Return a carved boat found at Willow Bank; landing gains the boat and an evening conversation. |
| Nell, keeper's adult apprentice | Find Elian and be trusted with real responsibility; fears abandonment. Curious, quick, records small observations. | Discovers Elian's mistake and care, then develops the distributed network rather than simply inheriting the old beacon. | Help assemble a practice lantern using a found lens; cottage exterior gains a light and an observational clue recap. |
| Jun, gardener and first arrival | Find a place where useful work belongs to everyone; does not want to be treated as a source of free labor. Warm, observant, gently challenging. | Starts a garden, negotiates shared provisions and coordinates the finale's community contributions. | Plant a salvaged seed packet from the cottage; garden gains flowers and a shared meal invitation. |

The player repairs the cottage before Jun arrives. Mara, Ivo and Nell are
available from the start. Personal tasks are gifts of attention, not critical
story gates; all required testimony has a main-quest conversation equivalent.
Elian is a later story character, outside the four-resident opening inventory.

## Chapter contracts

| Chapter | Entry prerequisites | Required discoveries and actions | Choice and visible consequence | Explicit end condition |
| --- | --- | --- | --- | --- |
| 1 — A Light in the Window | New save | Repair home and workshop; welcome Jun; establish garden/landing; inspect fragment and rubbing; light the square | Communal table or quiet bench changes square decor and gathering conversations | `ch1.complete` after the lantern event and its free civic choice are durably saved |
| 2 — Across the Water | `ch1.complete` | Open Riverside; reach the neighboring dimmed settlement; hear its account and retrieve a dated intake record | Bridge or ferry cooperative changes crossing scenery, merchant arrivals and an optional trade reward | `ch2.complete` after meeting the neighbor delegate and entering the intake record in the journal |
| 3 — The Keeper's Ledger | `ch2.complete` | Compare record to ledger; reach upland signal house; isolate relay; meet Elian; learn why the light was stopped | Publicly acknowledge Merewick's debt or first convene a reconciliation meeting; different resident reactions, both retain the truth | `ch3.complete` after Elian is safely free and the ledger/relay explanation is recorded |
| 4 — A Different Kind of Beacon | `ch3.complete` | Agree a shared plan; build prototype small beacon; obtain consent and contributions from both settlements; validate balanced light | Garden-led or workshop-led community project changes the square addition and optional support role | `ch4.complete` after the prototype lights both test sites without drawing down either and the shared charter is signed |
| 5 — Lanternfall | `ch4.complete` | Finish three district beacon stations; link valley routes; hold final assembly; resolve all core resident arcs | Name the village's legacy as a place of welcome or a place of craft; changes landmark plaque and epilogue emphasis | `campaign.complete` after network activation and epilogue; control returns to a playable village |

Required discoveries in Chapters 2–5 are deterministic authored rewards.
Later implementation issues must supply chapter-specific encounter/building
inventories and cost tables before coding their content. The contracts above
are finite story milestones, not a claim that later encounters are already written.

The bridge and ferry variants have different optional benefits but the same
chapter-relevant travel endpoint. Neighbor consent depends on the shared work,
not on choosing an apologetic dialogue option. A skeptical player can finish.
Elian's explanation is accessible even if the player declines reconciliation.

## Opening quest inventory and dependency graph

| ID | Gate | Action / guaranteed result |
| --- | --- | --- |
| `q1.roof` | New save | Restore cottage; read letter; Jun becomes available |
| `q1.tools` | `q1.roof` | Restore workshop with Mara; handcraft unlocked |
| `q1.roots` | `q1.roof` | Meet Jun and restore garden; safe forage introduced |
| `q1.crossing` | `q1.tools` AND `q1.roots` | Restore landing; both story-scout routes unlocked |
| `q1.river-mark` | `q1.crossing` | Finish Willow Bank; keeper's conduit fragment recorded |
| `q1.old-plan` | `q1.crossing` | Finish Quarry Path; distributed-network rubbing recorded |
| `q1.first-light` | Both discovery quests | Restore lantern square; choose table/bench; play event; save `ch1.complete` |

```mermaid
flowchart TD
  R[q1.roof: cottage and letter] --> T[q1.tools: workshop]
  R --> G[q1.roots: Jun and garden]
  T --> C[q1.crossing: landing]
  G --> C
  C --> W[q1.river-mark: Willow Bank]
  C --> Q[q1.old-plan: Quarry Path]
  W --> L[q1.first-light: lantern square]
  Q --> L
  L --> A[Table choice]
  L --> B[Bench choice]
  A --> E[ch1.complete]
  B --> E
  E --> N[Chapter 2: neighboring settlement]
```

The two incoming edges at crossing and first-light are AND conditions. Table
and bench are mutually exclusive values of one civic flag; either produces the
same chapter completion event. Mandatory information is never attached only
to one branch. The two discoveries can occur in either order.

Exactly four optional opening task IDs exist: `personal.mara.tool`,
`personal.ivo.boat`, `personal.nell.lens`, `personal.jun.seeds`. Their items
are guaranteed side finds on already reachable scenes (tool on Quarry Path,
boat on Willow Bank, lens and seeds at the cottage). They cannot be sold or
consumed. Leaving a scene before collecting one leaves a journal action to
recover it without replaying the full expedition. All four intros are available
via the resident list; no simulated time-of-day gate is allowed.

## Clue and continuity rules

| Evidence | First available | What it proves | What it must not prematurely claim |
| --- | --- | --- | --- |
| Delayed letter | Cottage, Chapter 1 | Elian invited help and intended a future here | That Elian is dead or fled out of indifference |
| Conduit fragment | Willow Bank, Chapter 1 | Flow was deliberately interrupted; keeper's mark is recent | Why the interruption was necessary |
| Network rubbing | Quarry Path, Chapter 1 | Several small beacons once existed | That a prototype already works |
| Neighbor testimony and dated record | Chapter 2, either crossing | Merewick brightened as the neighboring settlement dimmed | Elian's precise location before the ledger route is found |
| Ledger and relay log | Chapter 3, either public-response choice | Centralization caused harm; shutdown was protective; keeper is alive | That rescue automatically repairs the entire network |
| Balanced prototype | Chapter 4, either project focus | Shared lights can work without another settlement losing light | That cooperation removes all disagreements |

The journal displays only obtained evidence. Optional testimony enriches the
same facts; it never replaces a required source. Content IDs are stable so
editing prose does not invalidate a saved clue or cause a reward replay.

## Ending and legacy

Mara completes frames from salvaged materials; Ivo brings neighbors to the
assembly; Jun coordinates shared provisions; Nell closes the final circuit.
Elian offers technical help and a direct apology, while residents may retain
their reservations. The player activates the network through one untimed action.
Use a skippable panorama with a text summary: lights travel along several routes,
then the camera returns to the square as people gather in its chosen layout.

Core character resolutions occur in required assembly conversations before
activation. Optional relationship quests add personal epilogues afterward.
The ending does not require all optional work, a maximum population or the
same civic choice on every save. Legacy play offers a finite set of restoration
and decoration projects. No new threat invalidates the shared-lantern solution.
