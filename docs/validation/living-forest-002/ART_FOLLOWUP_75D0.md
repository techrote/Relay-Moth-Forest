# Integrated map and consecutive video review — 002

## Integrated map authority

Source [75d0d217cef8a5df91fb01fde44c1b921ca0b857](https://github.com/techrote/Relay-Moth-Forest/commit/75d0d217cef8a5df91fb01fde44c1b921ca0b857), tree `39664ade19cb73a5f521409f8e51682177bfffff`, passed 59 exact source-data checks. This is a compatibility result, not a browser traversal or human acceptance claim.

The nine original room JSON values and their objective arrays retain both exact raw bytes and decoded payloads. The full combined map equals the authenticated 001 map with exactly two room values spliced: Reservoir from gameplay checkpoint `366d7cbfe34199a17a8071b43ce1b951aebb85fd` and Heart from art checkpoint `f557f0f655753ed6c4ae69cadd5c5904af3e7fee`. All 16 rooms other than Heart match the gameplay checkpoint exactly. The checker independently permits only the documented two Reservoir fields/instances and four Heart instances, preserving terrain, collision payloads, node positions, identities and all other map data.

| Combined map binding | Value |
|---|---|
| Bytes | 843,859 |
| SHA-256 | `2609a64dc26eb4009ff8e275bc562c68c75362e4cd4ad63509da247b4b78756a` |
| Git blob | `a017c474a5378626e12cad94e3943f947b37246b` |
| Story Git blob | `8dc70992d477f86bfcdb53f514953e0b5385b173` |

The exact local map and story Git blob hashes were independently matched to authenticated remote 75d0 file responses. Three deliberate invalid inputs were refused: changing original Quiet Nest foliage, moving the Heart arch one additional pixel, and changing an original objective's required value. These are checker refusal controls; they do not simulate save import or runtime failures.

The executable `tools/living_forest_combined_map_check.py` accepts six explicit source file paths and writes a JSON receipt. See `combined-map-75d0d217.json` and `combined-map-negative-controls.json` for every executed check and original source hashes. Production Room route evidence remains separate: the qualified Heart candidate used 1,760 collision-checked ordinary solver steps, and gameplay owns the combined campaign/access tests.

## Consecutive recorded motion inspection

Both original wrapper archives were independently downloaded again after executor storage loss and reverified against the existing SHA-256 receipts:

| Recording | Hosted source/run | Wrapper SHA-256 |
|---|---|---|
| Mills valve | d4cc775b / [48189421540](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48189421540), artifact 16232122390 | `839c08e38f68b6cb65e6575e3c50e4bea66be2050b7e2187dbfe1aa95b5fb2ad` |
| Heart second pass | f557f0f6 / [48192001269](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48192001269), artifact 16232445904 | `6f14ea5bc626fbda744b62fca41c2032c00cfd266b130239a78bdbdc2c5a7141` |

In addition to the earlier one-second pose samples, the reviewer inspected 32 consecutive encoded frames at video offsets 18 and 24 seconds in each clip: 128 encoded frames across four strips. No frame-rate conversion or motion interpolation was applied. Each selection covers 1.28 seconds at the container's 25 fps. The 29.48-second Mills and 31.12-second Heart containers include startup before their approximately 20-second measured intervals.

The Mills wheel advances through successive orientations with its housing stable. The restored sluice key remains visible above its shaft/housing instead of disappearing inside it. There was no visible housing depth swap or detached shaft in these selected sequences. The restored handle is settled; this clip does not establish the entire dormant-to-working handle transition.

The Heart ring and small local light motions progress while the cradle housing and plants retain stable silhouettes. No abrupt phase reset, actor-shaped foliage hole, or housing occlusion reversal was visible in the inspected sequences. The reduced cradle still anchors the central approach. These are observed recorded poses, not a claim that the complete journey is visually flawless.

`motion-consecutive-analysis.json` records video hashes and decoding results. All 32 decoded whole frames in each selection had different hashes, so there is no exact duplicate-frame count to report. Container frame rate and decoded uniqueness do not establish game render rate or physical display cadence.

## Cadence limitation

Both recordings used Chrome 159.0.8154.6 with ANGLE/Vulkan SwiftShader at 640×360. Recording overhead is included. The runtime counters measure production render invocations and render-entry intervals; they do not count GPU/compositor completions.

| Measured interval | Mills valve | Heart |
|---|---:|---:|
| Wall time | 20.015595 s | 20.015750 s |
| Simulation advancement | 10.966600 s | 8.683280 s |
| Render invocations | 238 | 189 |
| Render-entry median | 82.085 ms | 103.220 ms |
| Render-entry p95 | 140.070 ms | 194.835 ms |
| Render-entry maximum | 258.990 ms | 322.720 ms |
| Runtime errors | 0 | 0 |

The retained simulation clamp prevents a large post-stall jump. These recordings demonstrate bounded operation and reviewable animation poses on this software backend; they do not qualify responsive 30/60 FPS play, wall-time-equivalent simulation, owner GPU performance, or independent human first-play/art acceptance.

A reproducible strip uses the original video without altering time:

```sh
ffmpeg -ss 18 -i path/to/original.webm \
  -vf 'crop=140:160:260:0,scale=210:240:flags=neighbor,tile=8x4' \
  -frames:v 1 heart-consecutive-18s.png
```

For the second Heart strip, use offset 24. Mills uses crop `220:150:310:25` at offset 18 and `180:145:360:0` at offset 24. Crops and nearest-neighbor enlargement only aid inspection; they are not newly rendered game content. The raw videos remain in their authenticated artifacts.
