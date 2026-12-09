# Living Forest 002 — rendering controls and performance evidence

This is an implementation and evidence checkpoint for the Draft/HOLD successor. The full reference rendering remains the default. The named lower-cost profiles are explicit quality choices. No Windows/Firefox/TITAN RTX frame-rate target or human smoothness acceptance is qualified by the hosted results below.

## Shipped controls and recovery

The ordinary **G** panel now separates scene resolution from effect quality. Resolution choices are native, 75%, 67%, 50% and 33%; the last gives a 640×360 scene on a 1920×1080 display. Logical gameplay coordinates stay 640×360, with the original 640×304 playable area and 16-pixel collision grid.

Full reference keeps the original native light target and half-size bloom targets. Balanced uses a half-size light target and quarter-size bloom targets. Gentle uses quarter-size light and bloom targets. All existing lighting, material, bloom, SurfaceFX, FoliageFX, atmosphere and detail controls remain available. Lower effect quality does not remove objects, discoveries, companions or essential interaction cues.

Settings use the existing graphics preference record. Old settings acquire full reference/native defaults. The renderer reads the saved choice before its initial allocation. Changing effect quality retains the scene target and static color, normal and specular textures. Changing scene resolution rebuilds the backing at the selected native dimensions.

All required replacement targets are allocated before the renderer commits their identities or changes the drawing-buffer dimensions. If allocation fails, pending replacements are released and previous targets remain usable. The existing 8,294,400-pixel framebuffer ceiling and hardware texture limits remain enforced.

The owner timing recorder can opt into a bounded renderer work meter. It counts WebGL draw submissions, submitted vertices/indices and supplied buffer/texture bytes. These are CPU submission/work counters; they are not fragment counts, GPU completion or display scanout. Disabled metering restores the original WebGL methods.

## Actual hosted control qualification

Source: `7646c1c0b45fb226aedc430fe783db20e69a416d`, clean source manifest before and after the run.

[Run 48185797137](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48185797137) executed genuine Chromium WebGL2 with Chrome for Testing **151.0.7922.34**, Playwright **1.62.0**, and the reported ANGLE/SwiftShader software backend on an Ubuntu hosted runner.

The production browser control test passed ordinary select changes, independent resolution/quality selection, preserved scene/static texture identities for effect-only changes, preference reopen without progress reset, injected allocation failure and recovery, and metering enable/disable. Local production-method regression tests independently covered the same resource transaction boundaries and default compatibility. These tests do not establish physical display performance.

The actual quality artifact was downloaded, SHA-256 checked against GitHub metadata and extracted independently:

- [Artifact 16231591379](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48185797137/artifacts/16231591379)
- ZIP bytes: **8,350,342**
- SHA-256: `0b7759290ca9820ef2e57c3599c3e977fcb6a7a17ce79cdbc691d3aad8287f70`
- Six files: `cadence.json`, `controls/graphics-controls.json`, and four actual Heart screenshots, one for each measured profile.

## Natural frame cadence with explicit quality differences

One browser/page executed all four choices in forward and reverse order. These are declared all-completed-game renderer fixtures, with 39 collected moths and 14 follower units. They are not campaign traversal or ordinary-input proof. No animation-frame or timestep replacement was used.

Each room/profile cohort contained approximately 30 natural updates and 29 intervals. The table gives first/second-order median intervals in milliseconds; every raw interval, p95, p99, maximum, CPU duration, wall duration and simulation advancement is retained in the artifact.

| Profile | Quiet Nest | Copperwater Mills | Heart |
| --- | ---: | ---: | ---: |
| Full reference, native | 1066.9 / 1070.5 | 1113.3 / 1104.9 | 1104.7 / 1108.2 |
| Balanced, native | 857.0 / 856.2 | 876.9 / 877.0 | 869.9 / 875.3 |
| Balanced, 67% scene | 409.1 / 411.9 | 414.6 / 415.3 | 418.9 / 379.1 |
| Gentle, 50% scene | 237.3 / 238.9 | 235.9 / 239.3 | 238.7 / 240.6 |

The reduction is substantial on this backend, with an intentional quality tradeoff. None of these cohorts qualifies smooth play. Their small sample counts and initial queued frames limit tail estimates. The early warm-up used a frame count and could precede driver queue saturation; the subsequent same-quality experimental harness requires both a frame count and at least eight wall seconds of warm-up.

CPU render submission medians remained roughly 10–14 ms while presentation intervals were hundreds of milliseconds. The existing 50 ms simulation clamp remains intact. CPU timing is therefore not reported as completed-frame time.

| Profile at 1920×1080 display | Scene | Light | Shadow | Each bloom target | Five-target RGBA8 capacity |
| --- | --- | --- | --- | --- | ---: |
| Full reference/native | 1920×1080 | 1920×1080 | 960×540 | 960×540 | 22,809,600 bytes |
| Balanced/native | 1920×1080 | 960×540 | 960×540 | 480×270 | 13,478,400 bytes |
| Balanced/67% | 1280×720 | 640×360 | 640×360 | 320×180 | 5,990,400 bytes |
| Gentle/50% | 960×540 | 240×135 | 480×270 | 240×135 | 2,980,800 bytes |

Capacity excludes atlases, static textures, browser/driver copies and other resources. It is not a total GPU-memory reading.

