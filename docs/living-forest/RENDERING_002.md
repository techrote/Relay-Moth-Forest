# Living Forest 002 — rendering controls and performance evidence

This is an implementation and evidence checkpoint for the Draft/HOLD successor. Full-quality effects and native scene resolution remain the default. Pixel-qualified work elimination is selected while the ordinary G comparison switch retains the original rendering work. The named lower-cost profiles are explicit quality choices. No Windows/Firefox/TITAN RTX frame-rate target or human smoothness acceptance is qualified by the hosted results below.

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

All unmodified full-reference selected-policy color, normal and specular texture comparisons passed. Complete events, final GL validation, canvas cleanup and first subsequent frame markers remained measured.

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

The corrected fixed-input experiment passed its unchanged-original controls in [run 48190996848](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48190996848). Across 24 room/state/size observations, monotone saturation and conservative guide/objective bounds matched final-frame and light-buffer bytes exactly. The squared-distance rewrite changed light pixels by one byte step and was rejected. The independent native GLES experiment also rejected that rewrite while accepting all 24 marker and 12 saturation cases; neither result substitutes for browser cadence.

The original light program remains compiled and selectable. The saturation variant stops adding nonnegative light contributions only after every output channel reaches the clamped maximum. Submitted Float32 light values and ambient values are guarded; negative or nonfinite inputs select the original program. Optional compilation failure retains the original program. Conservative marker scissor bounds include invalid-input fallback and cleanup covering setup and drawing failures.

### Same-quality natural shader experiment

[Run 48190077442](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48190077442) used immutable #42 source with temporary isolated alternatives, unchanged Full/native 1920×1080 rendering, two counterbalanced orders and 40 natural frames per cohort. Warm-up required both 12 frames and at least 8 wall seconds. Saturation improved all six observed medians:

| Room/order | Original median | Saturation median | Observed reduction |
| --- | ---: | ---: | ---: |
| Quiet Nest, first | 776.2 ms | 692.5 ms | 10.8% |
| Quiet Nest, reverse | 770.0 ms | 706.1 ms | 8.3% |
| Mills, first | 773.6 ms | 735.8 ms | 4.9% |
| Mills, reverse | 800.8 ms | 741.8 ms | 7.4% |
| Heart, first | 799.5 ms | 657.1 ms | 17.8% |
| Heart, reverse | 800.0 ms | 706.8 ms | 11.7% |

Bounds alone produced smaller/mixed changes: Quiet Nest 3.9–5.5%, Mills −0.9–2.3%, Heart 2.7–3.0%. These small software-backend cohorts do not qualify physical FPS or robust tails. Raw intervals, p95/p99/max and resource observations remain in the artifacts. Readback-inclusive reductions and asynchronous fences are separate metrics.

The independently downloaded artifacts were:

- [Natural work 16232561866](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48190077442/artifacts/16232561866): 22,186 bytes; SHA-256 ae76dff7e037e95f3a578a45e3abbdd44e9a67c4983d5f8dd691a1052128f6f9.
- [Corrected fixed work 16230314323](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48190996848/artifacts/16230314323): 52,178 bytes; SHA-256 9db427a1e4e51a7fc09c8522a1f431c486c8ca5dc28a251dec3bf53b2301b744.

Earlier pending driver-query results remain labeled unavailable/not-yet-available. No elapsed GPU attribution was inferred from them. A separate production probe resolves queries after an asynchronous fence yield.

### Actual production rendering qualification

[Run 48192770643](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48192770643) executed source 6cba5ac332d30b7df45f40f6c9f82a850d97686a: 17 rooms × dormant/restored × 640×360/1920×1080 = 68 environments. Each included original, unchanged-original control and actual optimized production renders. All final-frame and light-buffer comparisons were byte exact; no renderer/page errors occurred and hooks restored. The ordinary G comparison checkbox and persisted preference were exercised.

[Artifact 16234710654](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48192770643/artifacts/16234710654) is 44,420 bytes, SHA-256 85c640a0bc67507c05b51ac704963eeaca5cfe7b3299ded6bcf2f0b2d837fe65. Its only file is production-parity.json, with no screenshots. Specialists C and B independently downloaded and verified it; B also reviewed production switch authority. The receipt is evidence/002-production-render-work.json.

The guarded production implementation was integrated in **75d0d217cef8a5df91fb01fde44c1b921ca0b857**, game.js SHA-256 e360ea4640833440d413a47ccd0d2579d841ac48fc24c85f22d7231f16d781a5. Its actual integrated parity and ordinary-G natural-cadence jobs both passed in [run 48195182736](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48195182736).

