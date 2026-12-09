# Gameplay 002: source-bound qualification receipt

**Disposition: Experimental / Draft / HOLD.** This evidence-only checkpoint changes no runtime, maps, story, assets, settings or save bytes.

The reviewed runtime is `75d0d217cef8a5df91fb01fde44c1b921ca0b857`, tree `39664ade19cb73a5f521409f8e51682177bfffff`. All three downloaded reports identify that source as clean. The machine-readable [receipt](evidence/GAMEPLAY-75D-RECEIPT.json) records exact report hashes, artifacts, counts, raw cadence summaries, scope and preserved failures.

## Campaign and strict optional-free results

| Cohort | Result | Actual trace |
| --- | --- | --- |
| All discovery | PASS | 17 rooms, 59 completed IDs, 59 unique matching journal events; 37 pickups plus 2 starters = 39 moths; 13 recruited IDs plus Pip |
| Optional free | PASS | 17 rooms, exactly 42 required IDs and 42 matching journal events; no missing required work and no optional discovery |
| Save/revisit | PASS | Both routes preserve progress and room memory after reopen; full-route Tin Stream, Nursery and Heart revisits report zero faults |

The full route used 31,426 collision-checked movement/update steps, 503.488889 scheduled simulation seconds and 60 rendered frames over 120.898131 wall seconds. The optional-free route used 17,529 steps, 282.583333 scheduled simulation seconds and 55 renders over 134.030378 wall seconds. These are production-input traversals with controlled, accelerated animation scheduling; no position, completion, moth count or unlock is injected.

The separate optional-free trace verifies the opposite prerequisite orders: **sluice then prime**, **east then west Cathedral bough**, and **memory then breath**. Their zero-based completion-journal indices are 25/26, 36/37 and 39/40. Its 16 incidental pickups and 9 recruits are ordinary route consequences, not a zero-collection claim. Synthetic standard controller input exercises production debounce, D-pad and A handlers; physical controller response remains an owner check.

## Natural-frame interaction review

All **eight** close cases pass on Chromium 151.0.7922.34. Starting saves/prerequisites and a nearby pose are explicit UI fixtures. Subsequent movement, inspection, cancellation, harmless choice, keyboard/mouse confirmation, focus containment, pause/resume and timing export use ordinary inputs under the untouched production RAF loop.

Every case exercises native graphics-select typeahead: Full 2, G to Gentle 0, Home back to Full 2 before measurement. The 1080 display cases turn forest atmosphere off and detail to zero; essential source/destination anchors remain visible.

The run records 1,090 frames, 31.09952 simulation seconds and 274.413668 measured-case wall seconds; total harness wall time is 382.918264 seconds. The 1080 CSS interval medians are Nursery 433.32ms, Signal 399.99ms, Observatory 416.65ms and Grove 383.32ms. Actual backing size is 1918x1078 because of the frame border. The 640 CSS cases use 638x358 backing size and approximately 50ms medians.

This is functional software-browser usability evidence. It does not establish smoothness, GPU completion, scanout or physical-owner performance. The earlier db07 UI job ran on a separate runner cohort; its absolute timing difference is **not a matched speedup**.

## Actual visual corrections

Direct inspection of the captured game confirms the Nursery clock face is exposed without a frozen pulse halo; the normal player light remains. Full-size selected-route frames show the source, destination machinery, paths and compact controls with cosmetic forest effects disabled.

The Heart's first callback now leaves its small cradle and nearby residents readable without the inherited Dawn burst. The relocated side arch opens the central approach. The original Dawn retains its own celebration.

The existing Reservoir tide gauge moves from [10,5] to [9,4], with only its matching decor placement changing from (168,95) to (152,79). The ordinary shortest entry-to-sluice route remains 24 cells and now stays 32px from the 18px trigger. The gauge reads as a deliberate bank visit. The old placement's 16px intrusion and a 28-cell safe detour remain recorded negative evidence.

## Downloaded artifact identities

All wrappers were downloaded independently, hashed, opened and inspected.

| Evidence | Run / artifact | Wrapper bytes | Wrapper SHA-256 |
| --- | --- | ---: | --- |
| Campaign | [48195188823](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48195188823) / 16234490868 | 50,396,644 | `b3b85d51fb0aafa8efc8e54c5ad9d9e926ff5ff7e341185118eb107d67d1e14e` |
| Optional free | [48195188823](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48195188823) / 16234119336 | 32,525,199 | `a6804bb97357e04bacf8c9e42788014ca71e01aa5bfed443d9aa70ba38f109f8` |
| Natural usability | [48195182734](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48195182734) / 16232803970 | 45,708,392 | `cd3a387913738f3cede48ffb5dcee5dee3146d86c25536f847b6d32cae5d3157` |

## Preserved failures and qualification limits

The aa11 optional-free run remains FAIL: it acquired all 42 required IDs plus the old tide gauge, producing 43. The later db07 run repeats the strict-count assertion failure; only its log was inspected, so its exact extra ID is not inferred. The strict 42-count gate was retained and passes on 75d.

The 75d core run 48195188918 remains FAIL for its obsolete Heart fault fixture. Test checkpoint `b3bfb981ea716f09e7a4863acde2d513190cc7af` injects failure into the actual seed response and preserves separate original Dawn burst/shader failures, including the original 90-particle count. Against exact 75d production code, effect isolation passes 96 checks and the related encounter suite passes 81. This test repair does not retroactively change the failed historical run.

Independent human first-play, owner artistic acceptance and physical Windows/Firefox/TITAN RTX performance remain unqualified. These receipts do not admit the separate PERF-005 cache experiment, close issue #41, authorize merge/Ready promotion, or claim a public release.
