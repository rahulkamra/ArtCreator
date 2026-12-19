---
name: rig-poses
description: Prepare ArtCreator character parts and static rig poses for owner review before motion generation. Use for new rigs, part repairs and motion-reference fitting. Excludes unrelated illustration and video requests.
---

# Prepare artwork and poses

1. Read the approved character, its style and the requested pose studies. Preserve camera direction, silhouette, proportions, palette, edge weight and lighting. A motion reference supplies mechanics only.
2. Plan occlusion before generation. Give each slot a unique back-to-front depth independent of parent-first bone order. Place rear gear and legs under overlapping clothing, then torso, foreground gear and gripping hands as visible. Split wrapping equipment into rear and front slots when needed.
3. Use the ArtCreator subscription redraw workflow with generation history. Draw complete isolated raster pieces including hidden surfaces and joint overlap. Never segment the source, patch a source cutout, partition by nearest bone or substitute procedural shapes. Separate only newly generated cells. Inspect cell gutters for neighboring fragments, missing tips, duplicate parts and stray outlines. Regenerate any defective part.
4. Assemble one editable rig. Inspect each layer solo and in the stack. Compare against the original at gameplay size. Share equipment across poses. Bind a flexible bow to a fixed grip with weighted limbs. Verify no folding or detached hands at full draw.
5. Use the actual bones, mesh, separate layers and visibility to set static poses for each requested action. Check grip, gaze, feet, weapon clearance and silhouette. Show the owner the rig poses before any interpolation or motion generation. A concept image, setup completion or motion selection is never approval.
6. Stop for explicit owner review. Only after approval use the saved transforms as motion anchors. Recheck approvals after edits. Never submit a video without separate approval for that specific request. Keep private artwork and job data out of Git.
