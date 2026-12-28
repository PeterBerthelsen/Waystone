# Waystone 1.1 · The first move

Waystone now checks two things separately. **Can the rules produce a win?** The builder solves and replays every stage. **Can a player start the exported game and make a move?** The phone review taps the visible controls and replays the input the browser actually recorded.

## Try the first swap

```sh
node waystone.mjs build 'A 2D match-three called "Bramble Basket" with orchard fruit, five colors, target 250, seed 41 and first skill' --project basket
node waystone.mjs review basket --browser chrome
node waystone.mjs export basket --art compact
node waystone.mjs review basket --browser webkit
```

Open `projects/basket/index.html`. Press **Play**, then touch the first and second pieces from the top in column three. The opening swap earns 110 points and leaves 23 moves. An invalid swap returns both pieces and costs no moves. **Hint** selects one piece and marks its neighbor. Press Enter to accept or tap the highlighted piece.

| Opening | Selected piece | First score |
| --- | --- | --- |
| ![Bramble Basket ready to play](../agent/results/v1.1/cascade-opening.png) | ![Selected fruit on the board](../agent/results/v1.1/cascade-selected.png) | ![After the swap at 110 points with 23 moves left](../agent/results/v1.1/cascade-settled.png) |

The compact export uses gems. Use `node waystone.mjs export basket --art painted` to restore the fruit. Both editions use the same design, stage proofs and save identity.

## What changed on a short phone

The old title screen put instructions, level buttons and the start control in one vertical stack. On a 568 × 320 landscape viewport, the Play button’s center was outside the screen in five of five test games. Those games covered a matching puzzle, a runner, a race, farming and an escape room. The new layout places controls beside the artwork and moves the level list into a dialog. All five Play buttons now pass the same hit test before scrolling. Across three sizes the number of reachable starts rose from 10 to 15 out of 15.

| Original v1.0 | Current export |
| --- | --- |
| ![The old Play button sits below the visible area](../agent/results/v1.1/baseline-landscape.png) | ![Berry Basket has a visible Play button in landscape](../agent/results/v1.1/final-landscape.png) |

## What the models did

On 28 December 2026, each local model ran the same two sets of 37 solo briefs. Both sets fixed the genre, view and three stages. One set left the title, theme and opening power open. The other specified a theme and first power. An extra pass used built-in recipes alone.

| Local run | Games | Accepted on first reply | Replayed wins | Cached resumes |
| --- | ---: | ---: | ---: | ---: |
| [Qwen4 35B A3B, open choices](../agent/results/v1.1/qwen-open.json) | 37 | 37 | 111 | 37 |
| [Qwen4, title only](../agent/results/v1.1/qwen-pinned.json) | 37 | 37 | 111 | 37 |
| [Qwen2.5 0.5B Q4_K_M, open choices](../agent/results/v1.1/tiny-open.json) | 37 | 37 | 111 | 37 |
| [Qwen2.5, title only](../agent/results/v1.1/tiny-pinned.json) | 37 | 37 | 111 | 37 |
| [Built-in recipes](../agent/results/v1.1/recipes.json) | 37 | No model call | 111 | 37 |

All 185 exports kept the requested fields. No stage needed automatic repair. These were prepared genre prompts, so a passing result measures compliance with the supported choices. It does not establish creative quality or general understanding. Qwen4 produced 36 distinct titles on the 37 open briefs. The smaller model produced 34 and chose orchard for 25 of the games. Specify a setting, title or power when it matters.

The local [tool picker](../agent/selection.mjs) offers an exact list from the MCP server. Both models chose `waystone_build` for a single headless request. For a separate five-step test, each chose setup, build, verify, resume and review. The harness provides the checkout, stage requests, arguments and a project slug. It stops on an unexpected choice. [The results](../agent/results/v1.1/summary.json) separate tool selection from game design.

## What the browser checked

