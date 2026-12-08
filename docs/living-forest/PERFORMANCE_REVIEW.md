# Rendering and performance review — measured candidate b841b5fe

Candidate `b841b5fe2a03424800cb1b4ed566431961ccd879`; accepted baseline `f61a49d6ba09d17a4b7b04328a76056a89f84118`. These are source-matched hosted measurements. No physical Windows / Firefox / TITAN RTX qualification is claimed.

## Decisions

- Preserve the accepted `canvas2d-row-sync-v1` production policy and its existing partial/full texture behavior.
- Do not adopt the tested palette cache. It removes almost all repeated palette resolution but does not consistently improve full-refresh time.
- The larger campaign exposes a concrete F2 status-update cost. A narrowly scoped status/fingerprint reuse fix is being prepared independently; the tables below measure the original b841 candidate and must not be represented as its later result.
- Frame-rate and long-session results belong to the separate real-RAF profile. The action measurements below are synchronous state-change durations, not steady game FPS.

## Rendering work and preserved boundaries

The living forest submits bounded machines, inhabitants, gestures, social exchanges, moths and atmospheric sprites through the established globally sorted HD path. The colour, normal and specular atlases remain coordinate matched and 4096×4096; the four new files preserve every original texel outside their declared new sprite cells. The original atlas files remain in the repository. Height data remains an authoring input. No ordinary activity invalidates static room textures.

Machine motion uses the simulation clock, bounded retained phase state and a shared descriptor path for live rendering, conservative F2 selection bounds and private F8 raster export. The 19-case presentation gate includes complete-angle wheel/rotor ordering, emitter attachment, restoration poses, resource caps, pause/resume and private raster behavior. The integration gate uses actual normalized environment data from all eight new rooms, including empty optional sprite names and the shared scale limit of four.

The accepted `canvas2d-row-sync-v1` policy, all required row reads, exact partial/full texture comparisons and independent quality controls are retained. No rendering shortcut was accepted to make the measured controls artificially faster.

## Same-host accepted-baseline comparison

`ci-b841-core/performance.json`: Chromium 158.0.8127.0, ANGLE Mesa llvmpipe LLVM 20.1.2, physical canvas 1278×718 inside 1280×800 viewport, DPR 1. Three samples per case at 1× and 4× CPU throttling. Both sources are clean. Graphics settings match for the existing renderer; the candidate adds forestAtmosphere=true and forestDetail=2. No browser errors were recorded.

All table entries are milliseconds. With only three samples, p95 is an interpolated description of these observations, not a stable estimate of rare long-session tails.

### CPU throttle 1×

| Action | Baseline median | Candidate median | Baseline p95 | Candidate p95 | Median change |
|---|---:|---:|---:|---:|---:|
| objective-ordinary | 0.3 | 0.4 | 0.7 | 0.8 | +33.3% |
| objective-rivet | 2.2 | 1.6 | 6.4 | 7.2 | -27.3% |
| objective-final | 0.4 | 0.4 | 0.4 | 0.5 | +0.0% |
| robot-recruit | 0.4 | 0.4 | 0.7 | 0.8 | +0.0% |
| editor-decor | 18.5 | 24.7 | 18.6 | 26.9 | +33.5% |
| editor-objective | 14.4 | 27.8 | 14.6 | 35.8 | +93.1% |
| editor-grass | 15.2 | 24.2 | 17.7 | 27.3 | +59.2% |
| editor-water | 225.2 | 248.2 | 244.8 | 252.9 | +10.2% |
| editor-path | 211.3 | 227.3 | 214.1 | 227.8 | +7.6% |
| control-wildlife | 13.6 | 23.4 | 14.7 | 24.5 | +72.1% |
| control-full-static | 884.7 | 923.8 | 899.3 | 929.2 | +4.4% |

### CPU throttle 4×

