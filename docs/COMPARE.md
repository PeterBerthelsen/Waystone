# Play the same prompt twice

Try three game briefs in two playable versions. Each pair uses the same user prompt and the same local Qwen4-35B-A3B-oQ3e-mtp server. Open **See prompts and run details** for the instructions, corrections, exact game downloads and JSON record.

[![The Waystone game comparison](comparison.png)](../compare/index.html)

## Open locally

Open `compare/index.html` from the extracted checkout in a modern browser with WebGL. No installation, server, model or internet connection is needed for the six saved games. Select Runner, Match three or Racing. Play either version, expand it or return to the comparison. Give keyboard focus to the game you want to control. A new example resets both games. The page also accepts `#runner`, `#match3` and `#race` links.

## What the comparison means

The direct path asked Qwen4 to write a standalone HTML game. The engine path sent the brief to the Waystone CLI, which parsed it, selected mechanics and assets, asked Qwen4 for structured choices, then built and replayed a winning route on each stage. This compares two workflows. The system prompts, retry policies and compute budgets differ. These examples do not establish a general model ranking or a preference among players.

| Brief | Direct coding | Waystone |
| --- | --- | --- |
| [Snow runner](../compare/records/runner.json) | Two responses. One 65 m course divided into zones | Three 65 m stages. Qwen4 supplied the title on retry |
| [Lagoon puzzle](../compare/records/match3.json) | One response. Score thresholds across one move budget | Three stages with 24 moves each. Qwen4 supplied the title on retry |
| [Ember kart race](../compare/records/race.json) | Two responses and a repair request. Three suggested edits applied | Timed checkpoint courses. Both model calls returned unusable fields, so the installed recipe supplied the design |

The two longer games hit a 6,144-token output limit. The same model supplied continuations. For the race we reported the minimap, out-of-scope variable and camera errors to Qwen4. We selected edits 1, 3 and 5. The site offers the [original race source](../compare/records/race-original.txt) too. The build verifies that applying those exact replacements yields the displayed game.

Each preview is a screenshot from its own game. A click loads that game in a sandboxed frame and starts it. The embed adds focus handling and an Escape shortcut. The downloads are standalone HTML, without the embedding code. Browser storage can be unavailable inside the sandbox. Use the downloaded Waystone version for saves. Nine recorded wins cover the engine games. The direct games were tested for launch and input. The downloadable records include the generation settings, instructions, game hashes and Waystone replays.

## Prepare GitHub Pages

The root README can show the screenshot and link to the playable site. The included workflow uses [GitHub Pages with Actions](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) and runs only when manually dispatched. Use a repository with an available Pages site. A deployment replaces any existing Pages site for that repository.

1. After choosing the GitHub repository, run `npm run compare -- --repo OWNER/REPO --link`. Review the README link and use the actual URL instead if the site has a custom domain. Keep the change with the project.
2. In the destination repository, select **Settings → Pages → Source → GitHub Actions**. Under **Actions**, choose **Publish playable comparison** and run the workflow on the intended branch.
3. Check the deployment URL and the **Get Waystone** link. The workflow derives the repository address from GitHub and publishes only the validated comparison files. It performs no inference or training.

For a separate static host, run `npm run compare -- --repo OWNER/REPO` and deploy the contents of `dist/comparison/`. To offer a download directly, pass `--kit /path/to/Waystone.zip` in place of the repository option. Only use an archive cleared for public distribution. All site asset paths are relative.

## Verification

Run `npm run compare` from the project root with Node 22.13+ to check all six game hashes, the race fixes, stage designs and nine winning replays. The build replaces the generated `dist/comparison` directory. With Chrome and the development dependencies installed via `npm ci`, run `npm run compare-test` to check the browser UI under a project subdirectory and offline on a mobile viewport.