- [Chrome](../agent/results/v1.1/chrome.json) and [WebKit](../agent/results/v1.1/webkit.json) each opened the 37 Qwen4 open-choice exports at 320 × 568, 568 × 320 and 390 × 844. The last size requested reduced motion. Each used an isolated, offline context and the same HTML bytes as the saved export. All 222 checks passed.
- Each check measures visible buttons and touch pads, confirms the center receives a hit and looks for clipped text or targets smaller than 44 CSS pixels. The board uses its own projected coordinates. The test taps Play and makes the first decision, then checks the result or pause and resume, and retries. A second simulation replays the recorded touch log to the browser’s exact checksum.
- [Additional Chrome](../agent/results/v1.1/chrome-interaction.json) and [WebKit checks](../agent/results/v1.1/webkit-interaction.json) covered a drag, keyboard hint, numbered and isometric pieces, an invalid swap, extra taps during motion, rotation, a live motion-preference change, blur, a reload during the win animation, saved stars, an escape-room clue and a full three-room dungeon. The dungeon took 44 moves on the winning route. The test also stepped back into a cleared room and re-entered without receiving a second reward.
- A runner test collected a token, paused on blur, resumed and restarted twelve times. Both renderers still reported 19 geometries and 3 textures. With no jump, the runner lost at 27 metres and could retry. These counts cover the renderer’s tracked objects only.

These checks use browser emulation on macOS. They do not establish physical phone performance, battery use, safe-area fit on every device or player preference. The phone matrix exercises openings. The stage solver covers full wins separately.

| One step into the first room | First token | Retry after a missed jump |
| --- | --- | --- |
| ![The owl moves onto the square below its starting point](../agent/results/v1.1/rooms-first-step.png) | ![A raccoon jumps through the sky token](../agent/results/v1.1/runner-token.png) | ![The runner can retry directly after losing](../agent/results/v1.1/runner-loss.png) |

## Portable motion and existing saves

A short WebKit movement trace exposed a mismatch that full winning routes missed. With the original arithmetic, 169 of 1,368 short traces disagreed with Node at an intermediate frame. Fixing distance alone left 35 mismatches. New affected solo sessions now use a fixed operation order for movement and round trigonometric state to seven decimal places. The same comparisons reached zero mismatches.

Affected replays retain `v: 1` and add `motionV: 2`. Files without that field use the original arithmetic during replay, seeking and continued play. Existing games and the CLI response stay on their original schemas. Use Waystone 1.1 to open new movement recordings.

`npm run verify` checks 333 current winning routes, 333 [archived v1.0 wins](../tests/fixtures/README.md) and 1,368 partial movement traces in each browser. Chrome and WebKit each passed 2,034 cases. The archive tests also check that reopening and saving an older run preserves the complete recording.

## Repeat the checks

Run from the checkout. Build and review require Node 22.13+ and npm. Developer tests need the full dependencies, Chrome and the matching Playwright WebKit browser. Run the release suite in a disposable checkout because it regenerates assets and test output.

```sh
npm ci
npm test
npm run phone-test
npm run phone-test -- webkit
npm run verify
```

For a local model, set `WAYSTONE_API` to its loopback endpoint and `WAYSTONE_MODEL` to its exact ID. Use a fresh run name for each benchmark. Tool selection also needs a server that accepts JSON schemas. Each acceptance run below has its own output directory.

```sh
node agent/bench.mjs open --fresh --choices
node agent/bench.mjs pinned --fresh
node agent/bench.mjs recipes --fresh --recipes
node agent/review-bench.mjs open chrome
node agent/review-bench.mjs open webkit
WAYSTONE_PROJECTS=projects/single WAYSTONE_SINGLE_BRIEF=1 node agent/accept.mjs
WAYSTONE_PROJECTS=projects/steps WAYSTONE_CHECK_PHONE=1 node agent/accept.mjs
```

The complete model and browser summaries are in [agent/results/v1.1](../agent/results/v1.1/). No model weights or browser profiles are included. See [the agent guide](AGENT.md) for recovery commands and optional browser setup.
