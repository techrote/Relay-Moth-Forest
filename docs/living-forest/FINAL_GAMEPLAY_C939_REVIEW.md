# Final gameplay review — c939 production runtime

**Disposition: Experimental / Draft / HOLD.** This is an independent software qualification receipt. It is not owner acceptance, physical controller qualification, a human blind playtest, or authorization to merge or release.

## Exact source and method

- Production commit: `c939faab082502f5e992563f8d5516b85d4cf92e`.
- Production tree: `65f479ae6a14da64c0d8bbf000e26d961e9afe2f`.
- Fresh campaign workflow: [48208391480](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48208391480).
- Focused natural control workflow: [48208973911](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48208973911).
- Control harness commit: `81db57623f51d49a6a776a935e5d23210b2a7ef4`; SHA-256 `b4f96aeebfa55631a42727c7af463dd344a28f39d296b3ef1d46066fd22b8894`.

The reviewer downloaded the four actual artifact ZIPs independently, checked their byte lengths, SHA-256 and ZIP CRCs, and inspected their raw reports. Every one of the 24 recorded source inputs in each report matches the exact c939 canonical source manifest retrieved from GitHub. The canonical Git commit binds that manifest to the tree above. Raw completion IDs were checked against the canonical story, and every control CSV row was checked against its JSON sample. Movement deltas, clamped simulation and speed agreement were recomputed independently.

The complete machine-readable receipt is [FINAL-GAMEPLAY-C939-RECEIPT.json](evidence/FINAL-GAMEPLAY-C939-RECEIPT.json). Existing 75d gameplay and 7f Windows fallback receipts remain separate; none is relabelled as this source.

## Fresh complete journeys

These runs start fresh and use the production keyboard handlers, collision solver, interactions, selectors, observation delays and saved progression. They inject no player positions, completion flags, pickups or room unlocks. **Their scheduler is controlled and accelerated.** Scheduled simulation time and render counts are retained separately from wall time; these are functional traversal results, not natural-frame performance measurements.

| Scope | All discoveries | Strict optional-free |
|---|---:|---:|
| Rooms traversed | 17 | 17 |
| Exact unique completion journal IDs | 59 | 42 |
| Collision-checked movement steps | 31,426 | 17,529 |
| Scheduled simulation seconds | 503.488889 | 282.583333 |
| Recorded renders | 60 | 55 |
| Measured workflow exercise wall seconds | 116.544790 | 97.252837 |
| Final flock count | 39 | 18 |
| Collected moth IDs | 37 | 16 |
| Recruited robot IDs, excluding Pip | 13 | 9 |
| Runtime errors | 0 | 0 |

The optional-free run contains exactly the canonical 42 required IDs and none of the 17 optional discoveries. Incidental moths and recruits remain allowed; this is not a zero-collection route.

The all-discovery journal completes Mills prime before sluice, Cathedral west before east, and Heart breath before memory. The optional-free journal reverses all three pairs: sluice/prime at indices 25/26, east/west at 36/37, and memory/breath at 39/40. Both reach and acknowledge the Heart conclusion. Both preserve exact progress and room memory after reopen, followed by clean Tin Stream, Lantern Nurseries and Heart revisits. The all-discovery run also exercises the production D-pad/A selector handlers with explicitly synthetic standard navigator gamepad input.

Panel-bound checks find neither the Nursery clock/seedbed nor the Signal dish/destinations covered by the selector. Independent inspection of actual c939 Nursery inspection, Heart stage zero, restored Heart and Reservoir frames confirms the narrower pulse response and restrained ending leave the mechanisms readable. The Reservoir gauge remains on its deliberate side bank. These are actual runtime screenshots, not reconstructed images, and sampled poses do not establish smooth motion.

## Natural low-speed controls

These are separate, untouched production RAF cohorts at **640×360 native resolution, Full quality, resolutionScale 1, referenceRendering false**. One collision-checked initial pose at [40,154] in Quiet Nest is explicitly set before recording. No progression is injected, and no position changes occur during the measured movement sequence. Standard gamepad state is a labelled software equivalent, not physical HID.

| Measure | Chromium 151 / ANGLE SwiftShader | Firefox 153 / Mesa llvmpipe |
|---|---:|---:|
| Consecutive recorded samples | 416 | 398 |
| Independently checked slow subpixel steps | 61 | 64 |
| Raw analog axis / post-deadzone axis | 0.224 / 0.03 | 0.224 / 0.03 |
| Expected movement per simulation second | 2.16 px | 2.16 px |
| Slow step minimum / median / maximum | 0.035856 / 0.071928 / 0.108 px | 0.036763 / 0.036893 / 0.071798 px |
| Slow natural frame median / p95 / maximum | 33.3 / 66.7 / 66.7 ms | 17.08 / 33.2 / 33.24 ms |
| Maximum independently recomputed model error | < 1.5e-14 px | < 1.3e-14 px |
| Owner recorder frames | 426 | 414 |
| Owner recorder simulation / wall seconds | 12.3987 / 14.534 | 7.65988 / 8.2 |
| Total fixture wall seconds, including setup/captures | 30.465111 | 19.066890 |