| Action | Baseline median | Candidate median | Baseline p95 | Candidate p95 | Median change |
|---|---:|---:|---:|---:|---:|
| objective-ordinary | 2.0 | 0.5 | 2.5 | 2.1 | -75.0% |
| objective-rivet | 2.4 | 6.0 | 5.6 | 6.8 | +150.0% |
| objective-final | 0.5 | 0.4 | 4.0 | 1.8 | -20.0% |
| robot-recruit | 2.8 | 2.0 | 3.7 | 3.8 | -28.6% |
| editor-decor | 51.4 | 96.5 | 58.7 | 108.2 | +87.7% |
| editor-objective | 52.8 | 95.7 | 58.3 | 106.0 | +81.2% |
| editor-grass | 62.8 | 88.6 | 64.9 | 106.8 | +41.1% |
| editor-water | 316.9 | 329.1 | 317.4 | 340.3 | +3.8% |
| editor-path | 225.8 | 319.9 | 252.1 | 327.9 | +41.7% |
| control-wildlife | 43.3 | 89.0 | 54.8 | 91.0 | +105.5% |
| control-full-static | 1377.5 | 1376.4 | 1387.7 | 1419.8 | -0.1% |

### What the phases show

The larger relative changes on submillisecond objectives are timer-scale values; they are not evidence of a meaningful simulation regression. The editor changes are larger and concentrated in `editor.status.update`: at 4×, decor spends 95.0 ms of 96.5 ms there, and objective movement spends 94.7 ms of 95.7 ms. Wildlife reinitialization itself remains about 0.1 ms while its status refresh grows 43.2→88.9 ms. This identifies the editor validation/status path as the useful target.

Full refresh remains expensive on this software driver: median 884.7→923.8 ms at 1× and 1377.5→1376.4 ms at 4×. At 1× the row synchronization phase grows 643.7→707.1 ms while static overlay/material drawing is 10.1→8.5 ms. At 4× synchronization is 749.3→746.6 ms. The small sample does not establish a new full-refresh speedup or a new intrinsic shader cost.

### Texture work and allocation

All 18 candidate terrain/full-control records with an independent texture oracle have zero changed bytes in colour, normal and specular maps. Each of the six observations for ordinary objective completion, bridge progression, final objective, recruitment, decor movement, objective movement, grass edit and wildlife reinitialization has no static-build or static-upload phase.

At 1278×718, the water edit changes two cells and rasterizes 30 cells; the path edit changes one cell and rasterizes 25 cells. They retain the accepted native-clip colour scratch surface (917,604 pixels / 3,670,416 bytes), perform five one-pixel row reads, and upload one bounded colour rectangle: 2,627 pixels / 10,508 bytes for water and 1,443 pixels / 5,772 bytes for path. Normal/specular textures remain unchanged. Retained scratch pixels are zero.

The full-static control rasterizes 760 cells, allocates three matched 917,604-pixel surfaces (11,011,248 bytes total), performs 19 one-pixel row reads, and uploads all three maps once (11,011,248 bytes total). It leaves no current static canvas or retained material maps. This is the accepted full-control contract; the bounded edits were not made artificially faster by omitting required work.

## PERF-005 palette lookup experiment

`ci-b841-perf005/palette-diagnostic.json`: Chromium 159.0.8154.6 with ANGLE Vulkan SwiftShader at 640×360. Three samples for each of two variants × three scenarios × two CPU rates: 36 samples in all. Separate browser processes bound each case; variant order reverses at 4×. All temporary hooks are removed before the independent reference. These timings must not be numerically compared with the separate 1278×718 llvmpipe run above.

| CPU | Scenario | Original median | Cache median | Original p95 | Cache p95 | Median change |
|---|---|---:|---:|---:|---:|---:|
| 1× | editor-water | 256.9 | 246.1 | 260.6 | 252.6 | -4.2% |
| 1× | editor-path | 220.6 | 218.6 | 239.9 | 225.4 | -0.9% |
| 1× | control-full-static | 4116.0 | 4064.4 | 4158.8 | 4068.2 | -1.3% |
| 4× | editor-water | 412.6 | 434.0 | 415.1 | 455.7 | +5.2% |
| 4× | editor-path | 369.9 | 347.1 | 375.1 | 366.9 | -6.2% |
| 4× | control-full-static | 4809.2 | 5027.2 | 4883.2 | 5081.9 | +4.5% |

For a full refresh the cache reduces 78,070 palette lookups to 7, with 78,063 hits and no overflow. Despite that reduction, full-refresh median improves only 1.3% at 1× and becomes 4.5% slower at 4×. The full synchronization phase consumes approximately 97% of build time at 1× and 91% at 4× in both variants. Palette lookup is therefore not a justified production optimization from this evidence.

