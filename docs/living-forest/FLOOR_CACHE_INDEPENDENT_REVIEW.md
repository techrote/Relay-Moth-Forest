# Independent floor-cache admission review

**Recommendation: admit the unchanged `060c813946f3b030aad8673e2651e4b9e899c191` implementation for integrated exact-head qualification.** The independently reviewed evidence establishes a substantial correction to warmed structural refresh with retained rendering and recovery contracts. Final integrated gameplay/renderer gates and a rebuilt, inspected evaluator remain necessary.

The complete source-bound record, artifact identities, raw-report hashes and every timing comparison are in [FLOOR-CACHE-INDEPENDENT-REVIEW.json](evidence/FLOOR-CACHE-INDEPENDENT-REVIEW.json). Specialist A performed this review independently of Specialist C.

## Production behavior and recovery

The tested `game.js` SHA-256 is `470883b274e7c534c77f5dbd799bb7a04486b7e47b144077d50db3a8cad49250`. It is byte-identical between the reviewed 060 implementation and the f2 orchestration checkpoint. The actual production-method Node regression was freshly executed and passed dependency keys, one-entry ownership, live overlays, all 19 required row reads, optional capture fallback, fresh-copy repair, failed-attempt accounting and explicit GL failure.

The cache owns one native floor ImageData. Its key covers dimensions, room seed, normalized floor microtile, effective terrain/bridge cells and all six 256-entry floor color tables. Overlays, materials and footer remain live. A failed copy releases partial canvases and retries the uncached builder once; unrelated drawing/upload failures remain explicit. Retained-cache diagnostics reflect actual failure/no-op state. The ordinary original-rendering control clears and disables reuse. F8 does not gain ownership of this cache.

## Exact pixel evidence

All six matrix artifact wrappers were independently downloaded and hashed, and every recorded comparison was asserted from their raw JSON.

| Browser/backend | Candidate room×size entries | Candidate color/normal/specular comparisons | Candidate uncached controls | Actual 001 controls | Result |
| --- | ---: | ---: | ---: | ---: | --- |
| Chromium 159.0.8154.6 / Mesa llvmpipe | 51 | 612 | 306 | 306 | PASS |
| Chromium 158.0.8127.0 / Mesa llvmpipe | 51 | 612 | 306 | 306 | PASS |

Both cohorts retained exact selected-policy textures and exact old-default alpha/material channels. Original-nine RGB maximum difference was one; the expansion diagnostic maximum was three. Each cohort verifies 102 cold and 102 warm entries, source caches beginning empty where declared, correct native dimensions/work, bounded bytes and zero retained cache after release. The immutable 001 control and frozen oracle remained authenticated.

## Complete event cost and attribution

The actual-source 001/candidate comparison at native 1278×718 measured warmed forced-full synchronous medians **924.5→251.9 ms at 1×** and **1440.8→292.4 ms at 4×**. The first following frame markers also improved: **933.0→258.0 ms** and **1467.2→323.9 ms**. All six candidate records retained 19 row reads, three uploads, one 3,670,416-byte entry and exact three-texture parity.

A separate same-source control counterbalanced cache-off/on and on/off, with five samples per scenario at each throttle. All **240 records** restored the diagnostic method; **360 texture comparisons** were exact. Graphics and native dimensions stayed identical. Warm full medians improved **70.07–77.83%** in all four order/throttle pairs, with agreement from the following markers.

The small-edit results varied by order. At 4×, decor changed +7.33% in one order and −23.86% in the other; objective editing changed −28.85% and +1.49%. This does not reproduce a consistent slowdown caused by enabling reuse. The earlier source-pair decor/objective regressions remain preserved, and this review does not claim that every editor regression is solved.

## Scope retained

Cold builds still paint all 760 cells and capture a full native snapshot. Matrix times are single-call diagnostics, and these tests do not establish faster room entry. The prior 4× path regression versus accepted main is a separate historical comparison. Three-/five-sample hosted cohorts are not owner GPU or displayed-FPS evidence.

No old-default bound, alpha/material rule, source ownership, in-bounds synchronization or original failure gate was relaxed. The earlier negative experiments remain negative. The matrix's original-only per-room log has a fixed wording count; the machine-readable JSON counts are authoritative and were used for this review.

The integrated main candidate and its portable ZIP must be qualified afresh after adopting the cache. The independently inspected 7f package remains a recoverable fallback with its own exact identity.
