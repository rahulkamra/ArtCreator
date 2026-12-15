const parts = ["head", "body", "arms", "hands", "equipment", "legs", "feet", "rendering"];
const modes = ["absent", "implied", "block", "articulated"];
const inspect = `Inspect the actual images at gameplay scale. Choose ONE closest gameplay unit for role and pose. Keep only peers from that same visual family, never promotional art, portraits, different rendering tiers or incompatible anatomy. One peer is sufficient. Use one-based image numbers, anchor first. If only a sheet is provided choose one matching unit on it.
Return {"keep":[1],"reason":"why these fit and others do not","parts":{${parts.map(k=>'"'+k+'":"visible construction rule"').join(",")}},"handMode":"absent","construction":"complete original character layout and pose","finish":"material, edge, light and detail budget","avoid":"prohibited additions"}.
Describe what survives at native scale. For hands use absent (no shape), implied (sleeve or equipment contact only), block (undivided glove mass), articulated (distinct fingers or thumb). Never infer fingers, fists, forearms or skin from an action, bracers or prop. For ambiguous pixels choose the least explicit supported form. Describe arm visibility, equipment overlap and how to imply the pose with the same visible anatomy. For feet specify hem clearance, leg visibility, width, height and spacing relative to figure height excluding shadow. Respect explicit overrides only. Use equivalent base for nonhumanoids. Do not copy identities.`;
const review = `Compare each candidate with the FIRST gameplay reference at equal apparent height. All references precede candidates. Ignore background and identity differences such as hair versus hood. Respect the requested pose and clothing while enforcing anatomy and simplification. Select the closest fit prioritizing anatomy. Inspect visible forms independently of the plan. A bare fist or thumb where peers have no discrete hands is a mismatch, even in an action pose. Ground contact alone is insufficient. Check exposed legs, spacing, foot size, head ratio, pose, overlap, camera, shading, contour and detail. Return {"best":1,"pass":true,"handMode":"absent","checks":{${parts.map(k=>'"'+k+'":true').join(",")}},"evidence":"concrete peer versus selected candidate observations including hands and feet","correction":"specific changes"}. best is one-based among candidates only. handMode describes candidate pixels using absent, implied, block or articulated. Mark each boolean independently. Fail any structural mismatch.`;

function select(plan, count) {
  const ids = plan.keep;
  if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length ||
      ids.some(i=>!Number.isInteger(i)||i<1||i>count) || !modes.includes(plan.handMode) ||
      !plan.construction || !plan.finish || parts.some(k=>typeof plan.parts?.[k] !== "string" || !plan.parts[k].trim()))
    throw Error("Incomplete gameplay reference analysis");
  return ids.map(i=>i-1);
}

function check(plan, verdict) {
  const failures = parts.filter(k=>verdict.checks?.[k] !== true ||
    (k==="hands" && verdict.handMode !== plan.handMode));
  if (failures.length) {
    verdict.pass = false;
    verdict.correction = failures.map(k=>k+": "+plan.parts[k]).join(". ");
  }
  if (!verdict.pass && !verdict.correction) verdict.correction = verdict.evidence || plan.construction;
  return verdict;
}
module.exports = {inspect,review,select,check};
