const $ = (s) => document.querySelector(s),
  dlg = $("dialog"),
  esc = (v) =>
    String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
const icon = (n) => '<i style="--i:url(icons/' + n + '.svg)"></i>';
const btn = (t, fn, i = "", c = "") =>
  '<button class="' +
  c +
  '" onclick="' +
  fn +
  '">' +
  (i ? icon(i) : "") +
  esc(t) +
  "</button>";
const pages = ["Art style", "Entities", "Quick asset", ""],
  icons = ["palette", "users", "box", "person-standing", "images"];
let db,
  p,
  page = 0,
  timer,
  pending = Promise.resolve();
const fresh = (name) => ({
  name,
  style: {
    direction: "",
    shape: "",
    ink: "",
    palette: "",
    camera: "",
    refs: [],
  },
  items: [],
  forms: [{ notes: "" }, { mode: 0 }, { mode: 0 }, { pose: "Attack" }],
});
function toast(s) {
  let el = dlg.open ? $("#msg") : $("#toast");
  el.textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => (el.textContent = ""), 3500);
}
let workspaceVersion, unsavedWrites=0, saveFailed=false;
window.addEventListener("beforeunload",e=>{
  if(unsavedWrites || saveFailed){ e.preventDefault(); e.returnValue=true; }
});
async function post(url, body) {
  const headers=url==="state"?{"X-Workspace-Version":workspaceVersion||""}:{};
  const r = await fetch(url, { method: "POST", body, headers });
  if (!r.ok) throw Error(await r.text());
  if(url==="state")workspaceVersion=r.headers.get("X-Workspace-Version");
  return r.text();
}
function save() {
  let s = JSON.stringify({...db,profiles:undefined});
  unsavedWrites++;
  pending = pending
    .then(() => post("state", s))
    .then(()=>{saveFailed=false})
    .catch((e) => {
      if(!saveFailed)alert("Save failed: " + e);
      saveFailed=true;
      $("#toast").textContent="Unsaved changes. "+e.message;
    })
    .finally(()=>{unsavedWrites--});
  return pending;
}
let entityEditing=false;
function go(n,editing=false) {
  settingsRoot=null;
  entityEditing=editing;
  detailId = null;
  page = n;
  draw();
  window.scrollTo(0, 0);
}
function switchTo(n) {
  db.current = +n;
  p = db.games[n];
  save();
  go(0);
}
function modal(title, html) {
  dlg.innerHTML =
    "<div class=row><h2>" +
    esc(title) +
    "</h2>" +
    btn("Close", "dlg.close()", "x", "push") +
    "</div><p id=msg></p>" +
    html;
  dlg.showModal();
}

function mobileFields(f = {}) {
  return `<label for="orientation">Mobile · Screen orientation</label>
    <select id="orientation" required>
      <option value="" disabled selected>Choose orientation</option>
      ${["Portrait", "Landscape"].map((o) => `<option ${f.orientation === o ? "selected" : ""}>${o}</option>`).join("")}
    </select>
    <label for="gameSummary">Game summary · optional</label>
    <textarea id="gameSummary" rows="3" placeholder="15v15 arena battles. Red and blue squads fight on one screen. Heroes should stand out in a crowd.">${esc(f.gameType)}</textarea>
    <label for="visibleObjects">How many objects must players distinguish at once?</label>
    <p>Count the units, pieces or other objects that matter during a busy moment. Leave blank if unsure.</p>
    <div class="chips">${["1–5","6–15","16–30","31–39","40–50","51+"].map(n=>`<button type="button" onclick="this.form.querySelector('#visibleObjects').value=this.textContent">${n}</button>`).join("")}</div>
    <input id="visibleObjects" maxlength="40" placeholder="Or type an estimate, e.g. 20–25" value="${esc(f.visibleObjects)}">
    <p>This helps Codex recommend a readable style. It doesn't set the number of objects in a preview.</p>`;
}
function readMobileFields(f) {
  f.platform = "Mobile";
  f.orientation = dlg.querySelector("#orientation").value;
  f.gameType = dlg.querySelector("#gameSummary").value.trim();
  f.visibleObjects = dlg.querySelector("#visibleObjects").value.trim();
}
function editMobileBrief() {
  modal(
    "Game brief",
    '<form onsubmit="updateMobileBrief(event)">' +
      mobileFields(p.forms[0]) +
      btn("Save and explore styles", "", "messages-square", "primary wide") +
      "</form>",
  );
}
function updateMobileBrief(e) {
  e.preventDefault();
  const f = p.forms[0];
  if (busy.has(f)) return toast("Wait for Codex to finish.");
  readMobileFields(f);
  dlg.close();
  save();
  if (f.castMode) return openResearch();
  exploreStyles();
}
function briefBar(draft) {
  const b = draft ? gameBrief(p.forms[0]) : p.lock?.gameBrief;
  if (!draft && !b?.platform) return "";
  return (
    '<div class="row briefBar"><div><strong>' +
    esc(
      [b?.platform, b?.orientation].filter(Boolean).join(" · ") || "Game brief",
    ) +
    "</strong>" +
    (b?.game ? "<div>" + esc(b.game) + "</div>" : "") +
    (b?.visibleObjects ? "<div>Objects to distinguish at once · " + esc(b.visibleObjects) + "</div>" : "") +
    "</div><div class=push></div>" +
    (draft && !busy.has(p.forms[0])
      ? btn(
          b.platform ? "Edit game brief" : "Add game brief",
          "editMobileBrief()",
          "pencil",
        )
      : "") +
    "</div>"
  );
}
function create() {
  modal(
    "New game project",
    '<form onsubmit="newGame(event)"><label>Project name</label><input required maxlength=60 autofocus placeholder="Game title">' +
      mobileFields() +
      '<label for="initialLineup">Preview characters · optional now</label><textarea id="initialLineup" rows="3" placeholder="One description per line"></textarea><small>You can set this later in the style brief.</small>' +
      "<label>Starting reference · optional</label>" +
      upload("Choose image", "project") +
      '<div id="startingPreview"></div><label for="workflow">Style exploration</label><select id="workflow" onchange="this.nextElementSibling.hidden=this.value===&quot;cast&quot;"><option value="cast">Research games and mix visual references</option><option value="questions">Compare individual style choices</option></select><div hidden><label>Preview mode</label>' +
      modePicker(
        "Hybrid",
        "this.nextElementSibling.textContent=modeInfo(this.value)",
      ) +
      "<p>" +
      modeInfo("Hybrid") +
      "</p></div>" +
      btn("Brainstorm with Codex", "", "messages-square", "primary wide") +
      "</form>",
  );
}
async function newGame(e) {
  e.preventDefault();
  const title = dlg.querySelector("input").value.trim();
  if (!title) return;
  const g = fresh(title);
  g.forms[0].lineupText=dlg.querySelector("#initialLineup").value;
  g.forms[0].castMode = dlg.querySelector("#workflow").value === "cast";
  readMobileFields(g.forms[0]);
  g.previewMode = dlg.querySelector(".modePicker").value;
  const file = dlg.querySelector("input[type=file]").files[0];
  if (file) {
    try {
      g.style.refs.push(await post("upload", file));
    } catch (e) {
      return toast(e.message);
    }
  }
  organize(g);
  db.games.push(g);
  dlg.close();
  dlg.replaceChildren();
  switchTo(db.games.length - 1);
  if (g.forms[0].castMode) openResearch();
}
function pic(src) {
  return '<img src="' + src + '" alt="Artwork" onclick="zoom(this)">';
}
function zoom(img) {
  modal("Artwork", '<img src="' + img.getAttribute("src") + '">');
}
let detailId,
  subview = "Overview";
const studioForm = () => (getParent() ? getParent().gear : p.forms[page]);
function field(key, title, hint = "", rows = 0, style = false) {
  let val = esc((style ? p.style : studioForm())[key]),
    a =
      ' placeholder="' +
      esc(hint) +
      '" oninput="' +
      (style ? "p.style" : "studioForm()") +
      "." +
      key +
      '=this.value;save();if(page===0)markDraft(this)"';
  return (
    "<label>" +
    title +
    "</label>" +
    (rows
      ? "<textarea rows=" + rows + a + ">" + val + "</textarea>"
      : '<input value="' + val + '"' + a + ">")
  );
}

const pasteTypes = ["image/png", "image/jpeg", "image/webp"];
function upload(label, action, multi = false) {
  return (
    '<div class="imagePicker" data-action="' +
    esc(action) +
    '" data-label="' +
    esc(label) +
    '">' +
    '<button type="button" onclick="this.parentNode.querySelector(&quot;input&quot;).click()">' +
    icon("upload") +
    esc(label) +
    "</button>" +
    '<button type="button" aria-label="Paste image" title="Paste image here (Ctrl+V)" onclick="pastePicker(this.parentNode)">' +
    icon("clipboard-paste") +
    "Paste image <kbd>Ctrl+V</kbd></button>" +
    '<input hidden style="display:none" type=file accept="' +
    pasteTypes.join(",") +
    '" ' +
    (multi ? "multiple" : "") +
    ' onchange="receiveImages(this.parentNode,[...this.files])"></div>'
  );
}
function showStartingImage(file) {
  const preview = $("#startingPreview");
  preview.replaceChildren();
  if (!file) return;
  const img = document.createElement("img"),
    url = URL.createObjectURL(file);
  img.alt = "Starting reference";
  img.onload = img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
  const clear = document.createElement("button");
  clear.type = "button";
  clear.textContent = "Remove image";
  clear.onclick = () => {
    dlg.querySelector("input[type=file]").value = "";
    preview.replaceChildren();
  };
  preview.append(img, clear);
}
async function receiveImages(picker, files, pasted = false) {
  if (!picker.isConnected || dlg.open !== dlg.contains(picker)) return;
  const input = picker.querySelector("input"),
    action = picker.dataset.action;
  const images = files.filter((f) => pasteTypes.includes(f.type));
  if (!images.length) return toast("Choose or copy a PNG, JPEG or WebP image.");
  if (action === "project") {
    const dt = new DataTransfer();
    dt.items.add(images[0]);
    input.files = dt.files;
    showStartingImage(images[0]);
    if (pasted) toast("Starting reference attached");
    return;
  }
  input.value = "";
  if (action === "play-character") return describePlayCharacter(images[0]);
  if (action === "profile") return uploadProfile(images);
  if (action === "question" && !picker.inert) return picker.addImages(images);
  if (action === "question") return;
  return ingestFiles(input.multiple ? images : [images[0]], action, pasted);
}
async function pastePicker(picker) {
  try {
    const images = [];
    for (const item of await navigator.clipboard.read()) {
      const type = pasteTypes.find((t) => item.types.includes(t));
      if (type)
        images.push(
          new File(
            [await item.getType(type)],
            "clipboard." + type.split("/")[1],
            { type },
          ),
        );
    }
    await receiveImages(picker, images, true);
  } catch {
    toast("Press Ctrl+V to paste an image here.");
  }
}
document.addEventListener("paste", (e) => {
  const images = [...(e.clipboardData?.files || [])].filter((file) =>
    pasteTypes.includes(file.type),
  );
  if (!images.length) return;
  if(!dlg.open&&$("#poseMedia")){e.preventDefault();loadPoseFile(images[0]);return}
  const area = dlg.open ? dlg : $("#app");
  const targets = [...area.querySelectorAll(".imagePicker")].filter(
    (el) => el.getClientRects().length,
  );
  if (!targets.length) return;
  e.preventDefault();
  const focused = document.activeElement?.closest(".imagePicker");
  if (targets.includes(focused) || targets.length === 1)
    return receiveImages(
      targets.includes(focused) ? focused : targets[0],
      images,
      true,
    );
  const choices = targets.map((el) => {
    const a = el.dataset.action;
    const item = p.items.find((x) => x.id === a);
    const label = item
      ? el.dataset.label + " · " + item.name
      : el.dataset.label;
    return '<button type="button" class="wide">' + esc(label) + "</button>";
  });
  modal(
    "Where should this image go?",
    '<div id="pasteTargets">' + choices.join("") + "</div>",
  );
  dlg.querySelectorAll("#pasteTargets button").forEach((button, index) => {
    button.onclick = () => {
      dlg.close();
      receiveImages(targets[index], images, true);
    };
  });
  dlg.addEventListener(
    "close",
    () => {
      dlg.querySelector("#pasteTargets")?.remove();
    },
    { once: true },
  );
});
async function ingestFiles(files, action, pasted = false) {
  const target = page === 1 ? planForm() : null;
  const game = p,
    f = studioForm();
  try {
    for (const file of files) {
      let src = await post("upload", file);
      if (action === "camera")
        setCamera(target, {
          text: "Match the uploaded camera reference exactly",
          file: src,
        });
      else if (action === "concept") {
        target.sources ??= [];
        target.sources.push(src);
        target.dirty = true;
      } else if (action === "style") {
        game.style.refs.push(src);
        delete game.forms[0].proposal;
        syncPreviewRefs(game);
      } else if (action === "source") f.source = src;
      else {
        let item = game.items.find((x) => x.id === action);
        item.image = src;
        item.approved = false;
      }
      save();
    }
    draw();
    if (pasted && game === p && action !== "style") toast("Image pasted");
    if (pasted && game === p && action === "style" && $("#styleRefs")) {
      $("#styleRefs")
        .querySelectorAll(".attachments img")
        .item(game.style.refs.length - 1)
        ?.scrollIntoView({ block: "nearest" });
      toast(
        files.length === 1 ? "Style reference added" : "Style references added",
      );
    }
  } catch (e) {
    alert(e.message);
  }
}
function art(src, fn) {
  return "<div class=art>" + pic(src) + btn("Remove", fn, "x") + "</div>";
}
function approve() {
  if (!p.style.direction.trim())
    p.style.direction =
      p.forms[0].brief ||
      p.forms[0].gameType ||
      "Follow the approved references.";
  if (!p.style.refs.length && !p.forms[0].prompt)
    return toast("Discuss a direction with Codex first.");
  p.history ??= {};
  if (p.lock) p.history[p.rev] = structuredClone(p.lock);
  p.style.artBrief = p.forms[0].prompt || p.forms[0].brief || p.style.direction;

  p.style.gameBrief = gameBrief(p.forms[0], true);

  p.style.previewRoles ??= {};
  for (const ref of p.forms[0].soleReference
    ? []
    : chosenReferences(p.forms[0])) {
    if (!p.style.refs.includes(ref.file)) p.style.refs.push(ref.file);
    p.style.previewRoles[ref.file] = ref.role;
  }
  p.savedPlan = structuredClone(p.forms[0]);
  if(!p.lock && !p.rev)p.firstStyleLock=Date.now();
  p.lock = structuredClone(p.style);
    p.playStyleId = crypto.randomUUID();
  p.editing = false;
  p.rev = (p.rev || 0) + 1;
  save();
  draw();
}
function stylePage() {
  const f = p.forms[0];
  if ((p.editing || !p.lock) && f.castMode) return (p.lock?
    '<section class="row"><strong>Editing a draft</strong>'+btn("Return to approved v"+p.rev,"switchStyleView()","undo","push")+'</section>':"")+castStudio(f);
  let changed = p.editing || JSON.stringify(p.lock) !== JSON.stringify(p.style);
  return (
    '<div class=row><h1>Art style</h1><span class="tag ' +
    (changed ? "draft" : "") +
    '">' +
    (changed ? "Draft" : "Approved · v" + p.rev) +
    "</span><div class=push></div>" +
    (changed
      ? busy.has(p.forms[0])
        ? ""
        : btn("Review style", "brainTurn(true)", "check", "primary")
      : btn("Edit style", "editStyle()", "pencil") +
        btn("Open entities", "go(1)", "plus", "primary")) +
    "</div>" +
    (changed && !busy.has(f)
      ? btn("Research game references", "startCast()", "users", "wide")
      : "") +
    briefBar(changed) +
    (!changed
      ? lockedView()
      : studio() +
        (p.lock
          ? btn("Restore approved v" + p.rev, "restoreDraft()", "undo", "wide")
          : ""))
  );
}
function tabs(list, key, mode = false) {
  return (
    "<div class=chips>" +
    list
      .map((s, i) =>
        btn(
          s,
          "studioForm()." +
            key +
            "=" +
            (mode ? i : "'" + s + "'") +
            ";save();draw()",
          "",
          studioForm()[key] === (mode ? i : s) ? "active" : "",
        ),
      )
      .join("") +
    "</div>"
  );
}
const getParent = () =>
  page === 1 ? p.items.find((x) => x.id === detailId) : undefined;
