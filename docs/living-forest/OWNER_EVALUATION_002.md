# Owner evaluation — Living Forest 002

**Experimental / Draft / HOLD.** The physical target is Windows 11, Firefox,
NVIDIA TITAN RTX and a 1920×1080 display. This is a measurement and play checklist,
not a statement that the target has been tested. No owner desktop access is
assumed. Hosted browser results and software-assisted playthroughs have separate
scope from physical performance, artistic approval and human first-play pacing.

## Start and recover existing progress

Extract the complete package into a new writable folder with a distinct name.
Keep 001, edited maps and editor backups. Close its launcher, then double-click
002's `0Play.cmd`. Keep the server window open. Check the displayed local address;
use the same browser profile and `127.0.0.1:8765` origin as your previous journey.
If the server selects another port because one is occupied, browser progress at
the old port is still separate. Check the origin before resetting anything.

Open **L** to revisit Morning Garden. Its original conclusion remains valid;
the east continuation leads to Lantern Nurseries. Already completed tasks stay
complete. An in-progress continuation should retain restoration, discoveries,
recruitments and moth IDs. A completed Heart should open to peaceful exploration.
The [save and map guide](SAVE_AND_CUSTOM_MAPS_002.md) explains personal-map handling.

## Choose a clearly identified rendering configuration

Use the same browser, display size, window/full-screen mode and room state for
each comparison. Let the first entry finish before recording a steady walk;
record a separate run that includes loading if entry latency is the question.
Leave browser zoom at a consistent value. The saved timing file records actual
requested/native framebuffer dimensions, settings and the reported GL backend.

| Configuration | Scene resolution | Effect quality | What changes |
| --- | --- | --- | --- |
| Full reference | 100% | Full reference | Native scene/light targets and original bloom target scale |
| Balanced native | 100% | Balanced effects | Full scene detail; reduced light and bloom target resolution |
| Balanced reduced | 67% or 75% | Balanced effects | Reduced scene and effect pixel work; judge edge/fine-detail changes |
| Gentle reduced | 50% | Gentle effects | Stronger reduction in scene/light work for a distinct quality tradeoff |

The controls are independent; these rows are reproducible starting points,
not a replacement for the other G-panel settings. SurfaceFX, FoliageFX, lighting,
LUT, sprite materials, bloom and Living Forest detail/atmosphere remain available.
Record changes explicitly. Turning cosmetics off must leave important objects,
routes and interaction clues legible. RESET DEFAULTS returns the reference.

For a comparison at unchanged image quality, toggle **Compare original rendering**
in G while keeping scene resolution and effect quality fixed. The original light
loop, full-screen water and guide/objective draws, and uncached floor builder remain available;
the default uses
guarded work reductions. Run the same route in both orders and retain both
JSON reports. This control is independent of the lower-resolution quality choices.

Responsive 60 FPS at a useful setting, and smooth 30 FPS or better at a demanding
setting, remain objectives. They are not inferred from software-renderer tests.

## Record useful local evidence without editing code

Press **G**, find **LOCAL TIMING**, and choose **START RECORDING**. Close the panel
and play normally for one to three minutes. Include walking, a calm low-speed
controller movement, a pulse/selector, a room entry and a revisit. Reopen G and
choose **STOP + SAVE JSON**. The browser downloads a local report; no upload or
external service is involved. **F9** shows/hides a compact recent timing HUD.

The report deliberately separates three quantities:

- Accepted production `requestAnimationFrame` intervals describe application
  frame cadence. They are not a direct measurement of display scanout or GPU
  completion. Hidden intervals and the first interval after visibility/start
  are excluded from interval statistics.
- CPU update and render-submission scopes describe JavaScript work. They do not
  include an invented GPU-completion measurement. A short submission can coexist
  with a slow frame interval.
- Applied simulation seconds show how far the game actually advanced. Paused,
  modal and interrupted frames do not count as ordinary simulation. The existing
  0.05-second clamp remains; wall time and simulation time may diverge under load.

The report also records synchronous static-refresh calls during room changes,
resolution changes and editor work. Each event includes its outcome, upload/work
counts and bounded floor-cache ownership. The duration includes that call's
uploads, validation and cleanup; it excludes other input-handler work and does
not measure GPU completion. Use the surrounding natural frame interval when
judging the whole visible pause. The original-rendering checkbox provides an
uncached comparison without changing image quality.

The record retains up to 18,000 frames and 192 events; a longer capture reports
dropped-oldest samples explicitly. Percentiles describe the retained sample
window, while total frame/simulation/wall counters remain separate. The HUD uses
a bounded recent window. The observer does not change quality, progress or room
authority, and it inserts no synchronous GPU finish calls.

Record two passes per setting in alternating order when comparing profiles.
Include both medians and tails; a good average can hide occasional stalls.
Keep a note of the room, entry/restored state, elapsed wall time, perceived
input delay and whether a controller was connected. F10 retains the existing
runtime diagnostics export for a fault report.

## Play and authoring checks

| Area | What to try | What to observe |
| --- | --- | --- |
| Original route | Fresh original journey, Garden ending, revisits | Familiar map/objective identity, collision and ending remain intact |
| Nursery and Signal Gardens | Inspect routes, try a harmless wrong choice, cancel/reopen, confirm by keyboard/controller/mouse | World cue matches selection; result is readable; cancellation is safe |
| Observatory and Automata Grove | Approach, wait, leave early and return | Observation language matches actual trigger; movement and interruption stay clear |
| Mills, Cathedral and Heart | Complete the two prerequisites in either order | Equal choices remain valid; no exact flock count or companion proximity is required |
| Optional discoveries | Complete none, then explore a separate all-discovery route | The ending needs no secrets; optional reactions reward observation without blocking progress |
| Heart | Complete, interrupt the presentation, revisit | Authoritative completion is immediate; pacing is calm; postgame settles and travel remains available |
| Inhabitants | Watch approach/work/rest and an exchange near a blocked path | Roles and tools read clearly; no oscillating actor blocks the player or progression |
| Motion | Slow controller movement, plants, wheel/sluice, lanterns and moth travel | Stable rooted depth, continuous phases, sensible occlusion and restrained effects |
| F2/F8 | Place/select/copy/undo a test object, save/reopen, export | IDs and relationships stay coherent; backups appear; persistent geometry exports without transient actors |

Inspect both 640×360 logical composition and normal 1920×1080 presentation.
Judge at ordinary play speed: clarity of paths and focal points, whether a panel
hides the object it explains, anticipation and recovery of machine gestures,
how much explanation is needed, and whether the ending feels earned. A beautiful
still or a large passing test count is insufficient for these judgments.

Keep physical observations with their exact `EVALUATION.json` source/tree and
timing JSON. Report confusing cues and a reproducible route, not only a screenshot.
Leave the Draft/HOLD disposition in place until the owner makes the acceptance
decision separately.
