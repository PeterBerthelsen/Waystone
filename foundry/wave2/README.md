# Waystone Foundry · Wave 2

The [full kit](https://github.com/PeterBerthelsen/Waystone/releases/download/v1.0.0/Waystone-v1.0.0.zip) includes the model weights.

[Play Pip and the Moon Vault](demo/index.html) · [Watch the wing loop](demo/flight.mp4) · [Editable Blender rig](demo/owl.blend) · [Game model](demo/owl.glb) · [Training notebook](Waystone-Wave2.ipynb)

Five generative LoRA adapters share [Qwen2.5-0.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct/tree/7ae557604adf67be50417f59c2c2f167def9a775). The demonstration turns a [structured brief](brief.json) into an animated hero and three playable vaults. Each specialist generates a small JSON document. Blender and the Waystone engine carry out the instructions using trusted functions. The models cannot run arbitrary code. The exported game has no AI service dependency.

## What the specialists do

| Adapter | Output and scope | Held-out combinations | New prose |
| --- | --- | ---: | ---: |
| Model | Owl body dimensions, crest height, feather count and enamel | 32/32 | 3/4 |
| Rig | Timing and five keyed poses for mirrored wings and head on a four-bone rig | 10/10 | 2/4 |
| Level | Two sets of obstacle coordinates and terrain type on an 8×8 board | 9/10 | 2/4 |
| Enemy | Sensing radius plus repeating idle and alert movement instructions | 10/10 | 3/4 |
| Test | Invalid input probes, ordered destinations, replay and corruption checks | 10/10 | 3/4 |

Numbers count whole plans that exactly matched a prescribed target. All 72 held-out outputs and 20 additional prose outputs passed structural validation. The original base returned no directly parseable JSON on the 72 prompts under the same terse system instructions, greedy decoding and 82-token limit. This comparison measures the supplied protocol. A stronger base prompt with schemas and examples could score differently.

The 71/72 figure uses familiar words and new combinations. The separate 13/20 score measures a handful of more natural requests. The level model was revised after seeing errors, so the combination benchmark is a development check. It is optimistic for new scenes. Look at [actual requests and predictions](transfer.json) before relying on an ambiguous prompt. The dataset is synthetic. These adapters specialize in this character family and this vault ruleset. Other rigs, board sizes and genres need additional training examples and corresponding engine support.

## What was verified

- **Blender and Three.js** share a skinned model. Each vertex has normalized bone weights. The export passes the glTF validator with no errors or warnings. The measured wing peaks are 65° on both sides and the head turns 34°. The loop returns to its initial pose after 36 frames at 24 fps. The movie repeats it three times. [Measurements](demo/measurements.json)
- **The game** uses three generated layouts and a wisp policy. Enter moves after arrow selection. Collect the key and advance to the opposite corner. Avoid moving next to a wisp, or step directly onto its tile to clear it. A browser test earned nine stars using legal commands.
- **The playtester** ran four plans per stage. The bot uses the engine's full state to find paths. It checks invalid commands, doors, item collection, replay stability and altered checksums. All 12 plans and an independent solver passed. The first wider sweep found 27 cases where the bot collected the key on its way to the fruit. The corrected route avoids the key until the fruit is collected. All 1,000 combinations of 10 layouts, 10 enemy plans and 10 test plans passed on the next run. These checks establish functional behavior. They do not rate difficulty or enjoyment. [Demo proofs](demo/tests.json) · [Sweep](evaluation.json)
- **Training** used 1,344 rows in the five selected Mac checkpoints, with 56 validation rows. Each adapter trains 823,296 parameters on six blocks. The first level run matched 2/10. The expanded corpus and eight epochs improved it to 9/10. The original checkpoint is in trials/initial. Inference groups prompts of equal token length to avoid a Mac batching failure. Generated output and weights stay inspectable in the models directory.

## Train on Colab

Open **Waystone-Wave2.ipynb** using File → Upload notebook in [Google Colab](https://colab.research.google.com/). Select a GPU and run the cells. The notebook contains the trainer and curriculum. It downloads the shared model, trains five new adapters with expanded language variation, and downloads a ZIP file. It does not mount Drive. The selected cloud settings use 2,688 training rows across five jobs and six epochs per job. This is a separate experiment from the local checkpoints. The time check stops new jobs after 25 minutes. A running job can finish later. Check the compute rate before connecting. Download the ZIP before disconnecting and deleting the runtime.

For the [official Colab CLI](https://github.com/googlecolab/google-colab-cli), use a fresh destination for each run. The launcher requests one T4, runs the embedded job, attempts to retrieve the archive even after failure and requests shutdown of only the session it created. If the terminal or network is interrupted, check Colab's active sessions and release any leftover Waystone runtime. Authentication codes belong only in Google's CLI. Keep the results in a separate directory until you compare them with the supplied models.

```sh
colab usage
python cloud.py --launch ./new-colab-run
```

### Saved Colab sign-in on Mac

The project launcher uses google-colab-cli 0.8.1 with the current macOS login Keychain. Open Connect-Colab.command in the original workspace to verify access. If Google prompts, enter the new code only in Terminal. Train-Wave2.command runs one T4 batch with the saved sign-in. Keep the window open through download and cleanup. If interrupted, check active sessions in Colab. Permission changes, expired authorization or a locked Keychain can require a new sign-in.

For another machine, install google-colab-cli==0.8.1 in its own environment and run `python session_train.py new-run` in a terminal. Then use the Foundry model environment to run `python compare_run.py new-run/waystone_wave2.zip`. It verifies the weights and curriculum, compares the new adapters against the original 20 free-form prompts, and leaves the original local checkpoints untouched. Look in new-run/evaluated for the comparison and extracted models.

## Rebuild a game

On a new computer, follow the [Foundry environment setup](../README.md) for Node, PyTorch and Python. Install Blender 5.3 or set BLENDER to its executable. Run these from Waystone/foundry/wave2. The original Mac workspace can auto-detect its existing model and interpreter for make.mjs. A new checkout fetches the pinned backbone on first use.

```sh
node make.mjs brief.json my-vault
node audit.mjs
node smoke.mjs
```

Make a copy of brief.json and edit its five sections. Keep one model, rig and enemy prompt. Use one to twelve level prompts and one to twelve test plans. Prose works best with terms from [the curriculum](courses.py). Each build writes the model outputs, game design, tests, Blender scene, GLB, still image and standalone HTML. The MP4 is a separate render. The builder rejects malformed plans, tries up to thirty seeds per stage to satisfy every test, and exports a game only if the independent solver and asset checks also pass. The original Studio author remains available. This pipeline is opt-in.

To use the downloaded training results, unzip the archive and set WAVE_MODELS to its absolute wave2/models directory. Rerun make.mjs with a new destination. The original models remain intact. To reproduce the local training recipe in a new directory, run the following with the Python environment active.

```sh
python wave.py train --tasks model rig enemy test --out new-models --epochs 6 --batch 6
python wave.py train --tasks level --out new-models --expanded --epochs 8 --batch 6
python wave.py infer --out new-models --brief brief.json --write responses.json
```

The runtime can change output across machines. The review files record the exact generated plans used in the bundled build.
