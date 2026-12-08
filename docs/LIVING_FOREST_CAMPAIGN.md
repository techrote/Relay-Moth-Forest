# The Living Mechanical Forest

The original nine-room campaign continues east from the Morning Garden into eight
individually authored environments. The original map payloads, placements,
persistent IDs and restoration sequence are preserved. The Morning Garden keeps
its original quiet ending; its east gate now opens a further journey.

The expansion retains direct keyboard/controller movement, casual recruited
companions and moth collection. Stand beside a waiting restoration machine and
press **Space** (controller pulse) when its prerequisites are ready. The Nursery
water clock and Signal Gardens receiver open a reversible route inspection;
choose with arrows or D-pad and confirm with Space, Enter or controller A. Some encounters
finish by approaching and observing. There are no timers, consumable puzzle items,
combat encounters or required moth counts. **G** graphics controls, **L** level
selection and the **F2** editor remain available.

## The eight environments

| Environment | Composition and route | Restoration and consequence | Optional discoveries |
| --- | --- | --- | --- |
| The Lantern Nurseries | Offset seedbeds, sheltered irrigation pools and a northern exit between the trees. | Prime the water clock, wake the central seedbed, then the moth roost. Gardeners tend the opening flowers. | A pot labelled for a very small tree; a folded paper moth. |
| The Forgotten Signal Gardens | A diagonal route through listening terraces, with receivers behind western leaves and a southeast shelf. | A tuning fork prepares the dish; the dish prepares the transmitter. Restored relays carry travelling signals. | An old hello; two carefully kept cups. |
| The Copperwater Mills | Two winding millraces, permanent footbridges and a wheel on the central bank. | Ready the pump and far sluice in either order, then return to the wheel to complete the water circuit. Different mechanics return to different work stations. | A cup marked in puddles and good rain; water drops playing a tune. |
| The Mycelial Observatory | A still central pool framed by fungal canopies, with an upper lens and a telescope on the far bank. | A living mirror prepares the lens. Approaching the telescope reveals an answering constellation without another pulse. | A surveyor's first drawing; a pocket scope watching a moon-shaped hole in a leaf. |
| The Sleeping Automata Grove | A fern clearing around a large sleepy machine, with quiet northern and southern alcoves. | Light the night lamp, then approach the automaton. It recognises a visitor and wakes; sending its long-distance greeting is optional. | A planted teacup; a restful service schedule; the optional farewell relay. |
| The Moonlit Reservoir | Four islands, a broad causeway and a longer northern shore route. | A sluice sends ripples across the reservoir, a lamp gathers moths, and a listening post answers the cathedral. | A patient tide gauge; a small lantern boat at the far shore. |
| The Relay Cathedral | Two relay colonnades frame an open nave, with equal routes to the west and east boughs. | Either bough may wake first. Their shared signal prepares the central heart bell. | Bells too small for large machines; a builder's unfinished leaf. |
| The Heart of the Forest | Four quiet pools frame two independent mechanisms and a small central cradle. | Breath and memory wake in either order. One final pulse joins them into the forest's song. Continued exploration remains available. | The first lantern seed; a spare tool for the next visitor. |

The chapter contains **23 main restorations or encounters and 17 optional
discoveries**. Each room contains three collectable moths. Four new companion
placements are optional; 27 resident robots and 78 authored habitat actors provide
local activity across the whole chapter. Only the current room's bounded
populations are active.

Discoveries use visible landmarks: paper moths, paired teacups, notebooks, a tide
gauge, a tiny sapling and familiar tool stands. Their props remain visible after
the text has been read. The spare tool keeps its existing expansion ID
`heart_spare_seat` so a mission save does not lose that discovery.

## How the forest communicates

A pulse invites a waiting machine to act. A machine with prerequisites names the
neighbour it needs. Copper links and travelling signals show local relationships;
restored relays can briefly point towards optional landmarks. Machines move,
plants open, habitats change activity and resident routines respond locally.
Completed story objectives preserve these states when a room is revisited.

The Mills, Cathedral and Heart deliberately use independent prerequisite pairs.
The Mills also asks for a return to the central wheel after both ends of the water
circuit are ready. The Observatory and Automata Grove complete their main
encounter through approach and observation. A wandering actor, a dispersed moth
or one blocked companion never completes or gates a main objective.

Water collision, island geometry and footbridges are authored and stable in the
new chapter. Pump and sluice motion express restoration without silently making
water walkable. The original Tin Stream retains its staged bridge authority.

## Data authority and compatibility

