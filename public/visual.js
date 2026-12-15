const letters = ["A", "B", "C"];
const replacing = new WeakSet();
const modeNames = ["Hybrid", "Visual", "Text"];
function modePicker(mode, action) {
  return (
    '<select aria-label="Preview mode" class="modePicker" onchange="' +
    action +
    '">' +
    modeNames
      .map(
        (m) =>
          "<option " + (m === mode ? "selected" : "") + ">" + m + "</option>",
      )
      .join("") +
    "</select>"
  );
}
function currentPlan() {
  const base = getParent();
  if (!base) return planForm();
  return subview === "Equipment"
    ? base.gear
    : subview === "New variant"
      ? base.variantDraft
      : base.variation;
}
function modeInfo(mode) {
  return mode === "Visual"
    ? "One image sheet for each visual question."
    : mode === "Text"
      ? "Images only when you request them."
      : "Automatic images for key visual decisions. Other previews are optional.";
}
function visualMode(mode) {
  p.previewMode = mode;
  const f = currentPlan();
  save();
  draw();
  if (f.round && !f.round.dir && autoPreview(f.round)) previewRound(f, f.round);
}
function autoPreview(round) {
  return (
    round.visual === true &&
    (p.previewMode === "Visual" ||
      ((p.previewMode || "Hybrid") === "Hybrid" && round.important === true))
  );
}
function roundUI(f, style = false) {
  const r = f.round;
  if (!r) return "";
  const image = r.visual === false ? null : r.image;
  const canDiscard = r.visual && !r.pending && r.choices.length === 3;
  const marked = r.discard || [];
  return (
    '<div class="pickArea">' +
    (r.replaceError ? "<p role=alert>" + esc(r.replaceError) + "</p>" : "") +
    (style && r.visual
      ? (r.guide
          ? '<div class="questionGuide">' +
            r.guide.files.map(pic).join("") +
            "<span>" +
            esc(r.guide.strength) +
            " · This question only<br>" +
            esc(r.guide.note) +
            "</span></div>"
          : "") +
        btn(
          r.guide ? "Edit question references" : "Guide this question",
          "openQuestionGuide()",
          "images",
          "wide",
        )
      : "") +
    (style ? "" : "<h3>" + esc(r.question) + "</h3>") +
    (page === 0 && r.visual ? exampleControls(r) : "") +
    (r.pending ? "<p role=status>Drawing A, B and C together…</p>" : "") +
    (r.error ? "<p>" + esc(r.error) + "</p>" : "") +
    '<div class="optionCards ' +
    (image ? "drawn" : "") +
    (sourceFor(r) ? " hasReference" : "") +
    '">' +
    referenceCard(r) +
    r.choices
      .map(
        (choice, i) =>
          '<div class="optionSlot' +
          (marked.includes(i) ? " discarded" : "") +
          '"><button ' +
          (marked.includes(i) ? "disabled " : "") +
          'onclick="pickVisual(' +
          i +
          ')" class="choiceCard">' +
          (image
            ? '<div class=frame><img style="left:-' +
              100 * i +
              '%" src="' +
              image +
              '" alt=""></div>'
            : "") +
          "<span><b>" +
          letters[i] +
          "</b>" +
          esc(choice) +
          "</span></button>" +
          (canDiscard
            ? btn(
                (marked.includes(i) ? "Undo discard " : "Discard ") +
                  letters[i],
                "toggleDiscard(" + i + ")",
                marked.includes(i) ? "undo" : "x",
                "discardButton",
              )
            : "") +
          "</div>",
      )
      .join("") +
    "</div>" +
    (canDiscard && marked.length
      ? btn(
          "Regenerate " + marked.map((i) => letters[i]).join(" + "),
          "replaceDiscarded()",
          "refresh-cw",
          "primary wide",
        )
      : "") +
    '<div class="roundButtons">' +
    (r.visual === false
      ? ""
      : image
        ? btn(
            "Full image",
            'zoom(document.querySelector(".choiceCard img"))',
            "maximize-2",
          )
        : r.pending
          ? ""
          : btn(
              r.error ? "Retry preview" : "Show me visually",
              "previewRound(currentPlan(),currentPlan().round)",
              "images",
            )) +
    btn("More options", "moreOptions()", "refresh-cw") +
    btn(
      "Skip",
      "replyVisual('Skip this decision. Leave it open and move on.')",
      "skip-forward",
    ) +
    "</div>" +
    (r.reason
      ? "<details><summary>Codex recommendation</summary><p>" +
        esc(letters[r.recommend] || "") +
        " · " +
        esc(r.reason) +
        "</p></details>"
      : "") +
    "</div>"
  );
}
function decisionsUI(f) {
  if (!f.decisions?.length) return "";
  return (
    "<details class=decisions><summary>Decisions · " +
    f.decisions.length +
    "</summary>" +
    f.decisions
      .map(
        (d) => "<p>" + esc(d.question) + "<br><b>" + esc(d.answer) + "</b></p>",
      )
      .join("") +
    "</details>" +
    btn("Previous decision", "undoDecision()", "undo", "wide")
  );
}
function rememberRound(f, reply, style) {
  const r = f.round;
  if (!r || !reply) return;
  f.decisions ??= [];
  f.decisions.push({
    question: r.question,
    answer: reply,
    round: r,
    chatLength: f.chat?.length || 0,
    summary: f.summary,
    prompt: f.prompt,
    priorStyle: style ? structuredClone(p.style) : undefined,
  });
  if (style && r.stage === "direction" && !reply.startsWith("Skip")) {
    p.style.chosenMedium = reply;
    p.style.refs = p.style.refs.filter((file) => !p.style.previewRoles?.[file]);
    delete p.style.previewRoles;
    if (!reply.startsWith("Keep the reference")) {
      delete p.style.treatment;
      delete p.style.board;
      delete p.style.panel;
    }
  }
  delete f.round;
}
function undoDecision() {
  const f = currentPlan(),
    d = f.decisions.pop();
  f.round = d.round;
  f.summary = d.summary;
  f.prompt = d.prompt;
  f.answers = d.round.choices;
  f.chat = f.chat.slice(0, d.chatLength);
  f.dirty = true;
  f.reply = "";
  if (d.priorStyle) p.style = d.priorStyle;
  save();
  draw();
}
function pickVisual(i) {
  const f = currentPlan(),
    r = f.round;
  replyVisual(
    letters[i] +
      " — " +
      r.choices[i] +
      (f.reply?.trim() ? ". " + f.reply.trim() : ""),
  );
}
function replyVisual(text) {
  const f = currentPlan();
  if (page === 0) return brainTurn(false, text);
  f.reply = text;
  return getParent() ? detailTurn() : askPlan(false);
}
function moreOptions() {
  const f = currentPlan();
  f.more = true;
  replyVisual(
    f.reply?.trim() ||
      "Offer three different options for this same question: " +
        f.round.question,
  );
}
function buildRound(f, result, context, auto = true) {
  const round = {
    ...(f === p.forms[0] && result.visual
      ? {
          example: result.example ||
            (f.more && f.round?.example) || {
              subject:
                typeof result.exampleSubject === "string"
                  ? result.exampleSubject
                  : "",
              focus: typeof result.focus === "string" ? result.focus : "",
            },
        }
      : {}),
    guide: result.questionGuide,
    revision: result.revision,
    stage: result.stage,
    question: result.question,
    choices: result.choices,
    visual: result.visual === true,
    important: result.important,
    recommend: result.recommend,
    reason: result.reason,
    referenceDescription:
      typeof result.referenceDescription === "string"
        ? result.referenceDescription
        : "",
    context,
  };
  f.round = round;
  if (auto && autoPreview(round)) previewRound(f, round);
}
function activeChoices(f) {
  const ds = f.decisions || [];
  const start = ds.findLastIndex(
    (d) => d.round.stage === "direction" && !d.answer.startsWith("Skip"),
  );
  return ds.slice(Math.max(0, start));
}
function chosenReferences(f) {
  const picked = activeChoices(f).filter(
    (d) =>
      d.round.image &&
      !d.answer.startsWith("Skip") &&
      !d.answer.startsWith("Keep the reference"),
  );
  return [
    ...new Set([
      ...picked.filter((d) => d.round.stage === "direction"),
      ...picked.slice(-2),
    ]),
  ].map((d) => ({
    file: d.panel || d.round.image,
    role:
      "Earlier choice for " +
      d.question +
      (d.panel
        ? " Selected panel. Apply only this decision: "
        : " Left A, center B, right C. Apply only this decision: ") +
      d.answer +
      (d.round.example
        ? ". Transfer the selected visual rule only. Ignore the demonstration character's identity and costume."
        : ""),
  }));
}
function applyChoices(prompt, f) {
  if (!f?.decisions?.length) return;
  prompt.visual_decisions = activeChoices(f).map((d) => ({
    question: d.question,
    choice: d.answer,
  }));
  for (const ref of chosenReferences(f))
    if (!prompt.references.some((r) => r.file === ref.file))
      prompt.references.push(ref);
}
const renderingRounds = new WeakSet();
async function previewRound(f, r, resume = false) {
  if (!r || r.visual === false || r.image || renderingRounds.has(r)) return;
  renderingRounds.add(r);
  r.pending = true;
  delete r.error;
  save();
  draw();
  try {
    if (!resume || !r.dir) {
      const prompt = {
        ...exampleContext(r),
        task: previewTask(r),
        question: r.question,
        columns: {
          left: r.choices[0],
          center: r.choices[1],
          right: r.choices[2],
        },
      };
      r.dir = await prepareArtwork(prompt);
      save();
    }
    r.image = await previewImage(r.dir, resume);
  } catch (e) {
    r.error = e.message;
    delete r.dir;
  } finally {
    r.pending = false;
    renderingRounds.delete(r);
    save();
    if (f.round === r) draw();
  }
}
async function previewImage(dir, resume = false) {
  let data = JSON.parse(
    await post(resume ? "status" : "generate", JSON.stringify({ dir })),
  );
  while (data.running) {
    await new Promise((done) => setTimeout(done, 2200));
    data = JSON.parse(await post("status", JSON.stringify({ dir })));
  }
  if (!data.image) throw Error(data.error || "No preview returned");
  return data.image;
}
function restoreRounds() {
  for (const game of db.games) {
    const forms = [
      game.forms[0],
      ...(game.concepts || []).flatMap((c) => [c, ...(c.children || [])]),
      ...game.items.flatMap((x) => [x.variantDraft, x.gear, x.variation]),
    ];
    for (const f of forms)
      if (f?.round?.pending) {
        if (f.round.dir) previewRound(f, f.round, true);
        else {
          f.round.pending = false;
          f.round.error = "Preview interrupted.";
        }
      }
  }
}
function visualContext(f, game, style, files, subject) {
  const context = {
    project: game.name,
    subject,
    style: { ...style },
    references: files.filter((r) => r.file),
  };
  delete context.style.refs;
  applyChoices(context, f);
  return context;
}
function miniPlanner(f) {
  return (
    "<details class=miniPlanner " +
    (f.started ? "open" : "") +
    "><summary>Brainstorm with Codex</summary>" +
    modePicker(p.previewMode || "Hybrid", "visualMode(this.value)") +
    (busy.has(f)
      ? "<p>Codex is thinking…</p>"
      : roundUI(f) +
        '<textarea rows=2 placeholder="Ask about a detail or blend A and C…" oninput="currentPlan().reply=this.value;save()">' +
        esc(f.reply) +
        "</textarea>" +
        btn(
          f.round ? "Send feedback" : "Explore options",
          "detailTurn()",
          "sparkles",
          "wide",
        ) +
        decisionsUI(f)) +
    "</details>"
  );
}
async function detailTurn() {
  const game = p,
    base = getParent(),
    f = currentPlan(),
    scope = subview;
  if (busy.has(f)) return;
  f.chat ??= [];
  f.started = true;
  if (f.reply?.trim()) {
    if (!f.more) rememberRound(f, f.reply.trim(), false);
    f.chat.push({ role: "You", text: f.reply.trim() });
    f.reply = "";
  }
  const style = designStyle(base);
  const subject = [base.name, scope, f.choice || f.type || f.change, f.notes]
    .filter(Boolean)
    .join(" · ");
  const ctx = visualContext(
    f,
    game,
    style,
    [
      { file: base.image, role: "Exact current identity and source design" },
      ...style.refs.map((file) => ({ file, role: styleRole(style, file) })),
    ],
    subject,
  );
  applyCamera(ctx, itemCamera(base));
  busy.add(f);
  save();
  draw();
  try {
    const result = JSON.parse(
      await post(
        "plan",
        JSON.stringify({
          visualRound: true,
          subject,
          style,
          conversation: f.chat,
          moreOptions: f.more,
          images: ctx.references.map((r) => r.file),
          roles: ctx.references.map((r) => r.role),
        }),
      ),
    );
    f.chat.push({
      role: "Codex",
      text: result.question,
      choices: result.choices,
    });
    buildRound(f, result, ctx, game === p);
  } catch (e) {
    alert(e.message);
  } finally {
    delete f.more;
    busy.delete(f);
    save();
    draw();
  }
}
function upgradeInterview(game) {
  const f = game.forms[0];
  if (!f.round && f.answers?.length === 3 && f.chat?.at(-1)?.role === "Codex") {
    const question = f.chat.at(-1).text;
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
    f.round = {
      question,
      choices: f.answers,
      context,
      visual: true,
      important: false,
    };
  }
}
function syncPreviewRefs(game) {
  const f = game.forms[0],
    r = f.round;
  if (!r) return;
  const refs = game.style.refs.map((file) => ({
    file,
    role: styleRole(game.style, file),
  }));
  f.round = {
    ...r,
    image: null,
    referenceDescription: "",
    dir: null,
    error: null,
    pending: false,
    context: stylePreviewContext(
      game,
      f,
      visualContext(f, game, game.style, refs, f.summary || game.name),
      r,
    ),
  };
}
function sourceFor(r) {
  if (r?.visual === false) return null;
  return r?.context?.references?.find(
    (x) =>
      !x.role?.startsWith("Earlier choice") &&
      !x.role?.startsWith("Question only") &&
      !x.role?.startsWith("CAMERA ONLY"),
  );
}
function referenceCard(r) {
  const src = sourceFor(r);
  if (!src) return "";
  const info = r.referenceDescription;
  return (
    '<div class="referenceCard">' +
    pic(src.file) +
    "<div><small>Reference</small><p>" +
    esc(info || "Original artwork") +
    "</p>" +
    (!info
      ? btn(
          describing.has(r) ? "Reading image…" : "Describe reference",
          "describeCurrent()",
          "eye",
        )
      : "") +
    btn("Keep reference", "keepReference()", "check", "keepRef") +
    "</div></div>"
  );
}
const describing = new WeakSet();
async function describeCurrent() {
  const f = currentPlan(),
    r = f.round,
    src = sourceFor(r);
  if (!src || describing.has(r)) return;
  describing.add(r);
  draw();
  try {
    const { text } = JSON.parse(
      await post(
        "plan",
        JSON.stringify({
          describeReference: true,
          question: r.question,
          role: src.role,
          images: [src.file],
        }),
      ),
    );
    r.referenceDescription = text;
    save();
  } catch (e) {
    toast(e.message);
  } finally {
    describing.delete(r);
    if (f.round === r) draw();
  }
}
function keepReference() {
  const f = currentPlan(),
    r = f.round;
  replyVisual(
    "Keep the reference for this detail. " +
      (r.referenceDescription || r.question) +
      (f.reply?.trim() ? " " + f.reply.trim() : ""),
  );
}
const artStages = {
  direction: "Art direction",
  rendering: "Rendering",
  detail: "Fine-tuning",
};
function explorationStage(f, game, reply, review) {
  if (review) return "review";
  if (f.exploreAgain) return "direction";
  if (f.more) return f.round?.stage || "detail";
  const stages = Object.keys(artStages);
  const previous = f.decisions?.filter((d) => d.round.stage).at(-1);
  if (previous) {
    const index = stages.indexOf(previous.round.stage);
    return stages[Math.min(stages.length - 1, index + 1)];
  }
  if (game.lock) return "detail";
  if (game.style.refs.length || reply || f.gameType) return "direction";
  return "premise";
}
function artStageBrief(stage, f) {
  if (f.more && f.round?.visual)
    return {
      phase: f.round.guide ? "focused revision" : stage,
      guidance: f.round.guide ? questionRole(f.round.guide) : undefined,
      goal: "Revise ONLY the current question. Feedback is not approval. Offer three new visual alternatives on this exact attribute, ALL satisfying the feedback. For proportions, specify distinct ratios within the requested range. Never switch to another feature. Keep study empty for revisions. Do not record any proposal as decided.",
      currentQuestion: f.round.question,
      previousAlternatives: f.round.choices,
      feedback: f.chat.at(-1)?.text,
    };
  const briefs = {
    direction:
      "Offer three viable directions for this game: one close to the reference, one related interpretation and one bolder alternative. Without a reference use three different mediums. Make the construction, lines and rendering visibly distinct, avoiding palette swaps. Keep the original as a separate choice. Describe its actual medium and shapes.",
    rendering:
      "Within the chosen medium and shape system, explore three visibly different approaches to material, edge and volume rendering. Preserve each character's signature colors.",
    detail:
      "Now refine unresolved visual details one at a time. Retain the chosen medium and construction. Do not repeatedly ask about color. Each character may retain their own palette.",
    premise: "Ask one text-only question about the game premise.",
    review:
      "Preserve the latest selected direction and summarize the decisions.",
  };
  return {
    phase: stage,
    goal: briefs[stage],
    previousAlternatives: f.more ? f.round?.choices : undefined,
    rule: "Honor explicit user requests. For gameplay facts stay text-only. A new style direction supersedes older rendering choices while preserving nonconflicting decisions.",
  };
}
function exploreStyles() {
  const f = p.forms[0];
  if (busy.has(f)) return;
  f.exploreAgain = true;
  return brainTurn(
    false,
    "Explore different art styles with a fresh demonstration subject. Reopen the medium and rendering decisions.",
  );
}
function stageResult(result, stage, f) {
  if (f.more && f.round?.visual) {
    result.question = f.round.question;
    result.questionGuide = f.round.guide;
    if (f.round.guide) result.study = "";
    result.revision = artStageBrief(stage, f);
    result.stage = stage;
    result.visual = result.important = true;
    if (!["looks", "cast", "refine"].includes(result.study)) result.study = "";
    if (
      !result.study &&
      (result.choices.length !== 3 ||
        new Set(result.choices).size !== 3 ||
        result.choices.every((c) => f.round.choices.includes(c)))
    )
      throw Error(
        "Codex did not offer three fresh options. Retry this question.",
      );
    return;
  }
  if (f.exploreAgain) {
    result.study = "";
    result.visual = true;
  }
  if (
    stage === "review" ||
    stage === "premise" ||
    result.visual === false ||
    result.study
  )
    return;
  if (stage === "detail") {
    result.stage = stage;
    return;
  }
  result.stage = stage;
  result.visual = true;
  result.important = true;
}
function missesStyleStage(result, stage) {
  if (
    !["direction", "rendering"].includes(stage) ||
    result.study ||
    result.visual === false
  )
    return false;
  const colors =
    /\b(palette|hues?|colou?rs?|saturation|tints?|pastels?|monochrome)\b/i;
  const weak =
    colors.test(result.question) ||
    result.choices.filter((s) => colors.test(s)).length >= 2;
  if (stage === "direction") {
    const small =
      /\b(lighting|shadows?|outlines?|shading|highlights?|textures?|eyes|feet|proportions|height|angle|pose|line weight)\b/i;
    if (
      weak ||
      small.test(result.question) ||
      result.choices.filter(
        (c) =>
          small.test(c) &&
          !/(comic|ink|paint|pixel|wood|print|gouache|paper|3d|clay|vector|anime)/i.test(
            c,
          ),
      ).length >= 2
    ) {
      return true;
    }
  }
  return weak;
}
function stylePreviewContext(game, f, context, result) {
  const guide = result.questionGuide || result.guide;
  if (guide) {
    const refs = context.references.filter(
      (r) => !guide.files.includes(r.file),
    );
    return {
      ...context,
      game: gameBrief(f),
      revision: result.revision,
      references: [
        ...refs,
        ...guide.files.map((file) => ({
          file,
          role: questionRole(guide, file),
        })),
      ],
    };
  }
  if (result.revision) context = { ...context, revision: result.revision };
  if (result.stage !== "direction") return { ...context, game: gameBrief(f) };
  const refs = game.style.refs.filter(
    (file) => !game.style.previewRoles?.[file],
  );
  if (!refs.length && context.references.length)
    refs.push(context.references[0].file);
  return {
    project: game.name,
    subject: refs.length
      ? "Use one recognizable representative from the supplied cast."
      : context.subject,
    game: gameBrief(f),
    revision: context.revision,
    camera: game.style.camera,
    palette: game.style.palette,
    references: refs.map((file) => ({
      file,
      role: "Subject identity, costume, pose and per-character colors only. Reinterpret the drawing style freely.",
    })),
  };
}
function previewTask(r) {
  const layout =
    "Generate ONE wide landscape triptych with exactly three equal-width vertical columns, no lettering, labels, gutters or borders. Center a complete subject inside each third, with safe padding. ";
  if (r.example)
    return (
      layout +
      "Draw the specified original example once per panel, the SAME individual three times. Match framing, scale, pose, costume, camera, colors and background except where the question explicitly varies them. Show only the requested distinction in each column. Make it visible at thumbnail size without exaggerating into impractical designs. Follow revision guidance. " +
      (r.example.focus || "")
    );
  if (r.context.revision)
    return (
      layout +
      "Redraw the same subject in all three panels. Apply the user's revision feedback to EVERY column. Vary only the attribute in the current question as specified by each column. Preserve unrelated features and prior approved choices."
    );
  if (r.stage === "direction")
    return (
      layout +
      "Use one new character across all panels. Keep proportions, pose, framing, identity and palette fixed. Vary only the rendering medium."
    );
  if (r.stage === "rendering")
    return (
      layout +
      "Within the selected medium reinterpret edges, volume and material rendering as a coherent system in each panel. Preserve identity, body proportions, camera, pose and personal colors. Differences must be evident without color."
    );

  return (
    layout +
    "Preserve the same subject, scale, camera, background, palette, pose, outfit and composition across all three except the attribute in question. Follow earlier choices. Make the alternatives unmistakable."
  );
}

