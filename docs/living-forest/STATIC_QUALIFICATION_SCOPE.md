# Living Forest static-rendering qualification scope

The production renderer retains PERF-004's accepted
`canvas2d-row-sync-v1` policy. This change affects the qualification harness and
adds targeted rendered checks; it changes no painter, drawing coordinates,
room data, assets, context policy, texture budgets or pixel-comparison math.

## Guarantees and historical appearance

The original nine rooms have an accepted default-context appearance baseline.
Their identities are fixed in the harness: `quiet_nest`, `lantern_lane`,
`tin_stream`, `fern_hollow`, `home_loop`, `whisper_orchard`, `star_battery`,
`dawn_tree` and `morning_garden`. The campaign preservation regression separately
checks their map payloads against PR #39. Room order and editable story counts
cannot change this cohort. Unknown, missing or duplicate room identities fail.

| Comparison | Original nine rooms | Eight newly authored rooms |
| --- | --- | --- |
| Production full versus independent frozen full builder under the selected policy, warm and cold | Exact color/normal/specular bytes | Exact color/normal/specular bytes |
| Partial result versus clean selected-policy full build | Exact whole textures and applicable unchanged exterior | Same exact requirement |
| Original default-context RGB appearance | Maximum channel difference one; fatal beyond that | Explicit diagnostic; no claim of the historical one-step bound |
| Original default-context alpha | Exact; fatal on any difference | Exact; fatal on any difference |
| Original default-context normal/specular | Exact; fatal on any difference | Exact; fatal on any difference |

The expansion's eight room keys are also explicit. A newly authored room has no
previously shipped default-context appearance to preserve. Its old-default RGB
comparison remains useful evidence, while the independent selected-policy
comparison remains the exact composition gate. Raw `qualified:false`, pixel
values, channel maxima and difference counts are retained. The additional
`defaultPolicyQualification` field records the applied scope without rewriting
the observed result. `expansionDefaultRgbDiagnostics` exposes those differences
in the complete report. No earlier failed comparison is relabelled as passing.

## Reproduced Nursery discriminator

Matched-core diagnostic artifact **16206354768**, from diagnostic source
`05b1191fc2d289df55da2958060f06bd3f0865a1`, used Chromium **158.0.8127.0** with
ANGLE/Mesa llvmpipe **LLVM 20.1.2** and the accepted offline boot helper/core
flags. Its recorded `game.js`, map and atlas metadata hashes match campaign
source `b841b5fe2a03424800cb1b4ed566431961ccd879`.

At **997×563**, the Nursery differs from the old default destination in four
RGB bytes across two pixels. The complete selected-policy reference is exact.

| WebGL readback pixel, bottom-up | Authored tile | Selected-policy RGBA | Old-default RGBA |
| --- | --- | --- | --- |
| `(44, 352)` | `(1, 8)`, path | `[68, 60, 67, 255]` | `[71, 62, 68, 255]` |
| `(133, 423)` | `(5, 5)`, ground | `[7, 40, 40, 255]` | `[7, 40, 41, 255]` |

These exact values already occur in the floor-only stage and remain unchanged
after pattern, blocker, interstitial and full-overlay stages. Alpha, normal
and specular differences are zero. Temporary drawing-method substitutions were
restored, and all five original policy negative controls retained their expected
outcomes. This isolates the discriminator to floor composition and destination
synchronization; scenery was not moved, retinted or removed to avoid it.

The retained `stages.json` SHA-256 is
`eef6877b100e9009d54adef69f9abcc92602348f3a569e36b68f7d6c658315b8`.
Its status is **diagnosed**, not a pass of the old-default Nursery RGB bound.

## Native coverage and added edit cases

The unchanged full-reference loop covers **51 room-by-size entries**: all
seventeen rooms at 640×360, 997×563 and 1280×720. Warm/cold selected-policy
checks produce **306 exact texture comparisons**. There are 102 warm/cold
old-default comparisons: 54 historical RGB checks and 48 expansion RGB
diagnostics, with alpha/material exactness required in every comparison.

All **112 inherited edit/fallback/recovery/live-ownership cases** remain intact.
They use the original synthetic and authored fixtures; this count does not mean
112 terrain-edit cases were exercised in every room.

Four additional genuine browser cases target the exact Nursery floor cells at
997×563: path-to-water at `(1,8)`, undo, ground-to-path at `(5,5)`, undo. They use
production editor transactions and require bounded patches, unchanged exterior
and materials, exact source-room restoration after each undo, and whole-texture
parity against the **independently synchronized frozen full builder**. They are
recorded separately as `expansionNaturalRooms`, bringing the intended matrix
to **116 cases** without replacing any inherited case.

## Validation status

`node tests/current/static_matrix_orchestration_415.js` passes **23 synthetic
byte/control-flow scenarios**, including fixed-cohort enforcement, preservation
of raw expansion RGB failures, warm/cold expansion alpha/material rejection,
unknown/incomplete evidence rejection, fatal new-room selected-policy mismatch,
and the real Nursery case driver's target/undo/reference selection.

These control-flow results are not native raster evidence. The final-head
genuine browser run must execute the 51 full-reference entries and all 116
matrix cases. Any selected-policy mismatch remains fatal; diagnostic repairs
stay separate from measured work and never convert a failed case to a pass.
Hosted software rendering does not qualify the owner's physical GPU.
