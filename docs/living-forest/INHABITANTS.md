# Living mechanical forest: simulation and authoring

`forest_life.js` supplies a small, bounded presentation simulation for the appended campaign. Story completion remains in `StoryState` and `relay_moth_story.json`; authored placement remains in `relay_moth_maps.json`. Resident movement, habitat activity, moth signalling and companion gestures cannot complete objectives, alter collision, collect moths, write storage or rebuild room textures.

## Authoring contract

Each map room may contain this optional data. Existing rooms without it retain their original inhabitants and presentation.

```json
{
  "environment": {
    "schema": "relay-moth-environment/v1",
    "weather": "mist",
    "atmosphere": "nursery",
    "nodes": [
      {"id":"nursery-bed", "kind":"nursery", "tile":[10,8],
       "objective":"nursery_wick", "links":["nursery-lamp"], "radius":48},
      {"id":"nursery-lamp", "kind":"lamp", "tile":[13,8],
       "initial_state":"restored", "scale":1}
    ],
    "residents": [
      {"id":"little-gardener", "name":"Little Gardener", "profile":"gardener",
       "variant":"ivy", "tile":[9,9], "home_radius":48, "work_node":"nursery-bed"}
    ],
    "habitats": [
      {"id":"leaf-colony", "kind":"moth", "variety":"leaf", "tile":[10,8],
       "node":"nursery-bed", "count":5, "radius":30}
    ]
  }
}
```

The F2 editor exposes these fields through the existing object tools. Each object has a persistent ID. Tiles use the existing 40 by 19 grid. Nodes accept an optional asset `sprite` and `scale`; ordinary authoring uses the kind's default presentation. Supported node kinds are `nursery`, `relay`, `pump`, `observatory`, `automaton`, `sluice`, `heart`, `plant` and `lamp`.

An objective-bound node observes only its named, known story object. It never honours an authored `initial_state` override. An unbound decorative node can begin `dormant` or `restored`, with dormant as the default. Local `links` describe visible moth signals; they cannot bypass an objective's story dependencies. Unknown objective names fail closed and appear in simulation diagnostics.

Story objects may set `interaction: "pulse"`, `requires: ["other-object-id"]`, `optional: true`, `hint`, and `complete_line`. A missing interaction retains the original arrival behavior. Required objectives open exits; optional discoveries remain available afterward. A pulse does not award a distant objective. The original nine rooms retain their original progression.

## Resident routines

| Profile | Dormant or ordinary behavior | Restored activity |
|---|---|---|
| Gardener | Inspects a quiet bed and greets passing visitors | Walks to plants, waters and tends them; carries seeds |
| Mechanic | Examines and repairs a stalled mechanism | Maintains the working machine |
| Surveyor | Chooses nearby clear observations and walks to them | Stops to scan, retaining travel intent through interruptions |
| Lantern carrier | Makes small rounds and acknowledges visitors | Raises a lantern; up to three ambient moths briefly visit its hand |
| Guardian | Sleeps beside its assigned dormant machinery | Wakes and guards the restored clearing |
| Scavenger | Searches around its home | Finds a copper fragment and carries it home |

Nearby residents can pause for a reciprocal greeting or a short seed/copper exchange. A held item transfers only after the exchange finishes and both residents are still participating. A pulse cancels the exchange without losing or duplicating the item. Greetings are locally limited so the player does not attract a swarm of waving robots. The renderer uses gesture, gaze, phase, carrying and interaction descriptors to express behavior without dialogue.

Residents are nonblocking. Motion uses local circle-clearance probes and axis sliding, not a world pathfinder. A blocked actor retargets locally and can recover to a clear home probe independently; its failure never pauses another inhabitant, companion or the player. A fully enclosed home hides only that decorative actor until a valid position becomes available.

## Companions, moths and wildlife

The original Followers class still owns recruited companions' position, targets, paths, separation and recovery. Forest ecology reads those units to offer `follow`, `catch_up`, `help` or `inspect` gestures. It cannot change their movement authority. The regression suite compares native follower output with and without ecology observing it, including a pinned companion.

Ambient moth varieties prefer different machinery: amber moths seek lamps and nurseries, leaf moths favour plants, ripple moths favour water mechanisms and signal moths favour relay and optical devices. Their orbit rates and radii differ. Restored links guide local travel. Pulses cause a brief dispersal followed by regrouping. Collected moths remain in the original Flock class; ecology contributes only a smooth offset of at most 14 logical pixels when the player rests beside an active node. Gather mode neutralises that influence. Collection IDs, counts, formations and recentering remain unchanged.

