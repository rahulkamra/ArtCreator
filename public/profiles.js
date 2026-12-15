let profile,profileGroup,profileTask="";
const profileButton = () =>
  btn("Atlas ↗","openProfiles()","scan-search") +
  btn("Playground", "openPlayground()", "sparkles","dest-6") +
  btn("Compare styles", "showCompare()", "columns-2","dest-compare")+
  btn("Settings","connectorPanel()","settings");

function openProfiles(i,tab){
 if(tab==="preview"&&db.profiles[i]){
   comparing=false;profile=db.profiles[i];profileGroup=tab;go(5);loadLab(profile);return;
 }
 window.open("/atlas","_blank","noopener");
}
function openExplorer(){window.open("/atlas","_blank","noopener")}
function drawProfiles(){
 workspaceMain().innerHTML="<header>ArtCreator · Studio</header>"+(page===6?playgroundPanel():comparing?comparePanel():labPanel(profile));
}
function visibleResource(a) {
  return (
    !["ui", "mockups", "vfx"].includes(a.group) &&
    packageGroup(a, a.group) === a.group
  );
}
function characterAssets(g) {
  return (g.assets || [])
    .filter((a) => a.group === "characters" && visibleResource(a))
    .map(({ name, file, group }) => ({ name, file, group }));
}
function profileCard(g, previous = {}) {
  const usable = g.sheets.length
    ? g.sheets.map((s) => s.file)
    : g.assets
        .filter((a) => a.group !== "unsorted" && a.group !== "other")
        .map((a) => a.file);
  return {
    ...previous,
    id: g.key,
    profileKey: g.key,
    title: g.title,
    url: g.url,
    shots: usable,
    shot: 0,
    scores: g.report.scores || {},
    labels: g.report.labels || [],
    fit: g.report.summary || "Saved research",
    gap: g.report.gap || "Only observed traits are plotted.",
    trait: g.report.trait || g.report.art || "",
    use: previous.use ?? true,
  };
}
function linkProfile(i) {
  if (!p) return;
  const g = db.profiles[i],
    f = p.forms[0];
  if (!g.sheets.length) return toast("Build contact sheets before linking.");
  if (busy.has(f)) return toast("Finish the current request first.");
  f.catalog ??= [];
  f.catalog = f.catalog.filter((c) => c.id !== g.key);
  f.catalog.unshift(profileCard(g));
  p.editing = true;
  f.castMode = true;
  f.researchDone = false;
  delete f.proposal;
  save();
  go(0);
  if (currentArtwork() !== f.baselineFile) measureCurrent();
}
function linkedPicker(f) {
  return (
    btn("Atlas ↗", "openProfiles()", "folder") +
    db.profiles
      .map((g, i) =>
        g.sheets.length && !f.catalog?.some((c) => c.profileKey === g.key)
          ? btn("Add " + g.title, "linkProfile(" + i + ")", "plus")
          : "",
      )
      .join("")
  );
}
function profileArtwork(c, key) {
  const g = db.profiles.find((v) => v.key === c.profileKey);
  return (
    g?.sheets.find((s) => s.category === categoryFor[key])?.file ||
    c.shots[c.shot]
  );
}
function packageGroup(item, fallback = "unsorted") {
  return /^res\/(?:mipmap[^/]*\/|drawable[^/]*\/(?:app_icon|ic_launcher))/i.test(
    item.name,
  )
    ? "other"
    : fallback;
}
function selectLabels(f) {
  const labels = mixLabels(f.styleLabels);
  return (
    "<details><summary>Visual labels · " +
    labels.length +
    " selected</summary><p>Choose any combination. A technique, mood and setting can coexist. The examples beside each label come from linked studies.</p>" +
    Object.entries(vocab)
      .map(
        ([family, tags], i) => !mixTagGroups.includes(family) ? "" :
          "<details><summary>" +
          esc(family) +
          "</summary><div class=chips>" +
          tags
            .map((s, j) => {
              const games = (f.catalog || [])
                .filter((g) => g.labels?.includes(s))
                .map((g) => g.title);
              return btn(
                s + (games.length ? " · " + games.join(", ") : ""),
                "toggleLabel(" + i + "," + j + ",this)",
                "",
                labels.includes(s) ? "active" : "",
              );
            })
            .join("") +
          "</div></details>",
      )
      .join("") +
    "</details>"
  );
}
function toggleLabel(i, j, el) {
  const f = researchForm(),
    tag = Object.values(vocab)[i][j],
    tags = new Set(mixLabels(f.styleLabels));
  if (!tags.delete(tag)) tags.add(tag);
  f.styleLabels = [...tags];
  el.classList.toggle("active", tags.has(tag));
  el.closest("details").parentElement.querySelector("summary").textContent =
    "Visual labels · " + tags.size + " selected";
  invalidateMix();
  save();
}
function scorecard(g) {
  const scores = g.report.scores || {};
  return (
    "<section><h2>Art axes</h2><p>" +
    Object.keys(scores).filter((k) => !axisGroups.UI.includes(k)).length +
    " of " +
    (Object.keys(axes).length - axisGroups.UI.length) +
    " traits scored. Both endpoints are visual choices. A higher score does not mean better art. A dash means there was insufficient evidence.</p>" +
    btn("Analyze style", "analyzeProfile()", "palette", "primary") +
    btn("Preview style", "profileTab('preview')", "images") +
    "<h3>Visual labels</h3>" +
    Object.entries(vocab)
      .map(([family, labels]) => {
        const matches = labels.filter((s) => g.report.labels?.includes(s));
        return matches.length
          ? "<p><b>" +
              esc(family) +
              "</b> · " +
              esc(matches.join(", ")) +
              "</p>"
          : "";
      })
      .join("") +
    Object.entries(axisGroups)
      .filter(([group]) => group !== "UI")
      .map(
        ([family, keys]) =>
          "<details " +
          (family === "Overall style" ? "open" : "") +
          "><summary>" +
          esc(family) +
          " · " +
          keys.filter((k) => validScore(scores[k])).length +
          "/" +
          keys.length +
          "</summary>" +
          keys
            .map((k) => {
              const [name, low, high] = axes[k],
                n = scores[k],
                source = Number(g.report.evidence?.[k]),
                e = g.evidence?.[source - 1];
              return (
                '<div class="axisMetric"><strong>' +
                esc(name) +
                '</strong><div><div class="axisLimits"><span>' +
                esc(low) +
                "</span><span>" +
                esc(high) +
                "</span></div>" +
                (validScore(n)
                  ? '<meter min=0 max=100 value="' + n + '"></meter>'
                  : "<hr>") +
                "</div><b>" +
                (validScore(n) ? n : "—") +
                "</b>" +
                (validScore(n) && e?.file
                  ? btn(
                      "Sheet " + source,
                      "zoomEvidence(" + (source - 1) + ")",
                      "images",
                    )
                  : "") +
                "</div>"
              );
            })
            .join("") +
          "</details>",
      )
      .join("") +
    '<details><summary>Research sources and scoring</summary><p>Codex estimates visible traits on a common 0–100 scale. These are design judgments. Review the source sheets before choosing targets. Categories draw on the <a href="https://cpb-us-e1.wpmucdn.com/sites.uw.edu/dist/2/3760/files/2019/09/VGMS_CV_VisualStyle_201506.pdf" target="_blank" rel="noreferrer">UW game metadata vocabulary</a>, <a href="https://www.getty.edu/education/for_teachers/curricula/landscapes/downloads/worksheet03.pdf" target="_blank" rel="noreferrer">Getty design principles</a> and <a href="https://cdn.steamstatic.com/apps/valve/2008/MIGS08_ConnectingVisualsToGameplay.pdf" target="_blank" rel="noreferrer">Valve visual design</a>. The numeric ranges are specific to ArtCreator.</p></details></section>'
  );
}
function zoomEvidence(i) {
  modal("Research sheet " + (i + 1), pic(profile.evidence[i].file));
}
