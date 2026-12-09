# Independent Windows delivery review — 3715614

**PASS within the hosted Windows functional scope. Experimental / Draft / HOLD remains unchanged.**

The reviewed evaluator is bound to source `3715614da117cc6db2cb97510f75661f0d80fed8`, tree `8a79308f0ec85fe01bcd40d67e4ee0dafe425aac`. Production runtime and assets are unchanged from c939; this exact review head also has fresh campaign and natural-control executions.

## What was independently inspected

[Workflow 48210449045](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48210449045) completed the Windows build job 147985008150 and separate independent download/browser job 147985341438 successfully. The reviewer downloaded the latter job's actual artifact, verified its size, SHA-256 and all ZIP CRCs, read the raw extraction/browser/owner records, checked every editor result, rehashed the actual F8 and owner downloads, and inspected the exported PNG, reopened inspector and timing HUD.

The separate evidence wrapper is artifact **16241505079**, **91,464,386 bytes**, SHA-256:

`b471faee7091a773b83307de78f2a5c2166a4f1d1f59b276f91da0910e75fd3e`

This wrapper contains test evidence and an isolated CI Edge profile. It is distinct from the evaluator download. The parent independently audits the full evaluator ZIP and extraction; this review avoids duplicating that large extraction.

## Evaluator identity and inventory

| Item | Exact value |
|---|---|
| Uploaded evaluator wrapper artifact | 16241030465 |
| Uploaded wrapper bytes | 279,608,923 |
| Uploaded wrapper SHA-256 | `8a2757a87df81e16892263d3cb151ff21e23142642234f71d0ad41dff482af8e` |
| Inner ZIP | `Relay-Moth-Forest-Living-002-Windows.zip` |
| Inner ZIP bytes | **279,607,286** |
| Inner ZIP SHA-256 | **`b0e23e06aee173b490cc292c7a9739b2c6edade9f1cd53916730b3006c58121e`** |
| Individually hashed package entries | 1,143, plus the manifest itself |
| Exact Git source blob comparisons | 483 |
| Byte-exact loopback asset responses | 10 |

These evaluator identities come from the actual separate Windows download and extraction receipts. The download and extraction ZIP identities agree; source and tree agree across those receipts, the browser report and the owner timing export. Independently retrieving the canonical Git tree confirms exactly 483 source blobs. Reviewing the validator confirms it compares the complete source-path set and Git blob SHA-1, checks the complete extracted inventory, refuses ambiguous paths, and checks every declared file's SHA-256. It does not trust metadata alone.

The ten HTTP checks cover the entry page, game, Living Forest simulation/presentation/editor, canonical maps/story and the matched color/normal/specular atlas files.

## Normal launch and editor behavior

The genuine hosted environment was Windows Server 2022 with installed Edge 158.0.4370.45, headless ANGLE SwiftShader. The unmodified `0Play.cmd` launched from a freshly extracted path containing spaces, using bundled CPython with PATH restricted to Windows System32. The normal browser path used Python's supported BROWSER environment setting to choose the installed Edge executable; it did not substitute a direct server invocation for this browser check. The game opened its loopback URL and created WebGL2.

After normal opening was verified, a fresh CDP browser context on the same extracted application exercised owner controls and the editor with ordinary input. All **114 editor check records, covering 102 distinct check names**, pass. This is a set of checks within an authoring workflow, not 114 independent playthroughs.

The raw data confirms two authored machines, two mechanic residents and two moth habitats; all six persistent IDs are unique. Group copying remaps both resident work-site and habitat-node references to the copied machine. Undo/redo, inspector properties, save, clean reopen and the saved live routines are covered. The reopened environment is exactly equal to the authored environment, with no story completions or runtime errors.

The save produced a timestamped backup that exactly retains the previous canonical map bytes, SHA-256 `2609a64dc26eb4009ff8e275bc562c68c75362e4cd4ad63509da247b4b78756a`. The saved authored test copy hashes to `e99dea9f927edef3f72003363d57e513d9b341e1ba9a193b293382f49c7d41df`. These edits occur in the disposable extracted evaluator used for testing.

Actual F8 downloads were independently rehashed and inspected:

- `quiet_nest-pretty39952-static.png`: 300,413 bytes, 640×360, SHA-256 `5c589e17469d760de511e4ea02c1a334625039fd35ae497899e82eaff98b2d50`.
- Matching sidecar: 949 bytes, SHA-256 `cacfb500bfc2b05926856ba8087ac426567ef708f68f7c819b690593a210d86f`.

The image contains the two saved physical machine housings. The sidecar includes persistent machinery among static export layers and keeps ambient actors in the live layer. F8 leaves authored content, runtime static uploads and fault state unchanged.

## Owner recorder and retained performance limits

The actual G/F9 workflow starts recording, verifies paused/modal simulation separation, changes resolution through the ordinary selector, restores the exact prior graphics state, displays the HUD, downloads JSON and disables optional GL work counting afterward.

The raw owner JSON is 50,406 bytes, SHA-256 `73e351782bcefc55c47f15029354559299fe03eed81788f1146bf597329bf4e7`. It binds the same source/tree and contains **63 frames, 1.8 simulation seconds and 32.304615 wall seconds**. Independent summation of all samples agrees with the counters, every applied step respects the 50 ms clamp, and no sample/event was dropped.

The ordinary native-resolution round trip is 1278×718 → 639×359 → 1278×718. Both recorded full refreshes are **cold misses**, with 760 floor cells replayed, 19 row synchronization reads and three texture uploads. Retained floor ownership stays at one entry, respectively 917,604 and 3,670,416 bytes, below the admitted cap. The actual synchronous calls take **5,448.46 ms** and **7,128.93 ms**.

Those costs remain visible in the receipt. They are not warmed-cache performance, GPU completion, whole input-event timing or smooth real-time play. The HUD visibly distinguishes frame interval, CPU submission and simulation advancement. This Windows exercise qualifies functionality, bounded ownership and recovery; it does not qualify owner hardware performance.

## Scope and preserved limits

The browser report has zero page/caught runtime errors, zero recorded application external requests and no failure field. This statement covers the monitored game context, not Edge's internal background component services. No claim is made that the CI browser never contacts its vendor.

Physical Windows 11, Firefox, TITAN RTX, physical controller response, actual OS window-focus transfer and owner artistic/pacing acceptance remain outside this hosted receipt. The separately verified 7f fallback keeps its original source and ZIP identity.

The complete review, raw member identities, all 114 check results, copied relationship data and cold-refresh work records are in [WINDOWS-371-INDEPENDENT-REVIEW.json](evidence/WINDOWS-371-INDEPENDENT-REVIEW.json). This checkpoint changes evidence only.
