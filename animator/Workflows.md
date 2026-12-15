# Animator | Two ways to build a character

[Try the planner](planner.html) · [Deformation lab](index.html) · [Mesh and skinning research](Research.md)

The planner is an interactive design prototype. Its JSON describes intent and review steps. Everything below about artwork analysis, rig generation, motion synthesis and runtime export is a proposed implementation.

## First screen

**What are you creating?** Offer Humanoid and Non-humanoid with example silhouettes. Under each, show a short movement example. Let people choose by the movement they expect. A fox in a waistcoat that stands, gestures and walks upright follows the humanoid route. A realistic fox follows the four-legged route. A raptor and a person both have two feet but need different controls.

After selection, accept layers, a flat image or an existing rig. Ask for the view and the hardest required movement. Offer a suggested body plan with clickable landmarks and allow changes. Treat missing, hidden and uncertain parts separately. A tucked wing may need a second drawing. Never silently duplicate a visible limb as proof of a hidden one.

## A · Humanoid workflow

**Research basis.** [Meta’s drawing animation work](https://ai.meta.com/blog/using-ai-to-bring-childrens-drawings-to-life/) shows how predicted joint locations can drive a skeleton for diverse drawings. [Unity’s humanoid mapping](https://docs.unity3d.com/es/current/Manual/ConfiguringtheAvatar.html) is a useful 3D precedent for mapping named roles to a common character template. Here we propose a 2D implementation with explicit depth and painted overlap.

1. **Fit.** Place pelvis, chest, head, shoulders, elbows, wrists, hips, knees and ankles. Add heel and toe markers for walking. Ask the artist to resolve overlapping left and right limbs. Mirror only when the view supports symmetry. Permit missing limbs.
2. **Separate.** Pull each limb away from the body. Restore covered cloth and rounded joint ends. Preserve the original visible drawing as a comparison layer.
3. **Bind.** Generate a pelvis and spine hierarchy, paired limb chains and independent hand and foot targets. Keep hard accessories rigid. Give cloth blended weights only near bends. Set bend directions before posing.
4. **Transfer.** Store reusable actions by anatomical role and normalized reach. Scale step length to the new legs, then solve contacts. Preserve hand intent when proportions change. Offer direct bone rotation for free gestures and target control for planted hands.
5. **Approve.** Test crouch, reach across the chest and one complete stride. Review shoulder gaps, elbow pinching, knee flips and foot drift. Then animate a short idle with intentional asymmetry.

**First useful control:** drag the pelvis down while the feet stay still. If a knee reverses or a boot slides, repair the fit before authoring clips.

## B · Non-humanoid workflow

**Research basis.** [Rigify limb types](https://docs.blender.org/manual/en/latest/addons/rigging/rigify/rig_types/limbs.html) provide a precedent for separate front and rear paw modules. [Spine’s Raptor](https://vi.esotericsoftware.com/spine-examples-raptor?lang=en) shows creature-specific controls and contacts between characters. [Spine’s vine demo](https://esotericsoftware.com/spine-demos) demonstrates a mesh following a path. These are design references for distinct control strategies.

1. **Mark masses.** Ask the artist to click the part that leads motion, then other masses that move independently. A fox gets chest and pelvis. A slime gets a base and crown. A snake gets a centerline.
2. **Mark contacts.** Click paws, wheels, a planted base or none. Number repeated limbs along each side. Specify which points may slide, roll, plant or release.
3. **Describe connections.** Draw a line for a hinge chain, trace a curve for a flexible part, outline a deformable mass or mark a rigid pivot. Attach extras to named body points. Give every overlapping part a depth order.
4. **Generate controls and test.** Build from the following recipes. Allow more than one recipe per character. Keep far limbs editable even when they start from a mirrored proposal.
5. **Author motion by behavior.** Pick a gait, curve, lift cycle or compression pattern. Let the user adjust phase, amplitude and timing while watching contacts. Save the edits with the character.

| Starting body | Controls to generate | First motion and failure test |
|---|---|---|
| Four-legged | Chest, pelvis, flexible back, four paw targets, independent front and rear bends | Alternate diagonal pairs for a trot. Check paw drift and shoulder travel. Use staggered individual contacts for a walk. |
| Two-legged creature | Body balance point, independent head, toe pivots, optional counterbalancing tail | Lean and hop. Check that mass shifts over support before lift. |
| Many-legged | Repeated leg chains, individual targets, editable groups and per-leg phase | Lift one group at a time. Check crossings and support. Avoid assuming one gait fits every species. |
| Flexible | Centerline sampled by arc length, width profile, transverse mesh strips | Send a bend along the body. Check spacing, inside folds and self-crossing order. |
| Flying or floating | Lift control, optional wing hinges, fold controls, membrane or feather layers | Compare power stroke and recovery. Swap artwork where the underside becomes visible. |
| Soft | Ground anchor, crown, side handles, protected facial region | Squash on landing. Start with reciprocal width and height scales to preserve 2D area, then adjust visually. |
| Custom | User-defined rigid pivots, limits, flexible connectors and parent sockets | Sweep each joint independently before combining motion. |

For a concrete comparison of quadruped contact schedules see [CMU’s gait table](https://publications.ri.cmu.edu/storage/publications/2024/08/Jennifer_Yang_MSR_Thesis.pdf#page=25). It concerns robotics. Use animal footage to tune species-specific timing.

## Hybrid example · A dragon taking off

Choose four-legged and add wings and a tail. In the future editor, mount wings on the chest and tail on the pelvis. Start with all paws planted. Lower the chest, open the wings, lift the front paws, push off with the rear paws, then switch to airborne body control. Blend each released paw from its last solved pose so it cannot pop. Let the tail follow. Reverse the support changes deliberately for landing. Scrub the transition with contact markers visible, then hide all controls and watch the silhouette.

A mermaid could combine a humanoid upper body with zero legs and a flexible lower chain. A chest mimic could combine a rigid lid hinge, soft tongue and two planted feet. The current planner uses custom supports for unusual counts. A future editor should allow attaching any module to any named socket.

## Shared implementation

Keep two guided setup flows and one evaluation engine. Preserve the brief as input. Store actual rig data separately.

| Record | Required data |
|---|---|
| Artwork | Source reference, crop offsets, alpha, restored paint, layer order and view |
| Module | Stable ID, type, parent socket, local rest transform, landmarks, limits, contact roles |
| Geometry | Rest vertices, triangles, UVs, normalized weights and optional corrective shapes |
| Clip | Duration, control curves, contact windows, draw order, attachment changes and events |
| Review | Test pose, expected contacts, warnings, accepted exceptions and approved image |

Evaluate controls in dependency order. Sample motion, move root and body, solve contact chains, apply secondary motion, skin the mesh, apply correctives in their declared coordinate space and draw in slot order. Reject cycles. Rebuilding one module should retain unrelated keys by stable ID and flag invalid references. Keep user edits locked when rerunning suggestions.

**Example scheduling logic.** For each leg compute phase = (time / period + offset) modulo 1. In stance hold its stored world contact. During swing interpolate to the next plant with a raised arc. For a first trot use equal offsets on opposite diagonal paws and a half-cycle difference between pairs. Expose stance fraction separately from phase. For a snake replace the contact scheduler with a moving curve and resample the chain by distance. For slime use a compression envelope and grounded base. Only offer actions whose required controls exist.

## Preview and build sequence

Offer three views of the same pose — clean artwork, skeleton with targets, and mesh with warnings. Provide pose scrubbing, slow playback, an original-art overlay and clickable failures. Every workflow ends in the same review. Check setup fidelity, extreme poses, combined motion, loop seam and exported runtime playback. The [elbow experiment](index.html) demonstrates why shape, pivot position and triangle compression need separate checks.

1. Build a manually fitted humanoid and fox in side view. Reuse the renderer and contact solver. Acceptance requires editable joints, stable plants, no unintended mesh flips and a clean loop for each.
2. Add a snake and slime. These test curves and soft deformation without assuming legs. Add wing modules and a dragon transition after those pass.
3. Automate landmark and layer suggestions against saved manual examples. Measure correction time and failure rate by body family. Give artists direct repair controls.
4. Validate the chosen Spine version with a matching runtime. Bake unsupported procedural behavior for fixed clips and compare sampled frames. Keep Art Universe integration separate.