A separate **180.1351-second** natural Heart observation at Balanced/67% ran **684 updates**, advancing **33.0499 simulation seconds**. The 683 intervals had median **250.0 ms**, p95 **499.96 ms**, p99 **708.962 ms** and maximum **1209.1 ms**. The observed workload created/deleted no GL textures or buffers, triggered no static builds, dropped no probe samples and reported no renderer errors. Twenty sampled JS heaps ranged from **9,960,424** to **37,945,528 bytes**, ending at **31,764,612 bytes**. Tint/normal-transform caches ended at 77/57. This is bounded-resource evidence under a slow software workload, not sustained real-time simulation.

Entry and profile-change timing is retained raw. It is not claimed as a room-entry improvement: prior queued rendering can contribute to synchronous operations, and the fixture records first subsequent submission separately from load completion.

## PERF-005 original-primitive state experiment

The immutable #42 source `8c96037297b322bd1bd9798701a6e92b2912920f` was measured against a temporary scope change that retained each original rectangle/circle, draw order, alpha, native geometry and in-bounds row readback. It only replaced repeated per-primitive save/restore with one scope per cell.

All independent selected-policy full color, normal and specular texture comparisons passed. Complete events, final GL validation, canvas cleanup and first subsequent frame markers remained measured.

| 640×360 scenario | 1× original → scoped median | 4× original → scoped median |
| --- | ---: | ---: |
| Water edit | 231.7 → 236.8 ms | 356.9 → 333.4 ms |
| Path edit | 205.0 → 203.2 ms | 310.9 → 283.0 ms |
| Warm forced full refresh | 4042.3 → 4145.9 ms | 4925.0 → 4825.2 ms |

Three observations per case do not establish a robust small-edit adoption. The full-refresh result is inconsistent and far short of the intended correction, so this change is **not adopted** as a PERF-005 fix. Issue #41 remains open.

The full original 1× floor phase had a 4013.1 ms median, including 3920.2 ms in the in-bounds row synchronization scopes. That directs the next experiment toward eliminating repeated raster work, rather than counting faster nested JavaScript alone.

The actual earlier diagnostic artifact was independently downloaded, hashed and extracted:

- [Run 48182452053 artifact 16226868820](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48182452053/artifacts/16226868820)
- ZIP bytes: **34,696**
- SHA-256: `7d7843a98097de8b2bfec539b90deca4c43dd716ecbdb800ab3b89027c857b3c`
- Contains the passed floor-state experiment and the failed initial frame harness journal. The overall run failed at the frame harness readiness check; the floor step's narrower success is preserved separately.

## Fixed-input frame experiment correction

The first completed frame experiment, [run 48185797137](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48185797137), used an invalid completion interpretation and confounded pixel inputs. Its old `completedMs` ended after `gl.finish()` but before the full in-bounds readbacks. Light collection also read `performance.now()`, despite the explicit render argument being fixed. Its successful job status means the experiment executed; it does not qualify a shader candidate.

The v2 harness:

- Binds the genuine native clock for timing while fixing visual performance/date/random inputs.
- Repeats an unchanged original render before each candidate group and requires exact frame/light equality.
- Labels CPU submission, finish-return, both full readbacks, final validation and browser round trip separately.
- Records driver timer-query availability/disjoint status without inventing unavailable GPU counters.
- Submits a separate identical frame for asynchronous fence observation; its duration includes polling/browser scheduling and is not scanout.
- Restores all temporary programs and context hooks.

The original, monotone saturation, squared-distance and bounded guide/objective alternatives remain isolated until these controls and natural cadence support a decision. The untouched full-quality path remains available.

## Separately named floor snapshot experiment

The next isolated PERF-005 candidate stores at most one native-resolution floor `ImageData`. Its key includes native dimensions, room seed, normalized microtile, every floor-cell classification including bridge state, and all six relevant palette tables. Changed keys release the old entry before replacement.

Cold builds preserve the original primitives and row synchronization, with an additional full native readback explicitly counted. Warm reuse copies those exact bytes, retains all 19 in-bounds row reads, rebuilds the original static overlays/materials and retains all uploads, GL validation and cleanup. Small bounded patches continue through the unchanged path. The independent frozen selected-policy oracle is never patched.

This introduces an explicit experimental cache budget of `4 × nativeWidth × nativeHeight` bytes, capped at **33,177,600 bytes**, plus a bounded key/record. It is **not** silently admitted under the old no-retained-floor budget, and no production cache is selected by this checkpoint. Memory, invalidation, cold cost, full-event benefit and the historical parity matrix must support a separate admission.

## Reproduction and owner measurement

For the production graphics and natural-quality fixtures:

```sh
python tests/current/forest_graphics_profiles_browser.py --out evidence/graphics-controls
python tools/forest_quality_cadence.py --out evidence/quality-cadence.json --frames 30 --rounds 2 --soak-seconds 180
```

For immutable-source experiments, use an authenticated #42 checkout as `--root` and the successor tool path. The workflows pin the browser version and retain source manifests and partial failure journals.

For a physical owner comparison, use the ordinary G panel to select scene resolution and effects independently, then use the owner timing recorder to export local JSON after the same route, including quiet walking, low-speed movement, a room entry, a revisit and an editor round trip. Compare Full/native and one chosen practical profile at the same display resolution and browser. Retain the renderer identity, settings, source identity, actual frame intervals, applied simulation advancement and CPU submission separately. No source-code editing, external runtime service or local-machine access by this mission is required.
