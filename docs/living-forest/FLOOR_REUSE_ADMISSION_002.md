# PERF-005 floor reuse: integrated admission

**Adopted for the Draft/HOLD successor after source-bound correctness, cost and independent review.** This is a warmed structural-refresh correction. It does not establish faster cold room entry, smooth hardware play or a universal improvement in every editor operation. Issue #41 remains open for review; it is not closed by this checkpoint.

## Implementation and separate ownership contract

The adopted implementation originates at `060c813946f3b030aad8673e2651e4b9e899c191`. Its integration with the finished gameplay, painted assets and exact Heart/Reservoir map changes is `e889087811122317a16283d0729cad4b11854e05`, tree `0a4922100cfdf1728a658a09a94e97fad45ded08`; merged game.js SHA-256 `0c598f86e1e23da851309e038f96dc8f6f3729634e0bf5b0acdc5f072cb75421`.

One native RGBA ImageData stores only the unchanged floor before overlays. Its dependency key contains native dimensions, room seed/index, normalized microtile size, all 760 effective floor classes and all 1,536 actual strings from the six relevant LUT channels. The key is derived from actual inputs, including bridge semantics. It does not rely on a stale palette revision or room name.

A cold build executes every original primitive in its original order and all 19 required in-bounds row synchronizations, then explicitly accounts for the additional full-native capture. A matching warm build copies that exact image, retains the 19 synchronizations and rebuilds overlays, normal/specular maps and footer before the original three uploads, validation and cleanup. Small bounded patches retain their existing path. Planned raster coverage and actual floor replay are reported separately.

The separately admitted retained capacity is **4 × native width × native height**, at most **33,177,600 bytes**, plus a bounded key and record. There is one entry owned by the game's painter; reference and F8 painters default to no cache. A different key, original-rendering selection, failed build or failed GL upload clears ownership.

Optional capture failure leaves the already completed original floor usable. Copy failure discards all partial surfaces and retries original primitives once on fresh surfaces. Original primitive, overlay, row-read and GL failures retain their original failure authority. Failed-attempt work is included in diagnostics. No outside-canvas read or rejected palette shortcut is used.

## Exact texture and old-budget gates

The historical **16-cell/8-region**, scratch/allocation, synchronization, exterior, recovery and material gates remain unchanged. The original runtime and browser gate explicitly select the original no-retained-floor path and require zero retained floor bytes. The independent selected-policy and old-default builders, and all historical helper assertions, remain byte-identical. The new retention/capture budget is tested separately.

The explicit historical-browser repeat [48200779874](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48200779874) passed on actual Chrome **158.0.8127.0**, ANGLE/Mesa llvmpipe, for immutable 001 and the production cache candidate. Specialists A and B independently downloaded all three wrappers and asserted every record. It covers:

- 51 room×size entries at 640×360, 997×563 and 1280×720.
- 612 actual candidate cold/warm color/normal/specular comparisons, with shared and fresh derived sources.
- 306 candidate uncached-control comparisons and 306 immutable-001 comparisons.
- Exact selected-policy textures, alpha and materials; original-nine old-default RGB at most one step.
- The expansion old-default RGB diagnostic maximum of three, retained under its existing scope.
- Correct 760/zero floor replay, native cache bytes, required row reads, GL success and cache release.

The additional Chrome 159/Mesa reproduction also passes, and remains labelled as that observed browser version. It is not substituted for the explicit 158 repeat.

The **actual combined artwork/map/runtime** then passed [48202169474](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48202169474), all three strict shards. Its wrappers are:

| Native size | Artifact | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| 640×360 | 16236333284 | 17,371 | `149539994d39492d66b2e8a4a704fac98ac8ab6b6fd111a8af0cb28109891401` |
| 997×563 | 16237528401 | 18,890 | `3f6b8baa581db69c37896a62524504a6d7cb24462f6b30d8d25fd459a4b8b6c6` |
| 1280×720 | 16236648636 | 16,041 | `c23ce3eb0ea52240735ec388f7c8efa60e2e1dde83d341d8c4b6544603431047` |