Both pass the deadzone, continuous subpixel movement, full analog/keyboard speed agreement, keyboard priority over a perpendicular analog axis, ordinary P pause and keyboard resume, collision approach/held settling/reverse recovery, and released-input checks. Every observed collision circle stays clear. Applied simulation stays within the preserved 50 ms clamp, and visible single-update displacement stays within that clamp. No objective, collection, recruitment, graphics setting or room changes occur; no runtime error or monitored application external request appears.

**Focus qualification is deliberately partial.** Both hosted browsers needed the explicitly recorded synthetic window-blur fallback after actual page switching did not deliver a blur event. The production blur handler clears held keys, remains stationary while away and after return, and accepts fresh ordinary keyboard movement. Actual OS/browser window-focus transfer remains **NOT VERIFIED**.

The independent RAF observer reads consecutive production presented-frame markers and owner simulation counters. It inserts no completion wait or GPU query. The three screenshots occur outside the measured slow/full input phases. Whole-cohort intervals include additional setup/capture phases, and Chromium's overall maximum is 650 ms. The two browsers ran on separate hosted jobs; these absolute figures are not a matched browser comparison, hardware FPS, or owner-machine smoothness qualification.

## Exact downloaded artifacts

These are GitHub Actions wrapper ZIP identities, not Windows evaluator inner ZIP identities.

| Scope | Artifact | Bytes | Wrapper SHA-256 |
|---|---:|---:|---|
| All-discovery journey | 16240385283 | 50,416,060 | `66b404c0d5f7f4b436830a71e9f17645d5af3db2072218eb255c5e62e010022f` |
| Strict optional-free journey | 16240380164 | 32,521,932 | `216897d51daab805344eba49b5109aef00293cb564f8666b0ee5e6b07edc7b4c` |
| Chromium controls | 16238858200 | 1,438,145 | `36bed2174b35e16ddba489dadf57efe516da3a16fb3bdde243f273b9919d4e18` |
| Firefox controls | 16238878154 | 1,612,750 | `11699951ca22869fc586fe8eaaf26088bf43d2a14201ecc13ed12e9dd985b725` |

Inner report SHA-256:

- All-discovery `browser-campaign.json`: `29680220557a59236526f95d5bab288ea4b4db1cc109d897041437dbe64a7fe9` (681,522 bytes).
- Optional-free `browser-campaign.json`: `23b3d3856d050b94a7fb73c4dd97396d03cdbd55f2339b80751103cc53f97307` (630,156 bytes).
- Chromium `natural-controls.json`: `80c238fd2f841c54093f2c9a236c9231e973e28900fe15ca1069eb65421a7800` (338,733 bytes).
- Firefox `natural-controls.json`: `a7a060b36e0cf8b5b488b3bfbf26ba75c71c43314e74b1ead7cb151788de93f8` (323,859 bytes).

The JSON receipt also includes every control image, CSV and owner-export hash and byte length.

## Preserved failures and review limits

The original control fixture stopped before the measured sequence because a setup click at canvas [15,15] was intercepted by the room header. Initial run 48208249955 and exact-c939 run 48208385799 remain FAIL. The independently downloaded initial Chromium failure artifact 16239836231 is 475,667 bytes, SHA-256 `57df5c4346c07d7d6d556f89f578f46a6c9c8bb72c8ca8ef76518c86288803fc`. Commit 81db repairs setup by focusing the existing canvas tabindex and labels phases before dispatch; it makes no runtime change. Only corrected run 48208973911 receives the PASS scope above.

The earlier 43-object optional-free failure, frozen inspection flare and obsolete Heart fault-injection fixture are retained in [GAMEPLAY_002_QUALIFICATION.md](GAMEPLAY_002_QUALIFICATION.md), with their actual source, logs and artifact identities. The strict 42-object oracle was not weakened.

The owner static-refresh recorder was independently reviewed at bbee33dee96256bcfb55a6e06a9c2955e0d27694. Its actual Node regression passed: original refresh authority is called once with preserved arguments/return/error, recorder clock faults cannot mask it, and synchronous call cost is distinguished from whole input-event or GPU cost. The recorded tests restore the exact graphics selection and disable optional work counting afterward. This review is separate from the final runtime browser cohort above.

Physical Windows 11 / Firefox / TITAN RTX at 1920×1080, physical controller behavior, actual window-focus transfer, independent human first-play pacing and owner artistic acceptance remain outstanding. The final c939 portable evaluator is qualified by its separate package receipt, not by these gameplay artifacts.

## Fresh review-head controls — 3715614

The same harness was then executed afresh against review head `3715614da117cc6db2cb97510f75661f0d80fed8`, tree `8a79308f0ec85fe01bcd40d67e4ee0dafe425aac`, in [run 48210437517](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48210437517). Chromium job 147984970566 and Firefox job 147984971190 both **PASS**. The reviewer independently downloaded both new wrappers, checked CRC/size/SHA-256, checked every raw sample against the CSV, repeated the movement and recovery assertions, and matched all 24 recorded runtime inputs to c939.

