const mixFamilies = ["Overall style", "Color", "Linework", "Light", "Fidelity", "Characters"];
const mixTraits = new Set(mixFamilies.flatMap(name => axisGroups[name]));
const mixTagGroups = ["Image technique","Representation","Design influences","Mood","Palette relationships","Rendering","Lighting","Materials"];
const mixTags = new Set(mixTagGroups.flatMap(name => vocab[name]));
function mixAxis(f) {
  return mixTraits.has(f.axis) && (styleSubject(f)==="Characters" || !axisGroups.Characters.includes(f.axis)) ? f.axis : "outline";
}
function mixLabels(labels = []) {
  return labels.filter(t => mixTags.has(t));
}
function artMix(mix) {
  if (!mix) return mix;
  return {...mix, labels:mixLabels(mix.labels), axes:(mix.axes || []).filter(a=>mixTraits.has(a.trait))};
}
function visibleMixGroups(f) {
  return Object.entries(axisGroups).filter(
    ([name]) => mixFamilies.includes(name) && (styleSubject(f) === "Characters" || name !== "Characters"),
  );
}
function nextAxis(skip) {
  const f = researchForm(),
    list = visibleMixGroups(f).flatMap(([, keys]) => keys),
    key = mixAxis(f);
  if (skip) {
    delete f.targets?.[key];
    invalidateMix();
  }
  const next = list[list.indexOf(key) + 1];
  if (next) f.axis = next;
  save();
  draw();
  $(next ? "#axisQuestion" : "#mixNote")?.scrollIntoView({ block: "center" });
}
const researchForm = () => p.forms[0];
const validScore = (n) => Number.isFinite(n) && n >= 0 && n <= 100;
function editDirection() {
  const f=researchForm();
  p.editing=true;
  f.castMode=true;
  f.researchDone=false;
  if(!f.targets && f.mix?.axes) f.targets=Object.fromEntries(f.mix.axes.map(a=>[a.trait,a.target]));
  if(dlg.open)dlg.close();
  save();
  go(0);
  focusMix();
}
function focusMix(){
  const slider=$("#targetRange");
  if(!slider)return;
  slider.scrollIntoView({block:"center",behavior:"instant"});
}
function openResearch() {
  const f = researchForm();
  f.researchDone = false;
  delete f.proposal;
  save();
  draw();
  if (!f.castId && !f.mix && currentArtwork() !== f.baselineFile) measureCurrent();
}
function currentArtwork() {
  return (
    p.items.find((x) => x.id === researchForm().castId)?.image ||
    p.style.refs[0]
  );
}
function currentScores(f){
  const item=p.items.find(x=>x.id===f.castId);
  const saved=f.baselineFile===currentArtwork()?f.baseline:{};
  return {...saved,...(item?.image?item.cast?.scores:{})};
}
function sliderGap(key,target,base){
  if(!validScore(base)||!validScore(target)||Math.abs(target-base)<=sliderTolerance(key))return "";
  return "Off target by "+Math.abs(target-base)+" points. Target "+target+" · Artwork estimate "+base+".";
}
async function measureCurrent() {
  const f = researchForm(),
    src = currentArtwork();
  if (busy.has(f)) return;
  if (!src) {
    f.baseline = {};
    delete f.baselineFile;
    save();
    draw();
    return;
  }
  busy.add(f);
  f.pendingLabel = "Locating the current artwork on each axis…";
  draw();
  try {
    const goal =
      "Return baseline alongside summary as a flat object of visual estimates. Use the supplied trait keys. Each entry names the trait, endpoint 0 and endpoint 100. Estimate visible traits only. Omit absent categories. " +
      reviewAnchors+" "+JSON.stringify(Object.fromEntries([...mixTraits].map(k=>[k,axes[k]])));
    const data = JSON.parse(
      await post(
        "plan",
        JSON.stringify({
          brainstorm: true,
          review: true,
          artStage: { phase: "review", goal },
          conversation: [{ role: "You", text: goal }],
          images: [src],
          roles: ["Current artwork"],
        }),
      ),
    );
    if (!Object.values(data.baseline || {}).some(validScore))
      throw Error("Could not place this artwork. Retry the search.");
    f.baseline = data.baseline;
    f.baselineFile = src;
  } catch (e) {
    f.searchError = e.message;
  } finally {
    busy.delete(f);
    save();
    draw();
  }
}
async function findGames(more = false) {
  const game = p,
    f = researchForm();
  if (busy.has(f)) return;
  const baseline =
    game.items.find((x) => x.id === f.castId)?.image || game.style.refs[0];
  f.searchError = "";
  f.pendingLabel = "Finding comparable games and checking store screenshots…";
  busy.add(f);
  draw();
  try {
    const { games, baseline: scores } = JSON.parse(
      await post(
        "discover",
        JSON.stringify({
          game: f.gameType,
          orientation: f.orientation,
          search: f.searchNote,
          baseline,
          exclude: more ? f.catalog?.map((g) => g.title) : [],
        }),
      ),
    );
    if (!games.length)
      throw Error(
        "No close matches. Adjust the search or use your own artwork.",
      );
    const keep = (f.catalog || []).filter((g) => g.use || more);
    f.catalog = [
      ...keep,
      ...games.filter((g) => !keep.some((k) => k.id === g.id)),
    ];
    f.baseline = scores || {};
    f.baselineFile = baseline;
    delete f.proposal;
  } catch (e) {
    f.searchError = e.message;
  } finally {
    busy.delete(f);
    save();
    draw();
  }
}
function scoreRows(f, key) {
  return (f.catalog || [])
    .map((g, i) => ({ label: g.title, n: g.scores?.[key], i }))
    .filter((g) => f.catalog[g.i].use && validScore(g.n));
}
function axisView(f) {
  const key = mixAxis(f),
    [name, low, high] = axes[key],
    base = currentScores(f)[key],
    target = f.targets?.[key];
  const rows = scoreRows(f, key);
  if (validScore(base)) rows.push({ label: "Artwork estimate", n: base, i: -1 });
  return (
    "<div id=axisQuestion class=chips>" +
    visibleMixGroups(f)
      .map(([label, keys]) =>
        btn(
          label,
          "researchForm().axis=\'" + keys[0] + "\';draw()",
          "",
          keys.includes(key) ? "active" : "",
        ),
      )
      .join("") +
    "</div><div id=traits class=chips>" +
    visibleMixGroups(f).find(([, keys]) => keys.includes(key))[1]
      .map((k) => [k, axes[k]])
      .map(([k, [label]]) =>
        btn(
          label + (validScore(f.targets?.[k]) ? " · " + f.targets[k] : ""),
          "researchForm().axis=\'" + k + "\';draw()",
          "",
          key === k ? "active" : "",
        ),
      )
      .join("") +
    "</div><h3>" +
    name +
    " · " +
    (rows.length > 1
      ? "Which reference should we move closer to?"
      : "Where should we aim?") +
    "</h3><div class=axisArt>" +
    rows
      .map(
        (r) =>
          "<div>" +
          pic(
            r.i === -1 ? currentArtwork() : profileArtwork(f.catalog[r.i], key),
          ) +
          esc(r.label) +
          "</div>",
      )
      .join("") +
    "</div><div class=axisEnds><span>" +
    low +
    "</span><span>" +
    high +
    '</span></div><div id="scorePlot" style="--target:' +
    (target ?? 0) +
    '%" class="' +
    (validScore(target) ? "targetSet" : "") +
    '">' +
    rows
      .sort((a, b) => a.n - b.n)
      .map(
        (g) =>
          '<div class="scaleRow ' +
          (g.i === -1 ? "baseline" : "") +
          '"><button onclick="setTarget(' +
          g.n +
          ')" title="Set ' +
          name +
          " to " +
          g.n +
          '">' +
          esc(g.label) +
          " · " +
          g.n +
          '</button><div><i style="left:' +
          g.n +
          '%"></i></div></div>',
      )
      .join("") +
    "</div>" +
    (!validScore(base)
      ? "<p>No measured starting point for this trait.</p>"
      : "") +
    "<label for=targetRange>Target · " +
    name + ' <output id="targetValue" for="targetRange">' + (target ?? "Auto") + '</output>' +
    (validScore(base) ? ' · Artwork estimate ' + base : '') +
    '</label><div id="sliderGap" role="alert">'+sliderGap(key,target,base)+'</div>' + traitExamples(key) + '<input type=range min=0 max=100 step=0.5 id=targetRange value="' +
    (target ?? base ?? 50) +
    '" onkeydown="stepMixTarget(event)" oninput="setTarget(+this.value)"><p id=movement>' +
    esc(movement(f, key)) +
    "</p>" +
    (validScore(base)
      ? btn("Keep current", "setTarget(" + base + ");nextAxis(false)", "check")
      : "") +
    btn("Next trait", "nextAxis(false)", "arrow-right", "primary") +
    btn("Skip trait", "nextAxis(true)", "skip-forward") +
    btn(
      "Reset this trait",
      "delete researchForm().targets?.[mixAxis(researchForm())];delete researchForm().proposal;save();draw()",
      "undo",
    )
  );
}
function movement(f, key) {
  const t = f.targets?.[key],
    base = currentScores(f)[key];
  if (!validScore(t))
    return "No target set. Drag the slider or click a game to match its position.";
  return (
    "Target " +
    t +
    " · " +
    scoreRows(f, key)
      .map((g) => {
        const d = Math.abs(t - g.n),
          delta = Math.abs(base - g.n) - d;
        return (
          (d === 0
            ? "Aligned with "
            : !validScore(base)
              ? d + " points from "
              : delta > 0
                ? "Closer to "
                : delta < 0
                  ? "Farther from "
                  : "Same distance from ") + g.label
        );
      })
      .join(" · ")
  );
}
function stepMixTarget(event) {
  const delta = {ArrowLeft:-1, ArrowDown:-1, ArrowRight:1, ArrowUp:1}[event.key];
  if (!delta || event.shiftKey) return;
  event.preventDefault();
  setTarget(Math.max(0,Math.min(100,event.target.valueAsNumber+delta)));
}
function setTarget(n) {
  const f = researchForm(),
    key = mixAxis(f);
  (f.targets ??= {})[key] = n;
  $("#targetRange").value = n;
  $("#targetValue").value = n;
  $("#sliderGap").textContent=sliderGap(key,n,currentScores(f)[key]);
  $("#scorePlot").style.setProperty("--target", n + "%");
  $("#scorePlot").classList.add("targetSet");
  $("#traits .active").textContent = axes[key][0] + " · " + n;
  $("#movement").textContent = movement(f, key);
  invalidateMix();
  save();
}
function invalidateMix() {
  refreshLabels(researchForm());
  delete researchForm().proposal;
  $("#proposal")?.remove();
  refreshMixAdvice(researchForm());
}
function researchStudio(f) {
  const games = f.catalog || [],
    pending = busy.has(f);
  return (
    "<h1>Find your art direction</h1>" +
    (!pending && (f.castId || f.mix) ? btn("Edit art direction","focusMix()","sliders-horizontal","wide") : "") +
    (!pending && p.lock ? btn("Restore approved style","restoreDraft()","undo","wide") : "") +
    briefBar(true) +
    (pending ? "" : styleRulesPanel(f, true)) +
    (pending
      ? "<section role=status>" +
        esc(f.pendingLabel || "Preparing the lineup…") +
        "</section>"
      : "<section><h2>1 · Choose researched games</h2><div class=chips>" +
        linkedPicker(f) +
        "</div><details><summary>Optional gameplay search · store screenshots only</summary><p>Store screens give context. Use the research library for standalone units.</p>" +
        '<label for=searchNote>What should the games have in common?</label><textarea id=searchNote rows=2 placeholder="Two armies on screen, red vs blue, clear individual units" oninput="researchForm().searchNote=this.value;save()">' +
        esc(f.searchNote) +
        "</textarea><div class=chips>" +
        btn("Find games", "findGames()", "search", "primary") +
        (games.length
          ? btn("Find more", "findGames(true)", "refresh-cw")
          : "") +
        "</div></details>" +
        (f.searchError ? "<p role=alert>" + esc(f.searchError) + "</p>" : "") +
        "<div class=gameGrid>" +
        games
          .map(
            (g, i) =>
              '<article><img referrerpolicy="no-referrer" src="' +
              esc(g.shots[g.shot]) +
              '" alt="' +
              esc(g.title) +
              '" onclick="zoom(this)"><h3><a target=_blank rel=noreferrer href="' +
              esc(g.url || "#") +
              '">' +
              esc(g.title) +
              "</a></h3><p>" +
              esc(g.fit) +
              "</p><p><b>Limit</b> · " +
              esc(g.gap) +
              "</p><p>" +
              esc(g.trait) +
              "</p>" +
              (!g.profileKey
                ? btn(
                    "Research this game",
                    "openProfiles()",
                    "folder",
                    "wide",
                  )
                : "") +
              btn(
                g.use ? "Remove from mix" : "Add to mix",
                "toggleGame(" + i + ")",
                g.use ? "check" : "plus",
                g.use ? "active wide" : "wide",
              ) +
              "</article>",
          )
          .join("") +
        "</div></section>" +
        "<section><h2>2 · Tune your mix</h2><div class=attachments>" +
        p.style.refs
          .map((s, i) => art(s, "removeRef(" + i + ");invalidateMix()"))
          .join("") +
        "</div>" +
        upload("Add project references", "style", true) +
        mixAdvicePanel(f) +
        "<p>Visual labels describe the broad style. Use sliders to fine-tune individual traits.</p>" +
        selectLabels(f) +
        cameraPicker(f) +
        ("<p>Codex estimates traits from available artwork on a 0–100 scale. " +
          (currentArtwork()
            ? "The blue dot estimates the artwork. The orange dashed line tracks your chosen slider value."
            : "") +
          "</p>" +
          (currentArtwork() !== f.baselineFile
            ? btn("Update starting point", "measureCurrent()", "refresh-cw")
            : "") +
          axisView(f)) +
        '<label for=mixNote>What should stay or change?</label><textarea id=mixNote rows=2 oninput="researchForm().mixNote=this.value;invalidateMix();save()">' +
        esc(f.mixNote) +
        "</textarea>" +
        btn("Preview direction", "planMix()", "palette", "primary wide") +
        (f.castId
          ? btn(
              styleSubject(f) === "Characters" ? "Return to lineup" : "Return to preview",
              "researchForm().researchDone=true;save();draw()",
              "undo",
              "wide",
            )
          : "") +
        "</section>" +
        (f.proposal && sameLineup(f,f.proposal)
          ? "<section id=proposal><h2>3 · Proposed direction</h2>" +
            btn("Edit sliders","focusMix()","sliders-horizontal","wide")+"<p>" +
            esc(f.proposal.summary) +
            "</p>" +
            artKeys
              .map((k) =>
                f.proposal[k]
                  ? "<p><b>" + esc(k) + "</b> · " + esc(f.proposal[k]) + "</p>"
                  : "",
              )
              .join("") +
            btn(
              styleSubject(f) === "Characters" ? "Approve direction and generate lineup" : "Approve direction and generate preview",
              "approveMix()",
              "check",
              "primary wide",
            ) +
            "</section>"
          : ""))
  );
}
function toggleGame(i) {
  const g = researchForm().catalog[i];
  g.use = !g.use;
  invalidateMix();
  save();
  draw();
}
function planningMix(mix,guide,textOnly=false){
  return {...mix,axes:guide.instructions,priority:guide.priority,labels:[...mix.labels],games:mix.games.map(g=>({...g,screenshot:textOnly?undefined:g.screenshot,borrow:guide.clean(g.borrow)}))};
}
function currentMix(f){
    const selected = (f.catalog || []).filter((g) => g.use);
    const mix = {
      camera: mixCamera(f),
      labels: labelState(f).labels,
      axes: Object.entries(f.targets || {}).filter(([k])=>mixTraits.has(k) && (styleSubject(f)==="Characters" || !axisGroups.Characters.includes(k))).map(([k, target]) => ({
        trait: k,
        range: axes[k].slice(1),
        target,
        from: currentScores(f)[k],
        benchmarks: scoreRows(f, k).map((g) => [g.label, g.n]),
      })),
      games: selected.map((g) => ({
        profileKey: g.profileKey,
        screenshot: g.shots?.[g.shot],
        title: g.title,
        url: g.url,
        borrow: g.note ?? g.trait,
      })),
      notes: f.mixNote,
    };
    return mix;
}
async function planMix() {
  const game = p,
    f = researchForm();
  if (busy.has(f)||!requireLineup(f)) return;
  const characters=previewCharacters(f);
  f.pendingLabel =
    "Combining the selected traits into a direction for your review…";
  busy.add(f);
  delete f.searchError;
  draw();
  try {
    const mix = currentMix(f);
    const textOnly=!!characters.length && !!f.textOnlyLineup;
    const refs = textOnly ? [] : game.style.refs.filter(file=>!characters.length || !game.items.some(x=>x.cast&&x.image===file)).map((file) => ({
      file,
      role: "Project art style only. Do not borrow subject identities or themes.",
    }));
    const prior = game.items.find(
      (x) =>
        x.id === f.castId &&
        (x.cast.subject || "Characters") === styleSubject(f) && sameLineup(f,x.cast),
    )?.image;
    if (prior && !textOnly) refs.push({ file: prior, role: "Current lineup to refine." });
    const guide=sliderGuide(mix.axes);
    const designDNA = guide.dna(await mixReferences(f, mix, refs,textOnly));
    const goal =
      styleSubject(f) !== "Characters"
        ? studyGoal(f)
        : lineupRule(characters)+" Plan the rendering of the listed characters. Keep the five reusable style fields independent of character identities. Explain the chosen visual traits in plain language.";
    const result = JSON.parse(
      await post(
        "plan",
        JSON.stringify({
          brainstorm: true,
          review: true,
          game: gameBrief(f, true),
          artStage: {
            phase: "review",
            goal,
            mix: planningMix(mix,guide,textOnly),
            designDNA,
            construction: rigRule(f),
            subject: styleSubject(f),
            characters,
          },
          conversation: [{ role: "You", text: goal }],
          images: refs.map((r) => r.file),
          roles: refs.map((r) => guide.clean(r.role)),
        }),
      ),
    );
    f.proposal = { ...result, mix, characters };
    if (mix.camera) f.proposal.camera = mix.camera.text;
  } catch (e) {
    f.searchError = e.message;
  } finally {
    busy.delete(f);
    save();
    draw();
    $("#proposal")?.scrollIntoView({ block: "center" });
  }
}
function approveMix() {
  const f = researchForm();
  if (!f.proposal||!requireLineup(f)) return;
  if(!sameLineup(f,f.proposal))return toast("Preview the direction again for your current lineup.");
  f.mix = artMix(f.proposal.mix);
  f.researchDone = true;
  save();
  makeCast(false, {...f.proposal, mix:f.mix});
}
