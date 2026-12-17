// ArtCreator rubric. The grouped endpoints are design estimates, not a quality rating.
const families = {
  "Overall style": [
    "outline|Outlines|No outlines|Bold contours",
    "stylization|Stylization|Naturalistic|Highly stylized",
    "abstraction|Abstraction|Recognizable objects|Pure symbols",
    "geometry|Construction|Organic|Geometric",
    "dimension|Sense of volume|Flat shapes|Sculpted forms",
    "regularity|Handmade variation|Precise repetition|Visible irregularity",
    "motif|Motif repetition|Unique forms|Repeated patterns",
    "surfaceAge|Surface wear|Pristine|Weathered",
  ],
  Color: [
    "saturation|Color intensity|Muted|Vibrant",
    "contrast|Light and dark contrast|Subtle|Strong",
    "warmth|Color temperature|Cool blues|Warm oranges",
    "brightness|Overall brightness|Dark|Light",
    "hues|Palette variety|One hue|Many hues",
    "accent|Accent coverage|Small sparks of color|Large accents",
    "separation|Color boundaries|Blended|Distinct blocks",
    "neutral|Neutral areas|All colorful|Mostly gray and beige",
  ],
  Linework: [
    "inkChange|Line width variation|Even width|Thick and thin",
    "inkColor|Outline color|Black|Colored",
    "innerLine|Interior lines|Bare shapes|Dense lines",
    "lineBreak|Broken contours|Continuous|Fragmented",
    "lineFinish|Stroke texture|Smooth|Grainy",
    "taper|Stroke endings|Blunt|Tapered",
    "outerWeight|Outer vs inner line|Equal weight|Heavier outside",
    "sharpness|Corner treatment|Soft bends|Sharp corners",
  ],
  Characters: [
    "shape|Character contours|Rounded|Angular",
    "costume|Costume detail|Broad blocks|Fine ornament",
    "edges|Character edges|Soft|Crisp",
    "simplicity|Character simplicity|Many small shapes|Few clear masses",
    "headShare|Head share of height|Small share|Large share",
    "limbRatio|Limb length relative to torso|Compact|Long",
    "weight|Visual center of mass|Lower body|Upper body",
    "asymmetry|Left and right balance|Mirrored|Asymmetric",
    "spacing|Gaps in the silhouette|Closed shape|Open spaces",
    "roster|Variation across the cast|Similar silhouettes|Very different silhouettes",
  ],
  Light: [
    "shading|Shading|Flat fills|Modeled light",
    "shadowEdge|Shadow boundaries|Feathered|Hard edged",
    "shadowArea|Shadow coverage|Sparse|Extensive",
    "rim|Edge lighting|Absent|Bright rim",
    "specular|Highlights|Matte|Glossy",
    "bounce|Reflected color|Neutral shadows|Colorful reflections",
    "directionality|Light direction|Diffuse|Single strong source",
    "occlusion|Contact shadows|None|Deep creases",
  ],
  Fidelity: [
    "detail|Detail density|Simple|Ornate",
    "textures|Surface texture|Smooth fills|Rich texture",
    "fidelity|Material response|Uniform finish|Distinct materials",
    "brush|Brush marks|Invisible|Pronounced",
    "grain|Grain|Clean|Noisy",
    "steps|Tonal transitions|Few steps|Continuous",
    "pixelGrid|Visible pixel grid|Smooth|Coarse blocks",
    "micro|Fine surface marks|None|Pores and fibers",
  ],
  UI: [
    "density|Interface density|Spacious|Compact",
    "corners|Panel corners|Square|Rounded",
    "depth|Layer depth|Flat|Raised panels",
    "frames|Frame ornament|Bare|Decorated",
    "icons|Icon treatment|Symbols|Small illustrations",
    "typeWeight|Letter weight|Thin|Heavy",
    "typeContrast|Text size hierarchy|Similar sizes|Dramatic size changes",
    "transparency|Panel transparency|Opaque|See-through",
    "uiColor|Interface color intensity|Neutral|Vivid",
    "spacingUI|Padding|Tight|Generous",
  ],
  Backgrounds: [
    "scenery|Scenery density|Minimal|Dense",
    "perspective|Spatial depth|Flat planes|Deep perspective",
    "haze|Distance haze|Clear distance|Faded distance",
    "horizon|Horizon height|Low|High",
    "repeat|Scenery repetition|Unique forms|Repeated tiles",
    "bgColor|Background color intensity|Muted|Vibrant",
    "bgContrast|Background contrast|Low|High",
    "sky|Sky coverage|No sky|Mostly sky",
  ],
  Composition: [
    "cameraHeight|Viewing angle|Ground level|Directly overhead",
    "frameScale|Character size on screen|Tiny units|Close up",
    "empty|Open space|Filled frame|Large quiet areas",
    "focal|Focus|Even attention|Single focal point",
    "teamColor|Team color coverage|Small badges|Entire units",
    "figureGround|Subject separation|Blended into setting|Strong separation",
    "hud|Interface coverage|Unobstructed|Large overlays",
    "balance|Composition balance|Centered|Off center",
  ],
  VFX: [
    "glow|Glow spread|Hard boundary|Soft halo",
    "sparks|Particle density|Few large pieces|Many small particles",
    "fxAlpha|Transparency|Solid|Translucent",
    "fxShape|Effect contours|Flowing|Jagged",
    "fxColor|Effect palette|Single hue|Many colors",
    "fxCore|Bright center|Uniform|Hot core",
    "fxLayers|Layer complexity|Single mark|Many layers",
    "fxSymmetry|Effect symmetry|Irregular|Radial",
  ],
};
const axes = {},
  axisGroups = {},
  categoryFor = {};
