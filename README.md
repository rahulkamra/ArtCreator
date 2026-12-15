# ArtCreator

Use Node 24. From this folder, run npm ci and node server.js, or use Start.cmd after installing dependencies. Open http://127.0.0.1:4376. The browser origin is unchanged to preserve local Animator records.

## Connectors

Settings → Atlas lets you edit the API URL and test it against the live catalog. Save endpoint repeats the test and applies the address immediately. The local .local/atlas.json setting takes priority over RESEARCH_ENDPOINT. Public Atlas servers need only the endpoint URL. Private servers also require a matching key. Settings also checks the Atlas endpoint, the Codex ChatGPT login and local Claude Code authentication. The Higgsfield row is a dated desktop-plugin check when available. It does not make live Higgsfield calls.

Codex is the default. Selecting Claude Code sends subsequent reasoning prompts and any attached images to that CLI. Provider choices are separate for the two apps. Image generation stays with Codex and requires the ChatGPT login. No automatic provider fallback. Set CLAUDE_CODE_EXE if the executable is outside the default Windows user installation.

The server connects to http://127.0.0.1:4378 by default. It reads RESEARCH_ENDPOINT and RESEARCH_TOKEN from the server environment or uses .local/key for the token. Use only a trusted service. The client checks version 1 of the API and Design DNA and verifies the art axis fingerprint. It caches response data using ETags and downloads images on demand. Use Settings → Refresh status to refresh the catalog, then reopen Playground or the mixer. The Atlas shortcut opens the connected public UI or the default local manager on port 4377.

The local data folders and secrets are ignored. Use this directory as the repository root. Back up state.json, uploads, research-games (cached designs and local preview history), requests and browser storage separately.

From another Windows computer, start ArtCreator, open Settings → Atlas and enter the current public HTTPS origin supplied by the Atlas host. Test and save it, then open Playground. A Quick Tunnel address changes when its connector restarts. The host must keep Atlas and the tunnel running. Search terms and any image used for similarity search go to that host.

Run npm test for local tests, node animator-smoke.mjs with ArtCreator running, and node connection-smoke.cjs with both apps running and populated research. The latter checks the current installation and requires Chrome.


In Settings, choose Connect on a signed-out provider and complete sign-in through the official provider window. The status updates automatically. ChatGPT Images and Codex share the same ChatGPT login. Selecting a reasoning provider is a separate step.

Automated tests run in separate temporary folders under .local/test-runs. Successful runs remove their files automatically. Failed runs keep test.log and remaining diagnostics under their timestamped folder. These folders are local and excluded from Git.
