# Living forest presentation

## Integration

Load `forest_presentation.js` after the simulation module and before the game. Call `RelayForestPresentation.render(game, game.forestLife, nowSeconds)` during live sprite submission, after moth pickups and before the ordinary actors are flushed. This module submits physical sprites to the existing globally ordered HD queue. It adds no shader, framebuffer, independent material path, static bake, collision shape, or progression authority.

Merge `lights(game, life, nowSeconds)` after gameplay-critical light sources while retaining the global 16-light cap. The presentation contributes at most six lights. `casters(game, life)` contributes at most twelve large machine footprints. It does not make ambient wildlife authoritative.

The presentation consumes the simulation's bounded public arrays directly: `nodes`, `residents`, `wildlife`, `moths`, `signals`, `interactions`, and `companionActivities`. `life.time` is simulation time in seconds. Modal pause therefore freezes machinery and local visual activity.

## Physical language

Nurseries and saplings have separate dormant and open silhouettes. Restored activation reveals leaves and lantern flowers gradually. Mills have an exposed wheel, reciprocating piston, water response, and local light. Relay towers pass visible small signals. Surveyors carry flags, gardeners water, mechanics turn tools, lantern carriers lift lamps, and nearby residents can pass physical seeds or copper keys. Sleeping automata retain their crouched, moss-covered body while their eyes awaken.

Machine roots are at `node.y + 10 * scale`, with the shared authoring/runtime scale range 0.25–4. Residents use the existing robot frames at scale 0.69 and bottom `resident.y + 8`. These anchors are shared with editor placement. Do not substitute rigid follower formations or change companion positions in this layer.

Moving parts integrate angular phase from bounded simulation deltas. Activation changes angular speed without multiplying the absolute wall clock, so restoring an old room cannot abruptly jump the wheel orientation.

Wheel and rotor centers also account for the full rotating quad's half-diagonal. The renderer's existing lowest-corner ordering therefore keeps each rotating part behind its housing through every angle; transparent corners cannot make it jump between foreground and background. The global sprite sorting policy is unchanged.

## Data and materials

`map.environment` has schema `relay-moth-environment/v1`. Each machine has `id`, `kind`, `tile`, optional `objective`, `sprite`, `scale`, and links. Story completion remains in story data; placement remains in map data.

Visual roles live in `hd_remake_atlas.json`: `roles.forest_environment`, `roles.forest_decor`, and `roles.living_forest`. Eight semantic atmosphere presets live in `relay_moth_effects.json` under `forest_atmospheres.presets`. The presets select established LUT elements, with bounded particle density and light radius. They do not contain story logic.

Physical machinery, carried tools, residents, and creatures use ordinary colour/normal/specular sprites. Rotation and horizontal flipping pass through the existing shared material transforms. New resources are coordinate matched 4096×4096 atlases; every original allocation and texel remains unchanged. The source height sheet remains an authoring resource.

Sixteen light-emitting assets declare normalized source coordinates in their region metadata as `forest_emitter`. Both visible glow and local light apply the actual sprite center, scale, rotation, and flip to that same attachment. The automaton's sleeping and awake face share the full body rectangle and transform; restoration does not rely on an approximate facial offset.

Run `python tools/build_living_forest_assets.py` to regenerate all original living-forest artwork. Run it with `--from-sheet` to preserve edits to `assets/sprites_living_forest.png`. Both modes derive matched height, normal, and specular maps. The four original atlases remain immutable inputs. The normal category rebuild tools respect the selected output filenames.

## Independent controls and budgets

`graphics.forestAtmosphere` defaults to true and `graphics.forestDetail` defaults to 2 on a 0–3 scale. Disabling cosmetics leaves machinery, ordinary wildlife, robot actions, and ecological moth sprites visible.

| Resource | Maximum |
|---|---:|
| Machine nodes | 24 |
| Residents | 24 |
| Wildlife | 24 |
| Ecological moths | 48 |
| Signal records inspected | 48 |
| Companion accents | 16 |
| Social handovers | 8 |
| HD submissions | 224 |
| Cosmetic submissions at detail 1 / 2 / 3 | 36 / 72 / 112 |
| Extra lights / casters | 6 / 12 |
| Retained moving-part states | 24 |

A WeakMap is keyed by simulation instance; changing rooms replaces the machine-state map. In-place editor ID replacement also has a hard cap. No full-room resource is allocated per frame.

## Editor and raster export

`nodeBounds(game, rawNode)` returns a conservative `{x0,y0,x1,y1}` union or null. It accepts tile coordinates or runtime coordinates and includes all wheel/rotor rotations and piston travel. It does not allocate a runtime presentation cache or advance time.

`raster(privatePresentation, life, privatePainter, ctx)` submits the same machine centers, scales, alpha, flips, and rotations as live rendering. It uses the private painter supplied by the existing F8 export owner. It excludes ambient actors and transient effects. Errors propagate to the existing cleanup/retry path. Final lighting and post effects differ by the established raster contract; geometry is the common authority.