for (const [family, definitions] of Object.entries(families)) {
  axisGroups[family] = definitions.map((row) => {
    const [key, ...ends] = row.split("|");
    axes[key] = ends;
    const category = {
      Characters: "characters",
      UI: "ui",
      Backgrounds: "backgrounds",
      VFX: "vfx",
      Composition: "screens",
    }[family];
    if (category) categoryFor[key] = category;
    return key;
  });
}
const vocab = {
  "Image technique":
    "Pixel art|Vector shapes|Painted illustration|Hand-drawn ink|Cut paper|Collage|Photographic|Low-poly|Voxel|Clay model|Toy miniature|Cel shading|Pre-rendered sprites|Mixed media",
  Representation:
    "Abstract|Symbolic|Minimalist|Cartoon|Caricature|Chibi|Anime|Comic illustration|Storybook|Stylized realism|Naturalistic|Photorealistic",
  "Design influences":
    "Art deco|Art nouveau|Bauhaus|Brutalism|Pop art|Impressionism|Expressionism|Woodblock print|Screen print|Gothic|Baroque|Mid-century modern|Retro arcade|Y2K|Psychedelic",
  Setting:
    "Prehistoric|Ancient|Medieval|Renaissance|Industrial|Contemporary|Near future|Far future|Fantasy|Science fiction|Space opera|Post-apocalyptic|Steampunk|Cyberpunk|Solarpunk|Folklore|Surreal|Everyday life",
  Mood: "Playful|Cozy|Whimsical|Heroic|Mysterious|Dreamlike|Melancholic|Ominous|Gritty|Serene|Energetic|Elegant|Absurdist|Nostalgic",
  "Palette relationships":
    "Grayscale|Monochrome|Adjacent hues|Complementary hues|Split complements|Three dominant hues|Four dominant hues|Earth tones|Jewel tones|Pastel|Neon|Limited palette|Selective color",
  Rendering:
    "Flat fills|Two-tone shadows|Gradient shading|Faceted shading|Painterly values|Crosshatching|Stippling|Dithering|Halftone|Airbrush|Watercolor|Gouache|Oil paint|Pencil|Marker",
  Lighting:
    "Overcast|Direct sunlight|Golden hour|Moonlight|Backlit|Silhouette|Studio light|High key|Low key|Colored glow|Dappled light|Diffuse ambient",
  Materials:
    "Matte plastic|Glossy plastic|Rubber|Ceramic|Paper|Wood|Cloth|Metal|Glass|Stone|Fur|Leather|Crystal|Liquid|Holographic",
  View: "Front view|Side view|Three-quarter view|Top-down|Isometric appearance|Oblique|First-person|Over the shoulder|Orthographic appearance|Perspective projection|Diorama",
  Layout:
    "Central focus|Symmetrical|Asymmetrical|Radial|Rule of thirds|Diagonal flow|Layered planes|Grid|Framed scene|Panorama",
  Interface:
    "Flat graphics|Physical controls|Glass panels|Card layout|Floating HUD|In-world interface|Decorative frames|Pictograms|Illustrated buttons|Text-led|Icon-led|Modular panels",
  Typography:
    "Serif|Sans serif|Slab serif|Monospace|Rounded|Condensed|Hand lettering|Script|Bitmap type|Decorative display|Outlined type",
  Effects:
    "Painted swirls|Graphic bursts|Light streaks|Smoke|Sparkles|Debris|Energy rings|Fluid shapes|Geometric patterns|Glowing mist|Elemental textures",
};
for (const key in vocab) vocab[key] = vocab[key].split("|");
const rubrics = { axes, axisGroups, categoryFor, vocab };
if (typeof module !== "undefined") module.exports = rubrics;

