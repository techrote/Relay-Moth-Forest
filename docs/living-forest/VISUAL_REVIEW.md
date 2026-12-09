# Specialist presentation review — final campaign captures

Reviewed source: `b841b5fe2a03424800cb1b4ed566431961ccd879`.
Evidence: GitHub Actions run `48140685365`, campaign artifact `16205481568`.
Browser: Chromium `159.0.8154.6`, actual WebGL2 through ANGLE Vulkan SwiftShader.
Reviewer: Specialist C, graphics/material/presentation owner.

## Evidence boundary

The campaign report records a complete seventeen-room traversal, 30,797 production update steps, all required and optional story objects, the ending, save reopening and revisits. It reports no browser/game errors. Input handlers and production movement/collision/progression ran in a genuine browser; the traversal harness controlled animation scheduling. These screenshots establish rendered appearance and progression states. They do not measure normal requestAnimationFrame performance or qualify the owner's Windows/Firefox/TITAN RTX hardware.

The presentation module's recorded source hash matches the reviewed local file. The first iteration's temporary files and earlier incomplete captures are not part of this review. The editor job failed before browser startup because of its executable-path default; that separate harness failure does not invalidate the completed campaign captures.

## Visual assessment

All eight new rooms were inspected at their captured arrival and restored states, together with the seventeen-room overview, reopened Heart, revisited nursery, restored original Tin Stream, and ending dialog.

| Environment | Observed result |
|---|---|
| Lantern Nurseries | Closed lantern buds become open flowers; the irrigation clock and planting bed have legible separate silhouettes. Copper and mint read against the original dark foliage. |
| Forgotten Signal Gardens | Individual dishes and relay tower define a branching listening garden. Tiny signs and the paired cups support discovery without covering the paths. |
| Copperwater Mills | Near-bank and large mill wheels are visible beside their housings. Water channels, banks and sluice make the room's mechanical purpose readable. |
| Mycelial Observatory | The large fungal canopies, pond and two telescopes establish a distinct composition. Lilac and brass fit the existing purple trees and blue water. |
| Sleeping Automata Grove | The dormant face and awake eyes are clearly different. The awake overlay stays on the original head plate, with no visible floating facial patch. |
| Moonlit Reservoir | The broad water field, islands, sluice and small shore lanterns remain navigable and visually distinct from the mill. |
| Relay Cathedral | Tall arches, two relay boughs and the upper machine form a coherent focal structure. The light remains restrained enough to read the surrounding paths and inhabitants. |
| Heart of the Forest | The central cradle and ring, nursery and telescope recall the preceding systems. Restored vegetation persists after reopening. The final dialog and continued-exploration state are legible. |

Every kind-default machine is now visible; the earlier normalized empty-sprite defect is absent. No visible transparent rectangles, hard alpha fringes, misplaced eye overlay, doubled legacy objective body, or obviously inconsistent material transform appears in the inspected frames. Wheel/housing placement is coherent in the captured poses. The new copper silhouettes use a simpler drawn outline than the painted legacy trees, while retaining the established palette and small, friendly mechanical identity.

Original Tin Stream still shows its reconstructed bridge, coherent water boundary, intact trees and foreground vegetation. The room counter correctly displays `/17`. The expanded ending explicitly leaves exploration available afterward.

## Remaining qualification

Static state pairs cannot establish smooth motion, whole-cycle depth stability, frame-time tails, or long-session resource behavior. The 19-case native presentation regression includes complete-angle wheel/rotor ordering, transformed emitter attachment, F8 pose matching, and bounded phase caches; these are complementary checks. The separate real-RAF profile has completed successfully on the hosted software renderer; its detailed resource data and six ending motion captures are being inspected separately. That profile is not physical GPU smoothness qualification.

No visual code change is requested from this capture review. The parent and campaign specialist have separately assessed these captures; this document is the art implementer’s review, not independent owner acceptance.

## Completed 1920×1080 sequence review

The clean b841 natural-RAF profile artifact `16205939304` has now been inspected separately. All three 1920×1080 room captures and all six unaltered Heart motion frames were reviewed. The Heart ring changes angle behind its housing consistently in these sampled poses; the arch stays in place; residents wander and blink independently; companion and moth positions change. The mill wheels sit beside their housings with coherent attached pistons. Neither new nor old sprites show a visible alpha rectangle or detached material overlay in these captures.

The new broad copper faces remain flatter and simpler than the older textured trees. Their silhouette, mint accents and brass palette fit the scene, but detailed stylistic acceptance remains with the owner. No late art regeneration is requested.

The six motion captures span approximately six simulation seconds, are spaced by slow software-rendered capture work, and are excluded from all performance measurements. They support sampled pose/depth review, not a smooth-animation claim. The profile measures only about 1.15 real frames per second despite b841’s existing debug HUD showing around 20; the parent is fixing that display estimate. Full performance limits and final-source rerun requirements are documented in PERFORMANCE_REVIEW.md.