All 36 samples pass exact three-texture reference comparison; small-edit unchanged exterior comparisons also pass. Every hook-restoration check passes. Full refresh still has 19 row reads, three scratch allocations and three uploads; at 640×360 its scratch/upload total is 2,764,800 bytes and retained scratch is zero. The experiment does not revive the rejected outside-canvas synchronization shortcut.

## Actual 1920×1080 frame timing and wall-clock soak

The dedicated profile from [run 48140685365](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48140685365), artifact `16205939304`, ran clean source `b841b5fe2a03424800cb1b4ed566431961ccd879` in Chromium 159.0.8154.6, WebGL2 / ANGLE Vulkan SwiftShader on a four-CPU Linux runner. The source commit recorded after checkout is authoritative; the workflow event SHA is a different orchestration commit. Physical canvas and viewport are both 1920×1080, DPR 1, while the game remains 640×360 logically.

These are deliberately arranged post-ending benchmark scenes: all objectives completed, 14 companions and 39 collected moths, loaded through production state/rebuild/room entry. They are separate from genuine campaign traversal. Settings match across rooms: ordinary bloom, lighting, shadows, AO, bump and SurfaceFX enabled; water/grass/foliage quality 3; forest atmosphere enabled and forest detail 2. The full settings object is retained in the JSON. Real requestAnimationFrame scheduling stays active; no artificial timestep or scheduler drives these measurements. Screenshots occur only after measurement stops.

### Matched rooms

Each room supplies 120 rendered frames and 119 inter-frame intervals. All values below are milliseconds.

| Room | Frame interval median | p95 | p99 | Max | CPU render median / p95 | CPU ecology median / p95 |
|---|---:|---:|---:|---:|---:|---:|
| Quiet Nest | 809.7 | 1572.8 | 2417.8 | 2521.7 | 12.70 / 19.11 | 0.00 / 0.10 |
| Copperwater Mills | 858.8 | 1727.5 | 2609.5 | 2624.6 | 11.95 / 17.72 | 0.10 / 0.20 |
| Heart of the Forest | 852.1 | 1676.4 | 2334.3 | 2582.1 | 11.90 / 17.20 | 0.10 / 0.20 |

This hosted renderer is extremely slow: about one displayed frame per second. The new-room median intervals are approximately 5–6% above the old room in these short matched samples, while CPU submission medians are similar. This is neither a physical GPU result nor a smooth-play pass. CPU submission duration does not measure completion of the GPU workload. The b841 debug HUD misleadingly displays around 20 FPS because its existing display estimate uses the clamped simulation delta; the independent wall-time frame intervals above are authoritative. The parent is correcting the debug estimate separately without changing movement or simulation timing.

Synchronous room entry is also slow on this driver: 8,389.7 ms for Quiet Nest, 18,738.7 ms for Copperwater Mills and 17,000.6 ms for Heart. First render submission occurs 8,415.2 / 18,757.0 / 17,025.1 ms after the corresponding entry starts. These are single entry observations, not transition-tail percentiles and not GPU completion times. The full-refresh bottleneck remains open.

### Fifteen wall-clock minutes in the Heart

The natural-RAF soak lasts 900.127 seconds and records 1,034 render/update calls, averaging 1.149 frames per second. The production timestep clamp correctly remains in force: the ecology clock advances only 51.4998 simulated seconds. Therefore this is a fifteen-minute browser/resource observation, not fifteen minutes of full-speed ecological simulation. The deterministic long-run suites and production campaign traversal provide separate simulation coverage.

The soak frame-interval median / p95 / p99 / maximum is 846.0 / 1,671.8 / 1,715.5 / 2,680.4 ms. CPU render submission is 11.7 ms median, 17.0 ms p95, 19.7 ms p99 and 22.9 ms maximum. Whole-game update is 0.8 ms median and 2.1 ms p95; ecology is below the timer resolution at the median, 0.1 ms p95, 0.2 ms p99 and 2.8 ms maximum.

Across all three measured room spans and the soak, there are zero static texture builds and zero WebGL texture/buffer object creations or deletions. All six tracked texture identities stay unchanged. No current static canvas or material backing maps are retained. There are no renderer errors or dropped instrumentation samples. Browser samples are drained every ten seconds; the measurements include all drained frames.

