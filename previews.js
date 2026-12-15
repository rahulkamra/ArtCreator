const fs = require("node:fs"),
  path = require("node:path"),
  { folder } = require("./profiles");
function historyPath(key, playground) {
  if(playground && /^style-[a-z0-9-]{1,100}$/.test(key))
    return path.resolve("requests","project-previews",key+".json");
  return path.join(
    folder(key),
    "research",
    playground ? "playground.json" : "previews.json",
  );
}
function history(key, playground = false) {
  const file = historyPath(key, playground);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
}
function record(prompt, image, dir) {
  const { kind, profileKey, subjects, changes } = prompt;
  const playground = kind === "Playground character";
  if ((!playground && kind !== "Style preview") || !profileKey) return;
  const rows = history(profileKey, playground);
  const file = historyPath(profileKey, playground);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (rows.some((r) => r.image === image)) return;
  rows.unshift({ image, subjects, changes, created: Date.now(),dir,lockedVersion:prompt.lockedVersion,settingsOnly:!!prompt.settingsOnly });
  writeRows(file, rows);
}
function writeRows(file, rows) {
  fs.writeFileSync(file + ".tmp", JSON.stringify(rows));
  fs.renameSync(file + ".tmp", file);
}
function deleteGeneration(key, image) {
  if (typeof image !== "string" || !image) throw Error("Missing generation");
  const rows = history(key, true);
  const index = rows.findIndex((row) => row.image === image);
  if (index >= 0) {
    rows.splice(index, 1);
    writeRows(historyPath(key, true), rows);
  }
  return rows;
}
module.exports = { history, record, deleteGeneration };
