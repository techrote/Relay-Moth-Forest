# Independent review of rendering candidates

Specialist B reviewed the actual floor-cache source and independently downloaded the completed matrix, event-cost and final 75d production-parity artifacts. Artwork and room placements are unchanged by this review.

## Floor cache correctness

The candidate runtime is `060c813946f3b030aad8673e2651e4b9e899c191`; the completed matrix ran the same implementation in `f2c7266c20a9fd8ea4fac5a441cdcda99231c0e0`. It caches one opaque, native-resolution floor ImageData after the original primitives and their nineteen in-bounds row synchronizations finish. A warm full build copies those pixels at native coordinates, with no resampling. It then executes the original pattern, blocker, vegetation, decor, material and footer work. Bounded patches remain on their existing path.

The cache key covers the 760 effective terrain classes, 1,536 resolved palette entries, room seed, normalized microtile and exact native dimensions. Source changes that affect floor appearance cannot be inferred solely from object identity. Cold capture, failed copy and GL-upload failure retain explicit accounting and repair or clear the cache.

The additional retained memory is one native RGBA image, capped at 33,177,600 bytes. At 1920×1080 it is 8,294,400 bytes. This is separately reported from the released scratch canvases. Cold builds pay an extra complete native readback; a warm full-refresh benefit must not be described as a cold room-entry improvement.

Run [48198754619](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48198754619) passed 51 room×size entries at 640×360, 997×563 and 1280×720. Independent inspection of all three downloaded artifacts confirmed 612 cold/warm selected-policy texture comparisons, 306 candidate uncached controls and 306 immutable 001 controls, with zero selected-policy differences. All 204 candidate builds validated GL successfully and released the cache when asked. Historical nine-room old-default RGB differences remained at most one step; the expansion diagnostic maximum remained three, with exact alpha and materials.

The actual browser was Chrome 159.0.8154.6 with Mesa llvmpipe. The top-level environment records the bootstrap size; each case and each observed material context records and uses the required matrix size. The explicit Chrome 158.0.8127.0/Mesa repeat [48200779874](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48200779874) is also independently downloaded, hash-verified and PASS at all three sizes, with the same complete exact-texture and historical RGB/alpha/material gates. Its three wrapper hashes are recorded in the companion JSON. The candidate matrix still uses authenticated 001 map/story content, so integration with the refined artwork and two edited room payloads needs a fresh combined-source suite.

The reported Chrome 151/SwiftShader 997×563 historical RGB failure is retained for both the original uncached control and candidate; a passing Mesa result does not turn that backend result into PASS.

## Repeated warm full-refresh reduction

The independently verified source-pair event artifact from [48198754212](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48198754212) contains three samples per scenario at an actual native 1278×718. Warm forced-full synchronous medians fell from 924.5 to 251.9 ms at 1× and from 1440.8 to 292.4 ms at 4×. The following marker and actual recorded frame gap also improved for that control. These complete event measurements include the work that a nested JavaScript scope can miss.

The same source-pair run retained 4× decor and objective-edit median regressions of approximately 35.3% and 59.7%. It is therefore not a no-regression pass. The separate two-order, five-sample, same-source cache-only cohort [48200780080](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48200780080) is now independently verified. At the same Chrome 158, native 1278×718 configuration it reduced warm-full synchronous medians by approximately 70.1–77.8% in all four order/rate pairs; p95, maximum, next-marker and recorded frame-gap costs also fell. The earlier large decor/objective median regressions did not recur consistently across the two same-source orders. Mixed small-edit results remain: reverse-order 4× path frame-gap p95 increased from 301.66 to 326.24 ms despite a lower median. This supports integration for a fresh combined-source gate, not a blanket no-regression statement. Single sequential cold observations in the pixel matrix are useful diagnostics, but cannot establish repeated cold-entry timing.

## Final 75d production rendering evidence

Artifact 16235325646 from [48195182736](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48195182736) is bound to clean source `75d0d217cef8a5df91fb01fde44c1b921ca0b857`. All 68 cases cover 17 rooms, dormant/restored fixtures and 640×360/1920×1080 native sizes. The actual production reference, reference-control and optimized modes produced exact final-frame and light textures, with no page errors and restored harness hooks. These are fixed-input renderer fixtures.

The separate natural-RAF artifact from that run compares the ordinary G-panel reference switch on the same source, at the same Full quality and native 1920×1080. Across two orders and three rooms, all six medians and p95 values improve; median reductions are approximately 9.3–20.2%. The reverse-order Heart maximum increases from 1,593.8 to 2,064.1 ms and remains part of the result.

Those intervals are measured between entries to production `Game.render`, under the natural scheduler. They do not measure completed GPU time or display scanout. The 180.0699-second Heart observation ran 452 updates and advanced 21.8161 simulation seconds. Its zero new/deleted GL textures or buffers and zero static builds support bounded resources under that workload. It is not a real-time smoothness pass. The two actual Heart screenshots remain readable and consistent in material, water and composition; natural poses differ, so the screenshots are not an exact pixel pair.

## Water candidate review contract

A conservative water bound is plausible because the production fragment shader samples the field mask before shoreline, ripple, lighting or refraction work and returns transparent zero below the mask threshold. Refraction changes the sampled scene coordinate, not the output mask footprint.

Admission still requires bounds derived from the exact uploaded mask, padding for LINEAR texture support, outward rounding to the active native viewport, coherent full and bounded mask updates, quality changes, preserved caller scissor state, and actual frame parity. A validated empty field must report that water rendering was handled so the legacy fallback is not invoked. Unavailable or invalid bounds must retain the full draw. The actual 2b66 WaterCoverage implementation passed an independent executable CLAMP_TO_EDGE bilinear support and changed-cell ownership check: 392 field/native layouts through 3840×2160, with all 150,492 contributing axis pixel centers covered and 19,473 incremental cell changes matching full mask enumeration. That is a CPU projection proof, conditional on the existing texture-upload orientation. The source retains the same full-screen quad and shader. It preserves incoming active scissor/depth/stencil through the original draw; its own scissor is disabled in finally, while the inactive SCISSOR_BOX value may change. Real production bounded mask-edit, bridge/reversal, frame-parity and cadence evidence is still required. No water rendering candidate is admitted by this review checkpoint.

The companion JSON records exact artifact sizes, SHA-256 identities, source bindings and scope.
