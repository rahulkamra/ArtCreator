const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const { pipeline } = require("node:stream/promises");
const { Transform } = require("node:stream");
function folder(id) {
  if (typeof id !== "string" || !/^game-[a-z0-9-]{1,100}$/.test(id))
    throw Error("Invalid game folder");
  const dir = path.resolve("research-games", id);
  for (const child of ["screens", "research", "packages"])
    fs.mkdirSync(path.join(dir, child), { recursive: true });
  return dir;
}
async function search(input) {
  const title = input.trim();
  if (!/^https?:/i.test(title))
    return require("./research").lookup(title, true);
  const url = new URL(title);
  if (url.hostname === "apps.apple.com") {
    const id = url.pathname.match(/\/id(\d+)/)?.[1];
    if (!id) throw Error("Missing App Store ID");
    const country = url.pathname.split("/")[1];
    const r = await fetch(
      "https://itunes.apple.com/lookup?id=" +
        id +
        "&country=" +
        (/^[a-z]{2}$/.test(country) ? country : "us"),
      { signal: AbortSignal.timeout(12000) },
    );
    return (await r.json()).results
      .filter((x) => x.genres?.includes("Games"))
      .map(require("./research").listing)
      .filter(Boolean);
  }
  if (url.hostname !== "play.google.com")
    throw Error(
      "Paste a Google Play or Apple App Store listing, or enter a game name.",
    );
  const id = url.searchParams.get("id");
  if (!id || !/^[a-zA-Z0-9_.]+$/.test(id))
    throw Error("Missing Android package ID");
  const source = "https://play.google.com/store/apps/details?id=" + id;
  const res = await fetch(source + "&hl=en&gl=US", {
    signal: AbortSignal.timeout(14000),
  });
  const html = await res.text();
  const name = html
    .match(/property="og:title" content="([^"]+)/)?.[1]
    ?.replace(" - Apps on Google Play", "")
    .replaceAll("&amp;", "&");
  const shots = [
    ...new Set(
      Array.from(
        html.matchAll(/<img [^>]*alt="Screenshot [^>]+>/gi),
        (m) => m[0].match(/src="([^"]+)"/)?.[1],
      ).filter(Boolean),
    ),
  ].slice(0, 8);
  if (!name)
    throw Error(
      "No public screenshots found on Google Play. Create a manual profile to add your own.",
    );
  return [{ id, title: name, shots, url: source }];
}
async function picture(url) {
  const bytes = await require("./research").screenshot(url);
  const ext = bytes[0] === 137 ? "png" : bytes[0] === 255 ? "jpg" : "webp";
  const dest = "uploads/" + crypto.randomUUID() + "." + ext;
  fs.writeFileSync(dest, bytes);
  return dest;
}
module.exports={picture,folder,search};
