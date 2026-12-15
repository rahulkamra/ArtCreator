const mixAdviceCache = new WeakMap();
function mixAdviceInput(f) {
  const traits = Object.fromEntries(
    [...mixTraits]
      .filter(
        (k) =>
          styleSubject(f) === "Characters" ||
          !axisGroups.Characters.includes(k),
      )
      .map((k) => [k, axes[k]]),
  );
  const relevant = (scores) =>
    Object.fromEntries(
      Object.entries(scores || {}).filter(
        ([k, n]) => Object.hasOwn(traits, k) && validScore(n),
      ),
    );
  return {
    game: gameBrief(f, true),
    subject: styleSubject(f),
    requirements: rigRule(f),
    notes: f.mixNote,
    camera: mixCamera(f),
    labels: mixLabels(f.styleLabels),
    traits,
    chosen: relevant(f.targets),
    baseline: relevant(currentScores(f)),
    references: (f.catalog || [])
      .filter((g) => g.use)
      .map((g) => ({ title: g.title, traits: relevant(g.scores) })),
  };
}
function mixAdvicePanel(f) {
  const state = mixAdviceCache.get(f);
  const current = state && state.key === JSON.stringify(mixAdviceInput(f));
  return (
    '<div id="mixAdvice"><h3>Recommendations for your game</h3>' +
    (!f.gameType?.trim() && !f.visibleObjects
      ? "<p>Describe the gameplay and what players need to recognize at a glance.</p>" +
        btn("Add game summary", "editMobileBrief()", "pencil")
      : state?.loading
        ? '<p role="status">Checking your brief and current settings…</p>'
        : btn("Suggest settings from brief", "askMixAdvice()", "sparkles") +
          (current
            ? "<p>" +
              esc(state.summary) +
              "</p>" +
              state.items
                .map(({ key, value, reason }, i) => {
                  const before = f.targets?.[key];
                  return (
                    "<article><b>" +
                    esc(axes[key][0]) +
                    " · " +
                    (validScore(before) ? before + " → " : "") +
                    value +
                    "/100</b><p>" +
                    esc(reason) +
                    "</p>" +
                    (before === value
                      ? "Applied"
                      : btn(
                          "Apply " + axes[key][0],
                          "applyMixAdvice(" + i + ")",
                          "check",
                        )) +
                    "</article>"
                  );
                })
                .join("")
            : "")) +
    "</div>"
  );
}
function refreshMixAdvice(f) {
  const el = $("#mixAdvice");
  if (el && p?.forms[0] === f) el.outerHTML = mixAdvicePanel(f);
}
async function askMixAdvice() {
  const f = researchForm(),
    input = mixAdviceInput(f);
  const state = { key: JSON.stringify(input), loading: true, items: [] };
  mixAdviceCache.set(f, state);
  refreshMixAdvice(f);
  try {
    const result = JSON.parse(
      await post("plan", JSON.stringify({ mixAdvice: input })),
    );
    if (
      typeof result.summary !== "string" ||
      !Array.isArray(result.suggestions)
    )
      throw Error("Could not read suggestions. Try again.");
    state.summary = result.summary;
    const seen = new Set();
    for (const item of result.suggestions) {
      if (
        !item ||
        !Object.hasOwn(input.traits, item.key) ||
        !Number.isInteger(item.value) ||
        !validScore(item.value) ||
        typeof item.reason !== "string" ||
        seen.has(item.key) ||
        input.chosen[item.key] === item.value
      )
        continue;
      if (
        input.chosen.outline === 0 &&
        (item.key === "outline" || axisGroups.Linework.includes(item.key))
      )
        continue;
      seen.add(item.key);
      state.items.push(item);
      if (state.items.length === 4) break;
    }
  } catch (e) {
    state.summary = e.message;
  } finally {
    state.loading = false;
    refreshMixAdvice(f);
  }
}
function applyMixAdvice(index) {
  const f = researchForm(),
    state = mixAdviceCache.get(f);
  if (!state || state.key !== JSON.stringify(mixAdviceInput(f)))
    return refreshMixAdvice(f);
  const item = state.items[index];
  if (!item) return;
  f.axis = item.key;
  (f.targets ??= {})[item.key] = item.value;
  state.key = JSON.stringify(mixAdviceInput(f));
  invalidateMix();
  save();
  draw();
}