// Keep selected axes authoritative across planning, drawing and review.
function sliderGuide(targets) {
  const selected = targets.filter(
    (a) =>
      axes[a.trait] &&
      Number.isFinite(a.target) &&
      a.target >= 0 &&
      a.target <= 100,
  );
  const instructions = selected.map(({ trait, target }) => {
    const [label, low, high] = axes[trait];
    const strength = Math.abs(target - 50);
    const end = target < 50 ? low : high;
    let text =
      strength <= 5
        ? "Balanced between " + low + " and " + high
        : (strength < 16
            ? "Slightly toward "
            : strength < 31
              ? "Clearly toward "
              : strength < 45
                ? "Strongly toward "
                : "Fully ") + end;
    if (trait === "outline")
      text =
        target === 0
          ? "No drawn outlines"
          : (target < 30
              ? "Fine"
              : target < 65
                ? "Medium"
                : target < 85
                  ? "Firm"
                  : "Heavy") +
            " exterior stroke, about " +
            (target * 0.045).toFixed(2) +
            "% of each figure's height. " +
            "Measure across the full outer line, perpendicular to the silhouette. At 400 px figure height aim for " +
            (target * 0.18).toFixed(1) +
            " px, or at 64 px figure height " + (target * 0.0288).toFixed(2) +
            " px along exposed edges. Scale proportionally. Do not count interior seams or shadows.";
    if (trait === "outline" && target >= 60)
      text += " At thumbnail scale keep that full thickness continuous along the exposed edges of each major mass. Draw a bold dark outer silhouette first, inset the color fills to leave this border. Preserve the shape of the gaps.";
    if (trait === "taper" && target <= 30)
      text += ". Carry the stroke width through to a blunt cap on open seams and hair lines. Avoid needle-like flicks.";
    if (trait === "sharpness" && target <= 35)
      text += ". Round silhouette corners through a visible arc, especially at folds, clumps and panel ends. Preserve functional cutting edges.";
    if (trait === "geometry" && target <= 45)
      text += ". Build primary masses as asymmetric flowing volumes. Use a continuous bean-like sweep from cheek to jaw, domed shoulders and a bell-shaped coat with bulging sides and curved hem. Wrap bands around the volume. Avoid straight-sided trapezoids and faceted torsos. Keep rigid tools functional.";
    if (trait === "geometry" && target <= 20)
      text += " In silhouette, avoid a regular circle for the skull, a cylinder for the chest or a triangle for the garment. Sculpt each with unequal sweeping C and S curves, fuller on the near side. Rigid describes movement of separate parts only, not shape.";
    if (trait === "shape" && selected.some(a=>a.trait==="geometry"))
      text += ". Apply to secondary silhouette accents like tufts and trim. Construction controls the underlying masses.";
    if (trait === "regularity") {
      text =
        (target >= 80
          ? "Clearly handmade. Vary the size, tilt, spacing and curvature of existing repeated forms. Use visibly uneven, hand-shaped contours, offset seams and non-identical repeated shapes. Avoid ruler-straight repetition and mechanically perfect arcs."
          : target <= 20
            ? "Precise construction with matched curves, equal spacing and identical repeats."
            : text +
              ". Vary only the geometry and spacing of existing features.") +
        " Preserve anatomy, clean edges and line weight. Do not add extra marks, ornaments or noise.";
    }
    if (trait === "dimension") {
      text =
        (target < 15
          ? "Flat cutout. Avoid rounding the interior of forms."
          : target < 45
            ? "Shallow depth. Keep broad areas flat. Show depth mainly by overlap and a small turn at the edge. Avoid inflated or sculpted surfaces."
            : target < 70
              ? "Moderate depth. Round only the large masses, leaving smaller parts flat."
              : "Strong depth through curvature, foreshortening and overlap of the existing large masses.") +
        " Volume never adds trim, extra parts, surface marks or extra highlights.";
    }
    if (trait === "shading" && target <= 40)
      text =
        target < 10
          ? "Uniform local fills without modeling."
          : "Use a base fill and at most one connected shadow shape per major mass. Avoid lighting each small part individually.";
    if (trait === "detail" && target <= 40)
      text =
        "Keep only identity-defining features. Merge small panels and seams into broad shapes. Omit decorative trim and repetitive interior marks.";
    if (trait === "occlusion" && target <= 30)
      text =
        "Keep contact shadows minimal. Do not darken every seam and overlap.";
    if (trait === "steps" && target <= 30)
      text = "Use a few solid tone bands. Avoid continuous gradients.";
    if (trait === "specular" && target <= 55)
      text =
        target < 15
          ? "Matte surfaces with no shine."
          : "Reserve small glints for the most reflective surfaces. Do not add a highlight to every part.";
    return { trait, label, target, instruction: text };
  });
  const active = new Set(selected.map((a) => a.trait));
  const traits = {
    outline:
      /contour|outline|linework|stroke|line (?:weight|width)|outer edge|interior line|thick|thin|border|heavy ink/i,
    stylization: /styliz|realism|realistic|cartoon/i,
    abstraction: /abstract|symbolic/i,
    geometry: /geometr|organic/i,
    dimension:
      /volume|sculpt|flat shape|three.dimensional|inflated|modeled form|\b3d\b/i,
    regularity:
      /irregular|handmade|precise repetition|evenly spaced|perfectly regular/i,
    motif: /repet|motif/i,
    surfaceAge: /weather|pristine/i,
    saturation: /saturat|chroma|muted|vibrant/i,
    contrast: /contrast/i,
    warmth: /warm|cool/i,
    brightness: /bright|dark palette|high.key|low.key/i,
    hues: /palette|hues?/i,
    accent: /accent/i,
    separation: /blend|color blocks/i,
    neutral: /neutral|beige/i,
    inkColor: /ink|colou?red contour|black outline/i,
    inkChange: /variable width|vary.*width|uniform width/i,
    innerLine: /inner line|interior line/i,
    lineBreak: /broken|fragmented|continuous/i,
    lineFinish: /grainy|smooth stroke/i,
    taper: /taper|blunt/i,
    outerWeight: /outer.*(?:inner|interior)|heavier outside/i,
    sharpness: /corner|sharp bend/i,
    shape: /round|angular/i,
    costume: /costume|ornament/i,
    edges: /edge|crisp/i,
    simplicity: /simpl|complex/i,
    headShare: /head/i,
    limbRatio: /limb|torso|long legs/i,
    weight: /top.heavy|bottom.heavy/i,
    asymmetry: /symmetr/i,
    spacing: /spacing|negative space/i,
    roster: /variation|across the cast/i,
    shading: /shad|flat fill/i,
    shadowEdge: /feather|hard shadow/i,
    shadowArea: /shadow coverage/i,
    rim: /rim light/i,
    specular: /highlight|glint|specular|matte|gloss/i,
    bounce: /reflection|bounce/i,
    directionality: /light source|directional|diffuse/i,
    occlusion: /occlusion|contact shadow/i,
    detail: /detail/i,
    textures: /textur/i,
    fidelity: /material/i,
    brush: /brush/i,
    grain: /grain|nois/i,
    steps: /gradient|tonal|cel shad/i,
    pixelGrid: /pixel/i,
    micro: /pore|fiber/i,
  };
  const patterns = [...active].map((k) => traits[k]).filter(Boolean);
  const clean = (s) =>
    typeof s === "string"
      ? s
          .split(/(?<=[.!?])\s+/)
          .filter((line) => !patterns.some((re) => re.test(line)))
          .join(" ")
      : s;
  const dna = (rows) =>
    (rows || []).map((row) => ({
      ...row,
      borrow: clean(row.borrow),
      rules: (row.rules || [])
        .map(clean)
        .filter(
          (t) =>
            t &&
            !/species|botanical|accessory vocabulary|anatomy|identit|costume|character class|crop heroes|facing|frontal|three.quarter|camera|viewing angle/i.test(
              t,
            ),
        ),
    }));
  const style = (rules) =>
    Object.fromEntries(
      Object.entries(rules || {}).map(([k, v]) => [
        k,
        [
          "direction",
          "ink",
          "shape",
          "palette",
          "artBrief",
          "treatment",
        ].includes(k)
          ? clean(v)
          : v,
      ]),
    );
  const priority =
    "Use these slider instructions as final authority for their named properties. Override conflicting reference artwork, previous previews, descriptive prose and style labels. Keep the specified subjects and camera.";
  return { instructions, clean, dna, style, priority };
}
function sliderTolerance(key) {
  return key === "regularity"
    ? 10
    : ["outline", "dimension", "shading", "detail"].includes(key)
      ? 12
      : 18;
}
const reviewAnchors =
  "Judge handmade variation (regularity) by deliberate differences in curvature, spacing, tilt and size of repeated shapes within a subject. 0 means mechanically uniform, 50 modest variation, 100 unmistakable handmade variation. Ignore differences between characters, noise, grain and added detail. Volume is flat at 0, shallow at 30, rounded at 55 and strongly sculpted at 90. Shading measures light modeling. Detail measures the number of small features.";
if (typeof module !== "undefined")
  Object.assign(module.exports, {
    sliderGuide,
    sliderTolerance,
    reviewAnchors,
  });