const modes = ["Text", "Reference image", "Game concept"];
function editor() {
  const f = studioForm(),
    h = "<h1>New asset</h1>";
  if (!entitiesReady(p))
    return (
      h +
      "<p>Approve your project style first.</p>" +
      btn("Open art style", "go(0)", "palette", "primary")
    );
  return (
    h +
    "<p>Using approved style v" +
    p.rev +
    " · " +
    "</p><div class=grid><section>" +
    ("<h2>Start from</h2>" +
      tabs(modes, "mode", true) +
      field(
        "name",
        page === 1 ? "Character name" : "Asset name",
        "Give this design a name",
      ) +
      (f.mode === 1
        ? f.source
          ? art(f.source, "delete studioForm().source;save();draw()")
          : upload("Choose subject image", "source")
        : "") +
      (f.mode === 2
        ? field(
            "game",
            "Game or concept inspiration",
            "Describe the gameplay role or mechanic",
          )
        : "") +
      field(
        "notes",
        f.mode === 1
          ? "What should carry over?"
          : f.mode === 2
            ? "Your original interpretation"
            : "Design brief",
        page === 1
          ? "A traveling otter baker with an oversized flour sack…"
          : "A portable bread oven on wooden wheels…",
        5,
      )) +
    btn("Generate image", "prepare()", "sparkles", "primary wide") +
    "</section><div>" +
    "<section><h2>Approved style · v" +
    p.rev +
    "</h2><p>" +
    esc(p.lock.gameBrief?.game || p.lock.direction) +
    "</p>" +
    p.lock.refs.map(pic).join("") +
    "</section></div></div>"
  );
}
async function prepare(compare = false) {
  let f = studioForm(),
    style = page ? p.lock : p.style,
    kind = page,
    game = p;
  if (page && !style.direction.trim() && !style.refs.length)
    return toast("Describe the style or add an image first.");
  if (page === 1 || page === 2) {
    if (
      !f.name?.trim() ||
      (!f.mode && !f.notes?.trim()) ||
      (f.mode === 1 && !f.source) ||
      (f.mode === 2 && !f.game?.trim())
    )
      return toast("Add a name and complete the selected source.");
  }
  let { refs, ...rules } = style;
  let references = refs.map((file) => ({
    file,
    role: styleRole(style, file),
  }));
  if (page && f.mode === 1)
    references.push({
      file: f.source,
      role: "Subject idea only. Redesign in the approved game style. Ignore source rendering.",
    });
  let name = page ? f.name : "Style study";
  let prompt = {
    task: "Generate one original game concept image using the attached images in numbered order. No lettering, animation, rig or frame sequence.",
    project: p.name,
    style_version: page ? p.rev : "draft",
    style: rules,
    references,
    subject: name,
    composition: [
      "Show three distinct original characters in a cohesive lineup at the same scale. Apply requested refinements.",
      "Single full-body character, readable neutral stance, feet visible.",
      "One isolated complete game asset, clear silhouette.",
      "Single full-body still of the identified character. Preserve facial features, markings, palette, outfit and proportions.",
    ][page],
    direction: f.notes || "",
  };
  if (!page) {
    prompt.direction = [
      f.brief,
      f.prompt,
      ...(f.prompt
        ? []
        : (f.chat || []).filter((m) => m.role === "You").map((m) => m.text)),
      f.reply,
      f.notes,
    ]
      .filter(Boolean)
      .join(" · ");
    prompt.style.gameBrief = gameBrief(f, true);
    applyChoices(prompt, f);
  }
  if (compare === "cast") {
    name = prompt.subject = "New cast";
    prompt.composition =
      "Invent three entirely different characters from the same world. Preserve selected rendering, palette and proportion rules. Full-body lineup.";
  }
  if (compare === "gameplay") {
    gameplayStudy(prompt, f);
    name = prompt.subject;
  }
  if (compare === true) {
    name = prompt.subject = "Cast exploration";
    prompt.treatments = f.treatments?.length === 3 ? f.treatments : looks;
    prompt.layout = "rows";
    prompt.composition =
      "Generate one portrait board with three equal horizontal rows. Invent three distinct original game characters belonging to the same world. Give them different roles and readable silhouettes. Repeat the same trio in each row with identical poses, clothing, scale, framing and lighting. Apply the treatments in order from top to bottom. Neutral plain background. No text. For subsequent rounds honor requested changes.";
  }
  if (!page && previewCharacters(f).length && (compare===true || compare==="cast")) {
    prompt.characters=previewCharacters(f);
    prompt.composition=lineupRule(prompt.characters)+(compare===true
      ? " Repeat that exact list in each of three rows. Only vary rendering according to the treatments, top to bottom."
      : " One full-body lineup. Preserve the selected art style.");
  }
  if (page && f.mode === 2)
    prompt.inspiration =
      "Borrow only the broad gameplay idea. Invent distinct shapes, costume and details. No existing characters or logos. " +
      f.game;
  try {
    let dir = await prepareArtwork(prompt),
      item = {
        dir,
        id: crypto.randomUUID(),
        kind,
        name,

        prompt,
      };
    game.items.unshift(item);
    save();
    draw();
    generate(item);
  } catch (e) {
    alert(e.message);
  }
}
const json = (x) =>
  JSON.stringify(
    {
      ...x.prompt,
      references: x.prompt.references.map((r, i) => ({
        ...r,
        file: "ref-" + (i + 1) + "." + r.file.split(".").pop(),
      })),
    },
    null,
    2,
  );

function handoff(x) {
  modal("Saved generation request", "<pre>" + esc(json(x)) + "</pre>");
}
function restoreDraft() {
  p.style = structuredClone(p.lock);
  p.forms[0] = structuredClone(p.savedPlan || { notes: "" });

  p.editing = false;
  save();
  draw();
}
function pendingArt(){
  const rows=p.items.filter(x=>x.kind===2&&!x.concept&&!x.cast&&!x.demo&&!x.archived&&!x.approved&&
    Number.isInteger(x.prompt?.style_version)&&!x.options)
  if(!rows.length)return ""
  return '<section><div class=row><h2>Awaiting approval</h2>'+
    (rows.some(x=>x.dir&&!x.image)?btn("Check agent results","syncAgent()","refresh-cw","push"):"")+
    '</div><div class=lineup>'+rows.map(x=>{
      const i=p.items.indexOf(x)
      return '<section><h3>'+esc(x.name)+'</h3>'+(x.image?pic(x.image):'<p>'+esc(x.error||"Awaiting image")+'</p>')+
        (x.dir?btn("View request","handoff(p.items["+i+"])","braces","wide"):"")+
        (x.running?"":upload(x.image?"Replace result":"Import result",x.id)+
        (x.image?(x.prompt.gameplay?inspectButton(i):btn("Approve result","accept("+i+")","check","primary wide")):""))+'</section>'
    }).join("")+'</div></section>'
}
function accept(i) {
  let x = p.items[i];
  if (x.options) {
    p.active = p.concepts.findIndex((a) =>
      a.children?.some((child) => child.id === x.concept),
    );
    p.child = x.concept;
    save();
    return go(1,true);
  }
  if (x.prompt.treatments) return editStyle();
  x.approved = true;
  if (!x.kind) {
    p.editing = true;
    p.style.refs.push(x.image);
  }
  save();
  if (x.kind === 8) {
    x.archived = false;
    return openDetail(i);
  }
  if (eligible(x)) {
    organize(p);
    return openDetail(i);
  }
  go(x.kind ? 1 : 0);
}
let sidebarMarkup;
function workspaceMain() {
  const app = $("#app");
  if (!app.firstElementChild)
    app.innerHTML = '<aside aria-label="Workspace"></aside><nav class="workspaceTools" aria-label="Workspace tools">' + profileButton() + '</nav><main></main>';
  const sidebar = app.firstElementChild;
  leaveMotionEditor();
  const markup = '<div class=brand>' + icon("origami") + 'ArtCreator</div>' +
    '<nav class="studioNav projectNav" aria-label="Project studio"><small>' +
    (p ? "Current project" : "Projects") + '</small>' +
    (p ? '<select aria-label="Game project" onchange="switchTo(this.value)">' +
      db.games.map((g,i) => '<option value="' + i + '"' + (p === g ? ' selected' : '') + '>' + esc(g.name) + '</option>').join('') + '</select>' : '') +
    (p ? pages.map((t,i) =>
      t ? btn(t,"go(" + i + ")",icons[i],"dest-" + i) : "").join("") : "") +
    '<div class="projectActions">' +
    btn("New project","create()","plus") +
    (p ? btn("Delete project","requestDelete()","trash-2","deleteProject") : "") +
    '</div></nav><nav class="studioNav sidebarFooter" aria-label="Workspace history">' +
    trashButton() + historyButton() + '</nav>';
  if (markup !== sidebarMarkup) {
    sidebar.innerHTML = markup;
    sidebarMarkup = markup;
  }
  const current = page === 9 ? 1 : page === 5 && comparing ? "compare" : page;
  for (const el of app.querySelectorAll(":scope > aside .studioNav > button, :scope > .workspaceTools > button")) {
    const active = el.classList.contains("dest-" + current);
    el.classList.toggle("active", active);
    if (active) el.setAttribute("aria-current","page");
    else el.removeAttribute("aria-current");
  }
  return app.lastElementChild;
}
function workspaceCrumbs(){
  const trail=[btn(p.name,"go(0)","folder")];
  if(page===1&&(getParent()||entityEditing)&&rootPlan()){
    trail.push(btn("Entities","go(1)"));
    if(p.child)trail.push(btn(rootPlan().title,"selectConcept(p.active)"));
    trail.push('<b aria-current="page">'+esc(planForm().title||"New design")+'</b>');
  }else trail.push("<b>"+pages[page]+"</b>");
  return '<nav class=crumbs aria-label="Breadcrumb">'+trail.join(icon("chevron-right"))+'</nav>';
}
function draw() {
  if (p && (page===1 || page===9) && !entitiesReady(p)) {
    detailId=null;
    page=1;
    workspaceMain().innerHTML='<header>'+esc(p.name)+' · Entities</header><section><h1>Lock your art style first</h1><p>Style previews stay in Art style. Once you lock a direction, you can create artwork and animation entities here.</p>'+btn("Open art style","go(0)","palette","primary")+'</section>';
    return;
  }
  if (page === 9 && p) return drawEntityEditor();
  if (page === 8) return openExplorer();
  if (page === 7) return drawGenerations();
  if (page === 5 || page === 6) return drawProfiles();
  if (!p) {
    workspaceMain().innerHTML =
      "<header>Local workspace</header><section><h1>No projects</h1><p>Create a project or restore one from Trash.</p>" +
      btn("Create project", "create()", "plus", "primary") + "</section>";
    return;
  }
  workspaceMain().innerHTML = "<header>" +
    workspaceCrumbs() + "<span class=push></span>" +
    icon("hard-drive") +
    " Saved locally</header>" +
    statusLine() +
    (page === 1
      ? getParent()
        ? detail()
        : entityEditing && rootPlan() ? entities() : entityShelf()
      : page === 0
        ? stylePage()
        : pendingArt() + editor());
  if ($("#entityShelf")) fillEntityShelf();
  if ($("#poseMedia")) restorePoseStudy($("#poseMedia"))
  if ($("#unitAnimations")) fillUnitAnimations();
  if ($("#motionSuggestions")) suggestMotion();
  const chat = $("#artChat");
  if (chat) {
    chat.scrollTop = chat.scrollHeight;
    const f = p.forms[0];
    if (!f.interviewStarted && !busy.has(f) && !f.brainError)
      queueMicrotask(() => {
        if (page === 0 && p.forms[0] === f && !f.interviewStarted) brainTurn();
      });
  }
}
fetch("state",{cache:"no-store"})
  .then((r) => {
    if(!r.ok)throw Error("Could not load workspace");
    workspaceVersion=r.headers.get("X-Workspace-Version");
    return r.json();
  })
  .then(async (data) => {
    db = data || { games: [], current: 0 };
    if(!data)db.profiles=await fetch("research-games").then(r=>r.json()).catch(()=>[]);
    db.profiles ??= [];
    if(!db.profiles.length)toast("No research games loaded. Check Settings for the connection.");
    readMotionTrash().then(rows=>{
      trashedMotions=rows;
      const trigger=$(".sidebarFooter button");
      if(trigger && rows.length)trigger.outerHTML=trashButton();
    }).catch(()=>toast("Could not read local animation trash."));
    db.games.forEach(organize);
    db.games.forEach(migrateSubjectNotes);
    db.games.forEach(upgradeInterview);
    for (const game of db.games) {
      const f = game.forms[0];
      if (outsideStyle(f.round)) {
        if (f.round.stage === "silhouette") f.castMode = true;
        pauseStyle(f);
      }
    }
    p = db.games[db.current];
    restoreRounds();

    for (const g of db.games)
      for (const x of g.items) if (x.running) generate(x, true);
    if (openResearchLink()) return;
    draw();
  });
