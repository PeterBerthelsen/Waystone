# Wildways · Wave 3

![The Wildways hub](release/preview.png)

Open `release/index.html` in the full kit or [download Wildways](https://github.com/PeterBerthelsen/Waystone/releases/download/v1.0.0/Wildways.html). From a lean checkout, run `node waystone.mjs setup` at the root then `node foundry/wave3/package.mjs`. Open the resulting HTML in a WebGL browser. All game content lives inside the file.

Move with WASD or the arrows. Hold Shift to run. Click the ground to walk, press Enter at a gate, use J for the searchable journal and C for companions. A party of three can travel across four seeded regions. Each of the 37 games has three stages, a bonus goal and crystal rewards. Browser storage keeps progress when available. Moving the HTML file or changing browsers can separate saves.

## Authoring results

One T4 trained eight adapters on 4,712 synthetic examples. Each has 823,296 trainable parameters and shares the pinned Qwen2.5 0.5B Instruct backbone. They generate compact JSON plans. Blender scripts, navigation and installed game rules turn those plans into a playable world.

| Task | Training rows | Exact on held-out combinations | Exact in this build |
| --- | ---: | ---: | ---: |
| Cast | 576 | 10/12 | 6/6 |
| Gait | 640 | 10/10 | 5/5 |
| Scenery | 512 | 16/16 | 8/8 |
| World | 616 | 8/8 | 4/4 |
| Table games | 576 | 18/18 | 9/9 |
| Frontier games | 576 | 18/18 | 8/9 |
| Arcade games | 576 | 18/18 | 8/9 |
| Journey games | 640 | 19/20 | 10/10 |
| **Total** | **4,712** | **117/120** | **58/60** |

Two held-out cast plans failed validation. A journey plan passed validation with one differing field. All 60 production plans passed validation without replacements. Two gameplay plans varied from the reference. The vocabulary and combinations are constrained. These scores do not predict arbitrary art quality or player enjoyment.

[Brief](release/brief.json) · [Raw model output](release/raw.json) · [Accepted plans](release/plans.json) · [Scores](release/metrics.json) · [Campaign checks](release/checks.json) · [Browser checks](release/browser.json)

## Assets and motion

![Six couriers](release/assets/crew.png)

Fox, rabbit, bear, mouse, raccoon and lynx each have a 14-bone rig with idle, walk, run, sneak, hop and march clips. Five plans drive movement and the builder adds idle. The [scenery](release/assets/scenery.png) includes two trees, a cabin, an arch, a crystal, a lantern, a mushroom and a rock. The full kit includes `release/assets/Wildways.blend`. GLBs are included in the lean version.

[Measurements](release/assets/measurements.json) check loop seams, clearance, ground contact and validation. The largest measured planted-foot movement was 0.115 mm between samples at the test speed. Runtime turns, crossfades and rough terrain can still produce sliding. Tests check gate routes in 200 generated regions and replay recorded wins for 111 stages.

## Run the authoring tools

For optional inference follow [Foundry setup](../README.md). Use the complete kit or install the desired task with `node waystone.mjs specialist cast` from the root. For an installed mirror adapter substitute `../../.local/models/wave3-v1` for `models`. The base checkpoint downloads separately unless QWEN_DIR points to a compatible local copy. Run from this directory.

```sh
python wave.py infer --tasks cast --out models --brief release/brief.json --write cast-results.json
```

To rebuild in a separate output folder with all eight adapters, install the full development dependencies with `npm ci` at the root. Use a separate Blender process. The forge starts with an empty scene.

```sh
python atlas.py models trial
blender --background --factory-startup --python forge.py -- trial/plans.json trial/assets
node measure.mjs trial/assets trial/plans.json
node campaigns.mjs trial/plans.json trial
node package.mjs trial
```

The atlas script uses the curriculum's preset showcase. Custom inference accepts a JSON object mapping task names to prompts, like the [example](release/brief.json). Preserve the expected plan structure when changing inputs. The packaged game has a fixed roster and four regions. With Chrome installed, run `node smoke.mjs` and `node play-all.mjs` for the standard release.

## Training and sign-in

The [notebook](Waystone-Wave3.ipynb) is self-contained. Training consumes Colab units. The Mac workspace also has Connect-Colab.command and Train-Wave3.command. The first checks the [Google Colab CLI](https://github.com/googlecolab/google-colab-cli) login in a fresh process without requesting a GPU. The second uses the saved macOS Keychain login and requests one T4. If Google requests authorization, enter the code only in Terminal. A locked Keychain, revoked access or an expired grant can require sign-in again.

On another Mac use a separate environment with google-colab-cli 0.8.1. Run `python login.py --check` for a read-only account check. Run `python login.py` interactively only if needed. The optional `python session_train.py NEW_DIRECTORY` starts training. It attempts to release the runtime even when interrupted. A lost connection or forced shutdown can prevent cleanup. Check active sessions in Colab if a run stops unexpectedly. No GPU is required for normal game builds.
