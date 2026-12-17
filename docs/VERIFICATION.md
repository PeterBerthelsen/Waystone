# Waystone 0.5 verification

Links under `dist/` refer to generated files. Open them locally in the [full v1 kit](https://github.com/PeterBerthelsen/Waystone/releases/download/v1.0.0/Waystone-v1.0.0.zip).

These are local results from 15 December 2026. They cover the included examples, exact inputs and simulated clients. They do not certify an arbitrary prompt, a production server, or subjective game quality.

| Check | Observed result |
| --- | --- |
| Unit and integration | 52 tests passed. Includes six classic games, a 200-seed course sweep, 128 puzzle seeds, asset selection, multiplayer and campaign tests. |
| Original campaigns | [111 solo finishes](../dist/campaigns/results.json) across three stages in each of 37 genres. |
| Qwen campaigns | [111 solo finishes](../dist/tour-proofs/results.json) on the separate model-authored set. |
| Compact campaigns | [111 solo finishes](../dist/compact-proofs/results.json) from the separate Qwen2.5 0.5B run. |
| Special moves | Both powers in all 37 packs were activated using legal input. The tests rejected a second spend, checked replay and confirmed an unsuccessful activation did not mutate state. |
| Determinism | [Chrome and WebKit](../dist/metrics/replay.json) each restored all 333 Node recordings to matching final state checksums. |
| Offline delivery | Launched all 111 campaign files in Chrome with network disabled, inspected the game surface, verified manifests and SHA-256 hashes, and checked for browser exceptions and HTTP requests. [Build catalog](../dist/gallery/catalog.json). |
| Studio | Played all 37 packs. Checked two browser profiles playing a trick, 2D and 3D, map painting, story and quiz editing, stage testing, progress across reload, solution playback, one finale, report restoration and mobile layouts. Two local private games finished with handoff screens. Tested split cameras, island travel, charge controls and slow play. |
| Modeling | [Seven original GLBs](../dist/asset-report.json) had zero validator errors or warnings. The optimizer rechecks size, bounds, joints and clip duration. An earlier clean project re-exported all three Blender scenes and rebuilt from the procedural source. The new rig test samples Bramble’s feet through a blended idle and run on a sloped surface. |
| Native shells | Orchard Rush reached the game UI on Apple Silicon macOS and the [iOS simulator](ios.png). The iOS check triggered Play and read the live move count and goal. The simulator also logged a system data migration failure on one fresh boot. No physical-device test or store submission. |
| Online | Real loopback WebSocket clients exercised disconnection, reconnect, server restart from backup, duplicate and stale actions, private hands, sealed voting, rematch, once-per-day rewards, graceful drain, persistent island inventory and late duel inputs. |
| Static versions | An isolated browser verified the active release, rejected a damaged replacement, reloaded offline from cache and rolled back to a prior build. |

## Motion study

[Motion lab](MOTION.md) includes 14 pairs of local model outputs and 14 feedback retries. The regression tests reconstruct the direct and assisted curves, play extreme settings, compare GLB transforms with the procedural rig, reject invalid clip data and exercise the offline viewer. A live Studio comparison also generated both takes, edited a clip and downloaded an animated GLB. All three Blender reels were reopened in Blender 5.3.1. Frame samples confirmed motion on every one of the 21 action tracks across the three characters.

## Interpreting the campaign results

Each game has a deterministic driver in [tools/verify-packs.js](../tools/verify-packs.js). It sends only normal game commands and advances the same simulation as the shipped player. For these checks it operates the human seat only. CPU opponents play through the engine. Drivers can inspect puzzle state, use known correct answers and try multiple strategies. This establishes the existence of a winning route for each shipped stage. It does not measure how much a player enjoys the game or whether a player can discover the solution unaided.

The original [developer scenario traces](../dist/traces/results.json) cover separate modes, including tests driving two seats. Some end in a draw or a rival win. The newer campaign checks require a solo win. Replays are stored by pack ID in dist/campaigns and dist/tour-proofs, in stage order. The compatibility hash in the game is a short change detector. The export catalog separately uses SHA-256.

## Local inference

Two local model configurations received the same 37 genre prompts. The full adapter generates designs and level direction. The compact adapter handles a much smaller part of the work. Times include local server response and generation checks. They reflect this machine, its concurrent workload and its cache state.

| Configuration | Correct pack, mode, view and stage count | Median time | 95th percentile |
|---|---:|---:|---:|
| [Qwen4-35B-A3B-oQ3e-mtp](../content/tour/results.json) | 37 of 37 | 5.13 s | 17.07 s |
| [Qwen2.5 0.5B Instruct Q4_K_M](../content/compact/results.json) | 37 of 37 | 0.31 s | 0.52 s |

The [initial full run](../dist/metrics/qwen4-first.json) returned 34 valid designs. Quiz, sandbox and escape failed. The final full run followed changes to constrain the model and simplify malformed replies. The [initial compact run](../dist/metrics/compact-first.json) gave 37 structurally valid results, including a repetitive story and a quiz that asked about invented events. The revised compact path delegates branching and selected question banks to the engine. The final runs contain 37 distinct titles each. Check any generated question bank and review whether flavor text fits the visible art.

The [Qwen4 comparison](../dist/metrics/qwen4-benchmark.json) and [compact comparison](../dist/metrics/compact-benchmark.json) each tested seven additional prompts twice. The checks included six games, each with three simulated clears, and one unsupported request per repetition. Both configurations passed 14 of 14 cases. Qwen4 consumed 6,953 reported input tokens and 3,059 output tokens across 26 requests. Compact mode consumed 708 input and 477 output tokens across 12 requests. The reports include decoding settings and individual timings. The two paths differ in how much they ask the model to write. These counts do not compare creative quality.

The [focused evaluation](../dist/evaluation/results.json) passed eight cases, including one expected rejection. The classic UI test generated a six-section course and changed only the scarf color. [Tideglass](../dist/tideglass/index.html) also went from a single prompt to a compiled solo game with [three verified clears](../dist/tideglass/playtest.json).

## Local network measurement

[The report](../dist/metrics/lab.json) covers a 125-second run of 72 simulated clients in 18 rooms, with four seats in each. Clients applied a repeating delay pattern targeting a 100 ms round trip and sampled visual predictions at two cadences. The same Node process ran both the client scripts and server with an in-memory database.

| Pack | Mean acknowledgment | Mean visual correction | Application payload per client |
| --- | ---: | ---: | ---: |
| World | 131.735 ms | 0.323 tiles | 49.388 KB/s |
| Royale | 136.039 ms | 0.26 tiles | 6.205 KB/s |
| Expedition | 136.201 ms | 0.227 tiles | 22.323 KB/s |
| Capture | 136.305 ms | 0.227 tiles | 20.915 KB/s |

The lab observed zero unexpected errors. Event loop p99 delay was 16.02 ms and combined resident memory was 119 MiB. Completed players stop sending input. The payload rate excludes transport overhead and uses the whole measurement window. This is a short local regression test. Internet behavior, sustained server cost, disk load, service limits and failover still require separate measurement.

## Repeat the checks

Run `npm run verify` with Node 22.13 or later, Chrome and the Playwright WebKit browser installed. The WebKit dependency can be installed with `npx playwright install webkit`. Run `npm run lab -- 125 18` for the local latency lab. With Studio and a model running, use `npm run smoke`, `npm run test-model`, `npm run evaluate`, `npm run benchmark`, and optionally `npm run tour -- dist/new-tour`. The last command makes multiple local inference calls per genre. Test a new set with `node tools/challenge.js dist/new-tour dist/new-proofs`. It does not replace the curated copies in content/tour.

On a compatible Apple Silicon Mac with Xcode, run `npm run apple`. The optional `python3 tools/apple-test.py` targets the installed iPhone Duo iOS 27.2 simulator configuration used here. It creates an isolated temporary simulator and deletes that test device after collecting the screenshot and HUD text. Keep builds experimental until verified on target hardware.

The Docker recipe, live Google identity, live Family Hub registration and hosted CI were not run. Hub type checks used the local Hub project. Firestore tests ran against an isolated emulator. The [delivery guide](STATUS.md) describes the remaining scope per capability.
