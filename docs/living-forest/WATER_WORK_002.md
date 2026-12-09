# Water draw work — Living Mechanical Forest 002

## Decision and exact source

**Admit the single conservative water rectangle and empty-field skip for final combined-source qualification.** This removes fragment work without changing the original water shader, material equations, quality, target resolution or source-field generation. The specialist candidate passed actual WebGL2 image/field comparisons, incremental editor and bridge/reset transitions, failure recovery, and a counterbalanced natural-frame cohort. It does not establish physical GPU performance or smooth real-time play.

The runtime candidate is [`2b66da728f0c848f01f178bce899e6eeec3bf343`](https://github.com/techrote/Relay-Moth-Forest/commit/2b66da728f0c848f01f178bce899e6eeec3bf343), tree `37d8b5a4749d6c9182270ff727b566443bc48929`. The incremental fixture checkpoint is [`3387ed0083766f7318fe8777d2f32a7f2ac11544`](https://github.com/techrote/Relay-Moth-Forest/commit/3387ed0083766f7318fe8777d2f32a7f2ac11544), tree `e15423a6d744634f89c45d077b17c9b5d8e22781`; its runtime is unchanged.

`surfacefx.js` is 41,626 bytes, SHA-256 `58ddad89b222eb828b2c18c19d94bd92f3aa22c5f0b5c81c9a541c71d0fc4c44`. The only required `game.js` hunk passes `this.nativeW,this.nativeH` after `this.bgTex` in the existing SurfaceFX `renderWater` call. **Do not replace integrated game.js with the specialist branch's older gameplay/content version.** No save schema, room payload, objective, water shader or quality default changes are required.

The [machine-readable receipt](evidence/WATER_WORK_RECEIPT_002.json) records all 204 image cases, 48 incremental states, 12 measured natural spans, the six paired statistics, work/resource observations, complete artifact inventories, wrapper and inner-file hashes. The raw reports and actual Heart PNGs remain in the linked Actions artifacts.

## What changes and why it remains equivalent

The original water fragment shader contributes transparent output when its linearly filtered wet-mask value is below 0.015. A dry field therefore spends a full-target water pass producing no visible contribution. A partly wet field similarly evaluates the shader outside its possible output footprint.

`WaterCoverage` derives conservative coverage from the exact CPU mask already uploaded by the production water builder. It retains row/column counts, at most 2,600 bytes at quality 4, rather than an additional image or texture. Full source rebuilds scan the mask once. Bounded source updates adjust the affected counts, then scan only the row/column counts to locate their extrema. The cached native rectangle expands by a full field texel and two native pixels, rounds outward, clamps to the target and follows the existing vertical upload transform.

The optimized draw preserves the original full-screen quad and interpolation. It applies a scissor to that conservative rectangle; a validated empty field reports that water rendering was handled and issues no draw. Shore distance and ripple radius do not enlarge the output footprint because the original shader's dry-mask return precedes that work. Refraction changes the scene sample, not the wet-mask output support.

Coverage changes only after successful source uploads. An optional coverage-index failure drops the index while leaving the actual water field ready; rendering falls back to the original quad, and the next successful source update rebuilds the index. Invalid target dimensions, invalid/missing coverage and caller-active scissor/depth/stencil states also use the original draw. The owned scissor is disabled in `finally`, including setup/draw failure. This preserves caller-active state; it does not promise to restore the inactive SCISSOR_BOX value byte for byte.

The ordinary G **Compare original rendering** setting selects the original water draw. The specialist causal harness overrides only that water choice so lighting, other optimizations, graphics and resolution stay identical.

The [initial isolated experiment](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48200311417) compared the original pass, an original control, a shader dry-discard variant, one bounding rectangle, multiple occupied tiles and discard-plus-tiles. All fixed image/field comparisons passed. Dry discard was slower on the measured backend and was rejected. Tile subdivision saved more isolated pass work but required 9–14 water draws in the sampled wet rooms; it remains experimental. The admitted implementation uses the simpler single rectangle. GPU timer-query and readback-inclusive phase observations from that experiment are separate from the natural-frame results below.

## Qualification and actual editor recovery

The [production parity and cadence run](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48202386494) used Chrome for Testing 151.0.7922.34, WebGL2, ANGLE/Vulkan SwiftShader. The [incremental run](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48207055423) used the same browser/backend contract.

| Gate | Result | Exact scope |
| --- | --- | --- |
| Production image/field comparisons | PASS | 136 cases at 640×360 across all four water qualities, 34 at 997×563 and 34 at 1920×1080; all 17 rooms in dormant/restored fixtures |
| Original-to-original negative controls | PASS | Each case compares original, original control and actual production bounds; whole frame, light buffer and native shore bytes remain exact |
| Incremental editor and bridge transitions | PASS | 48 states across six size/quality configurations; original/control/bounds frames and independently rebuilt full shore RGBA exact after every state |
| Bounded update work | PASS | 36 ordinary bounded changes with zero full coverage-index scan |
| Optional coverage failure and repair | PASS | Six injected index faults preserve water and use original full draw; six subsequent updates rebuild counts and correctly return to an empty draw |
| Tin Stream authority/reset | PASS | Six real reset confirmations; first bridge progress 1 → 0, with production water/static refresh and unchanged shore bytes |
| Natural render-entry cadence | PASS, scoped | Six matched pairs, both orders, unchanged Full/native 1920×1080; all medians and p95 lower; one maximum regresses |
| Final combined 002 content and physical target | Separate gates | These specialist fixtures contain predecessor room/art inputs; parent integration must qualify the current refined content. No Windows/TITAN RTX acceptance is inferred |

The incremental fixture goes through synchronous F2 TERRAIN invalidation to add a nearby wet cell, add a distant wet cell beyond the old bounds, remove the outer cell and remove the last wet cell. Its bridge fixture uses real production story completion/refresh and the actual reset confirmation. It is explicitly an editor/renderer integration fixture, not an ordinary-input campaign claim. Across its final draws there are 30 bounded, 12 empty and six full-fallback cases.

Specialist B independently checked the projection/filtering argument, executed additional bilinear-footprint/count-update checks, downloaded and hashed all five artifacts, asserted the raw cases and inspected the two natural Heart images. The parent independently executed the production WaterCoverage regression and rechecked the 48-state artifact. These reviews support the stated scope; they do not replace final integrated tests or owner artistic judgment.

## Matched natural cost and remaining limits

The production cadence harness measured 40 natural renders/updates per span (39 intervals), after at least 12 warmup frames and eight wall seconds. It used completed-room renderer fixtures, with no readback, finish, timer query or scheduler replacement inside measured spans. Both modes use the original water shader, identical Full settings and 1920×1080 targets. The measurement is **time between production render entries**, not compositor presentation or display scanout.

| Room / order | Median original → bounds, ms | Change | p95 original → bounds, ms |
| --- | ---: | ---: | ---: |
| Quiet Nest, original first | 685.5 → 544.0 | −20.6% | 1398.6 → 1161.8 |
| Quiet Nest, bounds first | 679.2 → 560.7 | −17.4% | 1360.0 → 1151.9 |
| Copperwater Mills, original first | 738.8 → 630.3 | −14.7% | 1482.5 → 1359.2 |
| Copperwater Mills, bounds first | 717.8 → 667.4 | −7.0% | 1464.7 → 1349.5 |
| Heart, original first | 693.0 → 599.8 | −13.4% | 1402.7 → 1287.6 |
| Heart, bounds first | 680.0 → 618.5 | −9.0% | 1400.8 → 1278.3 |

**Retained negative:** the forward Heart maximum increased from 1425.9 to 1782.5 ms (+25.0%). Its p99 also worsened. The short cohort supports the repeated median reduction, not a robust tail or smoothness guarantee.

Each span advanced approximately 1.92–2.00 simulation seconds over 21.29–28.96 wall seconds, with the existing clamp intact. CPU submission medians around 7.5–10.1 ms are not completed-frame costs. Every span recorded zero static builds, zero GL texture/buffer creation or deletion, unchanged texture identities, zero renderer errors and zero dropped probe samples. Those short-span checks are bounded-resource observations, not a sustained real-time soak.

Raw entry observations and heap samples are retained in the receipt, but this cohort does not establish entry acceleration. Physical Windows 11/Firefox/TITAN RTX measurements, owner pacing/art judgment and final integrated sustained room/profile/editor transitions remain separate.

## Recovery, artifacts and reproduction

| Artifact | Contents | ZIP bytes | ZIP SHA-256 |
| --- | --- | ---: | --- |
| [16236184155](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48202386494/artifacts/16236184155) | 640 parity, 136 cases | 86,972 | `037adbff7de56241ceb56c26ae2278a708d452736f08317b0ceda8bb9d753f75` |
| [16236672466](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48202386494/artifacts/16236672466) | 997 parity, 34 cases | 26,696 | `e9a8bcf6e4bbf3db2528623b723850f2db3cafec8188fa597097a6c3bedc805a` |
| [16235754552](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48202386494/artifacts/16235754552) | 1920 parity, 34 cases | 27,027 | `8f608a8b2b57afcdd9c5f7a6e0dd9248198cfb1a71a199e16187c005aa624683` |
| [16237494117](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48202386494/artifacts/16237494117) | Natural records and two actual Heart PNGs | 4,368,310 | `4667804b6c2d9f8ef26c9f7b69e2fe5a1c978c03c718a9234cf2d1e1a75b99d7` |
| [16238847031](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48207055423/artifacts/16238847031) | 48 incremental/recovery states | 34,020 | `c35d0f2f6b5a7ab7486b82e2fe3f8d35640254950c530968e1464a8dba5cb9ec` |

Reproduce with `tests/current/forest_water_bounds_regression.js`, `tools/forest_water_bounds_browser.py`, `tools/forest_water_bounds_edits.py` and `tools/forest_water_bounds_cadence.py`; exact hashes and dependency paths are in the receipt. The production and incremental workflow files preserve their actual invocation flags, browser provisioning, timeout and artifact-upload behavior. Port their triggers to the integrated successor branch, register the unit gate in self_test, and rerun them against current art/maps. Preserve the original shader path and the existing independent shore oracle.

This document admits only the described water work reduction. It does not alter the separate floor-cache admission, historical PERF-005 failures, original selected-policy budgets or the unresolved owner-hardware and human-play qualifications. The overall successor remains Draft / HOLD.