function markDraft(el) {
  if (el.closest("section").querySelector("h2").textContent !== "Art direction")
    return;
  const tag = $(".tag");
  if (!tag.classList.contains("draft")) {
    tag.classList.add("draft");
    tag.textContent = "Draft";
    tag.parentElement.querySelector("button").outerHTML = btn(
      "Lock style",
      "approve()",
      "check",
      "primary",
    );
    el.closest("section").insertAdjacentHTML(
      "beforeend",
      btn("Restore approved v" + p.rev, "restoreDraft()", "undo", "wide"),
    );
  }
}

function sheets(base) {
  return p.items.filter(
    (x) => x.kind === 5 && (x.variantId || x.parent) === base.id && x.image,
  );
}
function togglePick(i, n) {
  let x = p.items[i];
  x.picks ??= [];
  x.picks = x.picks.includes(n)
    ? x.picks.filter((v) => v !== n)
    : [...x.picks, n];
  save();
  draw();
}
function gear() {
  const base = getParent(),
    cards = sheets(base);
  return (
    "<div class=grid><section><h2>Design options</h2>" +
    tabs(["Accessory", "Fantasy weapon", "Outfit"], "type") +
    field(
      "notes",
      "Design brief",
      "A travel cape with a brass clasp, three different silhouettes…",
      3,
    ) +
    miniPlanner(base.gear) +
    btn("Generate options", "gearPrompt(false)", "sparkles", "primary wide") +
    "<p></p>" +
    pic(base.image) +
    "</section><div><section><h2>Try together</h2><p>Choose designs by position. Combine items from multiple sheets.</p>" +
    cards
      .map(
        (x) =>
          "<h3>" +
          esc(x.name) +
          "</h3><p>" +
          esc(x.prompt.direction) +
          "</p>" +
          pic(x.image) +
          "<div class=chips>" +
          [1, 2, 3]
            .map((n) =>
              btn(
                "Option " + n,
                "togglePick(" + p.items.indexOf(x) + "," + n + ")",
                "",
                x.picks?.includes(n) ? "active" : "",
              ),
            )
            .join("") +
          "</div>",
      )
      .join("") +
    (cards.length
      ? btn("Generate preview", "gearPrompt(true)", "layers", "dark wide")
      : "") +
    "</section>" +
    related(base, 6) +
    "</div></div>"
  );
}
async function gearPrompt(combine) {
  const game = p,
    f = studioForm(),
    base = getParent(),
    { refs, ...style } = designStyle(base);
  const choices = sheets(base).filter((x) => x.picks?.length);
  if (combine && !choices.length) return toast("Select at least one option.");
  const name = base.name + " · " + (combine ? "Equipment preview" : f.type);
  const prompt = {
    task: combine
      ? "Create one full-body still of this character with all selected items together. Preserve face, body, markings, proportions and unmodified clothing. Exclude unselected items."
      : "Draw exactly three distinct original " +
        f.type +
        " designs for the character, isolated in three evenly spaced columns on a plain backdrop. Left, center, right. Objects only. Visual fantasy concept art, no technical diagrams or text.",
    subject: name,
    project: p.name,
    style_version: base.prompt.style_version,
    style,
    direction: combine
      ? "Match scale and lighting. Neutral stance."
      : f.notes || "Suggest three contrasting silhouettes.",
    references: [
      { file: base.image, role: "Character identity, costume and scale" },
      ...refs.map((file) => ({
        file,
        role: styleRole(designStyle(base), file),
      })),
      ...(combine
        ? choices.map((x) => ({
            file: x.image,
            role:
              x.name +
              " — include only these positions: " +
              x.picks.map((n) => ["left", "center", "right"][n - 1]).join(", "),
          }))
        : []),
    ],
  };
  prompt.variant = {
    id: base.id,
    name: base.variantName || "Base",
    level: base.level || 0,
  };
  applyChoices(prompt, base.gear);
  applyCamera(prompt, itemCamera(base));
  try {
    let dir = await prepareArtwork(prompt),
      item = {
        dir,
        id: crypto.randomUUID(),
        kind: combine ? 6 : 5,
        name,
        parent: base.id,
        variantId: base.id,
        prompt,
      };
    game.items.unshift(item);
    save();
    draw();
    generate(item);
  } catch (e) {
    alert(e.message);
  }
}

async function syncAgent() {
  let count = 0;
  for (let x of p.items.filter((i) => i.dir && !i.image)) {
    let src = "uploads/" + x.id + ".png";
    if (
      (await fetch(src, { method: "HEAD", cache: "no-store" })).ok &&
      !x.image
    ) {
      x.image = src;
      count++;
    }
  }
  save();
  draw();
  toast(count + " new results");
}
const looks = [
  "Storybook • textured gouache and plum ink",
  "Graphic • bold contours and flat shadows",
  "Sculpted • soft 3D forms and studio light",
];
function styleRole(style, file) {
  if (style.previewRoles?.[file]) return style.previewRoles[file];
  if (style.chosenMedium && file !== style.board)
    return (
      "Character identity and personal palette. Render using the chosen art direction: " +
      style.chosenMedium
    );
  return (style.guidance?.[file] || style.blend) && style.board !== file
    ? guideRole(style, file)
    : style.board === file
      ? "Use ONLY the " +
        style.panel +
        " third of this board. Ignore the other two styles. " +
        style.treatment
      : "Shared game style only. Match rendering, proportions and detail density.";
}
function choosePanel(i, n) {
  const board = i < 0 ? "uploads/abc.png" : p.items[i].image;
  const treatment = (i < 0 ? looks : p.items[i].prompt.treatments)[n];
  p.style.refs = [
    ...p.style.refs.filter((r) => r !== p.style.board && r !== board),
    board,
  ];
  Object.assign(p.style, {
    board,
    treatment,
    panel:
      p.items[i]?.prompt.layout === "rows"
        ? ["top", "middle", "bottom"][n]
        : ["left", "middle", "right"][n],
  });
  if (!p.style.direction.trim())
    p.style.direction =
      "Original game characters with strong, readable silhouettes.";
  save();
  draw();
}
function boardPicker(i) {
  const src = i < 0 ? "uploads/abc.png" : p.items[i].image;
  return (
    pic(src) +
    "<div class=chips>" +
    (p.items[i]?.prompt.treatments || looks)
      .map((t, n) =>
        btn(
          (p.items[i]?.prompt.layout === "rows"
            ? ["Top · ", "Middle · ", "Bottom · "][n]
            : "") + t.split(" •")[0],
          "choosePanel(" + i + "," + n + ")",
          "",
          p.style.board === src && p.style.treatment === t ? "active" : "",
        ),
      )
      .join("") +
    "</div>"
  );
}
function studio() {
  const jobs = p.items.filter((x) => !x.kind);
  return (
    '<div class="brainLayout ' +
    (jobs.length ? "withStudies" : "") +
    '">' +
    brainPanel() +
    (jobs.length ? "<section id=studies><h2>Visual studies</h2>" : "") +
    jobs
      .map((x) => {
        const i = p.items.indexOf(x);
        return (
          "<details " +
          (i === p.items.indexOf(jobs[0]) ? "open" : "") +
          "><summary>" +
          esc(x.name) +
          " · " +
          (x.image ? "Review" : "Waiting for image") +
          "</summary>" +
          "" +
          (!x.image
            ? x.running
              ? "Generating " + esc(x.name) + "…"
              : (x.error
                  ? "<p>" +
                    esc(x.error) +
                    "</p>" +
                    btn(
                      "Retry generation",
                      "generate(p.items[" + i + "])",
                      "refresh-cw",
                      "wide",
                    )
                  : "") + upload("Import mockup", x.id)
            : x.prompt.gameplay
              ? pic(x.image) + inspectButton(i)
              : x.prompt.treatments
                ? boardPicker(i)
                : pic(x.image) +
                  btn(
                    "Use as sole reference",
                    "useStudy(" + i + ")",
                    "check",
                    "wide",
                  )) +
          "</details>"
        );
      })
      .join("") +
    (jobs.length ? "</section>" : "") +
    "</div>"
  );
}
function useStudy(i) {
  p.style.refs = [p.items[i].image];
  p.forms[0].soleReference = true;
  delete p.style.guidance;
  delete p.style.blend;
  if (!p.style.direction.trim())
    p.style.direction =
      p.forms[0].brief || "Follow the selected visual reference.";
  p.items[i].approved = true;
  delete p.style.board;
  delete p.style.panel;
  save();
  draw();
}
function removeRef(i) {
  if (p.style.refs[i] === p.style.board) {
    delete p.style.board;
    delete p.style.panel;
    delete p.style.treatment;
  }
  p.style.refs.splice(i, 1);
  syncPreviewRefs(p);
  save();
  draw();
}
function old(x) {
  return (
    typeof x.prompt.style_version === "number" && x.prompt.style_version < p.rev
  );
}
function editStyle() {
  if (p.forms[0].castMode || p.forms[0].mix) return editDirection();
  p.editing = true;
  p.forms[0].interviewStarted = false;
  save();
  draw();
}
function lockedView() {
  return (
    "<section><h2>Locked style · v" +
    p.rev +
    "</h2><p>" +
    esc(p.lock.artBrief || p.lock.direction) +
    " " +
    esc(p.lock.treatment) +
    "</p>" +
    guidePanel(p.lock.gameBrief) +
    (p.pausedStyle?.rev===p.rev?btn("Resume saved draft","switchStyleView()","pencil"):"")+
    (p.lock.ruleSubject==="Characters" || p.savedPlan?.castMode ?
      '<h3>Approved lineup</h3><p>'+esc(p.lock.camera||"")+'</p><div class="conceptGrid">'+
      [...new Set([...(p.lock.refs||[]),...p.items.filter(x=>x.kind===1&&x.concept&&eligible(x)&&!old(x)&&!x.archived).map(x=>x.image)])].map(src=>pic(src)).join("")+'</div>'+
      btn("Generate character","lockedCharacters()","sparkles","primary wide") :
      p.lock.refs.map(pic).join("")) +
    btn("Generate demo pair", "demoPair()", "users", "primary wide") +
    p.items
      .filter((x) => x.demo && x.image && !old(x))
      .map((x) => pic(x.image))
      .join("") +
    "</section>" +
    Object.entries(p.history || {})
      .map(
        ([v, s]) =>
          "<details><summary>Earlier style · v" +
          v +
          "</summary><p>" +
          esc(s.direction) +
          "</p>" +
          s.refs.map(pic).join("") +
          "</details>",
      )
      .join("")
  );
}
function statusLine() {
  return p.items
    .map((x, i) =>
      (x.running || x.error) && (!x.cast || (p.editing && x.id===p.forms[0].castId))
        ? "<section class=row><b>" +
          esc(x.name) +
          "</b>" +
          (x.running
            ? "Generating with Codex…"
            : esc(x.error) +
              btn("Retry", "generate(p.items[" + i + "])", "refresh-cw")) +
          "</section>"
        : "",
    )
    .join("");
}
async function generate(x, resume = false) {
  x.running = true;
  delete x.error;
  save();
  draw();
  try {
    let r = JSON.parse(
      await post(
        resume ? "status" : "generate",
        JSON.stringify({ dir: x.dir }),
      ),
    );
    while (r.running) {
      await new Promise((done) => setTimeout(done, 2200));
      r = JSON.parse(await post("status", JSON.stringify({ dir: x.dir })));
    }
    if (!r.image) throw Error(r.error || "Generation failed");
    x.image = r.image;
    if(x.cast){ x.cast.rigWarning=r.rigWarning; x.cast.scores=r.sliderScores; }
  } catch (e) {
    x.error = e.message;
  }
  x.running = false;
  save();
  draw();
  if (p?.items.includes(x) && x.image) {
    if (page === 0 && !x.kind)
      document
        .querySelector("#studies details[open]")
        ?.scrollIntoView({ block: "center" });
    if (!x.demo && x.kind !== 8 && x.kind && page === 2) draw();
    toast("Artwork ready for review");
  }
}
const busy = new WeakSet();
const planForm = () =>
  page === 0
    ? p.forms[0]
    : rootPlan().children?.find((x) => x.id === p.child) || rootPlan();