`relay_moth_maps.json` remains the room-space and placement authority. Its appended
room keys are `lantern_nurseries`, `signal_gardens`, `copperwater_mills`,
`mycelial_observatory`, `sleeping_automata`, `moonlit_reservoir`,
`relay_cathedral` and `forest_heart`.

`relay_moth_story.json` owns titles, objective IDs, labels, prerequisites,
interaction choices, optional status and the ending. Historical schema strings
remain compatible. The new chapter contract is explicitly versioned:

```json
{
  "campaign": {
    "schema": "relay-moth-campaign/v1",
    "original_rooms": 9,
    "expansion_rooms": ["lantern_nurseries", "signal_gardens"],
    "completion_object": "heart_song",
    "ending": {"title": "THE FOREST KEEPS SINGING", "lines": ["..."]}
  }
}
```

The abbreviated list above illustrates the contract; the authoritative data has
all eight keys. An objective may declare:

```json
{
  "object_id": "nursery_bloom",
  "kind": "lantern",
  "label": "SLEEPING SEEDBED",
  "interaction": "pulse",
  "requires": ["nursery_water"],
  "complete_line": "The nursery opens its lantern flowers.",
  "hint": "The seedbed needs the water clock."
}
```

An omitted `interaction` retains approach completion. `optional: true` makes a
discovery non-blocking. Main restorations never depend on optional discoveries.
Prerequisite IDs must exist and the graph must be acyclic. Objective coordinates
belong exclusively in the map's `objects` dictionary.

Each new room adds an `environment` with schema `relay-moth-environment/v1`, an
atmosphere ID and three lists:

```json
{
  "schema": "relay-moth-environment/v1",
  "atmosphere": "nursery",
  "nodes": [
    {"id": "nursery-bed", "kind": "nursery", "tile": [23, 7],
     "objective": "nursery_bloom", "links": ["nursery-roost"], "scale": 1.25}
  ],
  "residents": [
    {"id": "resident_thimble", "name": "Thimble", "profile": "gardener",
     "tile": [21, 9], "variant": "ivy", "home_radius": 55,
     "work_node": "nursery-bed"}
  ],
  "habitats": [
    {"id": "nursery_moths", "kind": "moth", "tile": [29, 8],
     "count": 6, "seed": 963, "node": "nursery-roost", "variety": "leaf"}
  ]
}
```

Nodes observe story completion; they do not own objective authority. Optional
`sprite` selects a supplied appearance. Unbound nodes may use
`initial_state: "restored"` or `"dormant"`. A resident's home and work node should
share an open local clearing; ambient steering does not run whole-room
pathfinding. Habitat actors do not replace collectable `moth_pickups`.
Atmosphere presets stay in the established effects data store.

## Authoring in F2

Choose **LIVING FOREST**, select a machine, resident routine or habitat, and place
it with the brush. The preview uses the live presentation's base anchor and scale.
Switch to **OBJECT** to select the placement and edit its properties.

| Placement | Useful properties | Meaning |
| --- | --- | --- |
| Machine or plant | Kind, Appearance, Restored by, Unbound state, Relay links, Influence radius, Visual scale | Bind to an existing story objective or use an unbound state. Default appearance follows kind; an explicit override remains until Default is selected. |
| Resident | Routine, Robot appearance, Name, Tends to, Home radius | Choose its local purpose and a nearby work node. |
| Habitat | Inhabitants, Count, Seed, Home machine, Moth variety | Author a bounded ambient population and its local relationship. |

Persistent IDs are read-only. Copy an interrelated clearing as one selection to
allocate fresh IDs and remap selected machine links and resident/habitat homes.
Cross-room copies clear foreign story bindings. Deleting a machine clears its
local visual references atomically; one undo restores the whole change. Moving
it preserves those relationships.

A story binding shares restoration state, not coordinates: several plants may
respond to the same distant water clock. To move a machine together with its
interaction point, select both its machine and objective marker in OBJECT mode.
Moving a visual response alone deliberately leaves the objective placement intact.

Limits are 24 machines, 24 residents and 12 habitats per room. An overflowing
mixed paste is refused as a whole, including legacy objects or decorations in
the same clipboard. Population counts should remain modest within these limits.

Use **SAVE TO PROJECT** through the local launcher for transactional map saving
and timestamped backups. **DOWNLOAD JSON** exports the same authority. Story
labels, prerequisites and optional status remain in `relay_moth_story.json`;
there is no need to write JavaScript for each new placement. Existing F3/F4 tools
and F8 raster export remain available.

## Source recipe and preservation