The combined full core [48202169588](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48202169588), job 147956969407, passed full `python self_test.py`, native GLES and Chromium/editor/F8/water/static qualification. Parent independently downloaded artifact 16237184108, verified **4,925,613 bytes** and SHA-256 `d4b1b5441d7639bbf736756516c83a046052f9dad317d08b004687ad78598e89`, and asserted the actual report's 116 exact cases, 51 historical entries, explicit original-floor mode and zero runtime errors.

## Complete-event evidence and retained negatives

The source-paired Chrome 158/Mesa run [48198754212](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48198754212) measured actual native 1278×718, with three samples per case. Warm forced-full medians changed **924.5→251.9 ms at 1×** and **1440.8→292.4 ms at 4×**. First-following markers changed **933.0→258.0 ms** and **1467.2→323.9 ms**. All three uploads, 19 required reads, three scratch surfaces and GL validation remained. The retained floor was 3,670,416 bytes.

That run also recorded slower 4× decor/objective operations. Those observations remain negative evidence. The subsequent [same-source causal run 48200780080](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48200780080) changes only the optional floor-cache setter, keeping rendering settings and the light/effect algorithms identical. Both execution orders, five samples, two throttles and six scenarios yield 240 validated records and 360 texture comparisons. Every temporary setter restores after its scenario.

All four order/throttle warm-full medians improve **70.1–77.8%**, with lower p95/max and following markers/gaps. The earlier large decor/objective slowdowns do not recur consistently across the two same-source orders. Small-edit tails remain mixed: reverse-order 4× path frame-gap p95 changes **301.66→326.24 ms**, despite a lower median. This supports the scoped warm-refresh admission, not a blanket no-regression claim.

The original recorded accepted-main 4× path regression remains in the ledger. A fresh pre-cache 7f accepted-main comparison measured 254.5→254.5 ms at 4× and 211.0→194.7 ms at 1×, with only three samples and one order. Its nonreproduction is not presented as a causal repair.

The Chrome 151/SwiftShader fractional old-default RGB failure remains FAIL for both the original uncached control and candidate. Mesa success does not relabel it. No threshold or frozen builder was weakened. Earlier inconsistent primitive-state/palette experiments and the rejected outside-canvas shortcut remain unadopted.

## Owner recorder and practical scope

The optional owner recorder now observes synchronous static-refresh calls, including upload/validation/cleanup, and records actual replay, copy/readback work, retained capacity and completed/failed outcome. It preserves receiver, arguments, exactly-once execution, result and original error authority; failing observer clocks cannot prevent the original operation. The duration is explicitly narrower than a whole editor input event and is not GPU completion.

Source `759d4e24b9d9f743b4427469ec3815ff98264baa` passed both genuine Chromium and Firefox in [48204159809](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48204159809). Ordinary G resolution changes recorded two complete refreshes and restored exact settings and native sizes. Parent downloaded and inspected both actual reports. The Chromium wrapper is 501,355 bytes, SHA-256 `d09503a6dadf604edb5f21e466ea9090973fc469f8daab1d12326da41b93f0eb`; Firefox is 1,436,691 bytes, SHA-256 `ecab23a7a825f5e3032975aa831f91ee1d7d3bd536796c2406c6c5e9aa68158e`.

The earlier isolated Firefox job remains FAIL because its workflow omitted Pillow before the PNG inspection. The correction changes only that dependency and manifest; recorder runtime bytes remain identical to `bbee33dee96256bcfb55a6e06a9c2955e0d27694`.

Use G to record the same route or repeated structural operation with original rendering selected and cleared, keeping quality and resolution fixed, then reverse the order. Cold first visits still rebuild their floor. Physical Windows 11/Firefox/TITAN RTX performance and human usability remain owner evaluations. The water-bounds experiment is separate and is not admitted by this floor decision.