function planField(k, label, placeholder, rows = 2) {
  return (
    "<label>" +
    label +
    '</label><textarea id="' +
    k +
    '" rows="' +
    rows +
    '" placeholder="' +
    esc(placeholder) +
    '" oninput="planForm().' +
    k +
    '=this.value;save()">' +
    esc(planForm()[k]) +
    "</textarea>"
  );
}
function planning(f, compact=false) {
  const waiting = busy.has(f);
  return (
    "<section><div class=row>" +
    icon("messages-square") +
    "<h2>" +
    "Plan with Codex</h2>" +
    modePicker(p.previewMode || "Hybrid", "visualMode(this.value)") +
    "</div>" +
    planField("brief", "Concept brief", "What are you imagining?") +
    "<div class=conversation>" +
    (f.chat || [])
      .map((m) => "<p><b>" + esc(m.role) + "</b><br>" + esc(m.text) + "</p>")
      .join("") +
    "</div>" +
    (!waiting ? roundUI(f, true) + decisionsUI(f) : "") +
    planField(
      "reply",
      "Your feedback",
      "Answer a question or describe what to change…",
    ) +
    (waiting
      ? replacing.has(f)
        ? "<p role=status>Regenerating discarded options…</p>"
        : "<p>Codex is thinking…</p>"
      : "<div class=chips>" +
        btn(
          f.chat?.length ? "Continue planning" : "Ask me a question",
          "askPlan(false)",
          "message-circle",
        ) +
        btn("Write prompt", "askPlan(true)", "pen-line") +
        "</div>") +
    (compact ? "" : (f.prompt ? planField("prompt", "Saved image prompt", "", 5) : "") +
    (waiting
      ? ""
      : (f.parentId && humanType(f.type)
          ? btn(
              "Generate character options",
              "renderConcept(true)",
              "users",
              "dark wide",
            )
          : "") +
        btn("Generate image", "renderConcept()", "sparkles", "primary wide"))) +
    "</section>"
  );
}
async function askPlan(finish) {
  const f = planForm(),
    game = p,
    style = page === 0;
  if (busy.has(f)) return;
  f.chat ??= [];
  if (f.reply?.trim()) {
    if (!f.more) rememberRound(f, f.reply, false);
    f.chat.push({ role: "You", text: f.reply });
    f.reply = "";
    f.dirty = true;
  }
  busy.add(f);
  save();
  draw();
  try {
    const result = JSON.parse(
      await post(
        "plan",
        JSON.stringify({
          finish,
          visualRound: !finish,
          moreOptions: f.more,
          project: game.name,

          gameBrief: gameBrief(style ? game.forms[0] : game.savedPlan || {}),
          style: style ? game.style : game.lock,
          type: style ? "Game art direction and cast lineup" : f.type,
          name: f.title,
          brief: f.brief,
          entity: entityData(f),
          camera: style ? undefined : cameraOf(f),
          selected: f.selected,
          blend: f.blend,
          sourceGuidance: f.guidance,
          sourceOrder: f.sources,
          conversation: f.chat,
          previousPrompt: f.prompt,
          images: [
            f.selected?.file,
            ...(f.sources || []),
            f.source,
            ...(style ? game.style.refs : game.savedPlan?.textOnlyLineup ? [] : game.lock.refs),
            !style && cameraOf(f).file,
            game.items.find(
              (x) => x.image && (style ? x.kind === 0 : x.concept === f.id),
            )?.image,
          ].filter(Boolean),
        }),
      ),
    );
    if (finish) {
      designModes.delete(f);
      f.prompt = result.text;
      delete f.round;
      f.promptRevision = game.rev;
      f.plannedBrief = f.brief;
      f.dirty = false;
    } else {
      f.chat.push({
        role: "Codex",
        text: result.question,
        choices: result.choices,
      });
      const ctx = visualContext(
        f,
        game,
        game.lock,
        [
          ...(f.sources || []).map((file) => ({
            file,
            role: guideRole(f, file),
          })),
          ...game.lock.refs.map((file) => ({
            file,
            role: styleRole(game.lock, file),
          })),
        ],
        [f.title, f.type, f.brief].filter(Boolean).join(" · "),
      );
      if (f.selected)
        ctx.references.unshift({
          file: f.selected.file,
          role: "Preserve " + f.selected.position + " character.",
        });
      applyCamera(ctx, cameraOf(f));
      buildRound(f, result, ctx, game === p);
    }
    delete f.more;
  } catch (e) {
    alert(e.message);
  } finally {
    busy.delete(f);
    save();
    draw();
    const box = $(".conversation");
    if (box) box.scrollTop = box.scrollHeight;
  }
}

const humanType = (t) =>
  /^(characters?|heroes|hero|units?|creatures?)$/i.test(t);