The canonical Git comparison contains exactly five changed paths: this test's Python file and workflow, the water-cadence fixture, progress documentation and the source manifest. No production runtime or asset path changed.

| Fresh result | Chromium / SwiftShader | Firefox / Mesa |
|---|---:|---:|
| Raw consecutive samples | 415 | 392 |
| Slow subpixel steps | 62 | 65 |
| Slow natural median / p95 / maximum | 49.9 / 83.3 / 100 ms | 17.08 / 33.196 / 33.3 ms |
| Owner simulation / wall seconds | 13.0492 / 15.3792 | 7.508 / 7.953 |
| Artifact ID | 16238599600 | 16239299880 |
| Wrapper bytes | 1,439,792 | 1,611,896 |

Chromium wrapper SHA-256: `efa01d6afcf356f4c30c8f7b5fa8b7f92ec1a8288d3f9e53a7b12c0a51094983`. Its raw report is 337,669 bytes, SHA-256 `e2287bd93ed73de373830780d20fae266a30c08d19c3bde63de42af81667a0a3`.

Firefox wrapper SHA-256: `3a84f98c895e30156f7cd9a7628468a41aceb1cb0593e4f8a7d670b876cd2be0`. Its raw report is 319,380 bytes, SHA-256 `8e31f4554d1aacbd66cbe589d32d8e456ccb310b151f17d0bf27c60fe0f8b067`.

The fresh cohort retains the same declared initial pose, software gamepad, Full/native settings and scope. Both again require synthetic blur fallback: actual window-focus transfer is still **NOT VERIFIED**. Chromium's slower fresh intervals are preserved; the subpixel/clamp checks pass without asserting smooth hardware playback. The JSON receipt contains the complete fresh addendum, member hashes and owner-export counters.

## Fresh review-head complete journeys — 3715614

The final frozen review head `3715614da117cc6db2cb97510f75661f0d80fed8` also completed both full journeys afresh in [run 48210449045](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48210449045): all-discovery job **147985008374** and strict optional-free job **147985008421** both **PASS**.

The reviewer independently downloaded both new wrappers, checked every ZIP CRC and exact wrapper/report identity, and compared the raw reports with c939. All 24 recorded runtime inputs match the canonical 371 manifest and are identical to c939. The committed campaign harness is also unchanged (Git blob `7d053d29415106fa59708fcad47af1a75c069b77`, SHA-256 `63ec86e01160111b58c117d98da238eaa74637ff63799457932916cb2d31ea75`).

| Exact-head outcome | All discoveries | Strict optional-free |
|---|---:|---:|
| Rooms / transitions | 17 / 16 | 17 / 16 |
| Exact unique journal IDs | 59 | 42 |
| Collision-checked movement steps | 31,426 | 17,529 |
| Scheduled simulation seconds | 503.488889 | 282.583333 |
| Recorded renders | 60 | 55 |
| Observed exercise wall seconds | 154.247785 | 128.288705 |
| State snapshots independently checked | 39 | 39 |

The room/action sequence, complete progress, journal including scheduled times and input origins, movement steps, distance, transitions and render counts are exactly equal to c939 after excluding the journal's browser wall-time markers. Both journals retain the intended opposite prerequisite orders. All 39 snapshots in each run have zero runtime errors and physical machine activation consistent with authoritative completion. Save/reopen and the three revisits retain their state.

The unchanged production-browser assertions also execute the selector focus loop, Escape cancellation and harmless detour without completion; the useful route then restores the machine. Both runs retain panel cue visibility, collision and unexpected-transition checks, exact completion journal coverage, saved machine consistency and Tin Stream bridge authority. The optional-free set remains strictly 42, with no added discovery or weakened oracle. This is not a new broad fault-injection campaign.

These are **controlled, accelerated scheduler traversals**. The fresh host wall times differ from c939, while the scheduled simulation and outcomes agree exactly. Those wall differences are not a matched performance comparison or natural-frame measurement.

| Artifact | Bytes | Wrapper SHA-256 |
|---|---:|---|
| All-discovery 16241635000 | 50,406,485 | `cb743f2554241ea453ab38e2ac4f5583e8e74a4155c507e07823d43b69079d37` |
| Optional-free 16238629976 | 32,523,486 | `5392b52d2de787b551026c86a3a415150303933d170d30ac8577f61f6386a037` |

Fresh inner reports:

- All-discovery `browser-campaign.json`: 681,225 bytes, SHA-256 `36c88a2fa1078ac3fcd12141ef158702813d5580b630e5adebeb05a79a95cfa5`.
- Optional-free `browser-campaign.json`: 630,255 bytes, SHA-256 `def49b17b9244c2d4f9d023272ec50a791d1efb17e5512fcd9e04f03946e9318`.

The detailed JSON receipt contains this fresh-head addendum and its comparison assertions. No runtime change, rerun or package rebuild was requested or performed for this review.
