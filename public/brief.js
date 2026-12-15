const styleSubject = (f) => f.previewSubject || "Characters";
const styleNotes = (f) => f.subjectNotes?.[styleSubject(f)] || "";
// Convert legacy face and arm preferences into editable text.
const legacyPreferences={
  face:{
    auto:["From style",""],
    circle:["Circular","Round human faces with equal height and width, full cheeks and a continuous circular chin. No pointed chin or elongated face. Hair and headgear follow the round head."],
    oval:["Oval","Soft elongated oval faces with a gently rounded jaw."],
    square:["Square","Wide faces with a squared jaw and rounded corners."]
  },
  arms:{
    auto:["From style",""],
    hidden:["Hidden · floating hands","No visible arms, sleeves, elbows or arm stumps. Preserve shoulder width and torso mass. Tiny floating mitten hands beside the torso, with background visible between hand and body, including on riders. Props may touch the hands."],
    short:["Short arms","Short visible arms close to the sides with distinct hands. Preserve torso width."],
    visible:["Full arms","Visible articulated arms with readable elbows and hands. Preserve torso width."]
  }
};
function importCharacterNotes(f){
  const saved=f.bodySettings;
  if(!saved)return;
  const notes=f.subjectNotes??={};
  notes.Characters=[legacyPreferences.face[saved.face]?.[1],legacyPreferences.arms[saved.arms]?.[1],notes.Characters].filter(Boolean).join(" ");
  delete f.bodySettings;
}
const rigRule=f=>styleNotes(f).trim();
function updateSubjectNotes(value){
  const f=p.forms[0];
  (f.subjectNotes??={})[styleSubject(f)]=value;
  invalidateMix();save();
}
function previewCharacters(f) {
  if(styleSubject(f)!=="Characters")return [];
  const rows=(f.lineupText||"").split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if(rows.length!==1)return rows;
  const parts=rows[0].split(/\s*,\s*(?=an?\s+)/i);
  if(parts.length>=3 && /\bonly$/i.test(parts[0])){
    const rule=parts.shift();
    return parts.map(part=>part+" ("+rule+")");
  }
  return rows;
}
function sameLineup(f, version) {
  return styleSubject(f) !== "Characters" ||
    (previewCharacters(f).length > 0 &&
      JSON.stringify(version?.characters) === JSON.stringify(previewCharacters(f)));
}
function requireLineup(f) {
  if (styleSubject(f)!=="Characters" || previewCharacters(f).length) return true;
  const field=$("#lineupText");
  field?.focus();
  field?.setCustomValidity("Describe at least one character, one per line.");
  field?.reportValidity();
  return false;
}
function lineupRule(characters) {
  return "Draw exactly "+characters.length+" full-body subject(s), one per entry in characters, in listed order from left to right. Preserve each specified identity, species, role and clothing. A mounted role such as a horseman requires a visible rider on its mount, counted together as one entry. No unrelated companions, substitutions, extras or mascots. Reference images, research games and Design DNA supply rendering, proportions, palette and linework only. Ignore their subject matter, species, costumes, props and themes. The character list takes precedence over any conflicting feedback or reference.";
}
function editLineup(field) {
  const f=p.forms[0];
  field.setCustomValidity("");
  f.lineupText=field.value;
  invalidateMix();
  const version=p.items.find(x=>x.id===f.castId)?.cast;
  const changed=!sameLineup(f,version);
  const message=$("#lineupStatus");
  if(message)message.textContent=changed?"Generate to apply this list. The previous lineup will not be used.":"The preview uses this list.";
  save();
}
function migrateSubjectNotes(game) {
  const f = game.forms[0];
  importCharacterNotes(f);
  if (!f.hideArms) return;
  const prior = game.items.find(x => x.id === f.castId)?.cast;
  const notes = f.subjectNotes ??= {};
  const saved = prior?.construction || "";
  const prefix = prior?.extra && saved.endsWith(prior.extra)
    ? saved.slice(0, -prior.extra.length).trim() : saved;
  notes.Characters = [prefix, notes.Characters].filter(Boolean).join(" ");
  delete f.hideArms;
}
function studyGoal(f) {
  const subject = styleSubject(f);
  return (
    "Design one original game art preview for " +
    subject +
    ". " +
    (subject === "Match-three"
      ? "Show a readable match-three board sample with six clearly distinguishable piece shapes, tiles, blockers and a special piece at mobile scale. No characters or text."
      : "Show the requested subject at gameplay scale. No unrelated characters or labels.") +
    " Follow the shared palette, contours, shading, camera and finish of the selected mix. Apply these subject-specific requirements only to this preview type. " +
    rigRule(f)
  );
}
function changeSubject(value) {
  const f = p.forms[0];
  f.previewSubject = value;
  f.axis = "outline";
  delete f.proposal;
  save();
  draw();
}
function styleRulesPanel(f, choose) {
  const subject = styleSubject(f);
  return (
    "<section><h2>Style brief</h2>" +
    (choose
      ? '<label for="previewSubject">What should the preview show?</label><select id="previewSubject" onchange="changeSubject(this.value)">' +
        ["Characters", "Match-three", "Environment", "Props", "Custom"]
          .map(
            (s) =>
              "<option " +
              (s === subject ? "selected" : "") +
              ">" +
              s +
              "</option>",
          )
          .join("") +
        "</select>"
      : "") +
    (subject==="Characters" ?
      '<label for="lineupText">Characters in this preview</label><small>Required · One character per line, in display order. Describe who they are and what they wear. Reference games supply the art style only.</small>'+
      '<textarea required id="lineupText" rows="4" placeholder="Human knight in blue armor&#10;Fox scout with a green scarf&#10;Stone golem with glowing eyes" oninput="editLineup(this)">'+esc(f.lineupText||"")+'</textarea>'+
      '<small id="lineupStatus" role="status">'+(!choose&&!sameLineup(f,p.items.find(x=>x.id===f.castId)?.cast)?"Set your lineup here. The previous preview will not be used.":"")+'</small>':"")+
    '<label for="subjectNotes">Always apply to ' +
    esc(subject) +
    '</label><textarea id="subjectNotes" rows="6" placeholder="' +
    "Describe any recurring features, such as round faces, hidden arms and floating hands." +
    '" oninput="updateSubjectNotes(this.value)">' +
    esc(styleNotes(f)) +
    "</textarea><small>Saved for this subject. Your reference mix stays unchanged.</small></section>"
  );
}
