let comparing = false,
  comparePair = [0, 1];
function comparisonSources() {
  return [
    ...db.games.map((g) => ({
      name: g.name,
      type: "Project",
      image: g.style.refs?.[0],
      notes: [
        g.style.direction,
        g.style.shape,
        g.style.ink,
        g.style.palette,
        g.style.camera,
      ],
      scores: { ...g.forms[0].baseline, ...g.forms[0].targets },
    })),
    ...db.profiles.map((g) => ({
      name: g.title,
      type: "Research",
      image:
        g.evidence?.find((x) => x.category === "characters")?.file ||
        g.sheets?.find((x) => x.category === "characters")?.file ||
        g.assets?.find((x) => x.group === "characters")?.file ||
        g.assets?.find((x) => x.group === "screens")?.file,
      notes: [
        g.report?.summary,
        g.report?.characters,
        g.report?.art,
        g.report?.trait,
        g.report?.screens,
      ],
      scores: g.report?.scores || {},
    })),
  ];
}
function showCompare() {
  const sources = comparisonSources();
  const start =
    page === 5
      ? profile
        ? db.games.length + db.profiles.indexOf(profile)
        : 0
      : Math.max(0, db.games.indexOf(p));
  const other = sources.findIndex(
    (s, i) => i !== start && s.type === sources[start]?.type,
  );
  comparePair = [start, other >= 0 ? other : start ? 0 : 1];
  comparing = true;
  go(5);
}
function compareSelect(side, value) {
  const old = comparePair[side];
  comparePair[side] = Number(value);
  if (comparePair[1 - side] === Number(value)) comparePair[1 - side] = old;
  draw();
}
function comparePanel() {
  const sources = comparisonSources();
  if (sources.length < 2)
    return "<section>Save a second project or research game to compare styles.</section>";
  const pair = comparePair.map((i) => sources[i]);
  const selectors = pair
    .map(
      (
        s,
        i,
      ) => `<section><label for="compare${i}">Style ${i ? "B" : "A"}</label><select id="compare${i}" onchange="compareSelect(${i},this.value)">${sources.map((x, j) => '<option value="' + j + '" ' + (j === comparePair[i] ? "selected" : "") + ">" + esc(x.type + " · " + x.name) + "</option>").join("")}</select>
 ${s.image ? '<a href="' + esc(s.image) + '" target="_blank" rel="noopener"><img alt="' + esc(s.name) + '" src="' + esc(s.image) + '"></a>' : "<p>No reference image saved.</p>"}
 <p>${esc(s.notes[0] || "No written direction yet.")}</p></section>`,
    )
    .join("");
  const titles = [
    "Shape & characters",
    "Linework & rendering",
    "Palette & style rules",
    "Camera & composition",
  ];
  const notes = titles
    .map(
      (title, i) =>
        "<h3>" +
        title +
        '</h3><div class="comparePair">' +
        pair
          .map((s) => "<div>" + esc(s.notes[i + 1] || "—") + "</div>")
          .join("") +
        "</div>",
    )
    .join("");
  const rows = Object.keys(axes)
    .map((key) => {
      const [a, b] = pair.map((s) => s.scores[key]);
      return { key, a, b, diff: validScore(a) && validScore(b) ? b - a : null };
    })
    .filter((x) => validScore(x.a) || validScore(x.b));
  const shared = rows
    .filter((r) => r.diff !== null)
    .sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff));
  const render = ({ key, a, b, diff }) => {
    const [name, low, high] = axes[key];
    return (
      "<tr><td>" +
      esc(name) +
      "<small>" +
      esc(low) +
      " → " +
      esc(high) +
      "</small></td>" +
      [a, b]
        .map(
          (n) =>
            "<td>" +
            (validScore(n)
              ? "<b>" +
                n +
                '</b><meter min="0" max="100" value="' +
                n +
                '"></meter>'
              : "—") +
            "</td>",
        )
        .join("") +
      "<td>" +
      (diff === null ? "—" : (diff > 0 ? "+" : "") + diff) +
      "</td></tr>"
    );
  };
  const table = (list) =>
    '<table class="compareTable"><thead><tr><th>Axis</th><th>A</th><th>B</th><th>B − A</th></tr></thead><tbody>' +
    list.map(render).join("") +
    "</tbody></table>";
  return (
    '<div class="row"><h1>Compare styles</h1>' +
    btn("Swap sides", "comparePair.reverse();draw()", "arrow-left-right") +
    btn("Close comparison", "comparing=false;draw()", "x") +
    '</div><div class="comparePair">' +
    selectors +
    "</div><section><h2>Style differences</h2><p>Project targets take priority over baseline scores. Research games use saved observations. Missing scores are left blank.</p>" +
    (shared.length
      ? "<h3>Largest differences · " +
        shared.length +
        " shared axes</h3>" +
        table(shared.slice(0, 5))
      : "<p>No shared scores yet. Compare the saved directions below.</p>") +
    (rows.length
      ? "<details><summary>All available axes · " +
        rows.length +
        "</summary>" +
        table(rows) +
        "</details>"
      : "") +
    notes +
    "</section>"
  );
}
