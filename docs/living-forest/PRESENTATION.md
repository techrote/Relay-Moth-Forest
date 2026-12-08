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

