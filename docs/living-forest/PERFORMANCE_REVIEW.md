# Rendering and PERF-005 review

## Accepted rendering policy retained

The production StaticPainter uses the accepted `canvas2d-row-sync-v1` policy from PERF-004. This contribution makes no change to row synchronization, terrain recomposition, partial/full uploads, water refresh authority, or the frozen reference comparison. It does not revive the rejected read outside the canvas shortcut.

Ordinary inhabitant motion, restoration interpolation, tool actions, lantern lift, wheel rotation, and resident exchanges submit bounded live sprites. They do not invalidate room baking. New machine textures occupy verified unused cells in the existing 4096×4096 allocation, so runtime atlas dimensions and number of atlas textures are unchanged.

The source rebuild tools were updated only to honor the selected new atlas filenames and the declared new material classification. These are offline authoring paths.

## Bounded workload evidence

Fresh native presentation tests execute 20,000 simulation frames, enforce at most 24 retained machine phase records, exercise adversarial oversized descriptor arrays, and verify independent HD and cosmetic caps. These demonstrate bounded module data and finite output. They do not measure a full-game browser memory plateau or physical GPU frame-time tails.

The parent integration is responsible for matched original/new room measurements, room transitions, long-session browser checks, and graphics-control changes against the final source identity.

## Full-refresh investigation boundary

Before a hosted environment restart, a diagnostic experiment counted repeated semantic palette lookups during the existing editor-water, editor-path, and full-refresh controls. The proposed cache would have been scoped to one synchronous painter build, keeping Canvas primitives, row reads, draw order, material maps, and the full reference comparison unchanged.

Only six original-lookup small-edit samples completed. At native 1278×718 in Chromium 133 with ANGLE Vulkan SwiftShader, the observed median event times were 425.2 ms for water edits and 382.4 ms for path edits; the three material textures and unchanged exterior passed comparison. The first full-refresh reference caused the page target to crash. A resource-pressure cause was plausible but not established.

The temporary host disk and diagnostic journal were then lost. These observations are recorded as an incomplete historical investigation, not retained qualification evidence for the recovered source. The candidate lookup variant was not measured, no optimization was accepted, and no speedup is claimed. Issue #41 remains open for complete independent full-refresh work.

Physical 1920×1080 Windows / Firefox / TITAN RTX qualification remains separate from any hosted software-rendered observation.

