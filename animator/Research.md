# Animator | Building a 2D rig that holds up in motion

[Open the elbow experiment](index.html) · [Preview still](sample.png)

## Decision

Use an editable layered puppet with a mixture of rigid pieces and weighted meshes. Choose the cheapest representation that survives the intended poses. Make the artist approve two things early — the reconstructed artwork with the limbs pulled apart, then the worst poses with the bones hidden. A nice idle can conceal both missing artwork and bad weights.

This is a research and implementation plan. The working prototype covers a single procedural sleeve. The remaining stages are proposed. The [Geminum video](https://www.youtube.com/watch?v=iVIVhUn6KWs) supplied the sequence via its public description and chapters. Footage and captions were unavailable. The algorithms below are independent recommendations.

| Video marker | Proposed Animator checkpoint | What the artist can change |
|---|---|---|
| [02:55](https://www.youtube.com/watch?v=iVIVhUn6KWs&t=175s) creature, [08:25](https://www.youtube.com/watch?v=iVIVhUn6KWs&t=505s) humanoid | Select skeleton family and view | Add chains, choose bend direction and identify contacts |
| [05:47](https://www.youtube.com/watch?v=iVIVhUn6KWs&t=347s) hidden areas, [18:27](https://www.youtube.com/watch?v=iVIVhUn6KWs&t=1107s) layers | Pull apart and reassemble | Repair hidden paint, choose front/back order |
| [06:55](https://www.youtube.com/watch?v=iVIVhUn6KWs&t=415s) bind and test | Sweep each joint and test combined poses | Move pivots, reshape triangles, paint weights |
| [15:23](https://www.youtube.com/watch?v=iVIVhUn6KWs&t=923s) custom pose | Record a pose independently of bind state | Preserve proportions and contact targets |
| [13:26](https://www.youtube.com/watch?v=iVIVhUn6KWs&t=806s) walk, [21:32](https://www.youtube.com/watch?v=iVIVhUn6KWs&t=1292s) idle | Scrub, loop and edit timing | Adjust contacts, arcs and follow-through |
| [24:21](https://www.youtube.com/watch?v=iVIVhUn6KWs&t=1461s) export | Compare exported playback with approved preview | Fix discrepancies before delivery |

## 1 · Design for the hardest shot

Before cutting the art, sketch neutral, full reach, deep bend, crossed arms, foot passing the other leg and the most extreme head turn. Mark what comes into view. A profile shoe cannot expose its sole by rotating in the image plane. Draw a second shoe and swap it at the roll. For a change from front to profile, budget new view art. Limit the rig to its approved angles.

| Material | First choice | Escalate when |
|---|---|---|
| Eyes, insignia, hard cuffs, boots | Rigid attachment on a local bone | A perspective change needs alternate art |
| Fitted elbow or knee | Rounded overlapping ends, continuous outside contour, separate crease | Add a small weighted patch or pose-specific drawing if the inner contour doubles |
| Shirt and shoulder | Torso mesh plus independent sleeve cap | Add a helper driven by arm lift if the armpit caves in |
| Hair, tail, scarf | Tapered mesh along a short chain | Add delayed motion after checking silhouette and collisions |
| Tentacle or rubber hose | Continuous strip carried by a curve | Increase bend radius if the inside folds |

**Input preference.** Keep a layered original when available. For a flat illustration, propose semantic masks, then display them separately. Connected components cannot distinguish a hand touching a shirt. Reconstruct the covered shirt and the back edge of the hand separately. Preserve visible pixels, edge softness, stroke taper, light direction and pattern scale. Store generated fill on a separate layer. Test the union of exposed areas across the pose set. Paint enough overlap to cover that union. Avoid black outlines across hidden internal cuts.

Compare a reassembled neutral render against the original at full resolution and at intended display size. Flip between bright, dark and checker backgrounds to expose halos. Temporarily hide the near arm to inspect the torso. Record ordering per slot and key exceptions when limbs cross. Split a hand into palm and fingers if an object must pass between them.

[See-through](https://github.com/shitagaki-lab/see-through) is a research lead for anime layer decomposition. Evaluate on the actual style before adopting it. [Meta’s Animated Drawings](https://github.com/facebookresearch/AnimatedDrawings) demonstrates a different useful baseline for single figures using pose annotations, retargeting and as-rigid-as-possible deformation. A single connected surface still lacks the paint behind an occluder. Neither project was installed or benchmarked here.

## 2 · Skeleton and binding

Use a stable ground root, pelvis, spine, chest, neck and head. Parent clavicles to the chest, then upper arm, forearm and hand. Branch thighs from the pelvis, followed by shin, ankle and toe. Put world foot targets under the ground root so pelvis motion cannot drag them. Keep controls distinct from deforming bones. For creatures derive chains from support points, body masses and appendages. Test whether the creature changes weight convincingly before adding small bones.

Place pivots at the apparent centers of rotation inside the painted overlap. Use a relaxed, slightly bent rest pose near the middle of the expected range where the art allows it. Store local rest transforms, compute global bind matrices down the tree, then cache their inverses. Changing the bind pose requires recomputing those inverses. Preserve an editable copy before rebinding.

For each rest vertex p in common canvas coordinates, evaluate

    p(t) = sum over bones i of w_i × G_i(t) × inverse(G_i(bind)) × p
    w_i >= 0, sum(w_i) = 1

G is the global affine transform, including parents. At bind every product is identity. Test this before animating. A jump at frame zero usually means inconsistent spaces, a missed crop offset or stale bind data. Keep UVs attached to rest vertices. Apply axis conversion once at export and verify winding after reflection.

## 3 · Mesh generation and painting

1. Trace each part’s alpha boundary, preserving holes and narrow bridges. Keep a margin for soft alpha. Simplify against the rendered silhouette at target scale. Reject crossing contours, duplicate vertices and zero area faces.
2. Add interior samples where curvature or changes in influence are high. For a limb, start with cross sections before, through and after the joint. Align edges with creases and keep the rigid shaft sparse. For free-form pieces use constrained Delaunay triangulation with boundary segments and holes. Exclude exterior faces. [Shewchuk’s Triangle overview](https://www.cs.cmu.edu/afs/cs/project/quake/public/www/triangle.html) explains the relevant meshing options. [Spine mesh editing](https://en.esotericsoftware.com/spine-meshes) explains how edges affect deformation.
3. Restrict candidate bones per part. A nearby wrist must never pull the waist simply because the hand rests on the hip. Start shafts rigid. Across a hinge use a smooth ramp between adjacent bones. For irregular connected regions try distance along mesh edges, then compare against [bounded biharmonic weights, chapter 4](https://www.cs.toronto.edu/~jacobson/images/alec-jacobson-thesis-2013.pdf#page=74). The latter optimize a smooth weight field with handle and bound constraints. They require a good domain and meaningful handles.
4. Lock anchor regions, smooth only the transition, discard negligible influences and normalize again. Flag unbound vertices. Start with two influences at ordinary hinges, allow more where the preview shows a benefit. Check both extremes after every edit. [Spine’s weights guide](https://us.esotericsoftware.com/spine-weights) covers binding and tuning.
5. Inspect a stripe or checker texture during the sweep. Move edges before adding density. When retopologizing, transfer old weights by barycentric interpolation on the rest mesh, recheck boundaries and invalidate incompatible vertex keys.

## 4 · What the lab measures

The two 150 px bones share a 36 px thick sleeve with 240 triangles. The left side blends two rigid transforms with a smoothstep over 120 px. At equal weights the width factor is cos(bend / 2), from averaging two rotated unit vectors. Extra triangles alone cannot fix this cancellation.

The right side replaces the central 160 px with a quadratic Bézier whose control point is the elbow. Each cross section follows the unit normal. This is a custom geometric reference for a flexible limb. It is neither a built-in Spine constraint nor evidence of Spine playback.

| Bend | Linear width | Corrected width | Minimum signed area, linear / corrected | Corrected midpoint shift |
|---|---:|---:|---:|---:|
| 0° | 100% | 100% | 100% / 100% | 0 px |
| 90° | 71% | 100% | 28% / 48% | 28.3 px |
| 110° | 57% | 100% | 12% / 26% | 32.8 px |
| 125° | 46% | 100% | 3% / 4% | 35.5 px |

Chrome sweep at 1° intervals from 0° through 125°. Area is the smallest per-triangle ratio to its own rest area. No corrected triangle inverted, yet the inside nearly collapsed at 125°. A preserved width does not guarantee believable anatomy. For a fitted arm keep the elbow planted with a rounded joint cap, then shape only the outside and tuck the inner crease. For a soft tube compare with [Stretchyman’s path and weight setup](https://en.esotericsoftware.com/spine-examples-stretchyman).

**Corrective strategy.** First repair the pivot and painted overlap. Then fix topology and weights. If the same defect repeats at a given angle, add a helper or interpolate artist-approved vertex offsets at several angles. Check intermediate poses. For fixed clips bake unsupported procedural changes to supported deform keys and measure the difference after export. A baked clip cannot automatically correct new interactive poses. See [Spine keys](https://en.esotericsoftware.com/spine-keys).

## 5 · Give the motion weight

Start with silhouette thumbnails and timing. A text prompt should propose editable intent such as pace, attitude, contact intervals and amplitude. Solve those targets against the actual limb lengths. Do not generate unrelated replacement images per frame.

- **Walk.** Block contact, down, passing and up for each side. In stance keep the heel or toe fixed in world space until its release. For an in-place clip add simulated travel back before measuring drift. Transfer weight over the support leg, counter-rotate the chest and let the wrist trail. Plot wrist and ankle arcs. Check for a speed spike near full extension.
- **IK.** For segment lengths a and b clamp target distance to the reachable range between |a−b| and a+b, leaving a small margin near singularities. Solve elbow angle from cos θ = (d²−a²−b²)/(2ab). Keep the bend sign stable. Move the pelvis or release the target when reach is impossible. Blend back to FK from a matched pose. See [Spine IK](https://us.esotericsoftware.com/spine-ik-constraints) and [walk demonstrations](https://uk.esotericsoftware.com/spine-twitch.php).
- **Idle.** Try a quiet three-second breath. Anchor the feet, lift the chest slightly, let the head settle later and delay a hair tip another beat. Compare with the motion halved. Preserve intentional stillness. Match position and velocity across the repeat. Preview several cycles after warm-up for [physics constraints](https://en.esotericsoftware.com/spine-physics-constraints).
- **Personality.** Compare two takes with the same stride length. In one, hold the down pose and recover slowly. In the other, rise early and let the foot hang before contact. Select by the read at thumbnail size.

## 6 · Preview and release tests

The full editor should share its pose evaluator with the export pipeline. Include clean playback, setup overlay, mesh, weight isolation, joint targets, onion skin, frame stepping, speed controls, contact trail, layer solo, reset and undo. Link each warning to the offending frame and attachment. Save approved poses for regression tests.

| Symptom | Isolate first | Repair |
|---|---|---|
| Hole at shoulder | Solo torso and lift arm | Restore hidden paint or move cap |
| Logo stretches | Inspect weights on letters | Rigid badge or locked interior |
| Forearm appears behind body | Inspect slot order at crossing | Key order or split attachment |
| Knee snaps | Plot target distance and bend sign | Soften reach and preserve bend |
| Loop ticks | Compare last interval with first | Match tangents and remove duplicate dwell |
| Local preview works, export drifts | Compare bind, axes, constraint order and interpolation | Correct adapter, then replay identical frames |

Block invalid references, nonfinite transforms, missing textures and unexpected inverted triangles. Flag tiny areas, excessive edge stretch, self-intersection, contour gaps, foot drift and sudden velocity changes for review. As initial warning settings try less than 20% rest area or over one display pixel of planted contact drift. Calibrate per character. Intentional folds need visual review. Scrub between keys, test combined extremes and approve at game scale with all overlays off.

Keep source layers, masks, pivots, rest transforms, topology, UVs, weights, constraints, corrective poses, clips and review snapshots versioned separately from runtime files. Target Spine 4.3 provisionally to follow the video. The local skill builder targets 4.2. Use a matching exporter and runtime per [Spine versioning](https://en.esotericsoftware.com/spine-versioning). Test JSON, atlas and texture pages in the matching player, then test editor reimport separately. Compare setup, deepest bend, contacts and loop boundary against approved frames. Verify dependency and runtime licenses before distribution.

## First production experiment

Build one layered three-quarter character with a striped sleeve, rigid cuff, visible shoes and loose hair. Approve the elbow, shoulder and knee stress poses before adding the idle and walk. Compare a rigid overlap, a painted mesh and an angle-driven correction on identical poses. Keep the simplest passing solution for each part. Repeat on a creature before generalizing automatic skeleton proposals. Defer Art Universe integration until an exported character passes playback review.

[Humanoid and creature workflows](Workflows.md) · [Interactive planner](planner.html)