Rabbits graze and hop; squirrels forage and return to their home; cats take long rests near warmth; gnomes make slow local excursions; pixies hover without gaining collision authority. Drizzle sends ground fauna back toward their homes. Fireflies and moths remain decorative airborne actors.

## Scheduling and resource bounds

The system observes story restoration at four checks per second. Resident decisions are staggered, while movement and animation interpolate every frame. Delta time is clamped to 0.1 seconds. Deterministic per-actor seeds keep simulation replay reproducible. No environmental activity requests a static terrain or water texture rebuild.

| Resource | Maximum per loaded room |
|---|---:|
| Machinery nodes | 24 |
| Residents | 24 |
| Habitat definitions | 12 |
| Ground/hover wildlife | 24 |
| Ambient moths and fireflies | 48 |
| In-flight relay signals | 48 |
| Retained events | 32 |
| Concurrent social exchanges | 8 |
| Companion descriptors | 16 |
| Links per node | 4 |
| Retained room memories | 24 |

Each pulse carries a visited-node list, so cyclic links terminate. Local social searches examine at most twelve residents. Unknown schemas, inherited registry property names, duplicate IDs, nonfinite inputs and malformed memory records are rejected or bounded. None of these caps changes gameplay authority.

## Runtime interface and persistence

`new RelayForestLife.System()` creates the simulation. Call `restore(savedMemory)` before `enter(room, state, mapRoom)`. Each unpaused update supplies `update(dt, {player, followers, moths})`; `pulse(x,y)` is an optional response after the gameplay objective check. `flockOffset(moth)` returns a read-only offset. `serialize()` returns detached global room memory; `snapshot()` is a detached diagnostic copy, intended for tests and inspection instead of every render frame.

The renderer reads `nodes`, `residents`, `wildlife`, `moths`, `signals`, `interactions` and `companionActivities` directly. `time` and `clock` expose simulation seconds. `weather`, `atmosphere`, `worldLight`, `stats` and `diagnostics` support presentation or investigation. Presentation must not mutate these descriptors or use them as a second progression system.

Room memory uses `relay-moth-life-memory/v1`. It stores resident home identity, position, current local destination, routine intent, random state and carried item. An edited home, profile or work assignment invalidates an old pose. Transient greetings, investigations and unfinished social exchanges reopen at rest, preventing ghost transfers. A 24-room LRU bound limits saved memory.

Progress uses `relay-moth-progress/v2` in the existing `relayMothForestPretty394` storage key. Legacy progress without a schema migrates in memory. The current record is written first; a validated previous record is backed up independently to `relayMothForestPretty394Backup`. A backup-only quota failure reports `saveWarning` without losing the successful primary write. A primary failure reports `saveError` and leaves the previous saved string intact. Malformed current progress can recover from the previous valid backup. Room reset removes only that room's environmental memory; full reset clears it all.

## Qualification and recovery provenance

These source files were reconstructed after the mission host restarted and erased the original temporary worktrees. Their bytes are not represented as identical to the earlier local commits. Qualification must use this recovered candidate's source hashes; pre-reset results do not qualify it.

Fresh tests provided with this implementation:

- `forest_life_regression.js`: differentiated routines, story read-only authority, bounded flock influence, reciprocal item transfer and interruption, memory/reopen/edit compatibility, malformed inputs, deterministic replay, blocked recovery and ten minutes of simulated activity.
- `forest_campaign_life_regression.js`: every new environment runs against its real production Room collision implementation for 120 simulated seconds, half dormant and half restored. It checks visible residents, clear positions, characteristic work, immutable map data and no BFS/progression/storage calls. Optional evidence records hashes of the exact game, life, story and map files.
- `forest_runtime_coupling_regression.js`: native StoryState/Followers/Flock integration, dependencies and optional objectives, legacy/corrupt/quota saves, room-memory isolation, all four flock formations and independent blocked-companion behavior.
- `forest_effect_isolation_regression.js`: pulse and ending authority survive injected decorative faults; exact diagnostics are retained; bridge collision/water commit precedes celebrations; Pip recruitment survives a miniature-actor fault.

These are native simulation tests with controlled DOM/storage boundaries. They do not establish browser playability, rendered quality, physical GPU performance or owner acceptance. The parent qualification campaign separately runs actual browser traversal and rendered-pixel checks.
