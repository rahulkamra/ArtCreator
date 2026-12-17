# Animator Studio

Open [studio.html](studio.html) in Chrome or Edge. Keep the JS files beside the HTML. The studio works locally without a server, sign-in or AI provider. Use Save project before switching rigs, importing a new image or closing the tab. There is no autosave.

## ImageGen artwork and GPT-6.3 Astra

Use Node.js 22 or newer and the Codex CLI signed in with ChatGPT. On Windows double-click Animator.cmd. It opens the existing local editor or starts the service and opens its browser page. Leave the console running. On other systems run node ai-server.mjs and visit http://127.0.0.1:4317/.

The hosted page and local HTML files have separate browser storage. Use Download project and Open project to transfer edits. AI features use local Codex CLI with your ChatGPT sign-in, subject to Codex usage limits. The bridge requests only gpt-6.3-astra, disables shell tools, enables ImageGen for artwork requests, and checks the model in the CLI startup header. Missing or unexpected model information causes the request to fail. No API key is required.

- **Reference → Split & fill · ImageGen** generates a color mask from the reference. Original pixels are assigned by mask color. Astra names and orders the layers. ImageGen reconstructs hidden portions on a sheet of cutouts. The editor keeps additions behind opaque foreground artwork and opens a separate project with one gallery. No per-layer approval is required. Artwork generation requires signed-in Codex with image generation available.
- **Animation → Generate with GPT-6.3 Astra** sends the character image, skeleton and instructions. Choose duration and loop mode. Minimize the progress panel to keep editing. Open Review ready to see the verdict. A second Astra request compares up to 48 numbered preview frames with the original brief. Scrub playback, jump to a flagged frame or generate a revision. Only a passing draft offers Approve and add clip. Pending drafts disappear on reload. Save after approval. Review current animation checks an existing clip without replacing it. A single bone can only move the whole image. Fit the rig before requesting independent motion.
- Opening the local HTML offline does not call a substitute model. Earlier sample clips are not Astra outputs. API tests in ai-test.mjs use simulated responses only.

## Try it in one minute

1. Choose Ember in Characters. Pick Tail tip, change rotation, then raise Joint softness. Toggle Mesh to inspect the blend. Reset rotations for the original pose.
2. Confirm the rig. Open Animations and choose Trot. Toggle Bones or drag the timeline to inspect ground contact. Choose Motion to adjust duration and strength.
3. Return to Characters for the courier, snake or tomato. New character starts with an upload. Save stores changes in the current browser. Download project creates a backup. Returning to Characters also saves. Custom starts in setup mode. Tomato includes the Attack clip. Open Animation to replay the cast or inspect impact at 40%. The Spine export includes the spell effect as an attachment sequence.
4. Download Spine 4.3 packages visible layers and all current motions in a ZIP. Extract it and keep the images folder beside character.json and character.atlas. The project JSON and Spine JSON serve different purposes. Only the project file can reopen in Animator.

## Bring your own character
Choose New character, paste or upload your reference and leave ImageGen selected. On Reference choose Split & fill. Solid background removal uses edge-connected color matching. Use a transparent image for complex backgrounds. The editor fits artwork to 720 × 560. The automatic path handles 2–25 visible layers. Manual templates retain the older nearest-bone method.
Choose the closest template, then open Reference and import a PNG with transparency. JPEG and WebP also load. An opaque background moves with the character. The artwork is fitted into 720 × 560. Drag gold handles onto the character and run Split by fitted bones. The automatic split assigns each pixel to its nearest bone segment. A close match to the template helps.
Split shows visible artwork. Fill shows completed layers. In assembled view, click any thumbnail to hide or restore that part. Solo isolates a layer. Before shows the cutouts, After includes the fill and Highlight fill marks overlapping pixels in mint. Show assembled character resets the preview. Inspect fine edges and overlapping parts because generated colors and alignment can vary. Continue to Spine opens the next stage. Generate rig fits a new skeleton only when pressed. Save before changing tabs. Characters → Trash allows restore or permanent deletion. Empty Trash permanently deletes the displayed batch after confirmation.
Use Split to assign pixels by brushing the original into the selected layer. Toggle Masks, Solo and visibility to check boundaries. In Fill, extend nearby edge colors around the joint or Shift-click a color and brush behind the visible surface. Erase pixels removes any paint under the brush. Reset selected layer restores the pre-brush artwork. Clear entire layer empties that layer. Ctrl+Z undoes and Ctrl+Y or Ctrl+Shift+Z redoes edits. History retains up to 16 actions in this editing session and resets on opening a character or rebuilding the split. For elaborate hidden areas, replace a layer with a full-canvas transparent PNG drawn externally. The Layers tab also changes draw order. Imported details can require significant cleanup.