The integrated parity repeated all **68 environments** and matched original, unchanged-original and optimized final/light buffers exactly. It had no page/renderer errors and restored hooks. Independently downloaded [artifact 16235325646](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48195182736/artifacts/16235325646) is 44,449 bytes, SHA-256 001ca875acba117f27c8db264f0fd7e9ea32c6b5a70b84383077f4503c47fa43. Its complete JSON is 1,521,008 bytes; the compact receipt is evidence/002-integrated-render-parity.json.

The actual production checkbox cohort kept Full quality, native 1920×1080, the same Chrome 151.0.7922.34/SwiftShader browser and all other settings unchanged. Two counterbalanced orders recorded 40–41 updates and 39–40 natural intervals per cohort, after at least 12 warm-up frames and 8 wall seconds. These are the integrated game with the original-rendering checkbox selected or cleared; they are not a complete predecessor-versus-successor campaign comparison.

| Room/order | Original path median | Optimized production median | Observed reduction |
| --- | ---: | ---: | ---: |
| Quiet Nest, first | 775.2 ms | 661.6 ms | 14.7% |
| Quiet Nest, reverse | 768.0 ms | 675.2 ms | 12.1% |
| Mills, first | 803.1 ms | 705.8 ms | 12.1% |
| Mills, reverse | 794.9 ms | 720.9 ms | 9.3% |
| Heart, first | 808.8 ms | 645.5 ms | 20.2% |
| Heart, reverse | 788.6 ms | 654.4 ms | 17.0% |

All six observed p95 values improved, but the reverse Heart maximum worsened from 1593.8 to 2064.1 ms. The short samples do not establish a robust tail improvement. CPU submission medians of roughly 7.7–10.7 ms are separate from the hundreds-of-milliseconds natural intervals. The clamp remained active: approximately 26–34 wall seconds advanced only 1.8–2.0 simulation seconds per cohort. This is a measured reduction in real work, not a smoothness or hardware-FPS pass.

A separate optimized Heart resource cohort ran **180.0699 wall seconds**, **452 frames/updates**, and advanced **21.8161 simulation seconds**. Its 451 intervals had median 363.5 ms, p95 734.6 ms, p99 1390.65 ms and maximum 1830.7 ms. Its different observation schedule means this median must not be compared with the short-cohort medians as an additional speedup. It created/deleted no GL textures or buffers, performed no static builds, retained the same texture handles, and reported no renderer errors or dropped samples. Twenty sampled heap observations ranged from 11,852,888 to 45,124,584 bytes and ended at 17,184,492 bytes; this is sampled JavaScript heap, not whole-process memory or VRAM. Bounded source-cache entries stayed at 77 tint/57 normal, with four residents, four wildlife and twelve local moths.

Independently downloaded [cadence artifact 16233789928](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48195182736/artifacts/16233789928) is 4,380,847 bytes, SHA-256 bc7cabe46b42ebf693c98ab89dcbbd603bf68360bce479aa13c2502c6be3cf15. It includes raw intervals/resources and two genuine 1920×1080 Heart PNGs. Specialist B independently downloaded, hashed and visually inspected both, finding no apparent resolution, silhouette, water-edge or HUD readability loss. Their natural actor/rotor poses differ, so the images are not a pixel-parity pair. See evidence/002-integrated-render-cadence.json.

### Actual driver pass attribution

[Run 48197105906](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48197105906) measured the same integrated 75d runtime under fixed inputs, collecting query results after a separate asynchronous-fence yield. The observed timer queries were available and non-disjoint. Original-to-original and original-to-optimized final/light pixels remained exact; all hooks restored.

The software driver reported roughly 125–184 ms for the original light pass and 46–83 ms for the optimized light pass. Guide drawing fell from about 28 to 4.6 ms; objective drawing from about 28 to 2–8 ms. The unchanged water pass still cost approximately 110–116 ms, background materials about 29–33 ms, postprocessing about 55–60 ms, and two bloom blur draws about 20 ms. These driver elapsed values identify remaining work on this software backend. They are not physical GPU utilization, presented frame rate or scanout timing; single fixed-input observations are not tail distributions.

[Artifact 16234896477](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48197105906/artifacts/16234896477) is 22,328 bytes, SHA-256 a9c08f151d22f61c97f204f61fcbc677bcadc67fbd31e6c65f22553d382244ea, independently downloaded and verified. The receipt is evidence/002-production-pass-attribution.json. A separately isolated water-work experiment may use this finding; no water equation, quality or production path has changed at this checkpoint.

## Separately named floor snapshot experiment and admission history

