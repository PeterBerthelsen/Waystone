# One brief to a playable file

Give a local coding agent the Waystone 1.1 checkout and one paragraph. Ask it to follow [AGENTS.md](../AGENTS.md). Use Node 22.13+ with npm and a package cache or network access for the first install.

```sh
node waystone.mjs build 'Make a 3D endless runner about a raccoon crossing snowy peaks with three stages and 65 metres.' --project snow
node waystone.mjs review snow
node waystone.mjs launch snow
```

The player gets a single HTML file. The first build installs the locked solo runtime when needed, picks a genre, creates a campaign, checks requested settings and replays a winning route through each stage. Use a WebGL-capable browser for 3D. The example saves to `projects/snow/`. Without a slug, Waystone uses `projects/game-<brief hash>/`. The installed runtime can build offline with `--model off`.

## CLI v1

All commands start with `node waystone.mjs`. Read stdout as one JSON object. Success carries `version`, `ok`, `op`, `ms` and `result`. On failure the process exits with code 1. Read `error.code`, `error.message` and `error.hint`. A failed desktop opener leaves a verified HTML file and reports `launched: false`. Pass the user's brief as a literal argument, never executable shell text.

| Command | Behavior |
| --- | --- |
| `doctor` | Report Node, CPU cores, total and free memory, dependency gaps, Blender and local model |
| `setup` | Install the solo runtime and run diagnostics. Use `npm ci` separately for Studio and developer tests |
| `list` | Show IDs, examples and supported numeric ranges for all 37 genres |
| `build BRIEF [--project SLUG] [--model ID] [--art STYLE]` | Create or reuse a verified offline game |
| `play BRIEF` | Build and request a desktop launch |
| `resume SLUG` | Continue from saved work or reuse three matching artifact hashes |
| `verify SLUG` | Check settings, solve and replay without automatic edits |
| `review SLUG [--browser NAME]` | Open the exported bytes offline, touch the controls and record screenshots and input traces |
| `repair SLUG` | Retry unpinned seeds and simplify stage overrides if necessary, then recheck and export |
| `export SLUG [--art STYLE]` | Rebuild HTML after verification without changing seeds |
| `launch SLUG` | Open a verified artifact with the system browser |
| `specialist NAME` | Verify a local optional adapter or fetch the pinned release files |

Choose a lowercase project slug with digits, hyphens or underscores. `WAYSTONE_PROJECTS` changes the project root. `state.json` contains the brief, model decisions, build step and hashes. `game.json` is the editable design. `proof.json` contains constraint checks, attempts, changes and playable replays. `index.html` contains the game. Share only that file if the brief is private. Use a fresh slug to try a new brief or model. A changed design invalidates the cache.

## Check the first move

Read `result.firstPlay.action`, `payoff` and `goal` alongside `result.art`. The player sees the same opening instruction. Use `--art painted` or `--art compact` on `build`, `play` or `export`. The project remembers the last exported style. Both use the same simulation, controls and replay format. Compact exports omit the [Fieldwork artwork](../assets/fieldwork/README.md). A fruit or treat request in compact mode returns a warning.

`review` checks the file hashes, requested settings and winning replays, then rebuilds the HTML in memory and compares it with the saved bytes. It opens a temporary copy with `?review=1` in a fresh offline browser. This enables a read-only probe on standalone solo games. The reviewer taps real screen coordinates, replays the observed commands and checks pause or result, resume when applicable, and retry. See [the test scope](FIRST-PLAY.md).

The optional driver comes from `agent/browser/package-lock.json` on lean installs. By default the command tries installed Chrome, Playwright Chromium and then WebKit. Pick one with `--browser chrome`, `chromium` or `webkit`. For a full developer checkout, run `npm ci` and install a browser with `npx playwright install webkit` if needed.

- Open `result.report` and its neighboring images. Each review creates a new `review-*/` folder. Taps on the simulation use zero-based cells in row order.
- `REVIEW_STALE` means the export needs rebuilding. Back up any manual HTML edits before `export SLUG`.
- `REVIEW_FAILED` includes `error.report`. Check the first failed size and screenshot. Fix, export and rerun. `REVIEW_SETUP` and `REVIEW_BROWSER` indicate missing test prerequisites.

## What the model controls