The checked-in JSON is the editable source of truth. The opt-in
`tools/author_living_forest.py` records the hand-authored layouts. It refuses to
replace existing expansion rooms without `--replace-expansion`; do not run that
option over owner-authored editor changes unless intentionally recreating them.
It never changes the original nine map payloads.

The preservation fixture freezes canonical hashes from PR39 source
`789488e672c9bce6980adb4c856e0d0c264a8abb`. The sole old-story change is the Morning
Garden continuation link. The original east hedge remains intact: its gate is
reachable from the clear adjacent tile under the established trigger distance.

The mission's execution host was lost during development. This recovery revision
reconstructs the expansion from retained authored source and contracts and
revalidates it against the preserved PR39 implementation. It does not claim
byte identity with the lost, unshipped expansion files. Original-room
preservation is checked independently.

## Qualification

Run `node tests/current/living_forest_campaign_regression.js` in the integrated
candidate. It executes the production `Room` collision, swept movement,
clear-path search and actual door-trigger method. It checks the original-room
hashes, graph validity, optional independence, objective/collectible access,
return routes, local work placement, water authority and sprite references.
Negative controls introduce missing prerequisites, cycles, optional-to-main
edges and duplicate IDs and require rejection.

`--geometry-only` excludes the integrated sprite gate explicitly. It is useful
during content integration and is not a final acceptance result. The recovered
geometry run completed 124 routes, including 40 objective returns, 16 real gate
triggers and 30,264 swept movement steps. These checks do not replace a genuine
browser campaign traversal, rendered artistic review, save/reopen testing or
owner hardware evaluation.

`node tests/current/forest_editor_regression.js` exercises production transactions,
identity allocation, copy/move/delete, exact undo/redo, room changes, property
editing, caps, serialization and native life reopening. Presentation checks
compare editor anchors with actual production HD submissions and exercise the
production overlay. Pixel and browser interaction tests remain separate gates.

## Renaissance 002: directed encounters

Four existing restorations gain richer interaction without changing objective
IDs, prerequisite meaning or previously completed saves. The water clock selects
a gentle return loop or the seedbed supply. The ivy receiver selects an old echo
or the onward transmitter. The telescope focuses through three observation
stages, and the sleeping automaton notices its visitor before it settles into
breathing. Inspection is an ordinary menu: arrows/WASD or controller D-pad/stick
select, Space/Enter/A commits, Escape/B leaves, and mouse buttons do the same.
Tab stays within the selected route and the set/leave actions. There is no timer,
consumable cost or punitive route. Physical route cues remain visible with
cosmetic effects off.

A story objective may carry `encounter` using
`relay-moth-encounter/v1`. A `selector` declares its local source `node`, a prompt,
and two or three `options`. Each option supplies a unique local `id`, label,
result, optional preview, local target node (or null for a local return), and
explicit `completes` boolean. Exactly one option restores the existing objective.
An `observe` encounter supplies a source node, two to four staged `lines`, a
prompt and a `duration` from 0.3 to 2 simulation seconds. It retains approach
interaction. Node coordinates remain exclusively in map data.

The F2 machinery inspector shows the bound interaction type, source node, routes
and guidance as read-only story fields. Edit `relay_moth_story.json` to author
interaction rules; use ordinary F2 map controls to move and arrange machines.
Copying a visual machine retains its established shared-story binding and does
not create or rewrite an objective. The validator rejects unknown schemas,
foreign node destinations, duplicate options and selectors with no restoring
route. Mandatory dependencies on optional discoveries remain forbidden.

Unfinished selections and observations are bounded room-local state, not new
save fields. Leaving or reloading resets unfinished presentation; completed
objectives reconstruct their settled choice from existing completion IDs.
Progress remains `relay-moth-progress/v2` and inhabitant memory remains
`relay-moth-life-memory/v1`. No reset or migration of a valid 001 journey is
needed. Deleting a referenced node surfaces a semantic error; it never moves
story authority into renderer code.

Optional `discovery_response` values (`seed`, `listen`, `greet`, `chime`, `rest`)
invite at most two nearby residents to acknowledge a found landmark. They cannot
create items, transfer ownership, move companions or complete further objectives.
The Heart's authored `campaign.ending.sequence` lines play after the existing
final objective commits. Space/A/Escape skips to the conclusion; leaving presents
it safely on the next entry. An acknowledged 001 ending does not replay.

See [the refinement encounter matrix](living-forest/REFINEMENT_GAMEPLAY.md) for
the source review and exact qualification boundaries.