The separate PERF-005 candidate stores at most one native-resolution floor `ImageData`. Its key includes native dimensions, room seed, normalized microtile, every floor-cell classification including bridge state, and all six relevant palette tables. Changed keys release the old entry before replacement.

Cold builds preserve the original primitives and row synchronization, with an additional full native readback explicitly counted. Warm reuse copies those exact bytes, retains all 19 in-bounds row reads, rebuilds the original static overlays/materials and retains all uploads, GL validation and cleanup. Small bounded patches continue through the unchanged path. The independent frozen selected-policy oracle is never patched.

This introduced an explicit separately qualified cache budget of `4 × nativeWidth × nativeHeight` bytes, capped at **33,177,600 bytes**, plus a bounded key/record. It is **not** silently admitted under the old no-retained-floor budget. Memory, invalidation, cold cost, full-event benefit and the historical parity matrix must support a separate admission.

The isolated paired run 48190809078 at 640×360 preserved all 48 unmodified-full-reference texture checks. Original forced-full medians were 3329.8 ms at 1× and 5126.85 ms at 4×. First cache-cold builds were 3214.2/5035.0 ms; three warm repeats were 323.5–362.3/378.9–454.4 ms. First subsequent frame intervals also fell: original 3.23–3.43 s versus warm 0.333–0.368 s at 1×, and original 4.83–5.36 s versus warm 0.395–0.477 s at 4×. These small cohorts demonstrate removed repeated work, without qualifying cold entry improvement or robust tails.

[Artifact 16232416023](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48190809078/artifacts/16232416023) was independently downloaded and verified: 43,165 bytes, SHA-256 edc8a057e2a06b86b7f8c6b6189d3ba80b6883ddd0d00fef2d0b136ca55685ef. One retained floor entry was 921,600 bytes. Cold 760-cell replays, warm zero-cell replays, capture/copy bytes, all 19 row reads, uploads, GL checks and cleanup are explicit. Path edits do not use this cache; the historical 4× path-edit regression is not claimed fixed.

At the initial experimental checkpoint, the broader frozen-oracle admission was **not complete**. The 640×360 shard passed all 17 rooms with shared/fresh derived sources and cold/warm floor entries: 204 selected-policy texture comparisons, old-default historical RGB bounds and alpha/material equality. At 997×563, the first Quiet Nest comparison passed exact selected-policy textures but failed old-default RGB compatibility (13 changed bytes across 6 pixels, maximum 15). That backend result remains FAIL; no tolerance was relaxed. Uncached original controls and production cohorts were added to distinguish reuse from baseline/backend/source-warmth differences. The 1280×720 shard and later production matrix remain separate gates.

The production cache candidate was first protected on the specialist branch. Game owns one entry; independent/F8 painters remain uncached. G original-rendering selection disables and clears the entry. A failed optional capture continues with the original completed floor. A failed copy discards all three partial surfaces and retries the uncached full builder once, retaining failed-attempt work in diagnostics. Primitive, overlay, required row-read and GL upload faults preserve explicit failure. Specialist A independently executed and reviewed these actual production methods.

New floorReplayCells and cache fields expose actual replay, capture attempts/readbacks, copied bytes and final retained ownership. Total readbackPixels includes successful capture pixels. The old runtime fixture explicitly selects the original comparison path and retains every prior 16-cell/8-region, allocation, row synchronization and failure assertion; the new contract is independently tested. The initial shared-executor attempt exited 137 and remains preserved. The subsequent dedicated hosted run 48197832168 passed the full original-reference fixture (189 actual production scenarios), 57,832 planner authority cases, 6,080 native cell geometry cases, 9,120 primitive envelopes, editor invalidation, all 23 matrix-orchestration negative controls, and the separate production-cache contract. The original-reference fixture still enforces zero retained floor entry. Artifact 16235325100 is 3,756 bytes, SHA-256 88524769f46f5ef54a00d35e45482a65acd00a4c73139eddd930d19ca5ec313f, independently downloaded and verified. See evidence/002-floor-runtime-contract.json. This code/failure pass does not admit the cache without the pixel and complete-event gates.

The authenticated prior 51-entry matrix used **Playwright 1.65.3, Chrome 158.0.8127.0 and ANGLE/Mesa llvmpipe**, while the additional fractional-size failure used **Playwright 1.62.0, Chrome 151.0.7922.34 and SwiftShader**. The old artifact's exact Quiet Nest 997×563 witness was two RGB pixels with maximum difference one, with exact selected-policy textures and historical alpha/material equality. The independent uncached predecessor control also fails the old-default gate on the new SwiftShader launch; that negative remains recorded separately and does not establish a cache-specific defect.

