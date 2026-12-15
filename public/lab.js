function comparisonPrompt(game, targets, subjects, rubric) {
  const { axes, axisGroups } = rubric;
  const baseline = {},
    changes = [];
  for (const group of [
    "Overall style",
    "Color",
    "Linework",
    "Characters",
    "Light",
    "Fidelity",
  ]) {
    for (const key of axisGroups[group]) {
      const before = game.report.scores?.[key],
        after = targets[key] ?? before;
      if (!Number.isFinite(before)) continue;
      const [label, low, high] = axes[key];
      baseline[label] = before;
      if (after !== before)
        changes.push({
          axis: key,
          label,
          from: before,
          to: after,
          moveToward: after > before ? high : low,
          range: [low, high],
        });
    }
  }
  const ref =
    game.evidence?.find((x) => x.category === "characters") ||
    game.sheets?.find((x) => x.category === "characters");
  return {
    kind: "Style preview",
    referenceGame: game.title,
    profileKey: game.key,
    subjects,
    composition:
      "One landscape 3:2 character comparison plate. Exactly two rows of THREE full body characters. Three equally spaced columns, generous clear gutters, flat very pale cool gray background, no floor shadows, no borders, no text, captions, numbers or UI. Center each complete character within its cell. Every column repeats the SAME new individual twice at identical size, pose, angle, colors, costume and silhouette except where changes below explicitly require otherwise.",
    originalDesign:
      "Invent three original mobile game units described in subjects, one per column. Use the reference only for broad rendering and proportions. Never reproduce any existing character or identifiable asset. No new details in the second row.",
    topRow:
      "Use the source visual treatment throughout the top row. Match the line weight, light, proportions and economy of marks in the example sheet.",
    bottomRow:
      "Repeat the three designs in the same order. Apply every change visibly ONLY to this lower row. Keep all unmodified traits as close as possible to the top. Use 2D illustration throughout.",
    direction: game.report.trait || game.report.art,
    baseline,
    changes,
    cues: changes
      .map(
        (c) =>
          ({
            outline:
              c.to < c.from
                ? "Reduce outer and inner ink thickness visibly, retaining clear dark contours."
                : "Increase contour weight.",
            shadowEdge:
              c.to < c.from
                ? "Feather the edges of internal form shadows with soft blends. Keep the silhouette crisp."
                : "Sharpen the shadow boundaries.",
            dimension:
              c.to > c.from
                ? "Round out the masses with smooth light-to-shadow transitions and small highlights for more volume."
                : "Flatten volumes into graphic shapes.",
          })[c.axis],
      )
      .filter(Boolean),
    references: ref ? [{ file: ref.file, role: "Visual style only" }] : [],
  };
}
if (typeof module !== "undefined") module.exports = comparisonPrompt;
const labs = new Map();
function labState(g) {
  if (!labs.has(g.key))
    labs.set(g.key, { targets: {}, subjects: "", rows: [], selected: 0 });
  return labs.get(g.key);
}
function applyPreview(i) {
  const v = labState(profile),
    row = v.rows[i];
  if (!row) return;
  v.selected = i;
  v.review = null;
  v.reviewError = "";
  v.subjects = row.subjects;
  v.targets = Object.fromEntries(row.changes.map((c) => [c.axis, c.to]));
  draw();
}
async function loadLab(g) {
  const v = labState(g);
  if (v.loaded || v.loading) return;
  v.loading = true;
  try {
    v.rows = JSON.parse(await post("previews", JSON.stringify({ key: g.key })));
    v.loaded = true;
    if (!v.edited && v.rows.length) {
      v.subjects = v.rows[0].subjects;
      v.targets = Object.fromEntries(
        v.rows[0].changes.map((c) => [c.axis, c.to]),
      );
    }
  } catch (e) {
    v.error = e.message;
  } finally {
    v.loading = false;
    if (profile === g && profileGroup === "preview" && page === 5) draw();
  }
}
function labSlider(key) {
  const [label, left, right] = axes[key],
    v = labState(profile),
    base = profile.report.scores[key],
    value = v.targets[key] ?? base;
  if (!validScore(base)) return "";
  return `<div class="labSlider"><label for="lab-${key}">${esc(label)} <span>${base} → <output id="score-${key}">${value}</output></span></label>${traitExamples(key)}<input id="lab-${key}" type="range" min="0" max="100" value="${value}" oninput="changeLab('${key}',this.value)"></div>`;
}
function changeLab(key, value) {
  const v = labState(profile);
  v.edited = true;
  v.targets[key] = Number(value);
  $("#score-" + key).textContent = value;
  $("#labNote").textContent = "Generate to see your latest adjustments.";
}
function labPanel(g) {
  const v = labState(g),
    row = v.rows[v.selected];
  if (!g.report?.scores)
    return "<section>Analyze this reference game first to unlock its sliders.</section>";
  const keys = ["outline", "shadowEdge", "dimension"];
  const more = [
    "Overall style",
    "Color",
    "Linework",
    "Characters",
    "Light",
    "Fidelity",
  ]
    .map((group) => {
      const html = axisGroups[group]
        .filter((k) => !keys.includes(k))
        .map(labSlider)
        .join("");
      return html
        ? "<details><summary>" + esc(group) + "</summary>" + html + "</details>"
        : "";
    })
    .join("");
  const ref =
    g.evidence?.find((x) => x.category === "characters") ||
    g.sheets?.find((x) => x.category === "characters");
  return `<div class="labLayout"><section><label for="labSource">Reference game</label><select id="labSource" onchange="openProfiles(Number(this.value),'preview')">${db.profiles.map((x, i) => (x.report?.scores ? '<option value="' + i + '" ' + (x === g ? "selected" : "") + ">" + esc(x.title) + "</option>" : "")).join("")}</select>
 <p>Original → target · Changes stay in this preview.</p><small>Tap examples to enlarge. 0 and 1 mark the 0–100 slider limits.</small>
 ${keys.map(labSlider).join("")}
 <div class="labMore">${more}</div>
 ${btn("Reset axes", "labState(profile).targets={};labState(profile).review=null;draw()", "undo")}
 <label for="labCast">Three new characters</label><textarea id="labCast" rows="5" placeholder="Leave blank for three original designs" oninput="labState(profile).edited=true;labState(profile).subjects=this.value">${esc(v.subjects)}</textarea>
 <p id="labNote" role="status">${esc(v.error || (v.running ? "Generating with Codex…" : ""))}</p>
 <button class="primary wide" onclick="generateLab()" ${v.running || v.loading || v.reviewing ? "disabled" : ""}>Generate comparison</button></section>
 <div><section><h2>${row ? "Character comparison" : "Character reference"}</h2>
 ${
   row
     ? `<p>Top · Original style &nbsp; / &nbsp; Bottom · Adjusted style</p>
 <a href="${esc(row.image)}" target="_blank" rel="noopener"><img src="${esc(row.image)}" alt="Original and adjusted character styles"></a>
 <div class="labChanges">${row.changes.map((c) => "<span>" + esc(c.label) + " " + esc(c.from) + " → " + esc(c.to) + "</span>").join("")}</div>`
     : "<p>Adjust a slider and generate the same cast in both styles.</p>"
 }
 </section>${feedbackPanel(v)}<section>
 ${v.rows.length ? '<h3>Preview history</h3><div class="labHistory">' + v.rows.map((x, i) => '<button aria-label="Load comparison ' + (i + 1) + '" onclick="applyPreview(' + i + ')" class="' + (v.selected === i ? "active" : "") + '"><img src="' + esc(x.image) + '" alt=""></button>').join("") + "</div>" : ""}
 ${ref ? (row ? "<details><summary>View original cast</summary>" : "") + '<img src="' + esc(ref.file) + '" alt="Reference cast">' + (row ? "</details>" : "") : ""}</section></div></div>`;
}
async function generateLab() {
  const g = profile,
    v = labState(g);
  if (v.running || v.reviewing) return;
  const prompt = comparisonPrompt(
    g,
    v.targets,
    v.subjects.trim() ||
      "Invent three visually distinct original characters, mixing humanoids and creatures.",
    { axes, axisGroups },
  );
  if (!prompt.changes.length) return toast("Adjust at least one axis first.");
  v.running = true;
  v.error = "";
  draw();
  try {
    let dir;
    const image = await generateResearchImage(prompt,undefined,value=>dir=value);
    v.rows.unshift({
      dir,
      image,
      subjects: prompt.subjects,
      changes: prompt.changes,
    });
    v.selected = 0;
    v.review = null;
  } catch (e) {
    v.error = e.message;
  } finally {
    v.running = false;
    if (page === 5 && profile === g && profileGroup === "preview") draw();
  }
}
async function generateResearchImage(prompt, onStage, onPrepared) {
  const dir = await post("prepare", JSON.stringify(prompt));
  onPrepared?.(dir);
  let r = JSON.parse(await post("generate", JSON.stringify({ dir })));
  while (r.running) {
    if (r.stage) onStage?.(r.stage);
    await new Promise((done) => setTimeout(done, 2200));
    r = JSON.parse(await post("status", JSON.stringify({ dir })));
  }
  if (!r.image) throw Error(r.error || "Generation interrupted");
  return r.image;
}
