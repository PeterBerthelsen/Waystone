# One brief to a playable file

Give a local coding agent a checkout or cloneable URL and one paragraph. Ask it to follow [AGENTS.md](../AGENTS.md). Clone with `git clone https://github.com/PeterBerthelsen/Waystone.git`. A checkout requires Node 22.13+ with npm, and a package cache or network access for the first install.

```sh
node waystone.mjs play 'Make a 3D endless runner about a raccoon crossing snowy peaks with three stages and 65 metres.'
```

The player gets a single HTML file. The first run installs the locked solo runtime when needed, picks a genre, renders a campaign, checks requested settings, searches for a winning route, replays it and opens the file. Use a WebGL-capable browser for 3D. The saved project is under `projects/game-<brief hash>/`. The installed runtime can build offline with `--model off`.

## CLI v1

All commands start with `node waystone.mjs`. Read stdout as one JSON object. Success carries `version`, `ok`, `op`, `ms` and `result`. On failure the process exits with code 1. Read `error.code`, `error.message` and `error.hint`. A failed desktop opener leaves a verified HTML file and reports `launched: false`. Pass the user's brief as a literal argument, never executable shell text.

| Command | Behavior |
| --- | --- |
| `doctor` | Report Node, CPU cores, total and free memory, dependency gaps, Blender and local model |
| `setup` | Install the solo runtime and run diagnostics. Use `npm ci` separately for Studio and developer tests |
| `list` | Show IDs, examples and supported numeric ranges for all 37 genres |
| `build BRIEF [--project SLUG] [--model ID]` | Create or reuse a verified offline game |
| `play BRIEF` | Build and request a desktop launch |
| `resume SLUG` | Continue from saved work or reuse three matching artifact hashes |
| `verify SLUG` | Check settings, solve and replay without automatic edits |
| `repair SLUG` | Retry unpinned seeds and simplify stage overrides if necessary, then recheck and export |
| `export SLUG` | Rebuild HTML after verification without changing seeds |
| `launch SLUG` | Open a verified artifact with the system browser |
| `specialist NAME` | Verify a local optional adapter or fetch the pinned release files |

Choose a lowercase project slug with digits, hyphens or underscores. `WAYSTONE_PROJECTS` changes the project root. `state.json` contains the brief, model decisions, build step and hashes. `game.json` is the editable design. `proof.json` contains constraint checks, attempts, changes and playable replays. `index.html` contains the game. Share only that file if the brief is private. Use a fresh slug to try a new brief or model. A changed design invalidates the cache.

## What the model controls

An existing agent can direct the whole workflow through a brief. If an OpenAI-compatible local server also exposes /v1/models and /v1/chat/completions, an extra call can supply an original title, palette and opening power. The engine validates the fields and keeps explicit constraints. If all three are fixed, the builder skips inference. The game rules, campaign curves, art and solver come from Waystone. The generated world and cast in [Wildways](../foundry/wave3/README.md) use a separate optional authoring workflow.

- Local discovery checks ports 8000, 11434, 1234 and 8080 in that priority order. Set `WAYSTONE_API` to a loopback URL including /v1, `WAYSTONE_MODEL` to an exact model ID and `WAYSTONE_KEY` only if needed. The key is used only with an explicit server. No endpoint or unusable responses trigger built-in recipes in automatic mode. A missing requested model returns MODEL_UNAVAILABLE.
- Under 8 GiB of RAM or with `WAYSTONE_LOW_MEMORY=1`, an unspecified view defaults to 2D. Explicit 3D and visible characters still require WebGL. Set `BLENDER` to an executable for diagnostics. The builder always has prebuilt assets.
- Explicit genre names and aliases take priority. For other briefs the [small local classifier](../foundry/router/README.md) can suggest a genre. GENRE_UNCLEAR includes suggestions when available. MODE indicates a request outside the solo workflow. Use [Studio](../STUDIO.md) for supported multiplayer modes.
- Pin 1–12 stages, 2D or 3D, seed 0–99999, an opening difficulty, a quoted title after “called”, a supported hero, orchard, alpine, lagoon or ember, and first skill, second skill or draft. Numeric fields vary by genre. A runner accepts “65 metres”. An unsupported combination may return AVATAR, VIEW or FIDELITY. Measure the request against the returned checks. Unsupported prose can go unrecognized.
- UNSOLVED means the search found no win. Keep explicit settings, edit the remaining fields and retry repair. A winning replay does not measure enjoyment, accessibility or every possible strategy.

## MCP over standard input and output

A local client can launch the same checkout with a configuration like this. Replace the absolute path with the actual checkout.

```json
{"mcpServers":{"waystone":{"command":"node","args":["/absolute/path/to/Waystone/waystone.mjs","mcp"]}}}
```

Use initialize, notifications/initialized and tools/list. All eleven commands appear with the `waystone_` prefix. For tools/call pass `{"name":"waystone_build","arguments":{"brief":"Three-stage farming campaign","project":"orchard"}}`. Inspect `isError` and `structuredContent.ok`. Responses also contain JSON text. The server handles one request at a time. See the MCP [transport](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) and [tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) references.

## Optional specialists

The [registry](../agent/registry.json) pins wave3-v1. A full kit contains the weights. A lean checkout uses the [v1.0.0 release](https://github.com/PeterBerthelsen/Waystone/releases/tag/v1.0.0) by default. Set `WAYSTONE_RELEASE_URL` to override the download directory. Matching metadata is reused locally. A mirror serves flat files named `cast--adapter_model.safetensors` and similarly for each task and file. Install one task at a time. The CLI checks sizes and SHA-256 hashes before moving files into `.local/models/wave3-v1/`. A local mirror served all 48 files during testing. Changed weights failed with HASH_MISMATCH. Game creation needs no release host.

[Acceptance report](ACCEPTANCE.md) · [Roadmap](AGENT-ROADMAP.md) · [Reusable skill](../skills/waystone/SKILL.md)
