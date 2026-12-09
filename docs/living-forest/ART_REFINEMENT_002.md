# Living Forest 002 focused art refinement

This document records an isolated second art pass. The first 002 art/presentation checkpoint remains recoverable at e22b651b0ffc19e272f1525e99344cf5eeaa687c; its repaired visual harness and material comparison tool are at ce25eba2e8b981c1cf34229350285c3bf1b2c9ad. The generated candidate f557f0f655753ed6c4ae69cadd5c5904af3e7fee passed the isolated generated-material, native and paired-scene checks in run 48192001269. Specialist B recommends its adoption; parent integrated qualification and physical/human acceptance remain separate.

## Finding from actual game output

The aa11cffcfe0b4a2e684584a97c408803050dd959 campaign atlas and Heart conclusion frames, together with the native 1920x1080 Heart capture from 7646c1c0b45fb226aedc430fe783db20e69a416d, exposed two remaining problems. The arch and cradle uprights still had broad uniform faces beside the original richly painted trees. The large decorative arch sat directly below the cradle/rotor, producing a tall stacked monument where the story describes a small, cared-for heart. These findings come from actual game captures. The 002 source-sheet improvements alone did not settle scene composition.

The stage-zero ending also showed a large white completion starburst over the cradle. Gameplay owns the separate continuation-only celebration correction; this asset candidate does not change the original Dawn ending or the shader effect library.

## Focused artwork

Only forest_relay_arch, forest_heart_cradle and forest_heart_rotor receive this second source change. All 34 region IDs and source/atlas allocations remain stable. The other31 first-pass source sprite byte arrays compare exactly. Every original544 region and protected legacy texel is still guarded by the independent material regression.

The generator paints a rounded cross-section along each actual structural centerline. The member's source-space mask owns the new colour; no filter touches the surrounding atlas. Copper has small broad pigment variations, brushed grain and subdued green patina. Arch joints have fitted collars and small fasteners. The cradle has closer, slightly asymmetric arms, a worked bowl rim and tiny care objects. The rotor has rounded relief, segmented wear and inset coloured studs. The existing source height/material derivation remains unchanged, and forest_asset_version remains 1. These three regions use forest_art_revision3; the other31 retain revision 2.

All resources are regenerated together from the editable colour sheet through the established derivation. Atlas size, runtime texture ownership, blend/depth policy, source-normal transform, specular semantics and light cap are unchanged. The source illustration preview is an inspection aid, not an in-game render.

## Authored Heart composition candidate

| Existing identity | First 002 placement | Candidate | Purpose |
|---|---|---|---|
| heart-cradle node | tile20,7; scale1.35 | same tile; scale1.10 | Bring the heart closer to the inhabitants' scale while retaining the actual interaction anchor. |
| lf-forest_heart-decor-13, relay arch | x328,y223; scale1.3 | x394,y210; scale0.72 | Clear the central approach and make the arch a smaller off-axis remnant. |
| lf-forest_heart-decor-03, seed lantern | x296,y191; scale0.8 | x216,y176; scale0.62 | Bring a small care object toward the breath/seedbed work area. |
| lf-forest_heart-decor-08, copper reed | x152,y127; scale0.7 | x168,y144; scale0.58 | Gather the water-side detail near its shore instead of repeating the opposing bank. |

No objects, objectives, persistent IDs, node tiles, node links, wall cells, water cells, paths, pickups, residents or habitat counts change. The original nine room payloads and the seven other expansion room payloads remain equal. These are ordinary F2-authored node/decor fields. Customized owner maps must be preserved; the candidate canonical map is reference content, not authorization to overwrite local map edits. A custom map can retain its existing placements and still use the new art and runtime.

## Executed source, native and browser checks

The source-only preview regenerated all 34 first-pass sprites and matched their recorded hashes before comparing the new drawing. Exactly the three intended source sprites changed. This is not a substitute for the full generated-atlas material gate.

The native review tool invokes the production Room constructor, findPathClear, movePlayer and walkablePixel. All five Heart objective positions remained reachable from the southern approach;1,760 movement steps passed collision checks and ended within the existing18 px interaction radius. Every machine's conservative selection bounds stayed inside640x304. This is a targeted authoring/solver check, not a production-control campaign playthrough.

The dedicated hosted workflow regenerates all material outputs, runs the544-region/legacy-texel and34-region exact derivation gate, binds the generated files to a commit, produces source/material contact sheets, and captures before/after Heart and Cathedral at640x360 and1920x1080. Its20-second Heart recording uses natural RAF and reports wall time, simulation time, frame errors and frame intervals. The actual artifacts have now been inspected: the 640/1080 Heart views show a clearer center approach, and the smaller off-axis arch stops competing with the cradle. Cathedral retains its layout and gains rounded structural relief. Sixteen sampled poses from the genuine recording retained rotor/housing order. This supports adoption of the art/layout, while the measured software-rendered cadence remains below real-time simulation.

The first-pass layout and images remain evidence even if the smaller composition is preferred. No physical owner GPU performance or independent human artistic acceptance is asserted.

## Source-bound inspection receipt

The clean generated source is f557f0f655753ed6c4ae69cadd5c5904af3e7fee, tree ec0458525d343afc0b99ef4012483cec6b4df2e7. [Run 48192001269](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48192001269) passed all listed stages. [Artifact 16232445904](https://github.com/techrote/Relay-Moth-Forest/actions/runs/48192001269/artifacts/16232445904) was downloaded independently and verified at 24,957,002 bytes, SHA256 `6f14ea5bc626fbda744b62fca41c2032c00cfd266b130239a78bdbdc2c5a7141`. It contains 24 entries: 16 actual stills, three material contact sheets, their source report, native authority/route receipt, two browser reports and genuine natural-RAF video.

The recording reached 189 render invocations over 20.016 wall seconds and 8.683 simulation seconds. Its median render-entry interval was 103.220 ms, p95 194.835 ms and maximum 322.720 ms on Chrome 159 SwiftShader, with zero runtime errors. Render invocation/cadence counters are not GPU/compositor completion counters. No physical displayed FPS or human artistic approval is inferred.

Parent integration must combine these Heart field changes with the gameplay specialist's separate Reservoir gauge relocation, retaining the newer gameplay/performance/valve code. The original nine room payloads remain protected. For customized maps, apply only desired decoration/scale changes through F2 and keep existing IDs; the art itself works with the predecessor placements.
