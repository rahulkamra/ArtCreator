const fs = require("node:fs"),
  crypto = require("node:crypto"),
  path = require("node:path");
const valid = /^requests\/[a-f0-9-]{36}$/;
const cache = new Map();
const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
function record(dir, event) {
  if (!valid.test(dir)) throw Error("Invalid generation");
  fs.appendFileSync(
    dir + "/timeline.jsonl",
    JSON.stringify({ ...event, time: Date.now() }) + "\n",
  );
  cache.delete(dir);
}
function safeRecord(dir, event) {
  try {
    record(dir, event);
  } catch (err) {
    console.warn("Could not log generation", err.message);
  }
}
function attachment(dir, file, index) {
  if (
    file.startsWith(dir + "/ref-") ||
    /^uploads\/[a-f0-9-]+\.(png|jpg|webp)$/.test(file)
  )
    return file;
  const bytes = fs.readFileSync(file),
    ext = path.extname(file).toLowerCase();
  if (![".png", ".jpg", ".webp"].includes(ext))
    throw Error("Unknown attachment");
  const dest =
    "uploads/" + crypto.createHash("sha256").update(bytes).digest("hex") + ext;
  if (!fs.existsSync(dest)) fs.writeFileSync(dest, bytes);
  return dest;
}
function tracked(dir, run, stage) {
  return async (input, images = [], plan = false) => {
    const role = plan ? stage() : "Image generation",
      call = crypto.randomUUID();
    const files = images.map((file, i) => attachment(dir, file, i));
    record(dir, { type: "input", call, role, input, images: files });
    try {
      const value = await run(input, images, plan);
      safeRecord(dir, {
        type: "output",
        call,
        role,
        ...(plan ? { response: value } : { image: value }),
      });
      return value;
    } catch (e) {
      if (e.image) safeRecord(dir, { type:"output", call, role, image:e.image });
      safeRecord(dir, { type: "error", call, role, error: e.message });
      throw e;
    }
  };
}
function outputs() {
  const map = new Map();
  if (fs.existsSync("state.json")) {
    const db = read("state.json");
    for (const game of [...db.games, ...(db.trash || []).map((x) => x.game)])
      for (const item of game.items || [])
        if (item.dir && (item.image || item.error)) map.set(item.dir, item);
  }
  return map;
}
function outcome(events, running = false) {
  const selected = events.findLast(e => e.type === "selected");
  const lastImage = events.findLast(e => e.type === "output" && e.image)?.image;
  const image = selected?.image || lastImage;
  const latest = events.findLast(e => e.role !== "Style feedback");
  if (running) return { status: "Running", image };
  if (latest?.type === "failed")
    return { status: "Failed", image: lastImage, issue: latest.error, stage: latest.role };
  if (!selected) return events.length
    ? { status: "Incomplete", image, stage: latest?.role,
        issue: latest?.error || "Recording stopped before a final result was saved. No further error was recorded." }
    : { status: "Request only" };
  const issues = new Set();
  if (selected.warning) issues.add(selected.warning);
  const recent = events.slice(events.findLastIndex(e => e.type === "failed") + 1, events.lastIndexOf(selected));
  let passed = false;
  for (const pattern of [/visual review|checking the character/i, /style requirements review/i]) {
    const review = recent.findLast(e => e.response && pattern.test(e.role));
    if (!review) continue;
    const s = review.response;
    try {
      const v = JSON.parse(s.slice(s.indexOf("{"),s.lastIndexOf("}")+1));
      if (v.pass === true) passed = true;
      else issues.add([v.evidence || v.reason || "The final review did not pass.", v.correction].filter(Boolean).join(" "));
    } catch { issues.add("The visual review could not be read."); }
  }
  for (const e of recent)
    if (e.type === "warning" || e.type === "error") issues.add(e.error);
  return { status: "Complete", review: issues.size ? "Issues recorded" : passed ? "Passed" : "No verdict recorded", image, lastImage, issue: [...issues].join("\n") };
}
function detail(dir, existing) {
  if (!valid.test(dir)) throw Error("Invalid generation");
  const prompt = read(dir + "/prompt.json");
  const when = fs.statSync(dir + "/prompt.json").mtimeMs;
  const events = [];
  const legacy = dir + "/direction.json",
    file = dir + "/timeline.jsonl";
  if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, "utf8").split("\n"))
      if (line.trim()) events.push(JSON.parse(line));
  }
  const historic = !events.some(e => (e.type === "input" && e.role !== "Style feedback") || e.type === "failed");
  if (historic && fs.existsSync(legacy)) {
    const data = read(legacy);
    const old = [
      {
        type: "plan",
        response: JSON.stringify({ plan: data.plan, peers: data.peers }),
      },
    ];
    for (const attempt of data.attempts || []) {
      old.push({
        type: "output",
        role: "Image generation",
        image: attempt.image,
      });
      if (attempt.review)
        old.push({
          type: "output",
          role: "Visual review",
          response: JSON.stringify(attempt.review),
        });
    }
    if (data.warning) old.push({ type: "warning", error: data.warning });
    if (data.selected) old.push({ type: "selected", image: data.selected });
    events.unshift(...old);
  }
  if (existing?.image && !events.some(e => e.type === "selected"))
    events.push({ type: "selected", image: existing.image, warning: existing.cast?.rigWarning });
  if (existing?.error && !events.length) events.push({type:"failed",error:existing.error});
  const summary = {
    dir,
    attempts: events.filter(e => e.role === "Image generation" && (e.type === "input" || (e.type === "output" && !e.call))).length,
    time: when,
    title: String(
      prompt.subjects ||
        prompt.subject ||
        prompt.name ||
        prompt.kind ||
        "Image request",
    ).slice(0, 150),
    source: String(
      prompt.referenceGame ||
        prompt.project ||
        prompt.profileKey ||
        prompt.kind ||
        "Workspace",
    ),
    ...outcome(events, require("./codex").isRunning(dir)),
  };
  if(prompt.kind==="Higgsfield video"){
    const last=events.at(-1);
    summary.video=true;
    summary.entityId=prompt.entityId;
    summary.match=["rig.json","pose.bin"].every(file=>fs.existsSync(dir+"/attack/"+file));
    summary.source+=" · Higgsfield video · Happy Wan";
    summary.status=last?.status||"Draft";
    summary.attempts=events.filter(e=>e.action==="submitted").length;
    summary.search=[prompt.motionStudy?.clip,prompt.motionStudy?.name,prompt.params?.prompt,...events.flatMap(e=>[e.params?.prompt,e.params?.model,e.job,e.error])].join(" ");
    return {summary,prompt,events,historic:false};
  }
  if(prompt.kind==="Animator motion"){
    const last=events.at(-1);
    summary.status=last?.status==="Cancelled"?"Incomplete":last?.status||"Incomplete";
    summary.stage=last?.role;
    summary.issue=last?.error;
    summary.attempts=events.filter(e=>e.role==="Animation"&&e.stage===1).length;
  }
  return { summary, prompt, events, historic:prompt.kind==="Animator motion"?false:historic };
}
async function history({ dir }) {
  const saved = outputs();
  if (dir) return detail(dir, saved.get(dir));
  const rows = [];
  for (const id of fs.readdirSync("requests")) {
    const folder = "requests/" + id;
    if (!valid.test(folder)) continue;
    try {
      if (!cache.has(folder) || cache.get(folder).video || saved.has(folder) || cache.get(folder).status === "Running") {
        cache.set(folder, detail(folder, saved.get(folder)).summary);
        if (rows.length % 40 === 0) await new Promise((r) => setImmediate(r));
      }
      rows.push(cache.get(folder));
    } catch {}
  }
  return rows.sort((a, b) => b.time - a.time);
}
module.exports = { history, tracked, record: safeRecord, outcome };
