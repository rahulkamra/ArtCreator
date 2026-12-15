// Adapted from vudovn/ag-kit, game-development/game-art/SKILL.md
const styleScope =
  "Inherit proportions from the supplied concept. Never ask the user to choose body shapes, aspect ratios of bodies or head sizes. Do not vary these among alternatives. " +
  "The cast can mix humans, animals and non-humanoid creatures. Ask only if the same visual rule can apply across all of them without imposing common anatomy. Leave faces, expressions, species, hair, body parts and other individual features to entity design. Never generalize these from a reference. Overall stylization and proportion ranges can be shared while anatomy varies. Apply this to questions, choices and the final style guide. " +
  "Ask only about the default look of an unobstructed subject. Leave situational visibility, overlapping units, hiding behind scenery, transparency through walls and other in-game states to gameplay design. " +
  "Focus on shared visual rules visible in a single neutral still: medium, silhouette, proportions, linework, materials, lighting, palette, contrast, detail density or camera. After the initial premise, never ask about gameplay, hit reactions, combat effects, animations, poses, timing, mechanics, or individual character and equipment decisions. Do not include these in the style rules. If all important shared rules are settled, return readyForReview:true alongside the required JSON fields and three fallback style choices instead of inventing another topic.";
function outsideStyle(round) {
  const q = round?.question || "";
  if (
    round?.stage === "silhouette" ||
    /\b(?:proportions?|head[- ]to[- ]body|body (?:types?|shapes?|sizes?|builds?)|head sizes?|how (?:tall|wide|short|big|small)|shape system)\b/i.test(
      q,
    ) ||
    round?.choices?.some((c) =>
      /\b(?:squat|extra[- ]wide|tall and (?:thin|narrow)|oversized heads?|tall, narrow|stretched bodies)\b/i.test(
        c,
      ),
    )
  )
    return true;
  const features =
    /\b(?:faces|facial|expressions?|eyes?|eyebrows?|eyelashes?|pupils?|mouths?|noses?|ears?|cheeks?|chins?|jaws?|snouts?|muzzles?|beaks?|whiskers?|horns?|tails?|paws?|hairstyles?|hair|beards?|manes?|species|anatomy)\b/i;
  const topic = q.replace(
    /\b(?:eye[- ]level|bird['’]?s[- ]eye|worm['’]?s[- ]eye|fish[- ]eye|face (?:left|right|forward|toward[s]?|the camera))\b/gi,
    "",
  );
  if (
    features.test(topic) ||
    /\b(?:the|a|each|their|its|visible|character['’]s|fighter['’]s) face\b|\bface (?:shape|design|style|details?|features?)\b/i.test(
      topic,
    )
  )
    return true;
  const visibility =
    /\b(?:(?:partly|partially|fully)\s+(?:hidden|covered|blocked|obscured|occluded|visible)|(?:hidden|obscured|blocked|covered|concealed|occluded)\s+(?:by|behind)|(?:see|visible|show|seen|appear|outline\w*)\s+through\s+(?:the\s+)?(?:walls?|obstacles?|terrain|scenery|other units))\b/i;
  const actors =
    /\b(?:fighters?|units?|heroes|hero|characters?|players?|enemies|allies|teammates?|opponents?|troops?|sprites?)\b/i;
  const obstruction =
    /\b(?:overlap\w*|occlu(?:d|s)\w*|obscur\w*|behind (?:other|another|a wall|walls|cover|terrain|scenery)|block(?:ing)? (?:each other|one another))\b/i;
  if (
    visibility.test(q) ||
    (actors.test(q) &&
      obstruction.test(q.replace(/\bambient occlusion\b/gi, "")))
  )
    return true;
  return /\b(?:hit(?:s|ting)?|on[- ]hit|hurt|damage|knockback|flinch\w*|stagger\w*|recoil|attack\w*|death|dying|respawn\w*|anima(?:te\w*|tion\w*)|idle pose|walk cycle|run cycle|screen shake|camera shake|combat feedback|impact effects?|vfx|particle effects?|cooldowns?)\b/i.test(
    round?.question || "",
  );
}
function pauseStyle(f) {
  if (f.round && f.chat?.at(-1)?.text === f.round.question) f.chat.pop();
  delete f.round;
  delete f.more;
  f.answers = [];
  f.stylePaused = true;
  f.interviewStarted = true;
}
const directorAgenda = {
  direction:
    "Match the intended player experience and gameplay. Consider pixel art for nostalgia, flat vector for clarity, soft gradients for casual warmth, painted textures for immersion, or stylized 3D. Explain the recommended medium's readability and production tradeoff. Respect the current question and user corrections.",
  silhouette:
    "Compare silhouettes at gameplay distance. Separate roles by mass, negative space and proportion, even in solid black.",
  rendering:
    "Test materials against the background. Prioritize value contrast, clear focal points and consistent light over extra detail.",
  detail:
    "Refine only an unresolved project-wide rule such as line weight or detail density. If none remain, signal readyForReview.",
  review:
    "Synthesize only confirmed choices. Include scale and role silhouettes in shape, value hierarchy and non-color team cues in palette, and focal detail in ink. Flag any unresolved readability risks in summary. Do not invent decisions or claim testing.",
};
function productionGuide(brief) {
  return {
    scale:
      "Use consistent base units and camera across related assets. Judge details at the intended gameplay distance" +
      (brief?.platform === "Mobile"
        ? " on a " +
          brief.orientation +
          " phone. For small units, test roughly 64–128 pixels tall at 1080p when appropriate."
        : "."),
    hierarchy:
      "Separate focal subjects from quieter scenery by value. Keep color families consistent. Where teams or roles matter, add distinguishing shapes or markings readable in grayscale.",
    staging:
      "For figure studies, preserve readable negative space and distinct silhouettes. For action stills, show a clear key pose with weight and line of action.",
    production:
      "Keep source detail clean for downstream scaling. For pixel art use one consistent native grid and integer scaling. For other artwork keep edges legible when reduced.",
  };
}
function prepareArtwork(prompt) {
  const sliders=prompt.visualTargets??prompt.style?.visualTargets;
  if(sliders?.length){
    const guide=sliderGuide(sliders);
    prompt.sliderInstructions=guide.instructions;
    prompt.sliderPriority=guide.priority;
    if(prompt.style)prompt.style=guide.style(prompt.style);
  }
  const subject = prompt.style?.ruleSubject;
  if (subject && prompt.style.construction) {
    const target = prompt.type || prompt.subject || "";
    const applies = subject === "Characters"
      ? humanType(target) || target === "Gameplay preview"
      : subject === "Props" ? /^props?$/i.test(target)
      : target.toLowerCase().includes(subject.toLowerCase());
    if (!applies) {
      prompt.style = { ...prompt.style };
      delete prompt.style.construction;
      delete prompt.style.ruleSubject;
      delete prompt.style.bodySettings;
    }
  }
  if(prompt.style?.bodySettings)prompt.bodySettings=prompt.style.bodySettings;
  if(prompt.bodySettings)prompt.sliderPriority="Preserve the explicit bodySettings and construction for human anatomy above generic shape settings. "+(prompt.sliderPriority||"");
  prompt.artChecks = productionGuide(prompt.style?.gameBrief || prompt.game);
  return post("prepare", JSON.stringify(prompt));
}
function guidePanel(brief) {
  const labels = [
    "Scale",
    "Visual hierarchy",
    "Silhouette & pose",
    "Source artwork",
  ];
  return (
    "<details><summary>Game art checks</summary>" +
    Object.values(productionGuide(brief))
      .map(
        (rule, i) =>
          "<p><strong>" + labels[i] + "</strong><br>" + esc(rule) + "</p>",
      )
      .join("") +
    "</details>"
  );
}
function gameplayStudy(prompt, f) {
  const brief = prompt.style.gameBrief;
  const match = (brief.game || "").match(
    /\b(\d{1,3})\s*(?:vs?\.?|versus|×)\s*(\d{1,3})\b/i,
  );
  const teams = match && [+match[1], +match[2]];
  prompt.subject = "Gameplay preview";
  prompt.gameplay = {
    screen:
      brief.orientation === "Portrait"
        ? "9:16"
        : brief.orientation === "Landscape"
          ? "16:9"
          : "Follow the game brief",
    ...(teams && { teams, total: teams[0] + teams[1] }),
  };
  prompt.composition =
    "One edge-to-edge in-game scene in the specified screen aspect, no device frame, lineup, panels or labels. Show the actual gameplay described in the brief at playing distance, with the selected camera and art direction. Respect the specified visible unit counts and spacing. Separate teams by silhouette or insignia as well as color. Keep the environment subordinate to the action. Use the confirmed design decisions below.";
  if (f.soleReference)
    prompt.references = prompt.references.filter((r) =>
      p.style.refs.includes(r.file),
    );
}
function inspectGameplay(i) {
  const x = p.items[i],
    g = x.prompt.gameplay;
  modal(
    "Gameplay preview",
    "<p>" +
      esc(g.screen) +
      (g.teams
        ? " · Target " + g.teams.join(" vs ") + " (" + g.total + " units)"
        : "") +
      " · Check the generated count and framing visually.</p>" +
      '<div class="phoneStudy" style="aspect-ratio:' +
      ({ "9:16": "9/16", "16:9": "16/9" }[g.screen] || "auto") +
      '">' +
      pic(x.image) +
      "</div>" +
      "<div class=chips>" +
      btn("Color", "dlg.querySelector('.phoneStudy').style.filter='none'") +
      btn(
        "Grayscale",
        "dlg.querySelector('.phoneStudy').style.filter='grayscale(1)'",
      ) +
      "</div>" +
      "<p>Can you spot the main unit immediately? Can you distinguish roles and teams without color? Check whether the background competes with the action.</p>" +
      btn(
        "Open full image",
        "zoom(dlg.querySelector('.phoneStudy img'))",
        "maximize-2",
        "wide",
      ),
  );
}
function inspectButton(i) {
  return btn(
    "Inspect gameplay",
    "inspectGameplay(" + i + ")",
    "images",
    "wide",
  );
}
function inspectAsset(i) {
  const x = p.items[i];
  const type =
    [
      "study",
      "character",
      "asset",
      "pose",
      "art",
      "options",
      "preview",
      "concept",
      "variant",
    ][x.kind] || "art";
  const filename =
    [type, x.name, "v" + x.prompt.style_version, x.id?.slice(0, 8)]
      .filter(Boolean)
      .join("_")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}_-]+/gu, "-") +
    "." +
    x.image.split(".").pop();
  modal(
    "Gameplay size",
    `<h3>${esc(x.name)}</h3>
    <p>Compare the whole image at three display sizes. Check the outline, pose and team markings at the smallest size.</p>
    <div class="scaleCheck">${[64, 96, 128].map((n) => `<div><img src="${esc(x.image)}" style="width:${n}px;height:${n}px" alt="">${n} px</div>`).join("")}</div>
    <div class="chips">${btn("Color", "dlg.querySelector('.scaleCheck').style.filter='none'")}${btn("Grayscale", "dlg.querySelector('.scaleCheck').style.filter='grayscale(1)'")}${btn("Change background", "dlg.querySelector('.scaleCheck').classList.toggle('dark')")}</div>
    <p><a href="${esc(x.image)}" download="${esc(filename)}">Download original artwork</a></p>`,
  );
}
