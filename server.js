const http = require("node:http"),
  fs = require("node:fs"),
  crypto = require("node:crypto");
process.chdir(__dirname);
const videoDirect=require('./video-direct')();
const research=require("./research-client");
const revision = bytes => crypto.createHash("sha256").update(bytes).digest("hex");
const workspaceBytes = () => fs.existsSync("state.json") ? fs.readFileSync("state.json") : "null";
for (const dir of ["uploads", "requests"])
  fs.mkdirSync(dir, { recursive: true });
const types = {
  bin: "application/octet-stream", json:"application/json",
  mp4: "video/mp4",
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  svg: "image/svg+xml",
  html: "text/html",
  js: "text/javascript",
  css: "text/css",
};
const file = (p) =>
  /^uploads\/[a-f0-9-]+\.(png|jpg|webp)$/.test(p)
    ? p
    : p === "sample.png"
      ? "public/sample.png"
      : null;
http
  .createServer(async (req, res) => {
    try {
      if (req.headers.host !== "127.0.0.1:4376") throw Error("Invalid host");
      const path = req.url.startsWith("/match.html?") ? "match.html" : req.url.slice(1) || "index.html";
      if (path.startsWith("animator/")) {
        const studio = await import("./animator/mount.mjs");
        req.url = req.url.slice("/animator".length);
        return studio.handle(req,res);
      }
      if (req.method === "POST") {
        if (req.headers.origin !== "http://127.0.0.1:4376")
          throw Error("Invalid origin");
        let chunks = [],
          size = 0;
        for await (const c of req) {
          if ((size += c.length) > 32000000) throw Error("File exceeds 32 MB");
          chunks.push(c);
        }
        const buf = Buffer.concat(chunks);
        if (path === "upload") {
          const ext = ["png", "jpg", "webp"].find(
            (k) => types[k] === req.headers["content-type"],
          );
          if (!ext) throw Error("Choose PNG, JPG or WebP");
          const p = "uploads/" + crypto.randomUUID() + "." + ext;
          fs.writeFileSync(p, buf);
          return res.end(p);
        }
        if (
          path === "folder" &&
          /^requests\/[a-f0-9-]{36}$/.test(buf.toString())
        ) {
          require("node:child_process").spawn(
            "explorer.exe",
            [require("node:path").resolve(buf.toString())],
            { windowsHide: true },
          );
          return res.end("ok");
        }
        const data = JSON.parse(buf);
        if(path==="atlas-settings")return res.end(JSON.stringify(await research.configure(data)));
        if(path==="provider-login")return res.end(JSON.stringify(await require("./providers").connect(data.provider)));
        if(path==="connectors")return res.end(JSON.stringify(await require("./providers").settings(data)));
        if(path==="explorer"||path==="rigs")return res.end(await research.forward(path,data));
        if(path==="character-identity"){await research.design(data.key);await research.asset(data.file);
          return res.end(JSON.stringify(await require("./identity-test").read(data,require("./codex").runResearch)));}
        if(path==="describe-motion")return res.end(JSON.stringify(await require("./motion-description").describeMotion(data,require("./codex").runResearch)));
        if(path==="video-direct")return res.end(JSON.stringify(await videoDirect(data)));
        if(path==="video-queue")return res.end(JSON.stringify(require("./video-queue")(data)));
        if(path==="video-draft")return res.end(JSON.stringify(require("./video-draft")(data)));
        if (path === "generation-history")
          return res.end(JSON.stringify(await require("./history").history(data)));
        if (path === "mix-rules" || path === "roster-sample") {
          const catalog=await research.design(data.key);
          return res.end(JSON.stringify(path==="mix-rules"?catalog?.rules||[]:(catalog?.profiles||[]).map(({file,name})=>({file,name}))));
        }
        if (path === "delete-generation")
          return res.end(
            JSON.stringify(
              require("./previews").deleteGeneration(data.key, data.image),
            ),
          );
        if (path === "previews")
          return res.end(
            JSON.stringify(
              require("./previews").history(data.key, data.playground === true),
            ),
          );
        if (path === "discover")
          return res.end(
            JSON.stringify(
              await require("./research").discover(
                data,
                require("./codex").runResearch,
              ),
            ),
          );
        if (path === "store-image") {
          return res.end(await require("./profiles").picture(data.url));
        }
        if (["generate", "status", "plan"].includes(path))
          return res.end(JSON.stringify(await require("./codex")(path, data)));
        if (path === "state") {
          // Synchronous compare and rename keep concurrent requests from interleaving.
          if (req.headers["x-workspace-version"] !== revision(workspaceBytes())) {
            res.writeHead(409);
            return res.end("Workspace changed in another tab. This tab has not saved. Copy any unsaved work before reloading.");
          }
          delete data.profiles;
          const bytes = JSON.stringify(data);
          fs.writeFileSync("state.tmp", bytes);
          fs.renameSync("state.tmp", "state.json");
          res.setHeader("X-Workspace-Version", revision(bytes));
          return res.end("ok");
        }
        if (path === "prepare") {
          const dir = "requests/" + crypto.randomUUID();
          fs.mkdirSync(dir);
          for(const ref of data.references)if(!fs.existsSync(ref.file))await research.asset(ref.file);
          data.references.forEach((r, i) => {
            const src = file(r.file);
            if (!src) throw Error("Invalid reference");
            r.file = "ref-" + (i + 1) + "." + src.split(".").pop();
            fs.copyFileSync(src, dir + "/" + r.file);
          });
          fs.writeFileSync(dir + "/prompt.json", JSON.stringify(data, null, 2));
          return res.end(dir);
        }
      }
      if(path==="atlas"){
        res.writeHead(302,{Location:research.base==="http://127.0.0.1:4378"?"http://127.0.0.1:4377/":research.base+"/","Cache-Control":"no-store"});
        return res.end();
      }
      if(path==="research-games")return res.end(JSON.stringify(await research.games()));
      if (path === "state") {
        const bytes = workspaceBytes();
        res.setHeader("Cache-Control","no-store");
        res.setHeader("X-Workspace-Version", revision(bytes));
        const state = JSON.parse(bytes);
        if (!state) return res.end("null");
        for(const game of state.games||[])for(const item of game.items||[]){
          if(item.cast && !item.cast.scores && item.prompt?.sliderInstructions?.length)
            item.cast.scores=require("./slider-review").savedScores(item);
        }
        state.profiles=await research.games().catch(()=>[]);
        return res.end(JSON.stringify(state));
      }
      if(file(path)&&!fs.existsSync(path)&&path.startsWith("uploads/"))await research.asset(path);
      const p =
        (/^requests\/[a-f0-9-]{36}\/attack\/(rig\.json|pose\.bin|(?:[0-9]|1[0-4])\.png)$/.test(path) && path) ||
        (/^requests\/[a-f0-9-]{36}\/video-\d+\.mp4$/.test(path) && path) ||
        (/^examples\/[a-z0-9-]+\.webp$/.test(path) && "public/" + path) ||
        (path === "three.js" && require.resolve("three").replace("three.cjs","three.min.js")) || file(path) ||
        (/^requests\/[a-f0-9-]{36}\/ref-\d+\.(png|jpg|webp)$/.test(path) && path) ||
        (/^icons\/[a-z0-9-]+\.svg$/.test(path)
          ? require.resolve("lucide-static/"+path)
          : /^[a-z]+\.(html|css|js)$/.test(path)
            ? "public/" + path
            : null);
      if (!p || !fs.existsSync(p)) {
        res.writeHead(404);
        return res.end();
      }
      res.setHeader("Content-Type", types[p.split(".").pop()]);
      res.end(fs.readFileSync(p));
    } catch (e) {
      res.writeHead(400);
      res.end(e.message);
    }
  })
  .listen(4376, "127.0.0.1");
