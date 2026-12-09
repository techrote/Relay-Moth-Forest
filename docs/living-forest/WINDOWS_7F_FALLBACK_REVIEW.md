# Independent inspection of the 7f Windows fallback evaluator

**PASS for the package, inventory, launcher and authoring scopes below.** This is a recoverable **Experimental / Draft / HOLD** evaluator of `7f1b6369fafc28b87d5f9a47dfdff10d48a495ac`, tree `5c8cdbca88b1591e09b88e7bba8b9efa47fdb94e`. It is not a qualification of any later floor-cache or runtime candidate, a release, or owner acceptance.

The source-bound machine-readable receipt is [WINDOWS-7F-FALLBACK-RECEIPT.json](evidence/WINDOWS-7F-FALLBACK-RECEIPT.json). Specialist A independently downloaded both uploaded artifacts, extracted the evaluator into a fresh path with spaces, verified its complete inventory and Git source binding, reviewed the independent Windows browser evidence, and exercised the extracted loopback server on Linux.

## Exact package identity

| Object | Bytes | SHA-256 |
| --- | ---: | --- |
| Uploaded artifact wrapper, ID 16232678774 | 279,430,157 | `296f8be2fcf176cdaa8a81222a297fc388377d3f6ff0a41a799d6512a2b05fe1` |
| Actual `Relay-Moth-Forest-Living-002-Windows.zip` inside it | **279,428,520** | **`73c149fafd068cb60181e748abb4a4342c709b4b162c096348e66dff3bcdc732`** |
| Independent Windows evidence wrapper, ID 16232978716 | 91,490,390 | `7ac88cc77b0b664170153337b4c5d87c29ffa997ba3943ea6df4c84a34e9e115` |

[Download the evaluator artifact](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48196761684/artifacts/16232678774). The artifact wrapper contains the actual evaluator ZIP, its SHA-256 sidecar and `windows-package-inspection.json`; its three members and CRC were verified. The inner ZIP identity agrees with the sidecar and both Windows inspections. [Independent Windows evidence](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48196761684/artifacts/16232978716) comes from a separate runner that downloaded the uploaded wrapper.

## Complete inventory and source binding

The fresh extraction contains **1,106 files**, including the manifest itself. All **1,105 manifest entries** passed file-set, size and SHA-256 checks. Every one of the **445 source files** also matched its canonical Git blob SHA-1 in the exact, nontruncated 7f tree. Unsafe archive paths and case-fold duplicates were checked. No source file was inferred correct merely from the package's declared commit.

The archive expands to 307,275,047 bytes. Bundled CPython 3.12.10 accounts for 658 files and 60,927,854 bytes. The launcher, server, game/editor modules, story/maps, owner start instructions, editable resources and coordinate-matched color/normal/specular atlases are present. The complete recoverable inventory remains inside the authenticated ZIP as `EVALUATION-MANIFEST.json`, SHA-256 `72b21a35e58a566b5e088bbe54b9212e9ab8779767acda317ad8d4d036fe9b44`.

## Executed Windows checks

[Run 48196761684](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48196761684) reports packaging job **147938467426 PASS** and independent download/browser job **147939754062 PASS**.

| Scope | Result and observed evidence |
| --- | --- |
| Extraction and bundled launcher | PASS: path with spaces, launch from outside the package, PATH containing only Windows System32, bundled Python, ten byte-exact HTTP-served files. |
| Normal browser launch | PASS: unmodified `0Play.cmd` used the normal Python `webbrowser.open` path and opened `http://127.0.0.1:65000/index.html`; genuine WebGL2 was available. |
| F2 authoring | PASS: **114 passed check records** covering 102 unique check names, including palette/inspector operations and transactional group copy/remap. |
| Save and reopen | PASS: `/__editor/save_maps` returned success; timestamped backup exactly matched the prior canonical map SHA-256 `2609a64dc26eb4009ff8e275bc562c68c75362e4cd4ad63509da247b4b78756a`; reopen was clean with no runtime errors. |
| F8 export | PASS: actual 640×360 PNG and JSON downloads, persistent authored machinery included, live actors/effects excluded according to the existing sidecar contract. |
| Owner timing controls | PASS: ordinary G start, F9 HUD and JSON download; 56 natural frames, 1.581255 simulation seconds and 18.163475 recorded wall seconds; paused/modal simulation remained zero. |
| Monitored application requests | PASS: zero external HTTP(S) requests from the instrumented game/editor context and zero runtime errors. |

