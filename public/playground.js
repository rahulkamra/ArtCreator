const playgrounds = new Map();
function showApprovedStyle(game){
  if(!game.lock||!game.editing)return;
  game.pausedStyle=structuredClone({form:game.forms[0],style:game.style,rev:game.rev});
  game.forms[0]=structuredClone(game.savedPlan||{notes:""});
  game.style=structuredClone(game.lock);
  game.editing=false;
}
function resumeStyleDraft(game){
  if(!game.pausedStyle||game.pausedStyle.rev!==game.rev)return;
  game.forms[0]=game.pausedStyle.form;
  game.style=game.pausedStyle.style;
  game.editing=true;
  delete game.pausedStyle;
}
function switchStyleView(){
  if(p.editing)showApprovedStyle(p);else resumeStyleDraft(p);
  save();go(0);
}
function lockedCharacters(){
  const index=projectStyles().findIndex(g=>g.project===p&&g.lock);
  if(index<0)return toast("Lock a character style first.");
  return openPlayground(db.profiles.length+index);
}
function storePlayUnit(g,row,title){
  const game=g.project;
  if(!game||!entitiesReady(game)||g.lock!==game.lock||!row?.image||
     (row.lockedVersion&&row.lockedVersion!==game.playStyleId))throw Error("Open the approved project style first.");
  const existing=game.items.find(x=>!x.archived&&x.image===row.image&&x.concept&&x.approved);
  if(existing)return existing;
  title=title.trim();
  if(!title)throw Error("Enter a character name.");
  let root=game.concepts.find(c=>c.title?.toLowerCase()==="units");
  if(!root){
    root={id:crypto.randomUUID(),title:"Units",type:"Units",children:[],chat:[],camera:game.savedPlan?.viewAngle};
    game.concepts.push(root);
  }
  root.children??=[];
  if(root.children.some(c=>c.title?.toLowerCase()===title.toLowerCase()))throw Error("Choose another name. This unit already exists.");
  const child={id:crypto.randomUUID(),parentId:root.id,type:root.type,title,chat:[],brief:row.subjects};
  const unit={id:crypto.randomUUID(),kind:1,concept:child.id,name:title,image:row.image,dir:row.dir,
    approved:true,camera:root.camera,prompt:{style_version:game.rev,project:game.name,subjects:row.subjects,references:[]}};
  root.children.push(child);
  game.items.unshift(unit);
  return unit;
}
async function choosePlayUnit(){
  const g=projectStyles().find(s=>s.project===p&&s.lock);
  if(!g)return toast("Open an approved character style first.");
  try{
    const rows=JSON.parse(await post("previews",JSON.stringify({key:g.key,playground:true})));
    if(p!==g.project||!entitiesReady(p))return;
    const available=rows.filter(r=>r.image&&(!r.lockedVersion||r.lockedVersion===p.playStyleId)&&
      !p.items.some(x=>!x.archived&&x.image===r.image&&x.concept&&x.approved));
    modal("Add from Playground",available.length?'<div class="roster">'+available.map((r,i)=>
      '<button data-unit="'+i+'"><img alt="" src="'+esc(r.image)+'">'+esc((r.subjects||"Character").slice(0,60))+'</button>').join("")+'</div>':"<p>No unsaved characters for this style yet.</p>");
    dlg.querySelectorAll("[data-unit]").forEach(b=>b.onclick=()=>{
      dlg.close();addPlayUnit(g,available[Number(b.dataset.unit)]);
    });
  }catch(e){toast(e.message)}
}
function addPlayUnit(g=playGame,row=playgrounds.get(g.key).rows[playgrounds.get(g.key).selected]){
  const open=unit=>{p=g.project;db.current=db.games.indexOf(p);openDetail(p.items.indexOf(unit),true)};
  const existing=g.project.items.find(x=>!x.archived&&x.image===row.image&&x.concept&&x.approved);
  if(existing)return open(existing);
  modal("Add to Units",'<form id="unitSave"><label>Character name<input required maxlength="70" autofocus></label><p>Save this artwork as the selected character in '+esc(g.project.name)+' → Entities → Units.</p><button class="primary">Confirm and open character</button></form>');
  dlg.querySelector("#unitSave").onsubmit=e=>{
    e.preventDefault();
    try{
      const unit=storePlayUnit(g,row,e.target.querySelector("input").value);
      dlg.close();open(unit);
    }catch(err){dlg.querySelector("#msg").textContent=err.message}
  };
}
let playGame;
function projectStyles() {
  const styles = [];
  for (const game of db.games) {
    const current = game.items.find(x=>x.id===game.forms[0].castId && x.image && x.cast);
    const locked = game.lock;
    const approved = locked && game.items.find(x=>x.cast && x.image &&
      (game.savedPlan?.castId ? x.id===game.savedPlan.castId : locked.refs?.includes(x.image)));
    function add(item, lock) {
      const subject = item?.cast.subject || lock?.ruleSubject || "Characters";
      if (subject !== "Characters") return;
      const file = item?.image || lock?.refs?.at(-1);
      if (!file && !lock?.direction && !lock?.artBrief) return;
      const version = lock ? "Locked v"+game.rev : "Draft";
      const id = item?.id || game.playStyleId || "legacy-"+Array.from(JSON.stringify(lock)).reduce(
        (hash,c)=>Math.imul(hash^c.codePointAt(0),16777619)>>>0,2166136261).toString(16)+"-"+game.rev;
      styles.push({key:"style-"+id, title:game.name+" · "+version, project:game,
        version, item, lock, file});
    }
    if(current && current!==approved) add(current);
    if(locked) add(approved,locked);
  }
  return styles;
}
function playCurrentCast(){
  const index=projectStyles().findIndex(s=>s.project===p && s.item?.id===p.forms[0].castId);
  if(index>=0) openPlayground(db.profiles.length+index);
}
function approvedReference(g){
  const lock=g.lock||g.project?.lock;
  return lock?.refs?.find(file=>/approved cast/i.test(lock.previewRoles?.[file]||"")) || lock?.refs?.at(-1);
}
function benchmark(g){
  const file=g.project?.styleBenchmark;
  return file && file===approvedReference(g) ? file : undefined;
}
function setPlaySource(g,mode){
  if(g.project){
    if(mode==="benchmark")g.project.styleBenchmark=approvedReference(g);
    else delete g.project.styleBenchmark;
    g.project.textOnlyCharacters=mode==="settings";
    save();
  }
  const v=playgrounds.get(g.key);
  if(v)v.settingsOnly=mode==="settings";
  draw();
}
function applyProjectStyle(prompt,g){
  if(g.lock && entitiesReady(g.project))prompt.lockedVersion=g.project.playStyleId
  const source=g.item?.prompt, rules=g.lock || g.item.cast.rules;
  const file=benchmark(g);
  if(file && !prompt.settingsOnly){
    const role="Visual style benchmark only. Match the reference's proportions, line thickness and colors, shadow shapes, material finish, scale, floating hands and tiny feet. Do not transfer its identity, haircut, clothing, weapons or pose.";
    Object.assign(prompt,{
      project:g.project.name,style_version:g.version,projectStyle:true,
      references:[{file,role}],characters:[prompt.subjects],
      style:{camera:rules.camera,direction:g.project.lock?.direction},
      construction:rules.construction||g.item?.cast?.construction,
      priorities:"The attached artwork defines the shared visual language. The subject description determines personality, silhouette and equipment. Draw a different teammate who could stand beside the reference at the same scale. Keep the selected facing through eyes, head, body and both feet. Show only the new unit."
    });
    delete prompt.characterAssets;
    delete prompt.researchStyle;
    return;
  }
  const targets=rules.visualTargets || source?.visualTargets || targetRules(g.item?.cast.mix);
  const guide=sliderGuide(targets);
  const {refs,previewRoles,...style}=rules;
  Object.assign(prompt,{
    project:g.project.name,style_version:g.version,projectStyle:true,
    style:{...guide.style(style),gameBrief:g.lock?.gameBrief ?? gameBrief(g.project.forms[0],true)},visualTargets:targets,sliderInstructions:guide.instructions,
    sliderPriority:guide.priority,visualLabels:rules.visualLabels || source?.visualLabels || [],
    designDNA:source?.designDNA || [],construction:rules.construction || g.item?.cast.construction || "",bodySettings:rules.bodySettings||g.item?.cast.bodySettings,
    characters:[prompt.subjects],
    priorities:"Draw only the single new character described in subjects. Use the saved direction, camera and target settings. Transfer only shared visual traits from the lineup. Never reproduce its cast or layout. Explicit targets override conflicting features in the example."
  });
  delete prompt.characterAssets;
  delete prompt.researchStyle;
}
function playReference(g) {
  if(g.project)return benchmark(g)||g.file;
  return (
    [...(g.evidence || []), ...(g.sheets || [])].find(
      (x) => x.category === "characters" && x.file,
    )?.file || g.assets?.find((x) => x.group === "characters" && x.file)?.file
  );
}
function playReady(g) {
  if(g.project)return true;
  return g.report?.scores && playReference(g);
}
async function openPlayground(index) {
  const projects=projectStyles();
  playGame =
    [...db.profiles,...projects][index] ||
    (page===0 && projects.find(s=>s.project===p)) ||
    (page===5 && db.profiles.includes(profile) && profile) ||
    projects.find(s=>s.key===playGame?.key) ||
    (db.profiles.includes(profile) && profile) ||
    (db.profiles.includes(playGame) && playGame) ||
    db.profiles.find(playReady) ||
    projects[0] || db.profiles[0];
  const g = playGame;
  if (!g) return go(6);
  if (!playgrounds.has(g.key))
    playgrounds.set(g.key, { text: "", rows: [], selected: 0 });
  const v = playgrounds.get(g.key);
  if(g.project&&!g.file)v.settingsOnly=true;
  if(g.project)v.settingsOnly=!!g.project.textOnlyCharacters||!playReference(g);
  if (v.loaded || v.loading || !playReady(g)) return go(6);
  v.loading = true;
  go(6);
  try {
    v.rows = JSON.parse(
      await post("previews", JSON.stringify({ key: g.key, playground: true })),
    );
    if(!g.project)v.roster = await post("roster-sample", JSON.stringify({key:g.key})).then(JSON.parse).catch(()=>[]);
    v.loaded = true;
  } catch (e) {
    v.error = e.message;
  } finally {
    v.loading = false;
    if (page === 6 && playGame === g) draw();
  }
}
function playgroundStyle(report) {
  const dimensions = {};
  for (const [group, keys] of Object.entries(axisGroups)) {
    dimensions[group] = keys.map((key) => {
      const [label, low, high] = axes[key];
      const value = report.scores[key];
      return {
        key,
        label,
        low,
        high,
        score: Number.isFinite(value) ? value : null,
      };
    });
  }
  return {
    direction: report.trait,
    art: report.art,
    characters: report.characters,
    labels: report.labels || [],
    scale:
      "Each score runs from 0 (low endpoint) to 100 (high endpoint). Null means unmeasured. Use the cast reference for unknowns. Apply character-relevant traits. UI, backgrounds, composition and effects give context only. Do not add scenery, interface elements or particles.",
    dimensions,
  };
}
function playgroundPanel() {
  const g = playGame;
  const title = "<h1>Playground</h1>";
  if (!g)
    return (
      title +
      "<section><p>Research a game to use its art style here.</p>" +
      btn("Research a game", "openProfiles()", "search") +
      "</section>"
    );
  const v = playgrounds.get(g.key),
    row = v.rows[v.selected];
  const styles = db.profiles
    .map(
      (game, i) =>
        `<option value="${i}" ${game === g ? "selected" : ""}>${esc(game.title)}${playReady(game) ? "" : " · Needs research"}</option>`,
    )
    .join("");
  const mine=projectStyles().map((s,i)=>`<option value="${db.profiles.length+i}" ${s.key===g.key?"selected":""}>${esc(s.title)}</option>`).join("");
  const picker = `<label for="playStyle">Art style</label><select id="playStyle" onchange="openPlayground(Number(this.value))">${styles?'<optgroup label="Research games">'+styles+'</optgroup>':""}${mine?'<optgroup label="My art styles">'+mine+'</optgroup>':""}</select>${g.project?'<p>Uses the saved '+(g.lock?'locked style':'lineup and its saved settings')+'. Playground results stay in this style’s history.</p>':""}`;
  if (!playReady(g))
    return (
      title +
      "<section>" +
      picker +
      (g.report?.scores && !playReference(g)
        ? "<p>Research finished without a usable character reference. This game has no cast available for generation.</p>"
        : "<p>This style needs character references and an art analysis.</p>") +
      btn(
        "Open research",
        "openProfiles(db.profiles.indexOf(playGame))",
        "search",
      ) +
      "</section>"
    );
  return (
    title +
    `<div class="labLayout playLayout"><section>${picker}
  <label for="playMode">Style source</label>
  <select id="playMode" onchange="setPlaySource(playGame,this.value)" ${v.running?"disabled":""}>
    <option value="images" ${(g.project?!g.file:!playReference(g))?"disabled":""}>Settings and reference images</option>
    ${approvedReference(g)?'<option value="benchmark" '+(benchmark(g)?'selected':'')+'>Match approved artwork</option>':""}
    <option value="settings" ${v.settingsOnly?"selected":""}>Settings only · text to image</option>
  </select>
  ${benchmark(g)&&!v.settingsOnly?'<p>Project default · Match this artwork’s style and give each new character a distinct identity.</p><img width="112" alt="Approved style reference" src="'+esc(benchmark(g))+'">':""}
  ${v.settingsOnly?"<p>Generation uses text only. The reviewer sees generated candidates and written style rules. One automatic retry if needed.</p>":""}
  <label for="playPrompt">Describe your character</label>
  ${v.running || v.loading ? "" : upload("Choose picture", "play-character")}
  ${v.picture ? `<div class="chips"><img width="64" height="64" style="max-width:64px;object-fit:contain" src="${esc(v.picture)}" alt="Character concept">${btn("Undo description", "undoPlayDescription()", "undo")}</div>` : ""}
  <textarea rows="6" id="playPrompt" placeholder="A sleepy red panda courier with a yellow scarf and an oversized satchel" oninput="playgrounds.get(playGame.key).text=this.value" ${v.running ? "readonly" : ""}>${esc(v.text)}</textarea>
  <button class="primary wide" onclick="generateCharacterPreview()" ${v.running || v.loading ? "disabled" : ""}>${v.describing ? "Describing…" : v.running ? "Generating…" : "Generate character"}</button>
  <p role="status" id="playStatus">${esc(v.error || (v.running ? v.stage || "Preparing your character…" : "Paste a picture to describe the character. The selected art style controls the look."))}</p>
  ${row ? playCast(g) : ""}</section>
  <div><section>${
    row
      ? `<h2>Your character</h2>${row.settingsOnly?"<p>Settings only · No reference images sent</p>":""}<a target="_blank" rel="noopener" href="${esc(row.image)}"><img class="playResult" alt="Generated character" src="${esc(row.image)}"></a><p>${esc(row.subjects)}</p>
  <div class="chips"><button onclick="repeatPlayResult()" ${v.running || v.loading ? "disabled" : ""}>Generate again</button>
  ${g.lock&&entitiesReady(g.project)&&(!row.lockedVersion||row.lockedVersion===g.project.playStyleId)?btn(g.project.items.some(x=>!x.archived&&x.image===row.image&&x.concept&&x.approved)?"Open character":"Add to Units","addPlayUnit()","folder-plus","primary"):""}
  ${canAnimateResult(g,row) ? '<button onclick="animatePlayResult()">Animate</button>' : ""}
  ${row.dir ? btn("View timeline", "openGenerations(playgrounds.get(playGame.key).rows[playgrounds.get(playGame.key).selected].dir)", "history") : ""}
  <button onclick="deletePlayResult()" ${v.running || v.loading ? "disabled" : ""}>${icon("trash-2")}Delete generation</button></div>`
      : playCast(g)
  }
  ${row && v.roster?.length ? rosterCheck(v,row) : ""}
  ${v.rows.length ? `<h3>Character history</h3><div class="labHistory">${v.rows.map((r, i) => `<button class="${i === v.selected ? "active" : ""}" onclick="selectPlayResult(${i})" aria-label="View character ${i + 1}"><img src="${esc(r.image)}" alt=""></button>`).join("")}</div>` : ""}
  </section></div></div>`
  );
}
function rosterCheck(v,row) {
  const size=v.sampleSize||64, total=v.roster.length;
  const peers=Array.from({length:Math.min(4,total)},(_,i)=>v.roster[((v.offset||0)+Math.floor(i*total/4))%total]);
  peers.splice(Math.floor(peers.length/2),0,{name:"Generated",file:row.image});
  return `<div id="rosterCheck"><h3>Compare at gameplay size</h3>
    <div class="chips">${[32,64,96].map(n=>btn(n+" px","updateRosterCheck("+n+")","",size===n?"active":"")).join("")}
    ${total>4?btn("Other characters","updateRosterCheck()","shuffle"):""}</div>
    <div class="sampleRow" style="--unit:${size}px">${peers.map(p=>`<a href="${esc(p.file)}" target="_blank" rel="noopener"><img src="${esc(p.file)}" alt="${esc(p.name)}"><small>${p.file===row.image?"Generated":esc(p.name)}</small></a>`).join("")}</div>
    <small>Local comparison only. Changing the sample leaves your prompt unchanged.</small></div>`;
}
function updateRosterCheck(size) {
  const v=playgrounds.get(playGame.key);
  if(size)v.sampleSize=size;
  else v.offset=((v.offset||0)+1)%v.roster.length;
  $("#rosterCheck").outerHTML=rosterCheck(v,v.rows[v.selected]);
}
function undoPlayDescription() {
  const v = playgrounds.get(playGame.key);
  if (v.running || v.loading) return;
  v.text = v.previousText;
  v.picture = null;
  draw();
}
async function describePlayCharacter(file) {
  const g = playGame,
    v = playgrounds.get(g.key);
  if (v.running || v.loading) return;
  v.running = true;
  v.describing = true;
  v.stage = "Codex is describing your character…";
  v.error = "";
  draw();
  try {
    const picture = await post("upload", file);
    const { text } = JSON.parse(
      await post(
        "plan",
        JSON.stringify({ describeCharacter: true, images: [picture] }),
      ),
    );
    if (!text?.trim() || text.trim() === "NO_CHARACTER")
      throw Error("No character found. Try a clearer picture.");
    v.previousText = v.text;
    v.picture = picture;
    v.text = text.trim();
  } catch (e) {
    v.error = e.message;
  } finally {
    v.running = false;
    v.describing = false;
    v.stage = "";
    if (page === 6 && playGame === g) draw();
  }
}
function playCast(g) {
  if(g.project && !g.file)return "<h2>"+esc(g.title)+"</h2><p>Text-only direction</p>";
  const file = esc(playReference(g));
  return `<h2>${esc(g.title)}</h2><a href="${file}" target="_blank" rel="noopener"><img src="${file}" alt="Research character reference"></a>`;
}
function selectPlayResult(i) {
  const v = playgrounds.get(playGame.key);
  if (v.loading) return;
  v.selected = i;
  draw();
}
function repeatPlayResult() {
  const v = playgrounds.get(playGame.key);
  if (v.loading || v.running) return;
  v.text = v.rows[v.selected].subjects;
  v.picture = null;
  return generateCharacterPreview();
}
async function deletePlayResult() {
  const g = playGame,
    v = playgrounds.get(g.key),
    row = v.rows[v.selected];
  if (!row || v.loading || v.running) return;
  if (
    !confirm(
      "Delete this generation from Playground history? The image file will stay on disk.",
    )
  )
    return;
  v.loading = true;
  v.error = "";
  draw();
  try {
    v.rows = JSON.parse(
      await post(
        "delete-generation",
        JSON.stringify({ key: g.key, image: row.image }),
      ),
    );
    v.selected = Math.max(0, Math.min(v.selected, v.rows.length - 1));
    if (!v.text.trim()) v.text = row.subjects;
  } catch (e) {
    v.error = e.message;
  } finally {
    v.loading = false;
    if (page === 6 && playGame === g) draw();
  }
}
async function generateCharacterPreview() {
  const g = playGame,
    v = playgrounds.get(g.key),
    subjects = v.text.trim();
  if (v.running || v.loading || !playReady(g)) return;
  if (!subjects)
    return ($("#playPrompt").focus(), toast("Describe your character first."));
  const prompt = {
    kind: "Playground character",
    profileKey: g.key,
    referenceGame: g.title,
    subjects,
    composition:
      "Exactly one original character, full body centered in a relaxed idle pose on a plain light background. Leave clear margins. No text, UI, grid, extra subjects or comparisons.",
    style:
      "Match the reference cast's proportions, shape language, camera, lighting, linework and finish. Invent a new identity and silhouette. Do not copy a character from the reference.",
    researchStyle: g.project ? undefined : playgroundStyle(g.report),
    settingsOnly: !!v.settingsOnly,
    characterAssets: v.settingsOnly || g.project ? [] : characterAssets(g),
    references: v.settingsOnly ? [] : [
      { file: playReference(g), role: "Character style and camera only" },
    ],
  };
  if(g.project)applyProjectStyle(prompt,g);
  v.running = true;
  v.stage = "";
  v.error = "";
  draw();
  try {
    let dir;
    const image = await generateResearchImage(prompt, (stage) => {
      v.stage = stage;
      if (page === 6 && playGame === g && $("#playStatus"))
        $("#playStatus").textContent = stage;
    }, prepared => dir=prepared);
    v.rows.unshift({ image, subjects, dir, lockedVersion:prompt.lockedVersion, settingsOnly: prompt.settingsOnly });
    v.selected = 0;
  } catch (e) {
    v.error = e.message;
  } finally {
    v.running = false;
    if (page === 6 && playGame === g) draw();
  }
}