function organize(game) {
  for (const x of game.items)
    if ([3, 5, 6].includes(x.kind) && x.parent) x.variantId ??= x.parent;
  game.concepts ??= [];
  for (const item of game.items.filter(eligible)) {
    if (item.concept || item.cast || item.archived || !Number.isInteger(item.prompt?.style_version)) continue;
    const type = item.kind === 1 ? "Character" : item.prompt.type || "Asset";
    let root = game.concepts.find((r) => r.type === type && r.title === type);
    if (!root) {
      root = {
        id: crypto.randomUUID(),
        title: type,
        type,
        children: [],
        chat: [],
      };
      game.concepts.push(root);
    }
    const child = {
      id: crypto.randomUUID(),
      parentId: root.id,
      title: item.name,
      type,
      chat: [],
      prompt: item.prompt.direction,
      brief: item.prompt.direction,
      plannedBrief: item.prompt.direction,
      promptRevision: item.prompt.style_version,
    };
    (root.children ??= []).push(child);
    item.concept = child.id;
  }
  game.active ??= 0;
}
function newEntity() {
  if(!entitiesReady(p))return go(1);
  modal(
    "New entity",
    '<form onsubmit="createEntity(event)"><label>Entity name</label><input required autofocus placeholder="Character, Background, UI…" list=groups><datalist id=groups>' +
      [
        "Character",
        "Hero",
        "Unit",
        "Background",
        "UI",
        "Creature",
        "Prop",
        "Building",
        "Effect",
      ]
        .map((t) => "<option>" + t + "</option>")
        .join("") +
      "</datalist><p>Create a category with shared rules, then add individual designs inside it.</p>" +
      btn("Create entity", "", "folder-plus", "primary wide") +
      "</form>"+btn("New animation","dlg.close();startMotionEntity()","person-standing","wide"),
  );
}
function createEntity(e) {
  if(!entitiesReady(p))return go(1);
  e.preventDefault();
  const title = dlg.querySelector("input").value.trim();
  if (!title) return;
  if (p.concepts.some((r) => r.title.toLowerCase() === title.toLowerCase()))
    return toast("This entity already exists.");
  p.concepts.push({
    id: crypto.randomUUID(),
    title,
    type: title,
    chat: [],
    children: [],
  });
  dlg.close();
  selectConcept(p.concepts.length - 1);
}
function visit(i, j) {
  p.active = i;
  p.child = rootPlan().children[j].id;
  const idx = p.items.indexOf(unitCover(planForm())?.item);
  if (idx >= 0) return openDetail(idx);
  save();
  go(1,true);
}
function newChild(i) {
  detailId = null;
  p.active = i;
  rootPlan().closed = false;
  openCharacter();
  window.scrollTo(0, 0);
}
function entities() {
  if (!p.lock)
    return (
      "<h1>Entities</h1><p>Lock your style first.</p>" +
      btn("Open art style", "go(0)")
    );
  if (!p.concepts.length)
    return (
      "<h1>Entities</h1><section><h2>Create your first entity</h2><p>Start with a category like Character, UI or Background. You can plan it here and add individual designs inside.</p>" +
      btn("Create a folder", "newEntity()", "folder-plus", "primary") +
      "</section>"
    );
  const f = planForm(),
    root = rootPlan();
  const heading='<h1>'+esc(f.title || "New "+root.type.toLowerCase())+'</h1>';
  const setup="<section><label>" +
    esc(f.parentId ? root.type : "Entity") +
    ' name</label><input placeholder="Name this concept" value="' +
    esc(f.title) +
    '" oninput="planForm().title=this.value;save()"><label>Type · choose or write your own</label><input list=types value="' +
    esc(f.type) +
    '" oninput="planForm().type=this.value;planForm().dirty=true;save()"><datalist id=types>' +
    [
      "Character",
      "Hero",
      "Unit",
      "Background",
      "UI",
      "Creature",
      "Prop",
      "Building",
      "Effect",
    ]
      .map((t) => "<option>" + t + "</option>")
      .join("") +
    "</datalist>" +
    (f.source
      ? art(f.source, "delete planForm().source;save();draw()")
      : upload("Add references", "concept", true)) +
    "</section>" +
    referenceList(f.sources || [], false);
  if(f!==root)return heading+designTimeline(f,setup);
  return '<div class=row>'+heading+btn("Category settings","categorySettings()","settings","push")+'</div>'+gallery()+
    (settingsRoot===root?categoryEditor(root):"");
}
let settingsRoot;
function categorySettings(){settingsRoot=settingsRoot===rootPlan()?null:rootPlan();draw()}
function categoryEditor(root){
  return '<div class=grid><section><h2>Shared rules</h2><p>Apply these rules to future designs in '+esc(root.title)+'.</p>'+
    '<label>Category name</label><input value="'+esc(root.title)+'" onchange="if(this.value.trim()){rootPlan().title=this.value.trim();save();draw()}">'+
    '<label>Rules</label><textarea id=categoryRules rows=6 oninput="saveRules(this.value)">'+esc(root.rules??[root.brief,root.prompt].filter(Boolean).join("\n"))+'</textarea>'+
    btn("Suggest rules with Codex","suggestRules(this)","sparkles","wide")+'<div id=ruleSuggestion></div></section><div>'+cameraPanel(root)+'</div></div>';
}
function saveRules(value){
  const root=rootPlan();
  root.rules=value;
  for(const c of root.children||[])c.dirty=true;
  save();
}
async function suggestRules(button){
  const root=rootPlan(),box=$("#ruleSuggestion");
  button.disabled=true;box.textContent="Writing suggestions…";
  try{
    const response=JSON.parse(await post("plan",JSON.stringify({categoryRules:true,category:root.title,rules:$("#categoryRules").value,brief:p.lock.gameBrief,style:p.lock.direction,images:[]})));
    if(!box.isConnected)return;
    if(!response.rules)throw Error("Category suggestions need the updated server. Your saved rules still apply.");
    box.innerHTML='<p class=recordText>'+esc(response.rules)+'</p>'+btn("Apply rules","applySuggestedRules()","check","primary");
  }catch(e){box.textContent=e.message}
  finally{button.disabled=false}
}
function applySuggestedRules(){
  const input=$("#categoryRules");
  input.value=$("#ruleSuggestion p").textContent;saveRules(input.value);$("#ruleSuggestion").replaceChildren();
}
function choicePreview(choice){
  const index=["left","middle","right"].indexOf(choice.position);
  return '<span class=choicePreview><img alt="Selected '+esc(choice.position)+' design" src="'+esc(choice.file)+'" style="transform:translateX(-'+(100*index/3)+'%)"></span>';
}
function designRows(f){
  return p.items.filter(x=>x.concept===f.id&&!x.archived&&!x.demo&&!x.cast&&[1,2,7].includes(x.kind));
}
function sameChoice(a,b){
  return a?.file===b?.file && a?.position===b?.position;
}
function unitCover(f){
  const approved=designRows(f).find(x=>eligible(x)&&!x.options&&(!f.selected||sameChoice(f.selected,x.selection)||(!x.selection&&x.prompt?.references?.some(r=>r.file===f.selected.file))));
  if(approved)return {image:approved.image,item:approved};
  if(f.selected?.file)return {choice:f.selected};
}
function resumeDesign(index){
  const root=rootPlan();
  modal("Resume draft",root.children.map((c,j)=>unitCover(c)?"":btn(c.title||"Untitled","dlg.close();visit("+index+","+j+")","file-pen-line","wide")).join(""));
}
const designModes=new WeakMap();
function designMode(mode){
  designModes.set(planForm(),mode);
  draw();
  $("#designAction")?.scrollIntoView({block:"nearest"});
}
function designTimeline(f,setup){
  const all=designRows(f), rows=all.filter(x=>x.image).reverse();
  const latest=rows.at(-1), sheet=rows.findLast(x=>x.options);
  const choice=f.selected, mode=designModes.get(f);
  const waiting=busy.has(f)||all.some(x=>x.running);
  const result=latest&&!latest.options&&sameChoice(latest.selection,choice)?latest:null;
  const pick=sheet&&(!choice||mode==="pick"||(latest===sheet&&choice.file!==sheet.image&&sheet.id!==f.pickedFrom));
  const blocks=[];
  function done(label,content,expand=false){
    blocks.push('<li class=milestone><details '+(expand?'open':'')+'><summary>'+icon("check")+esc(label)+'<small>Done</small></summary>'+content+'</details></li>');
  }
  function next(label,html){
    blocks.push('<li id=designAction><section><h2>'+esc(label)+'</h2>'+html+'</section></li>');
  }
  const text=t=>'<p class=recordText>'+esc(t)+'</p>';
  if(rows.length||f.prompt){
    const plan=rows[0]?.planRecord||f;
    done("Planned with Codex",text(plan.brief||f.title)+(plan.chat||[]).map(m=>'<b>'+esc(m.role)+'</b>'+text(m.text)).join(""));
  }
  let previous="",lastChoice;
  function recordChoice(c,open){
    if(!c||sameChoice(lastChoice,c))return;
    done("Selected design · "+c.position,choicePreview(c),open);
    lastChoice=c;
  }
  for(const x of rows){
    recordChoice(x.selection,false);
    if(x.refinement)done("Refinement requested",text(x.refinement));
    if(x.prompt.direction!==previous)done(previous?"Prompt updated":"Image prompt saved",text(x.prompt.direction));
    previous=x.prompt.direction;
    if(x.options)done("Three options generated",pic(x.image));
    else{
      done(x.refinement?"Asset refined":"Asset created",pic(x.image),x===result);
      if(x.approved)done("Asset approved",text(x.name));
    }
  }
  if(!rows.length&&f.prompt)done("Image prompt saved",text(f.prompt),true);
  recordChoice(choice,!result&&!pick);
  const change=btn("Change selection","designMode('pick')","users");
  const refine=btn("Refine asset","designMode('refine')","pencil");
  const cancel=btn("Cancel","designMode('')","x");
  if(waiting)next("In progress",'<p role=status>Preparing artwork…</p>');
  else if(mode==="refine"){
    next("Refine asset",planField("refinement","What should change?","Describe what to keep and what to change…")+btn("Generate refinement","refineDesign()","sparkles","primary")+cancel);
  }else if(pick){
    next("Select one design",pic(sheet.image)+optionButtons(sheet,f)+btn("Generate new options","renderConcept(true)","refresh-cw")+(choice?cancel:""));
  }else if(result){
    next(result.approved?"Work on this asset":"Review asset",(result.approved?btn("Open "+result.name,"openDetail("+p.items.indexOf(result)+")","arrow-right","primary"):btn("Approve result","accept("+p.items.indexOf(result)+")","check","primary"))+refine+(sheet?change:""));
  }else if(choice){
    next("Create final asset",btn("Generate final asset","renderConcept()","sparkles","primary")+change);
  }else if(!f.prompt||mode==="plan"||f.round){
    next("Plan with Codex",setup+planning(f,true)+(!f.prompt?generateDesignActions(f):cancel));
  }else{
    next("Create artwork",generateDesignActions(f)+btn("Revise plan","designMode('plan')","pencil"));
  }
  return '<div class=designSteps><ol class=creationLog aria-label="Creation timeline">'+blocks.join("")+'</ol>'+((choice||result)?'<details><summary>Motion references</summary>'+motionSection(f)+'</details>':"")+'</div>';
}
function generateDesignActions(f){
  return (humanType(f.type)?btn("Generate character options","renderConcept(true)","users","dark wide"):"")+btn("Generate image","renderConcept()","sparkles","primary wide");
}
function refineDesign(){
  const f=planForm(),note=f.refinement?.trim();
  if(!note)return toast("Describe the change first.");
  renderConcept(false,note);
}
async function renderConcept(options = false,refinement="") {
  if(!planForm()?.parentId)return;
  const game = p,
    f = planForm(),
    name = f.title || f.type;
  if (
    !f.prompt ||
    f.reply?.trim() ||
    f.dirty ||
    f.promptRevision !== game.rev ||
    f.plannedBrief !== f.brief
  ) {
    await askPlan(true);
    if (f.dirty || !f.prompt || game !== p || page !== 1 || planForm() !== f)
      return;
  }
  const { refs, previewRoles, ...style } = game.lock;
  const references = (game.savedPlan?.textOnlyLineup ? [] : refs).map((file) => ({
    file,
    role: styleRole(game.lock, file),
  }));
  if (f.source)
    references.push({
      file: f.source,
      role: "Subject inspiration only, adapt to approved rendering.",
    });
  const prompt = {
    task: "Generate a single original still game design appropriate to this entity. No extra labels.",
    project: game.name,
    subject: name,
    type: f.type,
    style_version: game.rev,
    style,
    references,
    direction: f.prompt,
    feedback: f.reply || "",
  };
  try {
    const camera = structuredClone(cameraOf(f));
    prompt.entity = entityData(f);
    for (const file of f.sources || [])
      references.push({
        file,
        role: "Concept reference. " + guideRole(f, file),
      });
    if (f.parentId) {
      const parentImage = game.items.find(
        (x) => x.concept === f.parentId && x.approved && !old(x),
      );
      if (parentImage)
        references.push({
          file: parentImage.image,
          role: "Entity design connection, not exact identity.",
        });
    }
    if (f.selected)
      references.push({
        file: f.selected.file,
        role:
          "Use only the " +
          f.selected.position +
          " design as character identity. Preserve features unless feedback requests edits.",
      });
    if (options)
      prompt.task =
        "Generate one landscape concept sheet with three distinct design alternatives for this character. Left, middle, right. Equal spacing, full bodies, same camera and style, different shapes and costume details. No text.";
    else if (f.parentId && humanType(f.type))
      prompt.task =
        "One final full-body game character. No other figures or lettering.";
    applyChoices(prompt, f);
    applyCamera(prompt, camera);
    if(refinement){
      const previous=designRows(f).find(x=>!x.options&&x.image);
      prompt.direction=(previous?.prompt.direction||prompt.direction)+"\nRefinement: "+refinement;
      prompt.feedback=refinement;
    }
    const dir = await prepareArtwork(prompt);
    const item = {
      refinement,planRecord:structuredClone({brief:f.brief,chat:f.chat}),
      dir,
      id: crypto.randomUUID(),
      camera,
      selection: options ? undefined : structuredClone(f.selected),
      options,
      kind: options ? 7 : humanType(f.type) ? 1 : 2,
      motionRefs:structuredClone(f.motionRefs||[]),
      name,
      concept: f.id,
      prompt,
    };
    game.items.unshift(item);
    generate(item);
  } catch (e) {
    alert(e.message);
  }
}
const rootPlan = () => p.concepts[p.active];
function selectConcept(i) {
  settingsRoot=null;
  entityEditing=true;
  detailId = null;
  p.concepts[i].closed = false;
  window.scrollTo(0, 0);
  p.active = i;
  delete p.child;
  save();
  draw();
}
function openCharacter(id) {
  const root = rootPlan();
  root.children ??= [];
  if (!id) {
    const f = {
      id: crypto.randomUUID(),
      type: root.type,
      title: "",
      chat: [],
      parentId: root.id,
    };
    root.children.push(f);
    id = f.id;
  }
  p.child = id;
  save();
  draw();
}
function cameraOwner(f) {
  const id=f?.parentId||f?.concept;
  return id ? p.concepts.find(r=>r.id===id||r.children?.some(c=>c.id===id)) : f;
}
function entityAngle(f){
  const owner=cameraOwner(f);
  if(owner?.camera) return Number.isFinite(owner.camera.yaw)?owner.camera:null;
  return p.savedPlan?.viewAngle || p.savedPlan?.mix?.camera || null;
}
function cameraOf(f) {
  const owner=cameraOwner(f);
  return owner?.camera || mixCamera({viewAngle:entityAngle(f)}) ||
    {text:p.lock?.camera||"Eye-level three-quarter view, facing right, full body, orthographic."};
}
function itemCamera(item){
  const root=cameraOwner(item);
  return root ? cameraOf(root) : item.camera || cameraOf(null);
}
function setCamera(f,next){
  if(!f || f.parentId || !p.concepts.includes(f))return;
  const current=cameraOf(f);
  if(next && JSON.stringify(current)===JSON.stringify(next))return;
  f.previous=structuredClone(current);
  if(next)f.camera=structuredClone(next);else delete f.camera;
  delete f.cameraDraft;
  f.dirty=true;
  for(const child of f.children||[])child.dirty=true;
  save();draw();
}
function cameraPanel(f) {
  if(f.parentId)return "";
  const c=cameraOf(f);
  return '<section><h2>Shared camera · '+esc(f.title)+'</h2><p>Applies to new images of every item and variant in this folder.</p>'+
    cameraPicker({viewAngle:entityAngle(f)},true)+
    '<p>'+esc(c.text)+'</p>'+(c.file?pic(c.file):'')+
    (f.previous?btn("Use previous angle","setCamera(planForm(),planForm().previous)","undo","wide"):"")+
    "<details><summary>Change angle</summary>"+
    planField("cameraDraft","New angle","Side view, facing left, orthographic…")+
    btn("Lock new angle","lockText()","lock","wide")+
    upload("Lock angle from image","camera")+
    "<p>Only the viewpoint, projection and framing come from this image.</p></details></section>";
}
function scrollEntityCamera(){ $(".mixCamera")?.scrollIntoView({block:'center'}) }
function lockText() {
  const f = planForm(),
    text = f.cameraDraft?.trim();
  if (!text) return toast("Describe the new camera first.");
  setCamera(f, { text });
}
function applyCamera(prompt, c) {
  if (!c) return;
  prompt.camera_lock = {
    angle: c.text,
    priority:
      "This camera overrides any conflicting angle in the brief, project style, identity or design references. Preserve azimuth, elevation, projection and framing.",
  };
  prompt.style.camera = c.text;
  if (c.file) {
    prompt.references.push({
      file: c.file,
      role: "CAMERA ONLY. Match viewpoint, elevation, facing, perspective and framing precisely. Ignore design, colors, anatomy, pose and style.",
    });
    prompt.camera_lock.reference = prompt.references.length;
  }
}
function selectDesign(i, n) {
  const f = planForm(),
    item = p.items[i];
  designModes.delete(f);
  f.pickedFrom = p.items.find(x=>x.concept===f.id&&x.options&&x.image)?.id;
  f.selected = { file: item.image, position: ["left", "middle", "right"][n] };
  f.dirty = true;
  save();
  draw();
  $("#designAction")?.scrollIntoView({block:"nearest"});
}
function optionButtons(x, f) {
  return (
    "<div class=chips>" +
    ["left", "middle", "right"]
      .map((pos, n) =>
        btn(
          "Pick " + pos,
          "selectDesign(" + p.items.indexOf(x) + "," + n + ")",
          "",
          f.selected?.file === x.image && f.selected.position === pos
            ? "active"
            : "",
        ),
      )
      .join("") +
    "</div>"
  );
}
function entityData(f) {
  if (!f.parentId) return;
  const root = rootPlan();
  return {
    name: root.title,
    type: root.type,
    brief: root.rules??root.brief,
    prompt: root.rules===undefined?root.prompt:undefined,
    role: "Shared design family. Invent a distinct individual within this entity.",
  };
}
function guideRole(obj, file) {
  const guide = obj.guidance?.[file] || {};
  const tag = String.fromCharCode(
    65 + (obj.refs || obj.sources || []).indexOf(file),
  );
  return (
    "Reference " +
    tag +
    " · " +
    (guide.influence || "Blend equally") +
    ". " +
    (guide.notes || "") +
    " " +
    (obj.blend || "")
  );
}
function guideTarget() {
  return page === 0 ? p.style : planForm();
}
function updateGuide(i, key, value) {
  const obj = guideTarget(),
    src = (obj.refs || obj.sources)[i];
  obj.guidance ??= {};
  obj.guidance[src] ??= {};
  obj.guidance[src][key] = value;
  if (page === 1) obj.dirty = true;
  save();
}
function referenceList(list, style) {
  const obj = guideTarget();
  if (!list.length) return "";
  return (
    "<section><h2>Reference mix</h2><p>Use A, B or C in your feedback to describe which details to borrow or avoid.</p>" +
    list
      .map((file, i) => {
        const g = obj.guidance?.[file] || {};
        if (file === obj.board)
          return (
            "<label>Selected style · " +
            esc(obj.panel) +
            "</label>" +
            art(file, "removeRef(" + i + ")")
          );
        return (
          "<label>Reference " +
          String.fromCharCode(65 + i) +
          "</label>" +
          art(
            file,
            style
              ? "removeRef(" + i + ")"
              : "planForm().sources.splice(" +
                  i +
                  ",1);planForm().dirty=true;save();draw()",
          ) +
          '<select onchange="updateGuide(' +
          i +
          ",'influence',this.value)\">" +
          [
            "Blend equally",
            "Closer to this",
            "Subtle influence",
            "Move away from this",
          ]
            .map(
              (s) =>
                "<option " +
                (g.influence === s ? "selected" : "") +
                ">" +
                s +
                "</option>",
            )
            .join("") +
          '</select><textarea rows=2 placeholder="Keep the soft edges, avoid the oversized eyes…" oninput="updateGuide(' +
          i +
          ",'notes',this.value)\">" +
          esc(g.notes) +
          "</textarea>"
        );
      })
      .join("") +
    '<label>How should these work together?</label><textarea rows=3 placeholder="Between A and B, closer to B. Use only the palette from C." oninput="guideTarget().blend=this.value;if(page===1)planForm().dirty=true;save()">' +
    esc(obj.blend) +
    "</textarea></section>"
  );
}
async function demoPair() {
  const game = p,
    { refs, ...style } = game.lock;
  const prompt = {
    task: "Draw two entirely new, distinct original characters together in a single game lineup. Show the same scale, camera, rendering, light, linework and proportions for both. Different roles, costumes and silhouettes. Match approved references without repeating their cast. Neutral background. Full bodies with aligned feet. No labels.",
    style,
    style_version: game.rev,
    project: game.name,
    references: refs.map((file) => ({
      file,
      role: styleRole(game.lock, file),
    })),
  };
  try {
    const dir = await prepareArtwork(prompt);
    const item = {
      dir,
      id: crypto.randomUUID(),
      kind: 2,
      demo: true,
      name: "Style demo pair",
      prompt,
    };
    game.items.unshift(item);
    generate(item);
  } catch (e) {
    alert(e.message);
  }
}
function gameBrief(f, visual = false) {
  return {
    platform: f.platform,
    orientation: f.orientation,
    visibleObjects: f.visibleObjects || undefined,
    guidance: f.platform
      ? "Use this brief as current game context. Avoid repeating answered gameplay questions. Use visibleObjects only to assess readability at gameplay size, never as a count to draw. Consider team recognition only when teams are specified. Keep the requested preview grid and asset framing."
      : "",
    game: f.gameType,
    teams: f.teams,
    principles: (f.inspirations || [])
      .filter((r) => r.approved && (!visual || r.scope !== "Game design"))
      .map((r) => ({ scope: r.scope, use: r.takeaway, exclude: r.avoid })),
  };
}