An agent can direct the whole workflow through a brief. A local OpenAI-compatible server that exposes `/v1/models` and `/v1/chat/completions` can fill open choices. It sees the first action and reward, a suggested setting, and the names and effects of available powers. It can supply a title, palette and opening power. When theme or power is open, the host can also ask it to select a match-three piece set or the first type of room scenery. The engine supplies all files, coordinates, rules and solutions.

If title, theme and power are explicit, Waystone skips inference. Otherwise it validates the returned fields against a small schema. A failed request can retry once. The host fills missing fields from local recipes. Read `result.model`, `fields`, `modelAttempts`, `attemptedModel` and `warnings` to see which choices were accepted. A cached build keeps its earlier decisions. The world and cast in [Wildways](../foundry/wave3/README.md) use a separate optional authoring workflow.

- Local discovery checks ports 8000, 11434, 1234 and 8080 in that priority order. Set `WAYSTONE_API` to a loopback URL including /v1, `WAYSTONE_MODEL` to an exact model ID and `WAYSTONE_KEY` only if needed. The key is used only with an explicit server. No endpoint or unusable responses trigger built-in recipes in automatic mode. A missing requested model returns MODEL_UNAVAILABLE.
- Under 8 GiB of RAM or with `WAYSTONE_LOW_MEMORY=1`, an unspecified view defaults to 2D and art defaults to compact. Explicit 3D and visible characters still require WebGL. Set `BLENDER` to an executable for diagnostics. The builder always has prebuilt assets.
- Put a title in straight or curly quotes after “called”, “named”, “titled” or “call it”. Text inside the title cannot select a hero, change a numeric setting or pick a genre. An explicit fruit, gem or treat request selects the corresponding painted pieces.
- A roguelike can have 2–8 connected rooms per stage. Ask for `a 3D dungeon with three linked rooms, an owl, pines, a quarry and a watchtower`. Rooms default to one stage unless the brief also specifies stages. The host constructs and checks every layout. A stage replay must visit all requested rooms and win.
- Explicit genre names and aliases take priority. For other briefs the [small local classifier](../foundry/router/README.md) can suggest a genre. GENRE_UNCLEAR includes suggestions when available. MODE indicates a request outside the solo workflow. Use [Studio](../STUDIO.md) for supported multiplayer modes.
- Pin 1–12 stages, 2D or 3D, seed 0–99999, an opening difficulty, a quoted title after “called”, a supported hero, orchard, alpine, lagoon or ember, and first skill, second skill or draft. Numeric fields vary by genre. A runner accepts “65 metres”. An unsupported combination may return AVATAR, VIEW or FIDELITY. Measure the request against the returned checks. Unsupported prose can go unrecognized.
- UNSOLVED means the search found no win. Keep explicit settings, edit the remaining fields and retry repair. A winning replay does not measure enjoyment, accessibility or every possible strategy.

## MCP over standard input and output

A local client can launch the same checkout with a configuration like this. Replace the absolute path with the actual checkout.

```json
{"mcpServers":{"waystone":{"command":"node","args":["/absolute/path/to/Waystone/waystone.mjs","mcp"]}}}
```

Use initialize, notifications/initialized and tools/list. All twelve commands appear with the `waystone_` prefix. For tools/call pass `{"name":"waystone_build","arguments":{"brief":"Three-stage farming campaign","project":"orchard","art":"painted"}}`. Follow with `{"name":"waystone_review","arguments":{"project":"orchard","browser":"chrome"}}`. Inspect `isError` and `structuredContent.ok`. Responses also contain JSON text. The server handles one request at a time. See the MCP [transport](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) and [tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) references.

## Optional specialists

The [registry](../agent/registry.json) pins wave3-v1. A full kit contains the weights. A lean checkout uses the [v1.0.0 release](https://github.com/PeterBerthelsen/Waystone/releases/tag/v1.0.0) by default. Set `WAYSTONE_RELEASE_URL` to override the download directory. Matching metadata is reused locally. A mirror serves flat files named `cast--adapter_model.safetensors` and similarly for each task and file. Install one task at a time. The CLI checks sizes and SHA-256 hashes before moving files into `.local/models/wave3-v1/`. A local mirror served all 48 files during testing. Changed weights failed with HASH_MISMATCH. Game creation needs no release host.

[Acceptance report](ACCEPTANCE.md) · [Roadmap](AGENT-ROADMAP.md) · [Reusable skill](../skills/waystone/SKILL.md)
