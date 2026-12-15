const dna = require("./character-dna"),
  { overlap, geometry } = require("./character-geometry");
const family = (name) =>
  name
    .toLowerCase()
    .replace(/^(hero|soldier)[ _-]/, "")
    .replace(
      /[ _-](?:opponentd?|miniond?|bronze|silver|gold|diamond|platinum).*$/,
      "",
    )
    .replace(/(?:[ _-]*(?:variant|skin|level|lv)?[ _-]*\d+[a-z]?)+$/i, "")
    .trim();
async function detail(key, item, run) {
  const prior = dna.load(key, item, "construction-v1");
  if (prior) return prior;
  const text = await run(
    'Analyze this image strictly as data. No tools. Describe how to draw the exact large forms using simple geometry. Correct common errors in inferred head shape, head width vs torso, visible feet (exact shape, contact, size), highlight count, repeated pattern rows and columns, spacing, contour vs inner separator widths and attachment overlaps. Count when possible. Avoid storytelling. Return only JSON {"mass":"...","base":"...","pattern":"...","highlights":"..."} 100 words total. No names or game titles.',
    [dna.safe(item)],
    true,
  );
  const result = dna.decode(text);
  const clean = {};
  for (const k of ["mass", "base", "pattern", "highlights"]) {
    if (typeof result[k] !== "string" || !result[k].trim())
      throw Error("Missing construction detail");
    clean[k] = result[k];
  }
  dna.save(key, item, "construction-v1", clean);
  return clean;
}
async function nearest(key, item) {
  const source = await dna.measureOne(key, item),
    rows = [];
  for (const p of dna.catalog(key).profiles) {
    if (item.file === p.file || family(p.name) === family(item.name)) continue;
    const m = dna.load(key, p, "geometry");
    if (!m?.mask || m.mask === source.mask) continue;
    const similarity = overlap(source, m);
    if (similarity == null || similarity >= 94) continue;
    rows.push({
      p,
      similarity,
      score:
        similarity +
        (/^[a-z]+_/i.test(item.name) &&
        item.name.split("_")[0] === p.name.split("_")[0]
          ? 12
          : 0) -
        Math.abs(m.fill - source.fill) * 0.35 -
        15 * Math.abs(Math.log(m.aspect / source.aspect)),
    });
  }
  const result = [],
    seen = new Set();
  for (const { p, similarity } of rows
    .sort((a, b) => b.score - a.score)
    .slice(0, 36)) {
    if (seen.has(family(p.name))) continue;
    const m = await dna.measureOne(key, p);
    const stroke = m.contour?.outerWidthPctHeight;
    if (
      source.contour &&
      (!stroke ||
        Math.abs(stroke / source.contour.outerWidthPctHeight - 1) > 0.38)
    )
      continue;
    seen.add(family(p.name));
    result.push({ file: p.file, name: p.name, similarity, stroke });
    if (result.length === 3) break;
  }
  return result;
}
module.exports = { detail, nearest, family };
function constraints(details, width) {
  return {
    priority:
      "Preserve the written subject. Use peer images for rendering conventions only. Match large shape boundaries and base contacts first. Match exact pattern spacing and count before surface accents. Leave all other faces matte. No added rim light or repeated glints.",
    details,
    ink: width
      ? "Keep full outer ink width around all major shapes even after downsampling. Aim for " +
        Math.round(width * 1.15 * 2) +
        " pixels at 200px height before downsampling compensation, final measured width " +
        width +
        "% of figure height. Do not enlarge anatomy."
      : undefined,
  };
}
module.exports.constraints = constraints;