function questionRole(guide, file) {
  const range = {
    "Stay close":
      "Keep all three alternatives close to the target with subtle, visibly different refinements.",
    "Meet halfway":
      "Blend the original and target with three nearby variations around the midpoint.",
    "Explore further":
      "Offer three more adventurous interpretations within this visual family.",
  };
  return (
    "Question only. " +
    (file ? "Question image " + (guide.files.indexOf(file) + 1) + ". " : "") +
    "Use " +
    (guide.files.length
      ? "the question images"
      : "the original reference or current design") +
    " as the target for this attribute alone. Preserve the original identity and unrelated approved features. Avoid unrelated medium changes. " +
    range[guide.strength] +
    " " +
    guide.note
  );
}
function openQuestionGuide() {
  const f = p.forms[0],
    r = f.round;
  const guide = structuredClone(
    r.guide || { files: [], strength: "Stay close", note: "" },
  );
  modal(
    "Guide this question",
    "<h3>" +
      esc(r.question) +
      "</h3><p>Use the current design or add images to guide just this decision. Your project references stay unchanged.</p>" +
      upload("Add question references", "question", true) +
      '<div id="questionFiles"></div><label for="rangeChoice">How far should the options vary?</label><select id="rangeChoice"><option>Stay close</option><option>Meet halfway</option><option>Explore further</option></select>' +
      '<label for="questionNote">What should we borrow?</label><textarea id="questionNote" rows="3" placeholder="Use the head shape from image 1 and the proportions from image 2. Keep my original colors."></textarea>' +
      btn("Revise these options", "", "refresh-cw", "primary wide"),
  );
  const picker = dlg.querySelector(".imagePicker"),
    submit = dlg.querySelector(".primary");
  const strength = $("#rangeChoice"),
    note = $("#questionNote");
  strength.value = guide.strength;
  note.value = f.reply?.trim() || guide.note;
  function renderFiles() {
    const list = $("#questionFiles");
    list.innerHTML = guide.files
      .map(
        (file, i) =>
          '<div><img src="' +
          esc(file) +
          '" alt="Reference ' +
          (i + 1) +
          '">' +
          btn("Remove " + (i + 1), "", "x") +
          "</div>",
      )
      .join("");
    list.querySelectorAll("button").forEach(
      (b, i) =>
        (b.onclick = () => {
          guide.files.splice(i, 1);
          renderFiles();
        }),
    );
  }
  renderFiles();
  picker.addImages = async (files) => {
    submit.disabled = true;
    picker.inert = true;
    try {
      for (const file of files) guide.files.push(await post("upload", file));
    } catch (e) {
      toast(e.message);
    } finally {
      picker.inert = false;
      submit.disabled = false;
      if (picker.isConnected) renderFiles();
    }
  };
  submit.onclick = () => {
    if (f.round !== r || busy.has(f)) return;
    guide.note = note.value.trim();
    guide.strength = strength.value;
    r.guide = guide;
    dlg.close();
    f.more = true;
    brainTurn(
      false,
      "Revise only this question. " + guide.strength + ". " + guide.note,
    );
  };
}
function toggleDiscard(i) {
  const f = currentPlan(),
    r = f.round;
  if (!r || busy.has(f) || r.pending) return;
  const marked = new Set(r.discard);
  if (!marked.delete(i)) marked.add(i);
  r.discard = [...marked].sort();
  delete r.replaceError;
  save();
  draw();
}
async function mergePanels(original, replacement, slots) {
  if (slots.length === 3) return replacement;
  const [sheet, strip] = await Promise.all(
    [original, replacement].map(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      return img;
    }),
  );
  const canvas = document.createElement("canvas");
  const w = (canvas.width = sheet.naturalWidth),
    h = (canvas.height = sheet.naturalHeight);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(sheet, 0, 0);
  const sw = strip.naturalWidth / slots.length,
    sh = strip.naturalHeight;
  slots.forEach((slot, j) => {
    const x = Math.round((w * slot) / 3),
      width = Math.round((w * (slot + 1)) / 3) - x;
    const scale = Math.min(width / sw, h / sh);
    ctx.fillStyle = "#f7f4ee";
    ctx.fillRect(x, 0, width, h);
    ctx.drawImage(
      strip,
      sw * j,
      0,
      sw,
      sh,
      x + (width - sw * scale) / 2,
      (h - sh * scale) / 2,
      sw * scale,
      sh * scale,
    );
  });
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw Error("Could not assemble the updated preview.");
  return post("upload", blob);
}
async function replaceDiscarded() {
  const f = currentPlan(),
    r = f.round;
  if (!r?.discard?.length || busy.has(f) || r.pending) return;
  const slots = [...r.discard],
    ctx = exampleContext(r);
  const references = [...ctx.references];
  if (r.image)
    references.push({
      file: r.image,
      role: "Previous A/B/C sheet. Match subject, framing, scale and background. Do not repeat any prior alternative.",
    });
  const exclude = [...new Set([...(r.rejected || []), ...r.choices])];
  busy.add(f);
  replacing.add(f);
  delete r.replaceError;
  draw();
  try {
    const result = JSON.parse(
      await post(
        "plan",
        JSON.stringify({
          visualRound: true,
          moreOptions: true,
          subject: ctx.subject,
          style: ctx.style,
          game: ctx.game,
          conversation: [
            ...(f.chat || []),
            {
              role: "You",
              text:
                "Stay on this question: " +
                r.question +
                ". Propose three genuinely new alternatives for the same attribute. Do not repeat or paraphrase existing or discarded choices. Preserve the current guidance. No new question or decision.",
            },
          ],
          exclude,
          revision: ctx.revision,
          images: references.map((ref) => ref.file),
          roles: references.map((ref) => ref.role),
        }),
      ),
    );
    const key = (s) =>
      s
        .trim()
        .toLowerCase()
        .replace(/[\s\p{P}]+/gu, "");
    const used = new Set(exclude.map(key));
    const fresh = result.choices.filter((s) => {
      const k = key(s);
      if (!k || used.has(k)) return false;
      used.add(k);
      return true;
    });
    if (fresh.length < slots.length)
      throw Error("Codex repeated previous ideas. Try regenerating again.");
    const choices = [...r.choices];
    slots.forEach((i, j) => (choices[i] = fresh[j]));
    let image = r.image;
    if (image) {
      const dir = await prepareArtwork({
        ...ctx,
        references,
        question: r.question,
        task:
          "Generate one still with ONLY the new concepts listed left to right. " +
          (slots.length === 1
            ? "One portrait, one subject, no panels."
            : "Exactly " + slots.length + " equal-width panels, no gutters.") +
          " Aim for 2:3 per subject. Use the prior sheet for framing and identity. Vary only the attribute being asked about. Respect question guidance. No text, labels or borders.",
        concepts: slots.map((i) => choices[i]),
        avoid: exclude,
      });
      image = await mergePanels(r.image, await previewImage(dir), slots);
    }
    if (f.round !== r) return;
    r.rejected = [
      ...new Set([...(r.rejected || []), ...slots.map((i) => r.choices[i])]),
    ];
    Object.assign(r, { choices, image, discard: [], reason: "" });
    delete r.dir;
    delete r.recommend;
    delete r.error;
    f.answers = choices;
    const last = f.chat?.at(-1);
    if (last?.role === "Codex" && last.text === r.question)
      last.choices = choices;
  } catch (e) {
    r.replaceError = e.message;
  } finally {
    busy.delete(f);
    replacing.delete(f);
    save();
    draw();
  }
}
function exampleControls(r) {
  const focus =
    r.example?.focus ||
    {
      direction: "Compare the shapes, outlines and surface finish.",

      rendering: "Compare shadow edges, highlights and texture.",
    }[r.stage] ||
    "Compare the feature named in the question.";
  return (
    '<div class="exampleControls"><p>' +
    esc(focus) +
    "</p>" +
    (r.example
      ? "<small>Same example across A, B and C · Preview only</small>"
      : "") +
    (!r.pending && r.image
      ? btn(
          r.example ? "Try another example" : "Try a fresh example",
          "changeExample()",
          "refresh-cw",
          "wide",
        )
      : "") +
    "</div>"
  );
}
function exampleContext(r) {
  if (!r.example) return r.context;
  const ctx = r.context;
  const references = ctx.references.map((ref) => ({
    file: ref.file,
    role:
      ref.role.startsWith("Question only") ||
      ref.role.startsWith("Earlier choice")
        ? ref.role + " Transfer only the visual trait to the new example."
        : "Project reference for visual language only. Do not reuse its character, costume, or composition. " +
          (r.stage === "direction"
            ? "Let each column specify the medium."
            : "Retain shared style and approved traits."),
  }));
  if (r.example.previous)
    references.push({
      file: r.example.previous,
      role: "Previous comparison. Keep the same A/B/C treatments but invent a different subject.",
    });
  return {
    ...ctx,
    references,
    subject:
      "Invent one simple original character for this game's cast distinct from every supplied identity. " +
      r.example.subject,
  };
}
async function changeExample() {
  const f = p.forms[0],
    old = f.round;
  if (old.pending || busy.has(f)) return;
  const next = {
    ...old,
    example: {
      subject: "Choose a new identity with the same established proportions.",
      focus: old.example?.focus,
      previous: old.image,
    },
    image: null,
    dir: null,
  };
  f.round = next;
  await previewRound(f, next);
  if (f.round === next && next.error) {
    old.replaceError = next.error;
    f.round = old;
    save();
    draw();
  }
}
async function isolateStylePanel(d) {
  if (!d?.round.image || d.panel || !/^[ABC] — /.test(d.answer)) return;
  const img = await createImageBitmap(
    await (await fetch(d.round.image)).blob(),
  );
  const i = letters.indexOf(d.answer[0]),
    w = img.width / 3,
    x = Math.round(i * w);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((i + 1) * w) - x;
  canvas.height = img.height;
  canvas.getContext("2d").drawImage(img, -x, 0);
  img.close();
  const png = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!png) throw Error("Could not isolate the selected example.");
  d.panel = await post("upload", png);
}