function eligible(x) {
  return x?.approved && x.image && [1, 2].includes(x.kind) && !x.demo;
}
function owner(x) {
  return usableVariant(x)
    ? x
    : p.items.find(
        (a) => a.id === (x.variantId || x.parent) && usableVariant(a),
      );
}
function openDetail(i, exact = false) {
  if(!entitiesReady(p))return go(1);
  let x = p.items[i];
  if (!usableVariant(x)) return;
  const root = variantRoot(x);
  if (!exact && x === root)
    x =
      p.items.find(
        (a) =>
          a.id === root.activeVariant &&
          a.rootId === root.id &&
          usableVariant(a),
      ) || root;
  root.activeVariant = x.id;

  detailId = x.id;
  page = 1;
  subview = "Overview";
  x.gear ??= { type: "Accessory" };
  x.variation ??= { choice: root.kind === 1 ? "Attack" : "Custom" };
  const folder = p.concepts?.findIndex(
    (a) => a.id === x.concept || a.children?.some((c) => c.id === x.concept),
  );
  if (folder >= 0) {
    p.active = folder;
    p.concepts[folder].closed = false;
    p.child = p.concepts[folder].id === x.concept ? null : x.concept;
  }
  save();
  draw();
  window.scrollTo(0, 0);
}
function gallery() {
  const root=rootPlan(),i=p.active;
  let drafts=0;
  const cards=(root.children||[]).map((c,j)=>{
    const cover=unitCover(c);
    if(!cover){drafts++;return "";}
    return '<button onclick="visit('+i+','+j+')">'+(cover.choice?choicePreview(cover.choice):'<img alt="" src="'+esc(cover.image)+'">')+esc(c.title||"Untitled")+'</button>';
  });
  return (root.title?.trim().toLowerCase()==="units"?
    '<div class="chips">'+btn("Generate character","lockedCharacters()","sparkles","primary")+btn("Add from Playground","choosePlayUnit()","folder-plus")+'</div>':"")+
    '<div class=roster>'+cards.join("")+btn("New "+root.type.toLowerCase().replace(/^(unit|character|hero|creature)s$/, "$1"),"newChild("+i+")","plus")+'</div>'+
    (drafts?btn("Resume draft","resumeDesign("+i+")","file-pen-line"):"");
}
function related(base, kind) {
  return p.items
    .filter(
      (x) =>
        (x.variantId || x.parent) === base.id &&
        (!kind || x.kind === kind) &&
        x.image,
    )
    .map(
      (x) =>
        "<section><h3>" +
        esc(x.name) +
        "</h3>" +
        pic(x.image) +
        "<p>" +
        esc(x.prompt.direction) +
        "</p></section>",
    )
    .join("");
}
function detail() {
  const base = getParent(),
    hero = variantRoot(base).kind === 1,
    v = base.variation;
  const tabs = [
    "Overview",
    hero ? "Poses & variations" : "Variations",
    ...(hero ? ["Equipment"] : []),
    "Animations",
  ];
  let head =
    "<div class=row>" +
    "<h1>" +
    esc(variantRoot(base).name) +
    "</h1></div>" +
    (old(base)?"<small>Earlier style</small>":"") +
    variantStrip(base) +
    "<div class=chips>" +
    tabs
      .map((t, i) =>
        btn(
          t,
          "subview='" + t + "';draw()",
          t==="Animations"?"person-standing":["images", "layers", "backpack"][i],
          subview === t ? "active" : "",
        ),
      )
      .join("") +
    "</div>";
  if(subview==="Animations")return head+'<div class=row><h2>Animations</h2>'+
    btn("Video first","prepareVideo()","video","push")+
    btn("Choose motion","conceptMotion()","plus","primary")+
    '</div><div id=unitAnimations class=conceptGrid>Loading…</div>';
  if (subview === "New variant") return head + variantEditor(base);
  if (subview === "Overview")
    return (
      head +
      "<div class=grid><section>" +
      pic(base.image) +
      btn("Animate","animateItem(getParent())","person-standing","wide") +
      motionSection(base) +
      btn("Check gameplay size","inspectAsset("+p.items.indexOf(base)+")","images","wide") +
      (base.dir?btn("View request","handoff(getParent())","braces","wide"):"") +
      "<label>Design prompt</label><p>" +
      esc(base.prompt.direction) +
      "</p>" +
      (variantRoot(base).concept
        ? btn("Creation timeline", "go(1,true)", "pencil", "wide")
        : "") +
      "</section><div><h2>Saved artwork</h2>" +
      (related(base) ||
        "<p>Select a variation above to create the first study.</p>") +
      "</div></div>"
    );
  if (subview === "Equipment") return head + gear();
  if(hero&&!["Attack","Move","Idle"].includes(v.choice)) {v.poseNotes??={};v.poseNotes[v.choice]=v.notes;v.choice="Attack";v.notes=v.poseNotes.Attack||""}
  const choices = hero
    ? ["Attack", "Move", "Idle"]
    : /ui/i.test(base.prompt.type)
      ? ["Hover", "Pressed", "Disabled", "Selected", "Custom"]
      : /background|scene/i.test(base.prompt.type)
        ? ["Day", "Night", "Rain", "Winter", "Custom"]
        : ["Color", "Material", "Shape", "Custom"];
  return (
    head +
    "<div class=grid><section><h2>" +
    esc(base.name) +
    "</h2>" +
    pic(base.image) +
    "<div class=chips>" +
    choices
      .map((c) =>
        btn(
          c,
          "choosePose('" + c + "')",
          "",
          v.choice === c ? "active" : "",
        ),
      )
      .join("") +
    '</div>'+poseVideoInput(v.choice)+'<label>Direction</label><textarea id=poseDirection rows=3 placeholder="Describe the change…" oninput="getParent().variation.notes=this.value;save()">' +
    esc(v.notes) +
    "</textarea>" +
    miniPlanner(v) +
    (pendingPose(base,v.choice)?'<button class="primary wide" disabled>Generating '+esc(v.choice)+'…</button><p role=status><progress></progress> ImageGen is working. You can leave this page.</p>':btn(hero?"Generate pose":"Generate variation", "varyDesign()", "sparkles", "primary wide")) +
    "</section><div><h2>Saved "+esc(v.choice)+" poses</h2>" +
    poseGallery(base,v.choice) +
    "</div></div>"
  );
}
const posePreparing=new Set()
function matchesPose(x,id,choice){
  return x.kind===3&&(x.variantId||x.parent)===id&&(x.poseChoice||x.name?.split(" · ").at(-1))===choice
}
function pendingPose(base,choice){
  return posePreparing.has(base.id+":"+choice)||p.items.some(x=>matchesPose(x,base.id,choice)&&x.running)
}
function poseGallery(base,choice){
  const rows=p.items.filter(x=>matchesPose(x,base.id,choice))
  return rows.map((x,i)=>'<section><h3>'+esc(choice)+' · '+(rows.length-i)+'</h3>'+
    (x.running?'<p role=status>Generating pose…</p>':(x.image?pic(x.image):'<p role=alert>'+esc(x.error||"No result")+'</p>')+
    '<p>'+esc(x.prompt?.direction)+'</p>'+btn("Move to Trash","trashPose("+p.items.indexOf(x)+")","trash-2"))+'</section>').join("")||'<p>No saved '+esc(choice.toLowerCase())+' poses yet.</p>'
}
function trashPose(index){
  const x=p.items[index]
  if(!x||x.running||!matchesPose(x,getParent().id,getParent().variation.choice))return
  ;(p.poseTrash??=[]).unshift(x)
  p.items.splice(index,1);save();draw();toast("Pose moved to Trash")
}
function poseTrashRows(){
  return db.games.flatMap((game,g)=>(game.poseTrash||[]).map((x,i)=>({game,g,x,i})))
}
function restorePose(g,i){
  const game=db.games[g],x=game?.poseTrash?.[i]
  if(!x)return
  game.poseTrash.splice(i,1);game.items.unshift(x);dlg.close();save();draw();toast("Pose restored")
}
function studyKey(){
  return "pose-study/"+p.routeId+"/"+getParent().id+"/"+getParent().variation.choice
}
function rememberStudy(clip){
  try{sessionStorage.setItem(studyKey(),JSON.stringify(clip))}
  catch{toast("Reference too large to keep after refresh.")}
}
function restorePoseStudy(media){
  try{
    const clip=JSON.parse(sessionStorage.getItem(studyKey()))
    if(clip?.sheet)displayPoseStudy(media,clip)
  }catch{}
}
function choosePose(choice){
  const v=getParent().variation
  v.poseNotes??={}
  v.poseNotes[v.choice]=v.notes||""
  v.choice=choice
  v.notes=v.poseNotes[choice]||""
  save();draw()
}
function poseVideoInput(choice){
  return '<label>Pose reference · '+choice+'</label><div class=row><button onclick="pickAtlasPose()">Pick from Atlas</button><input id=poseFile aria-label="Image or video" type=file accept="image/png,image/jpeg,image/webp,video/*" onchange="loadPoseFile(this.files[0])"></div><small>Choose a clip or image, paste an image, or describe the pose below.</small><div id=poseMedia></div><small id=poseProgress></small>'
}
function pickAtlasPose(){
  const media=$("#poseMedia")
  conceptMotion(null,clip=>{
    dlg.close()
    if(!clip||!media.isConnected)return
    displayPoseStudy(media,clip)
  },true)
}
function displayPoseStudy(media,clip){
  rememberStudy(clip)
  const label=document.createElement("p")
  label.textContent=[clip.name,clip.clip].filter(Boolean).join(" · ")
  media.replaceChildren(label)
  const grid=document.createElement("div")
  grid.style.cssText="display:grid;grid-template-columns:repeat(4,1fr);gap:4px"
  media.append(grid)
  const source=new Image()
  source.onload=()=>{
    if(!grid.isConnected)return
    let selected=clip.selected??null
    const describe=document.createElement("button")
    describe.textContent="Let Codex choose and describe a pose"
    for(let i=0;i<16;i++){
      const button=document.createElement("button"),frame=document.createElement("canvas")
      frame.width=320;frame.height=256;frame.style.width="100%"
      frame.getContext("2d").drawImage(source,i%4*320,Math.floor(i/4)*256,320,256,0,0,320,256)
      button.style.cssText="padding:2px;display:block;min-width:0"
      button.append(frame,clip.samples[i].toFixed(2)+"s")
      button.classList.toggle("active",selected===i)
      button.onclick=()=>{
        if(describe.disabled)return
        selected=i;clip.selected=i;rememberStudy(clip)
        Array.from(grid.children).forEach((el,k)=>el.classList.toggle("active",selected===k))
        describe.textContent="Describe frame "+(i+1)
        label.textContent=clip.name+" · Frame "+(i+1)+" selected"
        describePose(describe,stillPose(frame))
      }
      grid.append(button)
    }
    if(selected!==null)describe.textContent="Describe frame "+(selected+1)
    describe.onclick=()=>describePose(describe,selected===null?clip:stillPose(grid.children[selected].firstChild))
    media.append(describe)
  }
  source.src=clip.sheet
}
function stillPose(image){
  const sheet=document.createElement("canvas")
  sheet.width=1280;sheet.height=1024
  const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height,s=Math.min(1280/w,1024/h)
  sheet.getContext("2d").drawImage(image,(1280-w*s)/2,(1024-h*s)/2,w*s,h*s)
  return {still:true,sheet:sheet.toDataURL()}
}
async function describePose(button,clip){
  const input=$("#poseDirection"),status=$("#poseProgress"),pose=getParent().variation.choice
  button.disabled=true
  const previous=button.textContent
  button.textContent="Describing pose…"
  status.textContent="Describing "+pose.toLowerCase()+" pose…"
  try{
    const {description}=JSON.parse(await post("describe-motion",JSON.stringify({pose,still:clip.still,duration:clip.duration,samples:clip.samples,sheet:clip.sheet})))
    if(!button.isConnected||!input.isConnected)return
    input.value=[input.value,description].filter(Boolean).join("\n")
    input.dispatchEvent(new Event("input",{bubbles:true}))
    status.textContent="Review the direction below before generating."
  }catch(e){status.textContent=e.message}
  finally{button.disabled=false;button.textContent=previous}
}
function loadPoseFile(file){
  if(!file)return
  const media=$("#poseMedia"),status=$("#poseProgress"),still=pasteTypes.includes(file.type)
  if(!still&&!file.type.startsWith("video/"))return toast("Choose an image or video.")
  const view=document.createElement(still?"img":"video"),button=document.createElement("button")
  const url=URL.createObjectURL(file)
  const watcher=new MutationObserver(()=>{
    if(!view.isConnected){watcher.disconnect();URL.revokeObjectURL(url)}
  })
  sessionStorage.removeItem(studyKey())
  media.replaceChildren(view,button)
  watcher.observe(document.body,{childList:true,subtree:true})
  status.textContent=""
  button.disabled=true
  view.style.cssText="display:block;width:100%;max-height:280px;object-fit:contain"
  view.onerror=()=>{status.textContent="Cannot open this file. Try PNG or MP4."}
  if(still){
    button.textContent="Describe pose"
    view.onload=()=>{button.disabled=false}
    button.onclick=()=>describePose(button,stillPose(view))
  }else{
    view.controls=true;view.muted=true;view.playsInline=true
    view.onloadeddata=()=>{button.disabled=false}
    button.textContent="Show 16 frames"
    button.onclick=()=>samplePoseVideo(view,button,file.name)
  }
  view.src=url
}
async function samplePoseVideo(video,button,name){
  const status=$("#poseProgress"),media=$("#poseMedia")
  button.disabled=true
  video.pause()
  try{
    const duration=video.duration
    if(!Number.isFinite(duration)||duration<=0)throw Error("Choose a playable video.")
    const sheet=document.createElement("canvas"),samples=[]
    sheet.width=1280;sheet.height=1024
    const ctx=sheet.getContext("2d"),scale=Math.min(320/video.videoWidth,256/video.videoHeight)
    const w=video.videoWidth*scale,h=video.videoHeight*scale
    for(let i=0;i<16;i++){
      if(!button.isConnected)return
      status.textContent="Reading frame "+(i+1)+" of 16"
      samples.push(duration*i/15)
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>done(new Error("Frame unavailable. Try a shorter clip.")),7000)
        function done(error){clearTimeout(timer);video.onseeked=null;error?reject(error):resolve()}
        video.onseeked=()=>done()
        video.currentTime=Math.min(samples[i],duration*.999)
      })
      ctx.drawImage(video,i%4*320+(320-w)/2,Math.floor(i/4)*256+(256-h)/2,w,h)
    }
    if(!button.isConnected)return
    status.textContent=""
    displayPoseStudy(media,{name,duration,samples,sheet:sheet.toDataURL()})
  }catch(e){status.textContent=e.message}
  finally{button.disabled=false}
}
function designStyle(base) {
  return old(base) ? p.history?.[base.prompt.style_version] || p.lock : p.lock;
}
async function varyDesign() {
  const base = getParent(),
    game = p,
    { choice, notes } = base.variation;
  if(pendingPose(base,choice))return toast("This pose is already generating")
  if (choice === "Custom" && !notes?.trim())
    return toast("Describe the variation first.");
  const { refs, ...style } = designStyle(base);
  const name = base.name + " · " + choice;
  const prompt = {
    project: p.name,
    style_version: base.prompt.style_version,
    task: "One still variation of the exact source design. Preserve identity, proportions, palette and all details unrelated to the requested change. No animation or frame sequence.",
    subject: name,
    type: base.prompt?.type || (base.kind === 1 ? "Character" : undefined),
    variation:
      { Move: notes?.trim()?"Movement pose as described":"Walking mid-stride", Death: "Non-graphic fallen defeat pose" }[
        choice
      ] || choice,
    direction: notes || "",
    style,
    references: [
      { file: base.image, role: "Exact source design" },
      ...refs.map((file) => ({
        file,
        role: styleRole(designStyle(base), file),
      })),
    ],
  };
  prompt.variant = {
    id: base.id,
    name: base.variantName || "Base",
    level: base.level || 0,
  };
  applyChoices(prompt, base.variation);
  applyCamera(prompt, itemCamera(base));
  const key=base.id+":"+choice
  posePreparing.add(key)
  try {
    draw()
    const dir = await prepareArtwork(prompt);
    const x = {
      dir,
      id: crypto.randomUUID(),
      parent: base.id,
      variantId: base.id,
      poseChoice:choice,
      kind: 3,
      name,
      prompt,
    };
    game.items.unshift(x);
    posePreparing.delete(key);generate(x);
  } catch (e) {
    posePreparing.delete(key);draw();alert(e.message);
  }
}


