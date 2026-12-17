# Waystone

[Play the comparisons](https://peterberthelsen.github.io/Waystone/) · [Download v1.0.0](https://github.com/PeterBerthelsen/Waystone/releases/tag/v1.0.0) · [Build instructions](docs/AGENT.md)

Give your local coding agent this checkout or its Git URL and a game brief. It can install the runtime, use a local model, check every stage, and launch an offline HTML game. Studio is optional.

> Use https://github.com/PeterBerthelsen/Waystone to make a three-stage 3D runner called “Snowbound” with a raccoon, icy mountains and a 65 metre course. Playtest each stage and open the finished game.

## Same prompt, two games

<!-- play -->
[**Play all three comparisons**](https://peterberthelsen.github.io/Waystone/)<!-- end-play -->

<!-- play -->
[![Qwen4 and Waystone game previews side by side](docs/comparison.png)](https://peterberthelsen.github.io/Waystone/)<!-- end-play -->

Try a snow runner, a match-three puzzle and a kart race. Each pair shares one brief. See the exact prompts, model retries, race fixes and engine fallback, then download either game. In a local checkout open `compare/index.html`.

## Build your first game

With Git, Node 22.13+ and npm installed, run

```sh
git clone https://github.com/PeterBerthelsen/Waystone.git
cd Waystone
node waystone.mjs play 'A 3D endless runner called "Snowbound" with a raccoon, snowy peaks, 65 metres and three stages'
```

Use `build` instead of `play` on headless machines. The first build installs just the solo dependencies. Each successful run prints one JSON result with the HTML path. Open that file without a server. The game itself needs no model or internet connection.

## Agent quick start

```sh
node waystone.mjs doctor
node waystone.mjs setup
node waystone.mjs list
node waystone.mjs build 'A gentle farming campaign with three levels' --project orchard
node waystone.mjs resume orchard
node waystone.mjs mcp
```

Waystone checks loopback model servers on ports 8000, 11434, 1234 and 8080. Set WAYSTONE_API to a specific local OpenAI-compatible URL ending in /v1 and WAYSTONE_MODEL to its ID. Use `--model off` for built-in recipes. No account, cloud training, Python, model download or Blender installation is needed to build a game.

The automatic path covers 37 solo genres with installed mechanics. The checks cover explicit supported settings and a replayed win. They cannot judge whether a game is fun or fulfill arbitrary requests for new rules. For multiplayer and editing use [Studio](STUDIO.md).

[Agent instructions](AGENTS.md) · [Reusable skill](skills/waystone/SKILL.md) · [CLI and MCP](docs/AGENT.md) · [Acceptance results](docs/ACCEPTANCE.md) · [Roadmap](docs/AGENT-ROADMAP.md) · [Wildways](foundry/wave3/README.md)

For development, run `npm ci` to install the full toolchain and then `npm test`. See the [release notes](https://github.com/PeterBerthelsen/Waystone/releases/tag/v1.0.0) for a ready-to-play copy of Wildways and the full kit with optional adapters.