The strict historical maximum-one RGB gate was subsequently rerun for immutable 001 and the cache candidate with actual Chrome 158.0.8127.0, Mesa launch flags and native offline bootstrap. No comparison threshold or frozen builder was changed. The new matrix records actual Canvas context requests/attributes and complete synchronous refresh duration; those markers remain distinct from natural-frame completion. The original and candidate run in the same environment. The source-paired full-event suite retains all 1×/4× scenarios and first-following-frame markers. Those source-bound jobs completed; the independent reviews and later combined-source admission are recorded below.

Issue #41 remains open. The qualified warm-refresh cache is now admitted after the separate gates below; no cold-entry, universal editor-speed or hardware-FPS claim is made.

## Integrated warm-refresh admission

The unchanged guarded 060 implementation passed the explicit historical 158/Mesa matrix and same-source counterbalanced complete-event control, followed by the actual refined-art/map/gameplay integration at e889087811122317a16283d0729cad4b11854e05. All three combined strict matrix shards and full core/self-test passed. The old browser/runtime no-retained-floor budgets remain explicit reference controls; new retention/capture work has its own exact gate.

Read [FLOOR_REUSE_ADMISSION_002.md](FLOOR_REUSE_ADMISSION_002.md) for the exact source/tree, artifact identities, unchanged historical builders and limits, 612 additional candidate comparisons, independent reviews, separate 33,177,600-byte maximum ownership, complete-event reductions and retained negative evidence. Four same-source order/throttle pairs reduce warm full medians by 70.1–77.8%; following-frame markers improve too. Earlier source-pair small-edit regressions and mixed path tails remain in the record.

G's original-rendering switch now also clears and bypasses floor reuse. The local owner recorder includes bounded synchronous refresh events, with a clear distinction from whole input-event latency, GPU completion and natural frame intervals. Chromium and Firefox exercised ordinary resolution choices and restored settings on the combined cache source. The water-work experiment remains separate.

## Reproduction and owner measurement

For the production graphics and natural-quality fixtures:

```sh
python tests/current/forest_graphics_profiles_browser.py --out evidence/graphics-controls
python tools/forest_quality_cadence.py --out evidence/quality-cadence.json --frames 30 --rounds 2 --soak-seconds 180
```

For immutable-source experiments, use an authenticated #42 checkout as `--root` and the successor tool path. The workflows pin the browser version and retain source manifests and partial failure journals.

For a physical owner comparison, use the ordinary G panel to select scene resolution and effects independently, then use the owner timing recorder to export local JSON after the same route, including quiet walking, low-speed movement, a room entry, a revisit and an editor round trip. Compare Full/native and one chosen practical profile at the same display resolution and browser. Retain the renderer identity, settings, source identity, actual frame intervals, applied simulation advancement and CPU submission separately. No source-code editing, external runtime service or local-machine access by this mission is required.


## Production water work admission

The successor integrates the independently reviewed production water bounds from
`2b66da728f0c848f01f178bce899e6eeec3bf343`, after the separate incremental fixture
`3387ed0083766f7318fe8777d2f32a7f2ac11544` passed all 48 states. The original water
shader, native targets, quality settings, material equations and full-screen quad
remain available through G's original-render comparison. Empty masks need no
water draw; a nonempty mask uses a conservatively padded native scissor. A failed
optional index falls back to the original full draw. Current wet-mask authority,
bridge/reset semantics and bounded shore updates remain unchanged.

The combined Game integration is one call-site addition: actual native width and
height are passed to SurfaceFX. The remaining runtime change is confined to
`surfacefx.js`. The index owns only bounded row/column counts and cached geometry;
it acquires no extra source canvas or texture and adds no readback. Incremental
updates maintain the index from the existing changed cells. Original incoming
GL scissor/depth/stencil state selects the retained original draw. Its own scissor
is disabled in `finally`, including injected enable/scissor/draw failures.

See [WATER_WORK_002.md](WATER_WORK_002.md) and the independently downloaded
[art/performance review](../validation/living-forest-002/INDEPENDENT_RENDER_REVIEW.md)
for 204 fixed-scene cases, the 48 editor/bridge/failure states, all artifact hashes,
two-order natural intervals, and the worse forward Heart maximum. Those specialist
measurements do not substitute for final combined-source CI. The new production
and incremental workflows run against the exact integrated branch head, as do
its existing Chromium/Firefox parity, journey, visual and package gates.

The natural transition fixture additionally uses ordinary L/G/F2 controls after
an explicitly seeded completed renderer fixture. It reports room/profile revisits,
resource ownership, accepted frames and applied simulation separately from wall
time. It does not claim an ordinary-input campaign traversal or physical smoothness.