const artKeys = ["direction", "shape", "ink", "palette", "camera"];
function brainPanel() {
  const f = p.forms[0],
    pending = busy.has(f);
  const turns = (f.chat || [])
    .map(
      (m) =>
        '<div class="' +
        (m.role === "You" ? "answer" : "question") +
        '"><small>' +
        esc(m.role) +
        "</small><div>" +
        esc(m.text) +
        "</div></div>",
    )
    .join("");
  return (
    "<section id=styleRefs class=interview><div class=row>" +
    icon("messages-square") +
    "<h2>Brainstorm with Codex</h2>" +
    modePicker(p.previewMode || "Hybrid", "visualMode(this.value)") +
    "</div><p>" +
    modeInfo(p.previewMode || "Hybrid") +
    "</p>" +
    (pending
      ? ""
      : '<div class="row styleStage"><small>' +
        esc(artStages[f.round?.stage] || "Art direction") +
        "</small>" +
        btn(
          "Explore different art styles",
          "exploreStyles()",
          "palette",
          "push",
        ) +
        "</div>") +
    "<div id=artChat aria-live=polite>" +
    turns +
    (pending
      ? replacing.has(f)
        ? "<p role=status>Regenerating discarded options…</p>"
        : "<p>Codex is thinking…</p>"
      : f.brainError
        ? "<p>" + esc(f.brainError) + "</p>"
        : "") +
    "</div>" +
    (!pending && f.brainError
      ? btn("Retry", "brainTurn(planForm().retryReview)", "refresh-cw", "wide")
      : "") +
    (!pending && !f.brainError
      ? f.stylePaused
        ? "<p>Review your art style or refine another visual detail.</p>" +
          btn(
            "Refine art style",
            "brainTurn(false,'Ask about one unresolved shared visual detail.')",
            "palette",
            "wide",
          )
        : f.round
          ? roundUI(f, true)
          : "<div class=answers>" +
            (f.answers || [])
              .map((s, i) =>
                btn(s, "brainTurn(false,planForm().answers[" + i + "])"),
              )
              .join("") +
            "</div>"
      : "") +
    (f.round?.visual && !pending
      ? "<p>Send feedback to revise these options. Pick an option, keep the reference or skip to move on.</p>"
      : "") +
    '<textarea id=reply rows=2 aria-label="Message Codex" placeholder="Reply, ask a question or change direction…" oninput="planForm().reply=this.value;save()" onkeydown="if(event.key===\'Enter\'&&!event.shiftKey&&!event.isComposing){event.preventDefault();brainTurn()}">' +
    esc(f.reply) +
    "</textarea>" +
    (pending
      ? ""
      : "<div class=chips>" +
        btn("Send", "brainTurn()", "send", "primary") +
        upload("Add project references", "style", true) +
        "</div>") +
    (p.style.refs.length
      ? "<details><summary>Attached references (" +
        p.style.refs.length +
        ")</summary><div class=attachments>" +
        p.style.refs.map((r, i) => art(r, "removeRef(" + i + ")")).join("") +
        "</div></details>"
      : "") +
    (!pending ? decisionsUI(f) : "") +
    (f.summary
      ? "<div class=recap><small>Direction so far</small><p>" +
        esc(f.summary) +
        "</p></div>"
      : "") +
    "</section>"
  );
}
function showReview() {
  const f = p.forms[0];
  modal(
    "Review art style",
    "<p>" +
      esc(f.summary) +
      "</p>" +
      artKeys
        .map((k, i) =>
          p.style[k]
            ? "<label>" +
              [
                "Art direction",
                "Shapes & proportions",
                "Linework & lighting",
                "Palette",
                "Camera",
              ][i] +
              "</label><p>" +
              esc(p.style[k]) +
              "</p>"
            : "",
        )
        .join("") +
      "<p>" +
      (p.style.refs.length +
        (f.soleReference
          ? 0
          : chosenReferences(f).filter((r) => !p.style.refs.includes(r.file))
              .length)) +
      " reference images · " +
      (p.style.refs.length || chosenReferences(f).length
        ? "The selected references will be used for new artwork."
        : "This style will use the written direction alone.") +
      "</p>" +
      guidePanel(gameBrief(f, true)) +
      btn(
        "Preview gameplay",
        "dlg.close();prepare('gameplay')",
        "images",
        "wide",
      ) +
      btn("Preview final lineup", "dlg.close();prepare()", "images", "wide") +
      btn(
        "Keep brainstorming",
        "dlg.close();brainTurn()",
        "messages-square",
        "wide",
      ) +
      btn("Lock style", "dlg.close();approve()", "lock", "primary wide"),
  );
}
async function brainTurn(review = false, answer) {
  const game = p,
    f = p.forms[0];
  if (page !== 0 || busy.has(f) || !$("#artChat")) return;
  const reply = (answer ?? f.reply ?? "").trim();
  if (review || f.exploreAgain) delete f.more;
  else if (answer === undefined && f.round?.visual) {
    if (!reply && !f.brainError) return;
    f.more = true;
  }
  const revising = f.more && f.round?.visual;
  f.chat ??= [];
  if (reply) {
    if (!f.more && !f.exploreAgain && !review) rememberRound(f, reply, true);
    f.chat.push({ role: "You", text: reply });
    f.reply = "";
  }
  f.interviewStarted = true;
  f.retryReview = review;
  delete f.brainError;
  busy.add(f);
  save();
  draw();
  let success = false;
  try {
    const stage = explorationStage(f, game, reply, review);
    for (const decision of activeChoices(f)) await isolateStylePanel(decision);
    const recent = game.items.find(
      (x) => !x.kind && x.image && !x.prompt.gameplay,
    )?.image;
    const chosen = chosenReferences(f);
    const guide = revising ? f.round.guide : null;
    const images = [
      ...new Set(
        [
          ...game.style.refs,
          ...chosen.map((r) => r.file),
          ...(guide?.files || []),
          !guide && recent,
        ].filter(Boolean),
      ),
    ];
    const request = {
      brainstorm: true,
      artStage: {
        ...artStageBrief(stage, f),
        scope: styleScope,
        demonstration:
          "For visual questions include exampleSubject and focus as short plain strings. Invent a simple original game-appropriate character distinct from all references whose design makes this question easy to judge. Use the same example across A/B/C. For focus, tell the artist exactly where to look and what changes. Each option label must describe an observable, plausible difference at phone scale. Keep the example out of the shared style rules.",
        considerations: revising ? undefined : directorAgenda[stage],
      },
      moreOptions: f.more,
      review,
      project: game.name,

      brief: f.brief,
      game: gameBrief(f),
      style: game.style,
      conversation: f.chat,
      images,
      roles: images.map((src) =>
        guide?.files.includes(src)
          ? questionRole(guide, src)
          : chosen.find((r) => r.file === src)?.role ||
            (game.style.refs.includes(src)
              ? styleRole(game.style, src)
              : "Latest visual study. Ask what to keep or change. Do not assume approval."),
      ),
    };
    const ask = async () =>
      JSON.parse(await post("plan", JSON.stringify(request)));
    let result = await ask();
    const offTopic = (result) =>
      outsideStyle(result) || (!revising && missesStyleStage(result, stage));
    if (!review && offTopic(result)) {
      request.artStage.correction =
        "Return three project-specific choices for the exact requested phase. Keep the reference explanation. Avoid palette-only directions and unrelated details.";
      result = await ask();
    }
    if (f !== game.forms[0]) return;
    if (
      !review &&
      (offTopic(result) ||
        (result.readyForReview === true &&
          !revising &&
          !f.exploreAgain &&
          stage === "detail" &&
          !result.study))
    ) {
      if (revising)
        throw Error(
          "Codex went off topic. Retry to refine the same visual choice.",
        );
      delete f.exploreAgain;
      pauseStyle(f);
      return;
    }
    if (!review) delete f.stylePaused;
    stageResult(result, stage, f);
    delete f.exploreAgain;
    if (!revising) {
      for (const k of artKeys)
        if (typeof result[k] === "string") game.style[k] = result[k];
      f.summary = result.summary;
      f.prompt =
        artKeys
          .filter((k) => game.style[k])
          .map((k) => k + " — " + game.style[k])
          .join("\n") || result.summary;
    }
    f.answers = review
      ? []
      : result.choices.filter((s) => typeof s === "string").slice(0, 4);
    if (
      !review &&
      reply &&
      ["looks", "cast", "refine"].includes(result.study) &&
      game === p &&
      page === 0
    ) {
      f.treatments = Array.isArray(result.treatments)
        ? result.treatments.filter((t) => typeof t === "string")
        : [];
      await prepare(result.study === "looks" ? true : result.study);
    }

    if (!review && !(revising && result.study)) {
      f.chat.push({
        role: "Codex",
        text: result.question,
        choices: result.choices,
      });
      const context = visualContext(
        f,
        game,
        game.style,
        game.style.refs.map((file) => ({
          file,
          role: styleRole(game.style, file),
        })),
        f.summary || game.name,
      );
      if (!game.style.refs.length && recent)
        context.references.unshift({
          file: recent,
          role: "Use the same subject as the last study.",
        });
      buildRound(
        f,
        result,
        stylePreviewContext(game, f, context, result),
        !result.study && game === p,
      );
    }
    delete f.more;
    success = true;
  } catch (e) {
    f.brainError = e.message;
  } finally {
    busy.delete(f);
    save();
    if (p === game && page === 0 && f === game.forms[0]) {
      draw();
      if (success && review && !dlg.open) showReview();
      else if (!dlg.open) $("#reply")?.focus({ preventScroll: true });
    }
  }
}
const variantKinds = ["Upgrade", "Side variant", "Downgrade"];
const usableVariant = (x) =>
  eligible(x) || Boolean(x?.kind === 8 && x.approved && x.image);