Spine uses adaptive contour meshes by default. The tomato eyes and props are rigid. Joint softness blends toward the parent near the pivot. Add child bone creates an empty attachment. Assign pixels in Split, adjust the pivot and set a rotation. Extra bones inherit their parent motion. Presets are specific to the original template. The walk and trot use a two-segment leg solve with alternating support. Extreme poses and altered proportions may exceed reach.

The built-in examples are authored clips. Manual timeline edits and playback work offline. Generation includes visual review. Fill, generation and review send the relevant artwork and instructions to OpenAI. Tomato burst clips use procedural fragments from the rupture frame onward. Spine export bakes these frames into atlas attachments.

## Inspect a mesh

Open Spine, select the layer, then click Mesh and Solo. Gold marks the outer contour and green marks interior edges. Increase edge padding to include more transparent margin. Use Low, Medium or High density to change the sampling distance. Meshes follow the outer silhouette. Transparent holes remain textured gaps inside the mesh. Disconnected islands can share a convex hull.

In the rest pose, add or remove interior vertices or click a shared diagonal to flip it. Adding or removing a vertex regenerates the triangulation. Weight painting assigns the parent influence at nearby vertices. Use the rotation slider to stress the joint and check for pink triangles. Reset rotations before painting. Auto mesh clears manual topology and painted weights. Editing the source artwork also rebuilds affected meshes. Save the project to preserve edits.

The old square grid and rigid geometry remain available per layer. The rigid option exports a Spine region. Mesh export includes the same vertices, triangles and parent influences used by the preview. Native editor import remains unverified. Mesh generation uses d3-contour, simplify-js and cdt2d bundled in geometry.js. See geometry-LICENSE.txt.

## Reference and validation

The [Geminum tutorial](https://www.youtube.com/watch?v=iVIVhUn6KWs) informed the shared stage tabs, left layer menu, dark preview, right revision controls and clip log. See [creature masks](https://www.youtube.com/watch?v=iVIVhUn6KWs&t=301s), [skeleton review](https://www.youtube.com/watch?v=iVIVhUn6KWs&t=430s), [humanoid split](https://www.youtube.com/watch?v=iVIVhUn6KWs&t=605s) and [motion revisions](https://www.youtube.com/watch?v=iVIVhUn6KWs&t=1354s). The studio combines character prep and animation on one page. The advanced dark editor shown around 12:32 is outside this implementation.

The examples folder contains sample Spine exports with one softened part each. For development tests, install the package.json dependencies with npm install and run node verify.mjs with Chrome installed from the project directory. This regenerates the examples and preview screenshot. The test reads the atlas and JSON with spine-core, compares sampled joint origins and exercises project import and save. It does not compare rendered textures or verify native editor import. ZIP compression uses fflate under the accompanying license.

[Original planning study](planner.html) · [Elbow lab](index.html) · [Rigging research](Research.md) · [Workflow design](Workflows.md)

The earlier research notes predate the working studio and later video review.


## Pose and animation editor

In Spine, choose a bone in the hierarchy under the canvas. Test motion moves it temporarily, including descendants, and restores its pose. Drag the tip to rotate or the base to move. Reset test pose clears trial changes. Fit joints changes the bind locations and Setup rotation changes the exported setup. Test pose offsets are never exported.

Animation opens paused with bones shown. Click a row or diamond in the dopesheet, then drag the bone. Pose changes set a key automatically. Each diamond stores translation and rotation together for one bone. Drag it horizontally to change timing. Occupied frames are protected. The orange playhead follows the frame under the pointer. Onion skin shows four frames on either side when paused. Empty bone rows can still move by inheriting a parent transform.

Space toggles playback. Left and right step through frames. K inserts a key and Delete removes the key on the selected row at the current frame. Ctrl+Z undoes and Ctrl+Y redoes. The numeric fields show local offsets relative to setup. Copy pose and Paste pose transfer those offsets between frames. Linear, Ease and Flow set interpolation per bone. The duration control retimes the clip. + Clip creates an empty animation. Set keys on at least two frames to get movement.

Tomato uses its authored key times. Procedural locomotion clips are sampled into editable keys when first opened or exported. Exports bake the resulting motion. The tomato light burst stays timed to the original Attack clip, independent of manual bone retiming. The editor does not include a graph editor or independent X and Y key rows.

Reference material includes the [Spine first steps](https://esotericsoftware.com/spine-first-steps) and [Spine dopesheet guide](https://us.esotericsoftware.com/spine-dopesheet).



## Part creator draw order

Infer depth from visible overlap before splitting. A standing boot normally extends behind the coat hem. Keep the boot outline and toes on the boot layer. A raised foot in front of the coat can change that order. Split wrapping objects into rear and front surfaces. Keep draw order independent of bone parenting and atlas cell numbers.

Inspect the assembled pose, then hide each covering layer. Check that hidden edges extend under their actual cover without copying colors from neighboring objects. During manual Fill the current layer stack controls visibility.
