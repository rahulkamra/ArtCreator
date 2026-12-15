const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

// The desktop app's executable lives in a versioned directory. A running
// server keeps its original PATH even after the Store replaces that directory.
let cached;
function resolveCli(env = process.env) {
  if (env.ARTCREATOR_CODEX) return env.ARTCREATOR_CODEX;
  if (process.platform !== "win32") return "codex";
  if (cached && fs.existsSync(cached)) return cached;
  for (const dir of (env.PATH || env.Path || "").split(";")) {
    const folder = dir.replace(/^"|"$/g, "");
    if (!path.isAbsolute(folder)) continue;
    const exe = path.join(folder, "codex.exe");
    if (fs.existsSync(exe)) return (cached = exe);
  }
  const shell = path.join(process.env.SystemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const location = execFileSync(shell, [
    "-NoProfile", "-NonInteractive", "-Command",
    "(Get-AppxPackage -Name OpenAI.Codex | Select-Object -First 1).InstallLocation",
  ], { encoding: "utf8", windowsHide: true, timeout: 15000 }).trim();
  const exe = path.join(location, "app", "resources", "codex.exe");
  if (path.isAbsolute(location) && fs.existsSync(exe)) return (cached = exe);
  throw Error("Codex executable missing. Install the desktop app or set ARTCREATOR_CODEX.");
}
module.exports = { resolveCli };