function variantRoot(x) {
  return x.kind === 8 ? p.items.find((r) => r.id === x.rootId) : x;
}
function variantLabel(x) {
  return x.variantName || "Base";
}
function levelText(n = 0) {
  return "Level " + (n > 0 ? "+" : "") + n;
}
function variantStrip(base) {
  const root = variantRoot(base);
  const versions = p.items
    .filter((x) => x.rootId === root.id && x.kind === 8)
    .reverse();
  const list = [root, ...versions.filter(usableVariant)];
  const candidates = versions.filter(
    (x) => x.image && !x.approved && !x.archived,
  );
  return (
    "<section class=versions><div class=row><h2>Variants</h2><span class=tag>" +
    esc(variantLabel(base)) +
    " · " +
    levelText(base.level) +
    "</span>" +
    btn("New variant", "subview='New variant';draw()", "plus", "primary push") +
    "</div><div class=versionList>" +
    list
      .map(
        (x) =>
          '<button aria-pressed="' +
          (base === x) +
          '" onclick="openDetail(' +
          p.items.indexOf(x) +
          ',true)"><img src="' +
          x.image +
          '" alt=""><span>' +
          esc(variantLabel(x)) +
          "<small>" +
          levelText(x.level) +
          "</small></span></button>",
      )
      .join("") +
    "</div><p>" +
    (base.kind === 8
      ? esc(base.change) +
        " from " +
        esc(variantLabel(p.items.find((x) => x.id === base.sourceId))) +
        ". "
      : "") +
    "Equipment and studies belong to the selected variant.</p></section>" +
    candidates
      .map(
        (x) =>
          "<section class=candidate><div><small>Source</small>" +
          pic(p.items.find((a) => a.id === x.sourceId).image) +
          "</div><div><small>" +
          esc(x.change) +
          " · " +
          levelText(x.level) +
          "</small>" +
          pic(x.image) +
          "</div><div><h2>" +
          esc(x.variantName) +
          "</h2><p>" +
          esc(x.prompt.direction) +
          "</p>" +
          btn(
            "Approve variant",
            "accept(" + p.items.indexOf(x) + ")",
            "check",
            "primary wide",
          ) +
          btn(
            "Revise",
            "reviseVariant(" + p.items.indexOf(x) + ")",
            "pencil",
            "wide",
          ) +
          "</div></section>",
      )
      .join("")
  );
}
function reviseVariant(i) {
  const x = p.items[i],
    source = p.items.find((a) => a.id === x.sourceId);
  source.variantDraft = {
    change: x.change,
    title: x.variantName,
    notes: x.prompt.direction,
  };
  x.archived = true;
  openDetail(p.items.indexOf(source), true);
  subview = "New variant";
  draw();
}
function variantEditor(base) {
  const f = (base.variantDraft ??= { change: "Upgrade" });
  const next = (base.level || 0) + [1, 0, -1][variantKinds.indexOf(f.change)];
  return (
    "<div class=grid><section><h2>New variant</h2><p>Starting from " +
    esc(variantLabel(base)) +
    " · " +
    levelText(base.level) +
    "</p><div class=chips>" +
    variantKinds
      .map((c, i) =>
        btn(
          c,
          "getParent().variantDraft.change=variantKinds[" +
            i +
            "];save();draw()",
          ["arrow-up", "arrow-right", "arrow-down"][i],
          f.change === c ? "active" : "",
        ),
      )
      .join("") +
    "</div><label>Variant name · " +
    levelText(next) +
    '</label><input placeholder="Optional name" value="' +
    esc(f.title) +
    '" oninput="getParent().variantDraft.title=this.value;save()"><label>What changes?</label><textarea rows=4 placeholder="Describe what to change or let Codex suggest a design…" oninput="getParent().variantDraft.notes=this.value;save()">' +
    esc(f.notes) +
    "</textarea><p>The new variant keeps the identity, style and camera. It starts with its own empty equipment and pose collections.</p>" +
    miniPlanner(f) +
    btn("Generate variant", "makeVariant()", "sparkles", "primary wide") +
    "</section><section><h2>" +
    esc(base.name) +
    "</h2>" +
    pic(base.image) +
    "</section></div>"
  );
}
const creatingVariants = new WeakSet();
async function makeVariant() {
  const source = getParent(),
    game = p,
    root = variantRoot(source),
    f = source.variantDraft;
  if (creatingVariants.has(source)) return;
  const index = variantKinds.indexOf(f.change);
  const level = (source.level || 0) + [1, 0, -1][index];
  const existing = game.items.filter(
    (x) => x.rootId === root.id && !x.archived,
  );
  let title = f.title?.trim();
  if (!title) {
    let count = 1;
    do {
      title = f.change + " " + count++;
    } while (
      existing.some((x) => x.variantName.toLowerCase() === title.toLowerCase())
    );
  }
  if (
    [root, ...existing].some(
      (x) => variantLabel(x).toLowerCase() === title.toLowerCase(),
    )
  )
    return toast("Choose a unique variant name.");
  const { refs, ...style } = designStyle(source);
  const name = root.name + " · " + title;
  const prompt = {
    project: game.name,
    subject: name,
    type: root.prompt.type,
    style_version: source.prompt.style_version,
    style,
    task: "Generate one still of the same game design at the requested progression. Preserve identity, proportions, visual language, composition, pose and camera. No comparison sheet or added labels.",
    progression: {
      change: f.change,
      source: variantLabel(source),
      from: source.level || 0,
      to: level,
    },
    direction:
      f.notes?.trim() ||
      [
        "Show a more advanced, prestigious form with upgraded materials and recognizable motifs.",
        "Design an alternate theme with equivalent power, scale and complexity.",
        "Show a simpler earlier form with modest materials and fewer embellishments.",
      ][index],
    references: [
      {
        file: source.image,
        role: "Current variant. Evolve this exact design.",
      },
      ...refs.map((file) => ({
        file,
        role: styleRole(designStyle(source), file),
      })),
    ],
  };
  applyChoices(prompt, f);
  applyCamera(prompt, itemCamera(source));
  const x = {
    id: crypto.randomUUID(),
    kind: 8,
    rootId: root.id,
    sourceId: source.id,
    concept: root.concept,
    variantName: title,
    name,
    level,
    change: f.change,
    camera: structuredClone(itemCamera(source)),
    prompt,
  };
  creatingVariants.add(source);
  try {
    x.dir = await prepareArtwork(prompt);
    game.items.unshift(x);
    delete source.variantDraft;
    if (getParent() === source) subview = "Overview";
    await generate(x);
  } catch (e) {
    alert(e.message);
  } finally {
    creatingVariants.delete(source);
  }
}
function requestDelete() {
  const game = p;
  modal(
    "Delete project?",
    "<p>Move <strong>" +
      esc(game.name) +
      "</strong> and all its designs to Trash? You can restore them later. Local artwork files will be kept.</p><div class=row>" +
      btn("Cancel", "dlg.close()", "x") +
      btn("Move to Trash", "", "trash-2", "danger push") +
      "</div>",
  );
  dlg.querySelector(".danger").onclick = () => {
    const i = db.games.indexOf(game);
    if (i < 0 || game !== p) return dlg.close();
    db.trash ??= [];
    db.trash.unshift({ game, deletedAt: Date.now() });
    db.games.splice(i, 1);
    dlg.close();
    switchTo(Math.max(0, Math.min(i, db.games.length - 1)));
    toast("Project moved to Trash");
  };
}
async function trashView() {
  trashedMotions=await readMotionTrash();
  modal(
    "Trash",
    db.trash?.length || trashedMotions.length || poseTrashRows().length
      ? btn("Empty Trash", "confirmEmptyTrash()", "trash-2", "danger") +
        poseTrashRows().map(({game,g,x,i})=>'<div class="row trashRow"><b>'+esc(x.name)+'</b> · '+esc(game.name)+btn("Restore","restorePose("+g+","+i+")","undo","push")+'</div>').join("") +
        trashedMotions.map(({game,name},i)=>'<div class="row trashRow"><div><b>'+esc(name)+'</b><p>Animation · '+esc(game.name)+'</p></div>'+btn("Restore","restoreMotion("+i+")","undo","push")+'</div>').join("") +
        (db.trash||[])
          .map(
            ({ game, deletedAt }, i) =>
              '<div class="row trashRow"><div><b>' +
              esc(game.name) +
              "</b><p>" +
              new Date(deletedAt).toLocaleString() +
              "</p></div>" +
              btn("Restore", "restoreProject(" + i + ")", "undo", "push") +
              "</div>",
          )
          .join("")
      : "<p>Trash is empty.</p>",
  );
}
function confirmEmptyTrash() {
  const motions=trashedMotions.slice();
  const count = (db.trash?.length||0)+motions.length+poseTrashRows().length;
  if (!count) return trashView();
  const snapshot = JSON.stringify(db.trash);
  modal(
    "Empty Trash?",
    "<p>Permanently delete " + count + (count === 1 ? " item" : " items") + " including saved animations" +
      " from Trash? You cannot restore them afterward. Local artwork files and shared game research will be kept.</p><div class=row>" +
      btn("Cancel", "trashView()", "x") +
      btn("Delete permanently", "", "trash-2", "danger push") +
      "</div>",
  );
  const confirm = dlg.querySelector(".danger");
  confirm.onclick = async () => {
    confirm.disabled = true;
    try {
      await pending;
      const response = await fetch("state", {cache:"no-store"});
      if(response.headers.get("X-Workspace-Version")!==workspaceVersion)throw Error("Workspace changed. Reload before emptying Trash.");
      const latest = await response.json();
      if (snapshot !== JSON.stringify(latest?.trash) || snapshot !== JSON.stringify(db.trash))
        throw Error("Trash changed. Reload the workspace and review it again.");
      await purgeMotions(motions,db.trash||[]);
      if(db.trash?.length||poseTrashRows().length){
        for(const game of latest.games)delete game.poseTrash;
        latest.trash = [];
        await post("state", JSON.stringify(latest));
        for(const game of db.games)delete game.poseTrash;
        db.trash = [];
      }
      trashedMotions=[];
      dlg.close();
      draw();
      toast("Trash emptied");
    } catch (e) {
      confirm.disabled = false;
      toast(e.message);
    }
  };
}
function restoreProject(i) {
  const [{ game }] = db.trash.splice(i, 1);
  organize(game);
  upgradeInterview(game);
  db.games.push(game);
  dlg.close();
  switchTo(db.games.length - 1);
  toast("Project restored");
}
function trashButton() {
  const count=(db.trash?.length||0)+poseTrashRows().length+trashedMotions.filter(x=>db.games.includes(x.game)).length;
  return btn(
    "Trash"+(count?" ("+count+")":""),
    "trashView()",
    "trash-2",
  );
}
