# Waystone 1.1

[Build a game](docs/AGENT.md) · [Phone checks and results](docs/FIRST-PLAY.md) · [Original v1.0 comparisons](https://peterberthelsen.github.io/Waystone/)

Give a small local model a game brief. Waystone turns its choices into an offline HTML game, plays each stage to a win and can test the exported controls in a phone-sized browser. Studio is optional.

> Use this Waystone checkout to build a 3D roguelike with an owl. Link three rooms through a pine grove, a quarry and a watchtower. Check the phone controls and open the game.

## A first playable in two commands

Run these from this folder with Node 22.13+ and npm. Keep the checkout or unzip the complete source package first.

```sh
node waystone.mjs build 'A 2D match-three called "Bramble Basket" with orchard fruit, five colors, target 250, seed 41 and first skill' --project basket
node waystone.mjs review basket
```

Open `projects/basket/index.html`. Press **Play** and swap the top two pieces in column three. The first match earns 110 points. The same seed, pieces and rules work across retries.

The build installs three runtime dependencies if missing. Review uses installed Chrome or a Playwright browser and adds a small driver when needed. It checks the opening move, a pause or result, retry and reduced motion. Its report links each screenshot to a real input trace. You can play the file offline without a server.

## What changed

- The model sees a short list of open decisions and the first action. Waystone keeps explicit settings, checks the reply and supplies local defaults for missing fields.
- Use painted covers in all 37 genres, fruit, gems or treats for match-three, and two to eight connected rooms for a roguelike. `--art compact` leaves the illustrations out. A change of art preserves the game and its replays.
- Short phone screens get a landscape layout with controls beside the game. Hints, invalid swaps, chain reactions, collecting tokens, walking through doors and returning to a cleared room give immediate feedback.

## Original v1.0 comparisons

<!-- play -->
[**Play all three comparisons**](https://peterberthelsen.github.io/Waystone/)<!-- end-play -->

<!-- play -->
[![Qwen4 and Waystone game previews side by side](docs/comparison.png)](https://peterberthelsen.github.io/Waystone/)<!-- end-play -->

Try a snow runner, a match-three puzzle and a kart race. Each pair shares one brief. See the exact prompts, model retries, race fixes and engine fallback, then download either game. In a local checkout open `compare/index.html`.

## Agent quick start

```sh
node waystone.mjs doctor
node waystone.mjs setup
node waystone.mjs list
node waystone.mjs build 'A gentle farming campaign with three levels' --project orchard
node waystone.mjs review orchard
node waystone.mjs resume orchard
node waystone.mjs mcp
```

Use `play` for a desktop launch. Each successful build prints one JSON result with the HTML path. Waystone checks loopback model servers on ports 8000, 11434, 1234 and 8080. Set `WAYSTONE_API` to a specific local OpenAI-compatible URL ending in `/v1` and `WAYSTONE_MODEL` to its ID. Use `--model off` for built-in recipes. No account, cloud training, Python, model download or Blender installation is needed to build a game.

The automatic path covers 37 solo genres with installed mechanics. The checks cover explicit supported settings and a replayed win. They cannot judge whether a game is fun or fulfill arbitrary requests for new rules. For multiplayer and editing use [Studio](STUDIO.md).

[Agent instructions](AGENTS.md) · [Reusable skill](skills/waystone/SKILL.md) · [CLI and MCP](docs/AGENT.md) · [Acceptance results](docs/ACCEPTANCE.md) · [Roadmap](docs/AGENT-ROADMAP.md) · [Wildways](foundry/wave3/README.md)

For development, run `npm ci` to install the full toolchain and then `npm test`. See the [release notes](https://github.com/PeterBerthelsen/Waystone/releases/tag/v1.0.0) for a ready-to-play copy of Wildways and the full kit with optional adapters.
