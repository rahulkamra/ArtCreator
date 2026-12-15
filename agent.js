const fs = require("node:fs"),
  path = require("node:path");
process.chdir(__dirname);
const [action = "list", id, source] = process.argv.slice(2);
const state = fs.existsSync("state.json")
  ? JSON.parse(fs.readFileSync("state.json", "utf8"))
  : { games: [] };
const jobs = state.games.flatMap((g) =>
  g.items
    .filter((x) => x.dir)
    .map((x) => ({
      project: g.name,
      id: x.id,
      name: x.name,
      dir: x.dir,
      status: x.approved
        ? "approved"
        : x.image || fs.existsSync("uploads/" + x.id + ".png")
          ? "review"
          : "pending",
    })),
);
const print = (o) => console.log(JSON.stringify(o, null, 2));
if (action === "list") print(jobs);
else {
  const j = jobs.find((x) => x.id === id);
  if (
    !j ||
    !/^requests\/[a-f0-9-]{36}$/.test(j.dir) ||
    !/^[a-f0-9-]{36}$/.test(id)
  )
    throw Error("Unknown job");
  if (action === "read")
    print({
      ...j,
      prompt: JSON.parse(fs.readFileSync(j.dir + "/prompt.json", "utf8")),
    });
  else if (action === "return") {
    if (j.status !== "pending") throw Error("Job already has artwork");
    const png = fs.readFileSync(path.resolve(source));
    if (png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a")
      throw Error("Expected PNG");
    fs.writeFileSync("uploads/" + id + ".png", png, { flag: "wx" });
    require("./history").record(j.dir,{type:"selected",image:"uploads/"+id+".png",role:"Agent return"});
    print({ id, status: "review" });
  } else throw Error("Use list, read ID, or return ID FILE.png");
}
