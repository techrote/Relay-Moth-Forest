# Renaissance 002 — final delivery and qualification

## Playable refinement and disposition

This successor refines the existing seventeen-room game with five focused encounter sequences, more purposeful resident activity, expansion-art and machinery corrections, measured rendering work reduction, independent graphics controls and a verified portable Windows evaluator.

**Experimental / Draft / HOLD.** No merge, Ready promotion, public release, unresolved-issue closure or owner acceptance.

**Packaged review source:** `3715614da117cc6db2cb97510f75661f0d80fed8`  
**Tree:** `8a79308f0ec85fe01bcd40d67e4ee0dafe425aac`  
**Branch:** `renaissance/living-mechanical-forest-002`

[Download the final Windows evaluator](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48210449045/artifacts/16241030465) · [START-HERE](https://github.com/techrote/Relay-Moth-Forest/blob/3715614da117cc6db2cb97510f75661f0d80fed8/docs/living-forest/START_HERE_002.txt) · [Owner evaluation](https://github.com/techrote/Relay-Moth-Forest/blob/3715614da117cc6db2cb97510f75661f0d80fed8/docs/living-forest/OWNER_EVALUATION_002.md) · [Save/custom-map guidance](https://github.com/techrote/Relay-Moth-Forest/blob/3715614da117cc6db2cb97510f75661f0d80fed8/docs/living-forest/SAVE_AND_CUSTOM_MAPS_002.md)

The actual inner `Relay-Moth-Forest-Living-002-Windows.zip` is **279,607,286 bytes**, SHA-256 **`b0e23e06aee173b490cc292c7a9739b2c6edade9f1cd53916730b3006c58121e`**. GitHub's outer download wrapper is a separate ZIP: 279,608,923 bytes, SHA-256 `8a2757a87df81e16892263d3cb151ff21e23142642234f71d0ad41dff482af8e`.

## What changed in play

| Room / subsystem | Adopted refinement |
| --- | --- |
| Lantern Nurseries | Reversible irrigation choice, local route/result feedback, harmless wrong choice and cancellation; the seedbed/clock remain visible around the compact inspection panel |
| Forgotten Signal Gardens | Connected-route selector with actual temporary routing state and visible destination feedback; clear confirmation and safe cancellation |
| Copperwater Mills | Clearer prerequisite feedback with either pair order preserved; refined rotor/housing material, corrected valve pivot and continuously advancing machinery phase |
| Mycelial Observatory | Brief approach-and-observe lens interaction; refined existing fungal/instrument materials, preserving the original routes and objective meaning |
| Sleeping Automata Grove | Calm approach/observation and bounded anticipation; clearer resident prepare/work/settle activity around the existing machine |
| Moonlit Reservoir | The existing optional tide gauge moves to a deliberate side-bank visit, away from the shortest required route; its identity and completion meaning remain |
| Relay Cathedral | Local prerequisite/result cues retain the two equal route orders; existing expansion material families receive the shared refinement |
| Heart of the Forest | Three restrained, interruptible callback stages; completion is authoritative immediately. Smaller cradle and three existing decor adjustments clarify the approach; completed saves return to peaceful exploration |
| Original nine rooms | Exact raw room payloads and original objective arrays preserved; Morning Garden explains the optional continuation without invalidating its original ending |
| Residents and wildlife | Six resident profiles use bounded role-specific preparation, work and settling; optional local responses, reciprocal exchanges and exactly-once ownership remain nonblocking |
| Controls and authoring | Continuous movement and follower authority retained; G select focus corrected; ordinary F2 identity/copy/remap/save/backup/undo, F3/F4 and F8 workflows preserved |

All 34 existing expansion sprite regions are refined in place with matched color, height, normal and specular resources. The 544 legacy regions/protected texels remain exact. Art review includes eight native dormant/restored pairs, display-scale views, original-room comparisons, actual campaign scenes and consecutive decoded runtime-motion frames. Larger machinery faces and fungal caps still look more graphic than the original painted trees; final painterly and first-play acceptance remains with the owner.

The game retains all seventeen room identities, 23 required expansion restorations, 17 optional discoveries, 24 new moth pickups, four new recruitable companions, 30 persistent nodes, six resident profiles, four local moth varieties and both endings. No new persistent encounter schema or save reset is introduced. The only authored room payload changes are the focused Heart and Reservoir edits; the other fifteen room payloads remain unchanged.

## Rendering and responsiveness work adopted

- **Native floor reuse:** one bounded native-size floor snapshot for the Game painter, keyed by every invariant dependency. A warm structural refresh skips replaying 760 original floor primitives, while retaining 19 in-bounds row synchronizations, overlays, material math, three texture uploads, final validation and cleanup. Cold/failure paths retain the original builder. Small edits keep their 16-cell/8-region contract. Source/F8 painters do not silently share Game ownership.
- **Conservative water coverage:** same shader equations and native target; skip an empty pass or scissor the original full quad to conservative projected wet bounds. Existing bounded edits maintain a small coverage index. Failure, invalid state or incoming GL conditions use the retained full path; cleanup restores state.
- **Light and local-effect work:** guarded saturated-light early exit and conservative local scissor remove work while retaining the original programs and exact fixed-output gates.
- **Explicit quality controls:** G independently selects scene resolution and Full/Balanced/Gentle effects. Full/native reference defaults remain. Reduced resolution/effects are labelled quality tradeoffs, not equivalent-quality performance results.
- **Owner timing:** G/F9 records actual accepted frame intervals, applied simulation, CPU submission, room-entry/static-refresh events and optional work counts. Bounded local JSON export requires no code changes or external service. CPU submission is never labelled GPU completion or displayed FPS.
- **Reference comparison:** G's Compare original rendering selects original light/effect work, full-screen water and uncached floor refresh at the same selected quality.

### Matched performance results and limits

The final complete-source comparison uses actual 001 and c939 sources, one Chrome 151/SwiftShader Azure runner, Full/native 1920×1080, both source orders, and 40 renders / 39 intervals per row. The 371 production runtime is byte-identical to c939.

| Room / order | Median 001 → 002, ms | p95 001 → 002, ms | Maximum 001 → 002, ms |
| --- | ---: | ---: | ---: |
| Quiet Nest, 001 first | 1270.2 → 839.0 | 2531.55 → 1864.12 | 2570.3 → 2740.5 |
| Mills, 001 first | 1329.9 → 1086.5 | 2373.97 → 1203.11 | 3615.3 → 2118.1 |
| Heart, 001 first | 1315.5 → 1028.6 | 1484.36 → 2072.08 | 2692.3 → 2092.5 |
| Quiet Nest, 002 first | 1269.6 → 918.2 | 2546.57 → 1888.8 | 3554.8 → 2675.5 |
| Mills, 002 first | 1315.0 → 1064.4 | 2372.81 → 2176.06 | 2635.6 → 2228.0 |
| Heart, 002 first | 1314.7 → 1027.7 | 2627.28 → 1992.86 | 2638.2 → 2025.2 |

All six medians improve **18.30–33.95%**. Forward Heart p95 worsens **39.59%**, and forward Quiet Nest maximum worsens **6.62%**. These adverse tails remain part of the result. Full/native software performance is still slow; no 30/60 FPS hardware qualification is claimed. [Actual source-pair run](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48208385617), [artifact](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48208385617/artifacts/16238334870).

The separate same-source floor-cache study used two orders, five repetitions, both 1×/4× CPU throttle and six scenarios: 240 event records / 360 exact texture comparisons. Warm forced-full complete synchronous medians improved **70.1–77.8%**, with improved following-frame markers. This does not establish a cold-entry gain or uniform small-edit improvement. One 4× path p95 frame gap worsened 301.66 → 326.24 ms. Final source/core comparisons retain all other small-operation negatives. [Admission](https://github.com/techrote/Relay-Moth-Forest/blob/3715614da117cc6db2cb97510f75661f0d80fed8/docs/living-forest/FLOOR_REUSE_ADMISSION_002.md).

A separate final runtime transition cohort executed 12 ordinary visited-room entries and native Full↔67% Balanced changes, including F2. It observed 437.1045 measured wall seconds and bounded ownership (14 static builds, 16 texture creates/deletes); the owner recorder advanced only 8.3832 simulation seconds during 446.7996 wall seconds. The mixed-cohort maximum was **37.0856 seconds**. Its menu-heavy median is not steady gameplay cadence. Final Windows cold resize refreshes were **5,448.46 / 7,128.93 ms**. These costs are preserved rather than folded into warmed-cache claims.

The fresh 371 core run independently repeats the full-event improvement against accepted main: 1× warmed-full median **938.0 → 252.8 ms** and 4× **1,387.6 → 280.7 ms**, with following-frame marker medians **945.8 → 258.5** and **1,409.6 → 305.9 ms**. This is a separate three-sample, one-order cohort; all 132 event records completed their markers and 54 comparison textures remain exact. Its 4× small-edit synchronous medians include decor **48.9 → 58.2 ms**, water **274.4 → 283.3 ms** and path **251.9 → 254.6 ms** regressions. These measurements support the warm full-refresh correction without erasing mixed small-edit results.

## Qualification

The exact packaged head is 371. Earlier final-runtime c939 measurements are inherited only where independent complete-tree comparison establishes equality: exactly five test/workflow/document/manifest paths changed; 478 other blobs/modes and all 80 production/asset inputs (145,616,053 bytes) are unchanged. The changed fixtures and exact final package received fresh 371 execution.

| Gate | Status | Executed scope / evidence |
| --- | --- | --- |
| Exact-head full source/runtime | **PASS** | [371 core](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48210448952): complete python self_test, genuine native GLES, Chromium/WebGL2, source manifest, material/input/editor/save/HTTP/F8 and bounded texture gates |
| Historical strict rendering matrix | **PASS** | 116 exact matrix cases, 51 room×size entries, 306 warm/cold selected-policy texture comparisons; original-nine old-default RGB ≤1 and exact historical alpha/material rules retained |
| Floor reuse versus independent originals | **PASS** | [371 floor matrix](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48210448954): all three sizes; c939 independent raw review additionally records 612 candidate textures + 306 candidate-uncached + 306 actual-001 controls |
| Final water and failures | **PASS** | [371 fixed/guarded natural](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48210437559): 204 fixed cases; [identical-runtime incremental](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48208385561): 48 real editor/bridge/reset/fault/repair states |
| All-discovery complete journey | **PASS** | [371 campaign](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48210449045/job/147985008374): 17 rooms, 59 exact unique completion IDs, 39 flock, 13 robot IDs + Pip, 31,426 collision-checked ordinary-input steps |
| Strict optional-free and alternate orders | **PASS** | [371 optional-free](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48210449045/job/147985008421): exactly 42 required / zero optional IDs, 17,529 steps; opposite Mills/Cathedral/Heart pair orders, both endings, reopen/revisits |
| Low-speed controls and recovery | **PASS within declared scope** | [371 Chromium/Firefox](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48210437517): fractional analog steps, keyboard agreement/priority, clamp, pause, collision/reverse recovery; synthetic gamepad and explicit blur fallback, not physical HID/focus |
| Visual and genuine recorded motion | **PASS within sampled scope** | [371 visual](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48210448937): 88 source-paired native/display captures and actual Mills motion; 17-room arrival atlas also in campaign artifact |
| Genuine Firefox rendering and ordinary controls | **PASS** | [c939 Firefox 153 / Mesa](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48208385577): ordinary controls/G/F2/F8/profiler and 68 exact rendering cases; production-input equality to 371 independently checked |
| Natural close interactions and quality settings | **PASS for functionality/ownership** | [c939 controls/quality](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48208385667): selector/recovery cases, 24 quality spans and 180.1019 wall / 66.7662 simulation seconds resource cohort; not full-native real-time performance |
| Final fifteen-minute natural resource observation | **PASS for bounded resources** | [371 matched-performance job 147985008404](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48210449045/job/147985008404): 900.066 wall seconds, 2,938 updates/renders, 141.9468 simulation seconds advanced; 90 checked windows, zero GL allocation/static builds/errors/drops. Not real-time smoothness |
| Exact-source Windows evaluator | **PASS** | [Windows build and separate download/browser](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48210449045):normal 0Play launch, bundled Python / System32-only PATH, spaces, complete inventory, 114 editor checks, save/backups/reopen, F8, local timing |
| Independent actual ZIP verification | **PASS** | Parent independently downloaded/extracted final uploaded ZIP, checked 1,143 inventory entries + 483 Git blobs, and served 12 exact assets; [separate Linux audit](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48211059379) also passed |
| Full/native software real-time target | **FAIL within this hosted timing scope** | Measured native 1080 intervals and transition tails remain far above smooth 30/60 FPS; this is not a test of the physical target |
| Physical Windows 11 / Firefox / TITAN RTX, physical HID/focus, human art/first-play acceptance | **NOT RUN** | Owner evaluation remains required |

The complete journeys use explicitly controlled, accelerated scheduling, with production input handlers/collision and no position/progression injection. Their 503.488889 and 282.583333 scheduled simulation seconds and 60/55 renders are functional coverage, not natural-frame play. The renderer performance fixtures explicitly seed completed states. GPU timestamps/completed scanout were unavailable; frame cadence, CPU submission and simulation remain separate.

All 17 executed check runs on source 371 are successful. The browser-toolchain bootstrap is intentionally skipped on synchronized PR events; it is not a passed gate. The earlier setup-click controls and a056 Windows CDP connection failures remain FAIL at their original sources; repaired final-head controls and the final Windows download/browser job pass.

The final Full/native 1920×1080 Heart observation ran on Chrome 151 / SwiftShader on a separate AWS host. All **90 resource windows** and **2,938 render/update/life samples** were independently checked; 2,937 intervals have median **299.5 ms**, p95 **598.8 ms**, p99 **854.576 ms** and maximum **1,302.0 ms**. CPU submission median is separately **6.7 ms**. The simulation clock advances from 0.5666 to 142.5134 seconds, so actual advancement is **141.9468 seconds during 900.066 wall seconds**. Sampled heap ranges **9,800,856–49,035,904 bytes**, ending at **21,144,684 bytes**. No GL creation/deletion, static build, renderer error or dropped probe sample occurred; textures and bounded populations/caches remained coherent. This qualifies resources under the observed workload, not smooth animation or the owner hardware target. Its absolute timings are not compared with the Azure source-pair runner or the historical 001 observation. [Actual final resource artifact](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48210449045/artifacts/16241217335).

## Portable delivery inspection

The final package was actually built and extracted on Windows, and a separate Windows runner downloaded the uploaded wrapper. Normal browser launch used installed Edge on Windows Server 2022 with software WebGL2. The run verified every inventory/source file and 114 editor check records, exact save/reopen relationships, timestamped backups, F8 PNG/sidecar and local owner timing. There were no recorded browser errors or monitored application external requests. Browser/system background network traffic is outside that application-monitor scope.

The parent independently downloaded the actual artifact again, checked wrapper/inner CRC and SHA-256, all 1,143 inventory entries and all 483 Git source blobs, then extracted 1,144 files / 308,021,192 bytes. Bundled Windows Python accounts for 658 files / 60,927,854 bytes. The extracted production loopback server served 12 byte-exact assets from a path with spaces. That local Linux serving check is distinct from actual Windows PE/browser execution.

These independent receipts are preserved on an evidence-only descendant. The packaged source remains 371; supplementary receipts do not change the ZIP identity.

## Preserved negatives and remaining work

- **Issue #41 remains open.** Warm full refresh is materially improved within the retained contract; cold entry, mixed small-edit tails and native 1080 stalls remain. The historical 4× path +15.8% cause is not declared solved merely because a later cohort is lower.
- Rejected #40 outside-canvas readback is absent. The inconsistent palette/state experiment, slower dry-discard water shader, squared-distance shader and unadopted multi-tile water path retain their executed evidence; none is relabelled as accepted. The fresh PERF005 palette diagnostic ran atop the adopted floor snapshot (all twelve full controls had zero floor replay and one snapshot hit); its PASS records diagnostic execution, not reproduction of the original uncached palette cost or palette adoption.
- SwiftShader fractional old-default negatives also occurred on immutable 001; strict Chrome 158 / Mesa qualification retains the original thresholds and independent frozen builders. Nursery's two-pixel/max-three old-default diagnostic remains scoped separately from exact selected-policy parity.
- Morning Garden's original east-continuation placement warning remains, with its reachable adjacent-tile witness inside the unchanged 18 px trigger. Navigation and local explanation improve without reauthoring the legacy room or suppressing validation.
- Historical optional-free, Heart fault-fixture, Firefox fixture, cancelled motion and early-completion interpretation failures remain in the source/evidence record. Actual OS focus transfer remains unverified despite production blur-handler recovery tests.
- Aesthetic equivalence to the original painted trees and human first-play/ending pacing remain unfinished acceptance questions. No extra rooms, engine rewrite, combat conversion or runtime service was introduced.

## Recoverability and owner evaluation

The branch descends from authenticated PR #42 source `8c96037297b322bd1bd9798701a6e92b2912920f` / tree `9abdcfa941c663b25a163fcb4dac339695d4cbd1`. Main remains `f61a49d6ba09d17a4b7b04328a76056a89f84118`. The original 001 candidate remains distinct: 278,977,659 bytes, SHA-256 `feafe6b6d616167bcb31202a6e7cd549aedcd22ecd83e14f92eb15d2955c7959`. Earlier 002 source/package checkpoints remain recoverable; none is relabelled final.

Exactly three actual specialists owned substantial gameplay, art and performance implementation, then reviewed each other's production work and raw artifacts. The parent integrated, reconciled contracts, inspected source/captures/negative evidence and independently qualified delivery. The evidence index records their immutable checkpoints and detailed execution receipts.

Extract the entire inner ZIP into a new folder, retain 001 and custom maps/backups, then run 0Play.cmd. Use the same browser profile and normal 127.0.0.1:8765 address for the existing browser save; close the old launcher first. L returns to Morning Garden and its east continuation. Start with Full/100%; compare Balanced separately, then reduced resolution if useful. G's local recorder and F9 expose frame/simulation/CPU distinctions without editing code. Owner physical evaluation should cover the complete journey, low-speed/HID input, both graphics modes, entry/revisits, F2/F8, final art and pacing.


## Actual native room preview

These are the exact captured pixels from fresh source 371, with descriptive labels outside the images: Nursery, Mills, Observatory and Heart; dormant on the left and restored on the right. Every room image remains at its original 640×360 resolution without resampling in this sheet. These are controlled room poses; the separate campaign artifact records actual traversal arrivals. The preview is evidence only and is not added to the runtime ZIP.

![Actual native dormant and restored room captures](../validation/living-forest-002/371-native-room-review.png)

Preview: 2,161,248 bytes; SHA-256 `f826f188b0c2c2a2205281e5bdc30c5b6fe6520f1f0e31b4ac46f8768df64cff`. [All 88 stills and actual runtime motion](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48210448937/artifacts/16241260956) · [17-room arrival atlas, interactions and authoring](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48210449045/artifacts/16241635000).

## Independent reviews and execution record

| Reviewer | Latest recoverable checkpoint | Collected receipts |
| --- | --- | --- |
| A — gameplay / controls / Windows | `1390d3c8785696750d77fcb554bf1dcece14f6b1` | [Gameplay with fresh 371 addendum](FINAL_GAMEPLAY_C939_REVIEW.md), [raw gameplay](evidence/FINAL-GAMEPLAY-C939-RECEIPT.json), [Windows](WINDOWS_371_INDEPENDENT_REVIEW.md), [raw Windows](evidence/WINDOWS-371-INDEPENDENT-REVIEW.json) |
| B — art / materials / renderer | `1547ca89a414e4ce261476f3b25c47b074df82bd` | [Final runtime review](../validation/living-forest-002/FINAL_RENDER_REVIEW.md), [raw review](../validation/living-forest-002/FINAL_RENDER_REVIEW.json), [fresh 371 visual supplement](../validation/living-forest-002/FINAL_HEAD_VISUAL_SUPPLEMENT.md), [raw supplement](../validation/living-forest-002/FINAL_HEAD_VISUAL_SUPPLEMENT.json) |
| C — performance / raw qualification | `81a089111d05ded382b6f0c3858af71103e4f5d4` | [Final 371 core](evidence/C_FINAL_371_CORE_REVIEW.json), [guarded water](evidence/C_FINAL_371_WATER_REVIEW.json), [900-second natural observation](evidence/C_FINAL_371_LONG_RUN_REVIEW.json), [palette scope](evidence/C_FINAL_371_PALETTE_SCOPE.json) |
| Parent — integration / delivery / arbitration | Packaged runtime `3715614da117cc6db2cb97510f75661f0d80fed8`; separate evidence descendant | [Actual ZIP review](evidence/PARENT_FINAL_PACKAGE_371_REVIEW.json), [natural-resource review](evidence/PARENT_FINAL_NATURAL_371_REVIEW.json), [final checks](evidence/FINAL_CHECKS_371.json), [ancestry](evidence/FINAL_ANCESTRY_371.json), [execution checkpoint](evidence/FINAL_EXECUTION_002.json) |

Earlier final-runtime raw reviews remain here: [core/floor](evidence/C_FINAL_C939_CORE_FLOOR_REVIEW.json), [rendering](evidence/C_FINAL_C939_RENDERING_REVIEW.json), and [full source pair / quality](evidence/C_FINAL_C939_SOURCE_QUALITY_REVIEW.json). Each retains its own exact source and artifact identities. The specialist MD/JSON files are copied byte-exact from their published checkpoints; their historical scope statements are not silently rewritten.

GitHub currently schedules the final evaluator artifact to expire on **8 January 2027**. Download and retain the verified inner ZIP for owner evaluation. The exact source, build tools and receipts remain recoverable in Git; no public release was created.