## Qualification and source identity

This recovery edition was reauthored after the hosted execution environment discarded its temporary checkout. It preserves the agreed interfaces and authored sprite names but does not assert byte equality with the unavailable earlier checkpoint. Fresh tests and screenshots must match this edition.

Run `node tests/current/forest_presentation_regression.js`, `node tests/current/forest_presentation_integration.js`, and `python tests/current/living_forest_assets_regression.py`. These check fixed budgets, 20,000 simulation frames, phase continuity, private export geometry, all rotating selection bounds, original atlas texel and metadata preservation, exact material derivation, normal lengths, alpha agreement, and semantic role references. The integration test instantiates the actual production Room and environment System for all eight new rooms, including 30 machines in 60 dormant/restored poses, plus explicit normalized empty sprite strings, scale 4 and string-valued moth varieties. They are regression checks, not substitutes for a real browser traversal.

Actual captured playtesting caught a normalization mismatch that isolated fixtures initially missed: absent authored sprite overrides become empty strings in the simulation. The renderer now treats empty/blank strings as the default kind sprite. The integration test permanently covers this boundary, ensuring all 24 default-sprite machines remain visible.


## Renaissance 002 refinement

The 002 edition keeps all 34 expansion region identities, source rectangles and atlas allocations. It leaves all 544 legacy allocations and protected texels unchanged. The editable colour and height sheets remain the ordinary source assets; the generator adds shape-local painted volume, edge wear and seams, then uses the same material derivation as 001. `forest_asset_version` remains 1; `forest_art_revision` is 2. This is an artwork revision within the existing material contract.

| Environment | Integrated visual changes |
|---|---|
| Lantern Nurseries | Separate closed buds and open petals, soil and trough seams, rounded lantern glass, and eased gardener preparation/work/settling gestures. |
| Forgotten Signal Gardens | Ribbed and shaded dishes, fitted relay plates, and small physical signal markers that remain visible when atmosphere is disabled. |
| Copperwater Mills | Copper roof seams, gauge ticks, vents, pipe collars, riveted sluice slats and water-channel edges; wheel speed eases toward its restored target. |
| Mycelial Observatory | Distinct rounded canopy and bud silhouettes, curved cap skirts and gills, coherent cap shading, and fitted optical-instrument bands. |
| Sleeping Automata Grove | Rounded body plates and small service fasteners; existing eyes remain attached to the same source-space head and actual restoration state. |
| Moonlit Reservoir | Clearer lantern glass, copper channels, reeds and material joins using the existing authored placements. |
| Relay Cathedral | More readable structural plates, seams and relief; both routes retain their original authored authority. |
| Heart of the Forest | Fitted cradle details, engraved plates and smoother rotor acceleration. The small cradle remains the focal machine. |

These are source art and presentation changes, not a reauthoring of the original nine room payloads. No extra expansion regions, persistent fields, collision bodies or renderer overlays are introduced by this track. The rooms retain their existing placements until a source-bound gameplay capture demonstrates a specific composition correction.

The presentation consumes `routineStage`, `stageElapsed` and `stageDuration` from the resident simulation. Prepare and settle stages ease the work pose; work cycles are continuous on the bounded simulation clock. The renderer never chooses resident targets or moves residents. A paused simulation keeps the same pose. Restoration changes wheel target speed rather than multiplying the absolute clock. Sluice handles move toward a restored stop instead of turning forever.

The encounter module is the authority for inspection state and selected destinations. `game.forestEncounters.visual(nodeId)` is read only. Its essential source/route cues use existing physical material sprites under the HD submission budget, with at most eight inspection markers. Ordinary signal carriers are also bounded. Disabling Living Forest atmosphere or selecting detail 0 keeps these cues available. F8 continues to include persistent physical machine geometry and exclude these transient inspection and signal markers.

### Resource and runtime inspection

Run `python tools/living_forest_material_contact_sheet.py --before-root <authenticated-001-checkout> --out <directory> --with-materials` for all 34 region comparisons. It reads the actual source sheets and shipped height/normal/specular resources and binds every input and output by hash. Its unlit nominal-size column is an asset preview, not a screenshot or a substitute for in-game lighting.

Run `python tools/living_forest_visual_review.py --out <directory> --sizes 640x360 1920x1080 --motion-seconds 45` for arranged dormant/restored room poses and genuine natural-RAF recording. The fixture explicitly arranges completion and room selection, so it does not claim a traversal. Restored Heart poses seed the existing campaign ending ID to inspect settled postgame. Ordinary-input ending qualification belongs to the campaign harness. Runtime errors, missing requested poses, or a motion recording with fewer than two rendered frames fail the report. A passing recording establishes only its measured scope, not smooth hardware playback.

The initial 002 visual attempts retained a harness failure: readiness polling depended on RAF while still-pose scheduling intentionally disabled RAF. Corrected harness polling uses a 100 ms timer. Failed run 48185417993 and the initial full-room comparison remain historical negative evidence; they did not produce room captures.
