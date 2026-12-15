function feedbackPanel(v) {
  const labels = {
    apply: "Applied",
    disagree: "I disagree",
    clarify: "Please clarify",
    confirmed: "Confirmed",
  };
  const results = (v.review?.items || [])
    .map(
      (item) =>
        "<blockquote><strong>" +
        esc(labels[item.verdict]) +
        "</strong> " +
        esc(item.reason) +
        (item.changes || []).map((x) => "<div>" + esc(x) + "</div>").join("") +
        "</blockquote>",
    )
    .join("");
  return (
    '<section id="feedbackPanel"><h3>Art style feedback</h3><textarea id="labFeedback" rows="3" placeholder="What would you change?" oninput="labState(profile).feedback=this.value">' +
    esc(v.feedback || "") +
    "</textarea>" +
    '<button class="primary" onclick="checkStyleFeedback()" ' +
    (v.reviewing || v.running || v.loading ? "disabled" : "") +
    ">" +
    (v.reviewing ? "Checking feedback…" : "Check &amp; apply feedback") +
    "</button>" +
    (v.review?.before
      ? btn("Undo feedback", "undoStyleFeedback()", "undo")
      : "") +
    '<p role="status">' +
    esc(
      v.reviewError ||
        (v.review?.before
          ? "Sliders updated. Generate a comparison to see the changes."
          : ""),
    ) +
    "</p>" +
    results +
    "</section>"
  );
}
function undoStyleFeedback() {
  const v = labState(profile);
  if (!v.review?.before) return;
  v.targets = { ...v.review.before };
  v.review = null;
  v.reviewError = "";
  v.edited = true;
  draw();
}
async function checkStyleFeedback() {
  const g = profile,
    v = labState(g),
    row = v.rows[v.selected],
    feedback = $("#labFeedback").value.trim();
  if (v.running || v.reviewing) return;
  if (!feedback) return toast("Enter feedback first.");
  const before = { ...v.targets };
  const keys = Object.keys(axes).filter(
    (k) => $("#lab-" + k) && validScore(g.report.scores[k]),
  );
  const images = [],
    imageRoles = [];
  const ref =
    g.evidence?.find((s) => s.category === "characters") ||
    g.sheets?.find((s) => s.category === "characters");
  if (ref) {
    images.push(ref.file);
    imageRoles.push("Original style reference");
  }
  if (row?.image) {
    images.push(row.image);
    imageRoles.push("Preview with baseline above and adjusted row below");
  }
  v.feedback = feedback;
  v.reviewing = true;
  v.reviewError = "";
  draw();
  try {
    const payload = {
      styleFeedback: true,
      feedback,
      reviewDir: row?.dir,
      images,
      imageRoles,
      renderedChanges: row?.changes,
      axes: Object.fromEntries(
        keys.map((k) => [
          k,
          {
            label: axes[k][0],
            low: axes[k][1],
            high: axes[k][2],
            baseline: g.report.scores[k],
            target: before[k] ?? g.report.scores[k],
          },
        ]),
      ),
    };
    const response = JSON.parse(await post("plan", JSON.stringify(payload)));
    const text = response.text;
    const { items } = JSON.parse(
      text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1),
    );
    if (!Array.isArray(items) || !items.length)
      throw Error("No review received. Try again.");
    if (
      v.rows[v.selected] !== row ||
      JSON.stringify(v.targets) !== JSON.stringify(before)
    )
      throw Error("Preview changed. Check feedback again.");
    const targets = { ...before };
    let changed = false;
    for (const item of items) {
      item.changes = [];
      if (item.verdict !== "apply") continue;
      for (const [k, value] of Object.entries(item.targets || {})) {
        if (
          !keys.includes(k) ||
          !Number.isInteger(value) ||
          value < 0 ||
          value > 100
        )
          throw Error("Invalid adjustment. Try again.");
        const prior = targets[k] ?? g.report.scores[k];
        if (prior === value) continue;
        item.changes.push(axes[k][0] + " " + prior + " → " + value);
        targets[k] = value;
        changed = true;
      }
    }
    v.review = { items, before: changed ? before : null };
    if (changed) {
      v.targets = targets;
      v.edited = true;
    }
  } catch (e) {
    v.reviewError = e.message;
  } finally {
    v.reviewing = false;
    if (profile === g && profileGroup === "preview") draw();
  }
}