The browser was **Edge 158.0.4370.45**, running headless with ANGLE SwiftShader on hosted Windows Server 2022. CI selected Edge using Python's supported `BROWSER` environment setting. The initial normal browser opening was verified before the controlled timing/editor context was created. This establishes the launch path and extracted-package workflows; it does not establish the owner's default browser or physical GPU behavior.

The source-bound browser receipt is `windows-browser/windows-browser.json`, SHA-256 `d75a7389fdc457589c8764f2323d4d0b2a1851028397d2378a74d75c796ef0e9`. Its 140.813-second workflow includes the following independently rehashed downloads:

| Download | SHA-256 |
| --- | --- |
| `quiet_nest-pretty39952-static.png` | `5c589e17469d760de511e4ea02c1a334625039fd35ae497899e82eaff98b2d50` |
| `quiet_nest-pretty39952-static.json` | `cacfb500bfc2b05926856ba8087ac426567ef708f68f7c819b690593a210d86f` |
| `relay-moth-local-timing-2026-12-09T00-36-45-473Z.json` | `7ac912a2498c839359b7c90631f3c6ac7f45945aafc7efe456f364dd9f38ae83` |

Independent visual inspection of the actual reopened F2 screenshot confirmed the saved resident and machine relationship in the clean inspector. The actual F8 image contains the two authored persistent machines without transient actors or the editor inspector.

## Fresh journey receipts matching the evaluator

The completed 7f campaign artifacts were independently downloaded and hashed after the package review. Every one of their **24 recorded runtime source inputs** is byte-exact to the extracted evaluator. Both reports declare the exact clean 7f source. Completion sets were compared with the actual packaged story data, including the required/optional distinction.

| Trace | Result | Collision-checked steps | Scheduled simulation | Wall time |
| --- | --- | ---: | ---: | ---: |
| All discoveries, job 147938467419 | PASS: 17 rooms, 59 unique journal events exactly matching all 59 story IDs, 39 moths, 13 recruited robot IDs plus Pip | 31,426 | 503.488889 s | 152.219653 s |
| Strict optional-free with reversed pairs, job 147938467321 | PASS: exactly 42 required IDs and 42 unique journal events, no optional IDs | 17,529 | 282.583333 s | 131.314223 s |

These use the **controlled/accelerated scheduler and ordinary production controls**, with continuous collision checks; they are not natural-frame or human blind-play timing. The optional-free journal proves sluice before pump (indices 25/26), east before west Cathedral relay (36/37), and memory before breath at the Heart (39/40). Both runs acknowledged the Heart conclusion, reopened equal progress and room memory, and revisited Tin Stream, Nursery and Heart without errors. The all-discovery trace also passed synthetic standard-controller input through the production debounce, D-pad and A handlers.

The [campaign wrapper](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48196761684/artifacts/16236051349) is 50,396,041 bytes, SHA-256 `88bae66509d9f3c1eb8ec64b6a712326f8e9836fbdf30ff8b2d3cddeffc23062`. Its `browser-campaign.json` SHA-256 is `3139965cc3b4244eeeab45f8f0d8d06f8692fcc105fdd87591c2b37d3c3fae00`.

The [optional-free wrapper](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48196761684/artifacts/16234679098) is 32,517,756 bytes, SHA-256 `dd7cce468739781feef7f5dd0e7e9edd8ce9b66c58283a78231e90f787d966f8`. Its report SHA-256 is `14cb812ea722de4e96b42879690d7e6a45d94f75b01aa875f6061ad3fd806912`. The earlier 75d passes and prior failures remain preserved in [GAMEPLAY_002_QUALIFICATION.md](GAMEPLAY_002_QUALIFICATION.md).

## Supplemental local execution and remaining scope

The freshly extracted server was also launched from outside its package on Linux using host Python 3.12.16. Seven game/story/map assets were served byte-exact through loopback and the process was cleanly terminated. This was a supplemental server check; the Windows PE runtime and `0Play.cmd` were executed on the Windows runner, not locally on Linux.

Physical Windows 11 / Firefox / TITAN RTX evaluation remains **NOT RUN**. The request observation covers the instrumented application context, not browser background services. The timing export does not measure GPU completion or display scanout. Other 7f CI jobs were still running at the time of this package review; these package PASS results do not declare the entire workflow complete. Any later runtime change requires a rebuilt package and fresh exact-source inspection.
