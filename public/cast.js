function startCast() {
  const f = p.forms[0];
  f.castMode = true;
  save();
  draw();
  openResearch();
}
function castStudio(f) {
  if (!f.researchDone) return researchStudio(f);
  const versions = p.items.filter((x) => x.cast);
  const isCast = styleSubject(f) === "Characters";
  const current = versions.find((x) => x.id === f.castId);
  const pending = busy.has(f) || current?.running;
  return (
    "<div class=row><h1>Art style</h1><span class=tag>" +
    esc(styleSubject(f)) +
    "</span></div>" +
    briefBar(true) +
    '<section class="castStudio"><h2>Does this fit your game?</h2><p>Compare the cast with your reference. Check the proportions, linework and finish across different characters.</p>' +
    '<div class="castImages">' +
    (p.style.refs.length
      ? '<aside class="castSources"><small>References</small>' +
        p.style.refs
          .map((src, i) => art(src, "removeRef(" + i + ")"))
          .join("") +
        "</aside>"
      : "") +
    '<div class="castResult">' +
    (current?.image ? pic(current.image) : "") +
    (pending
      ? "<p role=status>" +
        (busy.has(f)
          ? "Codex is preparing the direction…"
          : isCast ? "Drawing the lineup…" : "Drawing the preview…") +
        "</p>"
      : "") +
    (current?.image ? "<p>" + esc(current.cast.summary) + "</p>" : "") +
    "</div></div>" +
    (!pending
      ? btn("Edit art direction", "editDirection()", "palette", "wide")
      : "") +
    (current?.image && !pending ? (isCast ? btn("Generate character", "playCurrentCast()", "sparkles", "primary") : "") + studyControls(current) : "") +
    (pending
      ? ""
      : "<div class=chips>" +
        versions
          .map((v, i) =>
            v.image
              ? btn(
                  "Version " + (versions.length - i),
                  "selectCast(" + p.items.indexOf(v) + ")",
                  "",
                  v === current ? "active" : "",
                )
              : "",
          )
          .join("") +
        "</div>" +
        (f.castError || current?.error
          ? "<p role=alert>" + esc(f.castError || current.error) + "</p>"
          : "") +
        styleRulesPanel(f, false) +
        (current?.cast?.rigWarning
          ? "<p role=alert>" + esc(current.cast.rigWarning) + "</p>"
          : "") +
        '<label for="castFeedback">What should stay or change?</label><textarea id="castFeedback" rows="3" placeholder="Keep the proportions. Give the cast softer lines and simpler clothing." oninput="p.forms[0].castFeedback=this.value;save()">' +
        esc(f.castFeedback) +
        "</textarea>" +
        (isCast?'<label><input type="checkbox" style="width:auto" onchange="p.forms[0].textOnlyLineup=this.checked;save()" '+(f.textOnlyLineup?'checked':'')+'> Regenerate from feedback and style settings only</label><p>Excludes all images from planning and drawing. The reviewer sees only the new results.</p>':"")+
        "<div class=chips>" +
        btn(
          isCast
            ? current?.image && sameLineup(f,current.cast)
              ? "Refine lineup"
              : "Generate lineup"
            : "Refine preview",
          "makeCast()",
          "refresh-cw",
          "primary",
        ) +
        (current?.image
          ? btn(
              isCast ? "Redraw from brief" : "Try another example",
              "makeCast(true)",
              "users",
            ) +
            btn(
              isCast ? "Review this lineup" : "Review preview",
              "reviewCast()",
              "check",
              "primary",
            )
          : "") +
        "</div>" +
        upload("Add project references", "style", true) +
        "<details><summary>Other options</summary>" +
        btn(
          "Compare individual style choices",
          "p.forms[0].castMode=false;save();draw()",
          "palette",
        ) +
        (p.lock
          ? btn("Restore approved style", "restoreDraft()", "undo")
          : "") +
        "</details>") +
    "</section>"
  );
}
function selectCast(i) {
  const f = p.forms[0];
  f.castId = p.items[i].id;
  const version = p.items[i].cast;
  f.previewSubject = version.subject || "Characters";
  if(version.characters?.length) f.lineupText=version.characters.join("\n");
  delete f.proposal;
  if(f.previewSubject==="Characters")f.bodySettings=structuredClone(version.bodySettings||{});
  (f.subjectNotes ??= {})[f.previewSubject] = version.bodySettings ? version.extra||"" : version.construction ?? version.extra ?? "";
  importCharacterNotes(f);
  f.mix = artMix(p.items[i].cast.mix);
  f.labelOverrides=structuredClone(version.labelOverrides ?? Object.fromEntries((f.mix?.labels||[]).map(t=>[t,true])));
  f.styleLabels=Object.keys(f.labelOverrides).filter(t=>f.labelOverrides[t]);
  f.mixNote=f.mix?.notes||"";
  for(const g of f.catalog||[]){
    const saved=f.mix?.games?.find(s=>(s.profileKey||s.url||s.title)===(g.profileKey||g.url||g.title));
    g.use=!!saved;
    if(saved){
      g.note=saved.borrow;
      const shot=g.shots?.indexOf(saved.screenshot);
      if(shot>=0)g.shot=shot;
    }
  }
  f.viewAngle = f.mix?.camera || null;
  f.targets = Object.fromEntries(
    (f.mix?.axes || []).map((a) => [a.trait, a.target]),
  );
  delete f.castError;
  save();
  draw();
}
async function mixReferences(f, mix, refs, textOnly=false) {
  const dna = [];
  for (const source of mix?.games || []) {
    const entry = f.catalog?.find((x) =>
      source.url ? x.url === source.url : x.title === source.title,
    );
    const key = source.profileKey || entry?.profileKey;
    const game = db.profiles.find((x) =>
      key ? x.key === key : source.url && x.url === source.url,
    );
    const subject = styleSubject(f);
    const choices = [...(game?.evidence || []), ...(game?.sheets || [])];
    let file =
      (subject === "Characters" && game && playReference(game)) ||
      choices.find((x) => x.category === "screens")?.file ||
      choices.find((x) => x.category === "props")?.file ||
      choices[0]?.file;
    const url = source.screenshot || entry?.shots?.[entry.shot];
    if (!textOnly && !file && /^uploads\//.test(url)) file = url;
    else if (!textOnly && !file && url)
      file = await post("store-image", JSON.stringify({ url }));
    if (!textOnly && !file)
      throw Error(
        "Missing character reference for " +
          source.title +
          ". Check its research.",
      );
    const rules =
      game && subject === "Characters" && playReference(game)
        ? JSON.parse(await post("mix-rules", JSON.stringify({ key: game.key })))
        : [];
    const role =
      source.title +
      " style evidence. Use only the selected traits and requested features. " +
      (source.borrow || "") +
      " Do not copy identities, text or layout.";
    const existing = refs.find((x) => x.file === file);
    if (!textOnly) {
      if (existing) existing.role += " " + role;
      else refs.push({ file, role });
    }
    dna.push({
      game: source.title,
      borrow: source.borrow,
      rules: rules.length
        ? rules
        : [game?.report?.art, game?.report?.trait].filter(Boolean),
    });
  }
  return dna;
}
async function makeCast(different = false, approved = null, requireStyleMatch = false) {
  const game = p,
    f = game.forms[0];
  const prior = game.items.find((x) => x.id === f.castId);
  if (busy.has(f) || prior?.running || !requireLineup(f)) return;
  const characters=previewCharacters(f);
  const mix=currentMix(f),guide=sliderGuide(mix.axes);
  const textOnly=!!characters.length && !!(f.textOnlyLineup || different);
  const reuse=!textOnly && prior?.image && (prior.cast.subject || "Characters")===styleSubject(f)
    && sameLineup(f,prior.cast) && !(characters.length && different);
  busy.add(f);
  delete f.castError;
  draw();
  try {
    const feedback = f.castFeedback?.trim() || "";
    const construction = rigRule(f);
    const subject = styleSubject(f);
    const refs = textOnly ? [] : game.style.refs.filter(file=>!characters.length || !game.items.some(x=>x.cast&&x.image===file)).map((file) => ({
      file,
      role: "Visual style only. Borrow linework, proportions, palette and finish. Ignore the subjects shown.",
    }));
    if (reuse)
      refs.push({
        file: prior.image,
        role: different
          ? "Keep the art direction but replace this cast."
          : "Retain identities and positions only. Redraw the styling to match the current slider instructions.",
      });
    const designDNA = guide.dna(await mixReferences(f, mix, refs,textOnly));
    for(const r of refs)r.role=guide.clean(r.role)||"Style reference for unspecified traits only.";
    const brief = gameBrief(f, true);
    const goal =
      subject !== "Characters"
        ? studyGoal(f)
        : lineupRule(characters)+" Describe shared visual rules only in the five style fields. Keep the summary short.";
    const result =
      approved ||
      JSON.parse(
        await post(
          "plan",
          JSON.stringify({
            brainstorm: true,
            review: true,
            project: game.name,
            game: brief,
            artStage: {
              phase: "review",
              goal,
              mix: planningMix(mix,guide,textOnly),
              designDNA,
              construction,
              subject,
              characters,
            },
            style: textOnly ? {} : reuse ? guide.style(prior.cast.rules) : characters.length ? {} : game.lock || {},
            conversation: [
              { role: "You", text: goal + " " + feedback + " " + construction },
            ],
            images: refs.map((r) => r.file),
            roles: refs.map((r) => r.role),
          }),
        ),
      );
    const rules = Object.fromEntries(
      artKeys.map((k) => [k, typeof result[k] === "string" ? result[k] : ""]),
    );

    if (mix?.camera) rules.camera = mix.camera.text;
    const prompt = {
      construction,
      ...(requireStyleMatch && {requireStyleMatch:true}),
      project: game.name,
      style_version: "draft",
      textOnlyLineup:textOnly,
      subject: subject === "Characters" ? "Cast lineup" : subject + " study",
      characters: characters.length ? characters : undefined,
      style: { ...guide.style(rules), gameBrief: brief },
      sliderInstructions:guide.instructions,
      sliderPriority:guide.priority,
      references: refs,
      visualTargets: targetRules(mix),
      designDNA,
      priorities: characters.length ? lineupRule(characters) :
        "The latest feedback controls the named features. For revisions preserve the previous lineup everywhere else. Use the selected mix targets and borrow notes to interpret the reference sheets. Design rules are supporting context only.",
      visualLabels: [...mix.labels],
      feedback,
      task:
        subject !== "Characters"
          ? studyGoal(f) +
            (prior?.image && !different
              ? " Refine this exact example according to feedback."
              : " Create a new original example.")
          : lineupRule(characters)+" One polished landscape illustration. Full bodies, generous spacing, no overlap, uncluttered background, consistent scale, camera, lighting and finish. No labels or borders. Apply visual targets and construction rules. "+
            (textOnly ? "Create a fresh design from written direction. Give the latest feedback priority over descriptive defaults. Invent distinct silhouettes, attire and poses within the requested roles. No prior image is supplied." : reuse ? "Refine the matching lineup according to feedback." : "Draw from the character list alone for identity."),
    };
    const dir = await prepareArtwork(prompt);
    const item = {
      id: crypto.randomUUID(),
      kind: 0,
      name: prompt.subject,
      cast: {
        characters,
        construction,
        subject,
        extra: styleNotes(f),
        rules:guide.style(rules),
        summary: result.summary,
        labelOverrides: {...manualLabels(f)},
        mix: artMix(mix),
      },
      prompt,
      dir,
    };
    f.mix=artMix(mix);
    game.items.unshift(item);
    f.castId = item.id;
    f.castFeedback = "";
    busy.delete(f);
    await generate(item);
    if (item.error) {
      f.castId = prior?.id;
      f.castFeedback = feedback;
      f.castError = item.error;
    }
  } catch (e) {
    f.castError = e.message;
  } finally {
    busy.delete(f);
    save();
    draw();
  }
}
function matchesDraftTargets(f,item){
  const signature=m=>JSON.stringify([
    targetRules(m).map(a=>[a.trait,a.target]).sort(),
    m?.camera?.yaw,m?.camera?.elevation,[...(m?.labels||[])].sort(),m?.notes||"",
    (m?.games||[]).map(g=>[g.profileKey||g.url||g.title,g.borrow,g.screenshot]).sort()
  ]);
  return signature(currentMix(f))===signature(item.cast.mix);
}
function reviewDifferences(item){
  if(!item?.cast?.scores)return "";
  const misses=targetRules(item.cast.mix).map(({trait,target})=>{
    const score=item.cast.scores[trait];
    if(!validScore(score))return [axes[trait][0],target,"Unrated"];
    if(sliderGap(trait,target,score))return [axes[trait][0],target,score];
  }).filter(Boolean);
  return misses.length?'<section><h3>Slider differences</h3><table><thead><tr><th>Setting</th><th>Target</th><th>Estimate</th></tr></thead><tbody>'+
    misses.map(row=>"<tr>"+row.map(v=>"<td>"+esc(String(v))+"</td>").join("")+"</tr>").join("")+"</tbody></table></section>":"";
}
function reviewCast() {
  const item = p.items.find((x) => x.id === p.forms[0].castId);
  if (!item?.image) return;
  if(!matchesDraftTargets(p.forms[0],item))return toast("Regenerate the preview to apply your slider changes before reviewing.");
  if(!sameLineup(p.forms[0],item.cast))return toast("Generate a preview with your character list before reviewing.");
  if ((item.cast.construction || "") !== rigRule(p.forms[0]))
    return toast("Refine the preview to apply the changed construction first.");
  modal(
    "Review art style",
    pic(item.image) +
      reviewDifferences(item) +
      (item.prompt?.sliderInstructions?.length?'<details><summary>Slider instructions sent</summary>'+item.prompt.sliderInstructions.map(a=>'<p>'+esc(a.label)+' · '+a.target+' — '+esc(a.instruction)+'</p>').join("")+'</details>':"")+
      "<p>" +
      esc(item.cast.summary) +
      "</p>" +
      (item.cast.rigWarning
        ? "<p role=alert>" + esc(item.cast.rigWarning) + "</p>"
        : "") +
      artKeys
        .map((k) =>
          item.cast.rules[k]
            ? "<p><strong>" +
              esc(k) +
              "</strong> · " +
              esc(item.cast.rules[k]) +
              "</p>"
            : "",
        )
        .join("") +
      "<p>Locking saves this preview and the project references as the style guide.</p>" +
      btn("Edit art direction","editDirection()","sliders-horizontal","wide") +
      btn("Keep refining", "dlg.close()", "undo", "wide") +
      btn("Lock style", "lockCast()", "lock", "primary wide"),
  );
}
function lockCast() {
  const f = p.forms[0],
    item = p.items.find((x) => x.id === f.castId);
  if (!item?.image) return;
  if((item.cast.construction||"")!==rigRule(f))return toast("Regenerate to apply the changed character rules before locking.");
  if(!matchesDraftTargets(f,item))return toast("Regenerate the preview before locking the changed sliders.");
  if(!sameLineup(f,item.cast))return toast("Generate your current lineup before locking.");
  p.style = {
    ...item.cast.rules,
    construction: item.cast.construction,bodySettings:item.cast.bodySettings,
    ruleSubject: item.cast.subject,
    visualTargets: targetRules(item.cast.mix),
    sliderInstructions:sliderGuide(targetRules(item.cast.mix)).instructions,
    visualLabels: artMix(item.cast.mix)?.labels,
    refs: [...new Set([...p.style.refs, item.image])],
    previewRoles: {
      [item.image]:
        "Approved cast. Transfer shared visual language only. Create distinct identities.",
    },
  };
  f.soleReference = true;
  f.prompt =
    artKeys
      .map((k) => item.cast.rules[k])
      .filter(Boolean)
      .join("\n") || item.cast.summary;
  f.summary = item.cast.summary;
  item.approved = true;
  dlg.close();
  approve();
}
function targetRules(mix) {
  return (artMix(mix)?.axes || []).map(({ trait, range, target }) => ({
    trait,
    range,
    target,
  }));
}
function studyControls(item) {
  const studies = p.items.filter((x) => x.studyOf === item.id);
  return (
    "<div class=chips>" +
    btn("Preview UI", "makeStudy(0)", "images") +
    btn("Preview background", "makeStudy(1)", "images") +
    btn("Preview gameplay", "makeStudy(2)", "images") +
    "</div>" +
    studies
      .map(
        (x) =>
          "<details open><summary>" +
          esc(x.name) +
          "</summary>" +
          (x.image
            ? pic(x.image) +
              (x.prompt.gameplay ? inspectButton(p.items.indexOf(x)) : "")
            : "<p>" + esc(x.error || "Drawing preview…") + "</p>") +
          "</details>",
      )
      .join("")
  );
}
async function makeStudy(type) {
  const game = p,
    f = researchForm(),
    item = game.items.find((x) => x.id === f.castId);
  if (!item?.image || busy.has(f)) return;
  const brief = gameBrief(f, true);
  const prompt = {
    project: game.name,
    style_version: "draft",
    style: { ...item.cast.rules, gameBrief: brief },
    subject: ["UI study", "Environment study", "Gameplay preview"][type],
    visualTargets: targetRules(item.cast.mix),
    references: [
      {
        file: item.image,
        role: "Approved direction for this draft. Preserve shared rendering and palette.",
      },
    ],
    task:
      "Generate one original game concept still in " +
      (brief.orientation || "mobile") +
      " framing. Respect visual targets on a 0–100 scale. " +
      [
        "Design a polished, legible mobile roster selection screen featuring this cast. Show a complete original interface without device frame.",
        "Create a gameplay environment for this game. Keep the action area legible. No characters, labels or HUD.",
        "Show the current design in gameplay. " + (item.cast.construction || ""),
      ][type],
  };
  if (type === 2) gameplayStudy(prompt, {});
  busy.add(f);
  try {
    const dir = await prepareArtwork(prompt);
    const study = {
      id: crypto.randomUUID(),
      kind: 0,
      studyOf: item.id,
      name: prompt.subject,
      prompt,
      dir,
    };
    game.items.unshift(study);
    save();
    generate(study);
  } catch (e) {
    toast(e.message);
  } finally {
    busy.delete(f);
    draw();
  }
}
