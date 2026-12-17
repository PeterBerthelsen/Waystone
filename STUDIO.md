# Waystone Studio

Links under `dist/` refer to generated files. Open them locally in the [full v1 kit](https://github.com/PeterBerthelsen/Waystone/releases/download/v1.0.0/Waystone-v1.0.0.zip).

Turn a short prompt into a game that runs without an AI model. Waystone gives a local model one set of rules and an example. A checked blueprint drives the game loop, art, input, saves, and compatible multiplayer modes.

**[Play the offline arcade](dist/gallery/index.html)** · [Play Frostwood](dist/frostwood/index.html) · [Verification](docs/VERIFICATION.md) · [Delivery guide](docs/STATUS.md) · [Engineering](docs/ENGINE.md) · [Blender](docs/ART.md) · [Rooms and accounts](docs/ROOMS.md)

**[Compare Qwen animations](dist/motion/index.html)** · [16-second reel](dist/motion/comparison.mp4) · [Study and controls](docs/MOTION.md) · [Play Copper Skies](dist/copper-skies/index.html)

Open **Motion lab** in Studio to generate and edit character animation. Compare direct keyframes against a measured retry and engine-assisted movement, then apply clips to a compatible 3D game or bake a GLB for Blender.

![Waystone offline arcade](dist/gallery/preview.png)

**Start with [Tideglass](dist/tideglass/index.html)**, a three-stage 3D journey created by local Qwen4 from one prompt. Find 14 relics, sail between islands, and get Bramble to the gate. Use Q or E for the special move shown at the start. [Open the project](dist/tideglass/game.json) or [inspect its playtest](dist/tideglass/playtest.json).

The arcade contains **37 genres, 111 campaigns and 333 stages**. Browse Originals, Qwen4 and Qwen 0.5B. Each genre has two special moves, optional performance goals and three editions. The [playbook](docs/PLAYBOOK.md) gives an example prompt, controls and direct game links for every genre. The [delivery guide](docs/STATUS.md) records the limits of each roadmap item.

**[Train Waystone specialists](foundry/README.md)** · [Colab notebook](foundry/Waystone-Foundry.ipynb) · [Play Tangerine Rush](foundry/examples/tangerine/index.html) · [Play Pearl Parade](foundry/examples/pearl/index.html)

**[Wave 2 · Generative specialists](foundry/wave2/README.md)** · [Play Pip and the Moon Vault](foundry/wave2/demo/index.html) · [Watch the owl animation](foundry/wave2/demo/flight.mp4) · [Train on Colab](foundry/wave2/Waystone-Wave2.ipynb)

## Start here

Open an exported HTML game directly in a browser. For Frostwood, click adjacent squares to move. Find the gold key and reach the exit in the opposite corner. Bump an enemy to remove it and pick up apples to restore health. Use the gear to orbit the camera.

To author games on a Mac, double-click **Start Waystone.command**. It uses the installed Node.js and opens [Studio](http://127.0.0.1:4177). Leave the terminal open. On a fresh install with Node 22.13 or later, run these commands from the project folder.

```sh
npm ci
npm start
```

1. Open **Library** for 37 game starters plus classic 3D examples. Check **Show Qwen4 campaigns** or **Show Qwen 0.5B campaigns** to open an example. Pick Orchard Rush, press **Playtest**, and swap adjacent gems. You can work without a model.
2. Try a prompt below with **Generate game**. Check **Edit the current game** to keep the active rules. The editor preserves your previous design on a generation error.
3. Use **Design** to switch between Canvas 2D and Three.js, choose a palette, adjust supported settings, or change the play mode. **Scene & rules** opens the relevant map, story or quiz editor and a behavior sheet. The **Art lab** previews four characters, a plane, a kart and a gate. Use **Campaign** to edit level choices, test all stages or watch a solution.
4. Save a named copy in **Library** or choose **Blueprint → Save JSON** for a portable project. Import a file from the title menu. The latest applied design and named copies are stored in this browser. Undo history lasts for this tab.
5. **Export game** downloads the applied version. Solo, local and couch builds work offline. Room and Hub builds depend on a server or parent app. See the [room guide](docs/ROOMS.md).
6. Restart Studio after changing its source or GLBs. A fresh source checkout needs `npm run release` to regenerate the prebuilt arcade.

## Build a campaign

Try *Make a solo 3D roguelike campaign with three stages, a stag, two foes and a dense pine forest.* Check the selection under **Generate game**. After generation, use **Campaign → Test every level**. A clear result means a legal solo clear was found. A manual result means the current test strategy needs review. Try fewer foes or an alternate seed and run the check again.

![Stage editor and winning action counts](docs/chapterEditor.png)

- Stage 1 uses the project seed. Further stages can override the seed, numeric settings and supported maps. Each stage can set its own palette and special move. Empty override fields inherit project settings. A campaign can contain up to twelve levels.
- Check **Edit the current game** and ask *Rewrite only stage 2 around a winter festival* to regenerate its title, introduction, palette and ability. Use the campaign editor for mechanical adjustments. Studio lets designers preview locked levels. Offline players unlock them in order.
- Try *A 2D roguelike with six rooms and two foes. Call it The Six Lanterns.* A room is part of one continuous game. Walk through its exit, then use **Previous room** to return to the saved layout. Edit room maps under **Scene & rules**.
- Use the **?** button for pack-specific controls and bests. Under **Settings** adjust the music and effects separately, remap keys, change quality or hide a best-run ghost.
- **Scene & rules → Diagnostics** saves an accepted-command trace for local play. Import it from the title menu while the exact design is open to restore that playtest. Room reports omit the private stream.

## Reproduce the Tideglass prompt

> Build a solo 3D shared world called "Tideglass". A stag maps misty islands at dawn over three stages. Use an alpine palette and a target of 14 points.

Generation can vary. The shipped [blueprint](dist/tideglass/game.json) recreates this exact edition. Under **Settings**, choose **follow** for the closer camera shown here.

![Bramble in the island game](docs/tide-live.png)

## Try these prompts

| Prompt | Result included in this release |
| --- | --- |
| A 2D roguelike with six rooms and two foes. Call it The Six Lanterns. | [Play](dist/lanterns/index.html) · [Blueprint](content/showcase/lanterns.json) |
| A 3D roguelike with a stag in a dense pine forest, two foes, alpine colors. Call it Frostwood. | [Play](dist/frostwood/index.html) · [Blueprint](content/showcase/frostwood.json) |
| Create an original visual novel about a lost bell in an underwater city. | [Play](dist/story/index.html) · [Blueprint](content/showcase/story.json) |
| A 2D quiz with three questions about planets. | [Play](dist/quiz/index.html) · [Blueprint](content/showcase/quiz.json) |
| A four-player online cave expedition in 3D with a stag. | [Room blueprint](dist/evaluation/expedition.json) |
| A 2D match-three puzzle, 5 colors and 30 moves. | [Puzzle blueprint](dist/evaluation/match3.json) |
| A hard autumn sprint for a red panda wearing a gold scarf, six sections and double jump. | [Classic design examples](games/) |

The 37 starters each implement a small game loop. For instance, the card pack plays tricks and the world pack generates terrain across 4,225 islands for up to four people. Shared 3D boards use the same movement space as 2D. The classic trails have their own third-person movement. Review invented content, quiz facts, balance and prompt fidelity before sharing. A validated file can still be difficult, incomplete or a poor interpretation of a request.

## Local inference

The default is a loopback chat-completions server at `http://127.0.0.1:8000/v1`. Studio checks the available IDs, prefers a Qwen4 model, and otherwise takes the first ID. The [eight-case evaluation](dist/evaluation/results.json) ran on `Qwen4-35B-A3B-oQ3e-mtp`. It includes one expected rejection. No model weights ship with the engine. For small models with JSON Schema support, enable compact mode. The tested configuration used Qwen2.5 0.5B Instruct Q4_K_M through a local llama-server. Point the URL at your own running server.

```sh
WAYSTONE_COMPACT=1 WAYSTONE_API=http://127.0.0.1:18561/v1 PORT=4178 npm start
```

Compact mode handles new format 2 designs. It limits inference to a small set of creative choices. The engine supplies stage names, tuning and mechanics, a branching story structure, and question banks for planets and arithmetic. Other quiz requests still need factual review. Classic games and follow-up edits use the regular adapter. Both modes run without a model after export.

```sh
WAYSTONE_API=http://127.0.0.1:11434/v1 WAYSTONE_MODEL=your-installed-model npm start
```

Optional environment variables include `WAYSTONE_KEY` for local authorization, `WAYSTONE_SCHEMA=1` for schema mode on the main pack call, and `WAYSTONE_PLAIN=1` for servers without JSON mode. Leave these unset unless needed. The model interface accepts loopback hosts only. The inference credential stays in the Node process.

**To use a model manually**, choose one [pack brief](docs/packs/) such as [match3.txt](docs/packs/match3.txt). Supply it as system instructions with your idea as a user message. Paste the object into **Blueprint** and apply changes. Each pack also has a schema. Classic 3D trails use [MODEL.txt](docs/MODEL.txt) and [their own schema](docs/game.schema.json).

## Command line

```sh
npm run packs
node tools/cli.js route "A 2D puzzle with match three rules"
node tools/cli.js brief match3
node tools/cli.js schema match3
node tools/cli.js new farm dist/my-farm
npm run create-game -- "A 2D farming game with 16 days" dist/meadow
npm run create-game -- "Change only the title to Honey Fields" dist/honey dist/meadow/game.json
node tools/cli.js check content/showcase/frostwood.json
npm run build -- content/showcase/frostwood.json dist/my-game
```

A build writes `index.html`, `game.json` and `manifest.json`. Format 2 solo games also get `playtest.json` with per-stage results. Reusing the same destination replaces these files. `check` runs a probe where one exists and reports when a human playtest is needed.

## Project files and versions

Keep the JSON alongside the playable export. A blueprint can be edited and rebuilt without any installed model. To work in separate stage files, pick new, unused destinations for these commands.

```sh
npm run project -- split content/tour/farm.json dist/farm-source
npm run project -- join dist/farm-source dist/joined.json
npm run build -- dist/joined.json dist/my-campaign
```

The stage editor exports a change file for one existing stage. Import that file into the matching project to merge it. A stale change to the same stage is refused. The [engineering guide](docs/ENGINE.md) covers release channels and replay comparison.

## What shipped

- [All 37 starter games and the scope of each of 118 roadmap items](docs/STATUS.md)
- [Recorded scenarios](dist/traces/results.json), [art validation](dist/asset-report.json) and [export manifest](dist/gallery/catalog.json)
- [Research archive](docs/Roadmap.html) and [original acceptance targets](docs/FEATURES.csv), written against the 0.1 baseline
- [Release checks and architectural boundaries](docs/ENGINE.md)

Three.js and DM Sans license texts are embedded in the applicable HTML exports. Game logic, character modeling, sprite drawings and procedural dressing are authored in the project.