During the soak, presentation phase records remain exactly four; tint and transformed-normal cache entries remain 77 and 57. The sampled live presentation is 25–27 HD submissions and 28 cosmetics, comfortably within explicit limits. DOM nodes fluctuate between 1,531 and 1,535; one document and one frame remain throughout.

Sampled used JavaScript heap ranges from 9.03 to 39.03 MiB, with first/middle/last five-minute low points of 9.03 / 9.04 / 9.69 MiB. Initial used heap is 19.26 MiB and final used heap 29.44 MiB. Heap capacity expands and contracts under normal garbage collection; the repeated troughs and fixed caches provide useful boundedness evidence. They do not establish that every allocation is leak free or measure physical GPU memory residency. WebGL object counts also do not measure every backing-store allocation inside the driver.

The six untouched Heart motion captures are outside the timing spans and cover simulation-time ranges from 52.1165–52.9831 through 57.2499–58.2999 seconds. They show changing rotor angles, inhabitant positions, blinks and flock distributions while retaining the machine housing, arch and foliage composition. The presentation specialist inspected all six plus the three room captures. No missing machine, alpha rectangle, detached emitter, wheel/housing inversion or obvious depth jump appears in those sampled poses. These spaced captures cannot establish perceptual smoothness or rule out every intervening-frame artifact.

### Source and acceptance boundary

These measurements describe b841 only. The later per-snapshot editor status reuse, bounded quality-3 inhabitant foliage sources and debug FPS display correction require fresh final-source qualification. No new art or rendering-policy change is justified by the software-renderer timing. Windows / Firefox / TITAN RTX smoothness and owner artistic acceptance remain HOLD.

## Separate native-policy finding

The native renderer matrix has 112 byte-exact partial/full cases and 51 room×size entries with 306 byte-exact selected-policy warm/cold texture comparisons. The original-default-Canvas compatibility check rejects the new nursery at 997×563: two differing RGB pixels, one with maximum channel delta 3 against the existing limit 1; alpha, normal and specular maps are exact. This is separate from production partial/full parity. A read-only diagnostic on an isolated branch now reproduces both original pixel values exactly with the floor drawing stage alone. Adding patterns, blockers, interstitials and mounted overlays leaves the same two differences unchanged. At every stage the selected-policy reference remains byte-exact in all three textures. The actual game, content, materials and frozen test sources are proven unchanged from b841 in that diagnostic; only the diagnostic tool and workflow differ. The complete StaticPainter class is also byte-identical to the inspected PR39 baseline. The evidence therefore isolates the old-default discriminator to floor composition under the two Canvas policies, before any new machine or sprite is drawn.

The matched diagnostic uses Chromium 158.0.8127.0 and ANGLE Mesa llvmpipe LLVM 20.1.2, reproducing the original core backend. Its five negative controls still accept a one-level RGB difference and reject two-level RGB, alpha, normal and specular differences.

Diagnostic source `05b1191fc2d289df55da2958060f06bd3f0865a1`, run [48146548901](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48146548901), artifact `16206354768`. Its successful workflow means the cause was measured and selected-policy assertions passed; it does not relabel the old-default RGB comparison as passing. The parent has authorized an explicit historical cohort: preserve the original nine rooms’ one-level old-default RGB appearance bound, retain raw new-room old-default RGB diagnostics (including qualified:false), and require exact production partial/full/cold colour, alpha and material behavior for all rooms. Additional nursery path/water edit-and-undo cases at 997×563 target the implicated floor area. That final gate revision is separately reviewed and must run on the final source; no production policy, room placement or numeric tolerance was changed by this investigation.

## Evidence hashes

- `ci-b841-core/performance.json` — SHA256 `06f9774d5d21677447caec241d750f18e84758ce1cf071945f06336f47fddf60`.
- `ci-b841-perf005/palette-diagnostic.json` — SHA256 `face5dbd966331ef1daa104031308277f19d8bafc9aa7b5000bcb7d026715ee5`.
- `ci-b841-performance/real-raf-profile.json` — SHA256 `4fa5d6359deb63509cde6eab30a7e8f8fa51412776a76ccca0a563fc76b51a55`.
- `ci-b841-canvas-diagnostic/stages.json` — SHA256 `eef6877b100e9009d54adef69f9abcc92602348f3a569e36b68f7d6c658315b8`.
