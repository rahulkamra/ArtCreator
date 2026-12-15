function dnaButton(file) {
  if (!/^uploads\/[a-f0-9-]+\.(png|webp|jpg)$/.test(file)) return "";
  return btn(
    "Character DNA",
    "openIdentity('" + file + "')",
    "scan",
    "dnaLink",
  );
}
function identityComparison(source, result, score, peers = false) {
  return (
    '<div class="identityPair">' +
    [
      [source, "Research original"],
      [result, peers ? "Matched reference result" : "Text-only result"],
    ]
      .map(
        ([src, title]) =>
          '<figure><a href="' +
          esc(src) +
          '" target="_blank" rel="noopener"><img src="' +
          esc(src) +
          '" alt="' +
          title +
          '"></a><figcaption>' +
          title +
          "</figcaption></figure>",
      )
      .join("") +
    "</div>" +
    (Number.isFinite(score)
      ? "<p><b>" +
        score +
        "% silhouette overlap</b> · Measures the outline after scaling and centering. Color, pose and face still need a visual check.</p>"
      : "")
  );
}
function landmarkPicker(info) {
  const parts = info.description.landmarks;
  if (!parts?.length || !info.measurement) return "";
  return (
    '<label for="partPicker">Locate a feature</label><select id="partPicker" onchange="locateFeature(this.value)"><option value="">Full character</option>' +
    parts
      .map((p, i) => '<option value="' + i + '">' + esc(p.part) + "</option>")
      .join("") +
    "</select>"
  );
}
function locateFeature(value) {
  const { description, measurement } = currentIdentity.info;
  const rect = $("#featureBox");
  rect.hidden = value === "";
  if (rect.hidden) return;
  const [l, t, r, b] = measurement.bounds;
  const [x, y, u, v] = description.landmarks[Number(value)].box;
  Object.assign(rect.style, {
    left: l + (x * (r - l)) / 100 + "%",
    top: t + (y * (b - t)) / 100 + "%",
    width: ((u - x) * (r - l)) / 100 + "%",
    height: ((v - y) * (b - t)) / 100 + "%",
  });
}
function identityPanel(info) {
  const m = info.measurement,
    d = info.description;
  const fields = {
    caption: "Catalog description",
    family: "Family",
    construction: "Construction",
    face: "Face",
    pose: "Pose and camera",
    layers: "Clothing, props and overlap",
    absent: "Hidden or absent",
    finish: "Line and finish",
  };
  return (
    '<div class="dnaHero"><div class="dnaImage"><img alt="Research original" src="' +
    esc(info.file) +
    '"><span id="featureBox" hidden></span></div><div><small>' +
    esc(info.detail) +
    "</small><h2>" +
    esc(info.name) +
    "</h2>" +
    (m
      ? "<b>" +
        m.aspect +
        "× width / height · " +
        m.fill +
        '% filled</b><div class="swatches">' +
        m.palette
          .map(
            (c) =>
              '<span><i style="background:' +
              esc(c.hex) +
              '"></i>' +
              esc(c.hex) +
              "</span>",
          )
          .join("") +
        "</div>"
      : "<p>No isolated silhouette available.</p>") +
    landmarkPicker(info) +
    "</div></div>" +
    "<p>Visual descriptions and landmarks are estimates. Color samples and bounds come from the render.</p>" +
    '<div class="chips">' +
    (!d.landmarks
      ? btn("Analyze individually", "identityAction(false)", "scan")
      : "") +
    btn("Test description", "identityAction(true)", "sparkles", "primary") +
    btn("Test with matched characters", "identityAction(true,true)", "scan") +
    "</div>" +
    "<p>Test description uses text alone. Matched mode analyzes this original separately and draws with up to three other characters. Both save the review and any retry in Generation history.</p>" +
    "<dl>" +
    Object.entries(fields)
      .filter(([k]) => d[k])
      .map(([k, label]) => "<dt>" + label + "</dt><dd>" + esc(d[k]) + "</dd>")
      .join("") +
    "</dl>" +
    (d.landmarks
      ? "<details><summary>Estimated landmarks · " +
        d.landmarks.length +
        "</summary><p>Left, top, right and bottom as percentages of the full silhouette.</p>" +
        d.landmarks
          .map(
            (x) => "<p>" + esc(x.part) + " · " + esc(x.box.join(", ")) + "</p>",
          )
          .join("") +
        "</details>"
      : "") +
    (m ? historyJSON(m, "Measured geometry and palette") : "")
  );
}
let currentIdentity;
async function openIdentity(file) {
  const token = (currentIdentity = {
    file,
    key: profile.key,
    title: profile.title,
  });
  modal(
    "Character DNA",
    '<div id="identityBody">Reading the character study…</div>',
  );
  try {
    token.info = JSON.parse(
      await post(
        "character-identity",
        JSON.stringify({ file, key: token.key }),
      ),
    );
    if (currentIdentity === token && $("#identityBody"))
      $("#identityBody").innerHTML = identityPanel(token.info);
  } catch (e) {
    if (currentIdentity === token && $("#identityBody"))
      $("#identityBody").textContent = e.message;
  }
}
async function identityAction(test, usePeers = false) {
  const ctx = currentIdentity,
    body = $("#identityBody");
  if (!body || ctx.running) return;
  ctx.running = true;
  const note = (text) => {
    body.textContent = text;
  };
  try {
    if (!ctx.info.description.landmarks) {
      note("Analyzing the character’s proportions, pose and visible parts…");
      ctx.info = JSON.parse(
        await post(
          "character-identity",
          JSON.stringify({ key: ctx.key, file: ctx.file, deep: true }),
        ),
      );
    }
    if (!test) {
      body.innerHTML = identityPanel(ctx.info);
      return;
    }
    note(
      usePeers
        ? "Selecting up to three different characters…"
        : "Drawing from the saved text description…",
    );
    const prompt = {
      kind: "Character description test",
      usePeers,
      subject: "Character DNA · " + ctx.info.name,
      referenceGame: ctx.title,
      profileKey: ctx.key,
      sourceFile: ctx.file,
      references: [],
    };
    const image = await generateResearchImage(
      prompt,
      note,
      (dir) => (ctx.dir = dir),
    );
    const log = JSON.parse(
      await post("generation-history", JSON.stringify({ dir: ctx.dir })),
    );
    body.innerHTML =
      identityComparison(
        ctx.file,
        image,
        selectedOverlap(log.events, image),
        usePeers,
      ) +
      btn(
        "View timeline",
        "dlg.close();openGenerations(currentIdentity.dir)",
        "history",
        "wide",
      ) +
      identityPanel(ctx.info);
    if (body.isConnected) dlg.scrollTop = 0;
    else toast("Description test saved in Generation history.");
  } catch (e) {
    body.innerHTML =
      '<p role="alert">' + esc(e.message) + "</p>" + identityPanel(ctx.info);
  } finally {
    ctx.running = false;
  }
}
function selectedOverlap(events, image) {
  const index = events
    .filter((e) => e.type === "output" && e.role === "Image generation")
    .findIndex((e) => e.image === image);
  const result = events.filter((e) => e.role === "Local shape comparison")[
    index
  ];
  return result ? JSON.parse(result.response).score : null;
}
