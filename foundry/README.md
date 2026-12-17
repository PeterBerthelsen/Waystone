# Waystone Foundry

See [Wave 3 and Wildways](wave3/README.md), [the local genre router](router/README.md) and [Wave 2](wave2/README.md) for the later training runs. The original pilot is documented below.

**[Train in Colab](Waystone-Foundry.ipynb) · [Play Pearl Parade](examples/pearl/index.html) · [Play Tangerine Rush](examples/tangerine/index.html) · [All measurements](results.json)**

This is a local pilot for teaching a small language model Waystone's vocabulary. Fifty closed-choice models and one multi-token motion generator share [Qwen2.5-0.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct/tree/7ae557604adf67be50417f59c2c2f167def9a775). The kit contains the adapters, training code, synthetic examples and predictions. The frozen backbone downloads separately on first use. The games themselves run offline with no model.

## Start in Colab

1. Upload **Waystone-Foundry.ipynb** to [Colab](https://colab.research.google.com/) using File → Upload notebook. Select a GPU runtime. Confirm your compute balance and the current consumption rate before connecting. [Google plan comparison](https://one.google.com/intl/en/about/google-ai-plans/?gl=US&hl=en) · [Colab resource limits](https://research.google.com/colaboratory/faq.html).
2. Run the default **pilot** first. It trains art, performance and the farming ability selector. **all** trains the 50 choice adapters and motion generator sequentially. **general**, **powers**, **motion** and **custom** run smaller suites. Use a fresh run name when changing examples or settings.
3. Download the ZIP from the final cell before disconnecting and deleting your runtime. The timer stops new jobs from starting after its threshold. It cannot stop account billing or guarantee a runtime duration. The notebook never mounts Drive. For a long run, download intermediate results between suites. In a new runtime use **restore_download** to upload your last results and skip finished jobs. Work since the last download can be lost.
4. To add your own reviewed examples, choose **add_examples** and supply a JSONL file with one row per decision. Only supply text you intend to send to the runtime. No photos, credentials or game projects are required. The labels are the option keys in [data](data). Include each corrected task in the selected suite.

```jsonl
{"task":"art","text":"Set it high on a snowy ridge","label":"alpine"}
{"task":"power_farm","text":"I want the flowers to seed the tiles next door","label":"second"}
```

A correction adds a training row. Exact duplicates of validation or test prompts and conflicting labels are rejected. Keep related rewrites of evaluation prompts out of training. To test progress, collect fresh game prompts before looking at new predictions. A fair evaluation uses the same base, instructions, prompts and decoding for both models.

## Build locally

Use the [full kit](https://github.com/PeterBerthelsen/Waystone/releases/download/v1.0.0/Waystone-v1.0.0.zip) for the original pilot adapters. From its Waystone folder, install Node 22.13 or later and Python 3.12, then run the whole block in Bash or Zsh. PyTorch 2.10 was used on this Mac. Use a compatible PyTorch package for other hardware.

```sh
npm ci
python3.12 -m venv .local/foundry
source .local/foundry/bin/activate
python -m pip install torch==2.10.0 -r foundry/requirements.txt
node foundry/build.mjs 'A solo match-three game called "Reef Festival", tropical ocean palette, 3 stages, power to sweep the horizontal and vertical lines.' reef-game
```

Open the output's **index.html**. The folder also contains game.json and proof.json with each query, score, decision and replay check. Choose a new destination for every build. To try a complete Colab run, extract it separately and set `WAYSTONE_MODELS` to its absolute directory. Set `QWEN_DIR` to a local copy of the pinned base if needed. A custom `PY` environment variable can select a Python executable.

The builder is opt-in. The existing Studio Qwen4 workflow stays unchanged. Use a named solo genre. A brief can specify a quoted title, a palette, settings, stage count, difficulty and an effect after “power to”. For motion, specify a compatible 3D fox, hare or panda and a single action, for example “joyful Jump animation”. The game engine checks settings and motion ranges. Export requires a legal winning replay for every stage. Success proves that the solver can finish the game. Judging enjoyment still takes playtesting.

## What the adapters learned

The following counts are from the final Mac run on small, hand-authored synthetic test sets. None of the rows are player telemetry. Categories overlap across the first two rows.

| Decision | Base correct | Tuned correct | Test size |
| --- | ---: | ---: | ---: |
| All 50 choice tasks | 177 | 309 | 449 |
| 37 genre-specific power selectors | 131 | 181 | 222 |
| Palette | 4 | 11 | 12 |
| Grid cover | 5 | 12 | 15 |
| Motion style | 3 | 13 | 18 |
| Action selection | 4 | 11 | 21 |
| Genre selection | 2 | 19 | 74 |

Of the 50 choice adapters, 37 improved, 10 tied and three regressed. The platform, race and scrolling arcade power selectors regressed. The builder screens for improvement, at least two thirds correct and a winning choice score of 0.70 or more. **34** pass the first two checks. Scores are uncalibrated relative preferences. The screen is retrospective, so a new test set is needed before estimating accuracy after screening. Six test examples per genre are enough to surface failures and too few for reliable rankings.

The builder uses explicit genre matching and action names because those selectors remain weak. It can consult art, renderer, pace, balancer, architect, sculptor, mechanic, narrator, performance and one genre power selector as relevant. The sculptor chooses existing meshes. The narrator selects a guide and keepsake within a branching story template. Session and playtester are standalone recommendations. They do not open rooms or diagnose code. The playtester predicts the next area to inspect. Actual game verification runs in the engine.

**Motion generation** trained on 168 prompts, with 28 validation prompts. Fourteen action and style pairs were completely withheld. Base Qwen returned zero parseable clips. The adapter returned 14 parseable responses, 13 valid Waystone clips and 13 matching sets of energy, weight, follow and accents. Only four durations were within 10% of target. No entire clip exactly matched. The builder keeps rig timing, fills missing fields from standard motion and checks the result. Invalid output falls back to the standard clip. The study measures settings. It does not measure animation appeal or quality of raw keyframes. [Raw generations](motion_adapter/predictions.json) · [Training history](motion_adapter/history.json).

## Reproduce or extend

Run the commands below from the foundry directory with the environment activated. Model scripts use the current directory's bundled weights by default. New training outputs below go into a separate directory.

```sh
python specialists.py list
python specialists.py infer --tasks art power_match3 --text "Clear a whole row and column at the beach"
python motion.py infer --text "Make a joyful Jump."
python specialists.py train --out ../.local/trial/adapters --cache ../.local/features --resume
python motion.py train --out ../.local/trial/motion_adapter
node audit.mjs
```

The audit checks shipped dataset and weight hashes, class predictions, the motion contract, catalog consistency and both games' replay checksums. The choice trainer uses 5,126 training rows and 213 validation rows. Each task learns a low-rank update to the final MLP down projection, rank 8 or rank 32 for genre selection. Only allowed next-token logits compete. The frozen prefix is cached once, then the best validation checkpoint is saved as PEFT safetensors and reloaded for inference. The reloaded models agreed with the cached predictions on all 449 final tests. Use the supplied codebook and prompts for inference. Open-ended chat does not enforce this choice protocol.

The motion adapter trains rank 16 updates in the final six blocks with teacher forcing and full-vocabulary loss on answer positions. Its 823,296 trainable parameters complement the 2,442,240 parameters across the choice adapters. The motion checkpoint was trained with SDPA. Mac inference uses eager attention because cached generation with SDPA produced inconsistent output across batch shapes. The final choice adapters also used eager attention for training. GPU kernels, hardware and library versions can change results. The Colab workflow was validated locally with GPU selection, package installation and browser transfers substituted. It has not run in a live Colab account.

The source curriculum is in [curriculum.py](curriculum.py). Regeneration replaces the data files. Make changes in a separate copy and run `python notebook.py` to rebuild the embedded notebook. Keep model reports and their matching training data together. For a new task, separate paraphrase groups before templating, reserve an untouched test set, and define what the engine should do when the prediction is uncertain.
