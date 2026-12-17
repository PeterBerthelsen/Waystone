# Choosing a genre from a mechanic

Two models trained sequentially on one T4 using the same [curriculum](curriculum.json). The 1,514 training rows combine engine vocabulary, human-authored cues and filtered synthetic briefs from the local Qwen4 server. The separate validation split has 37 examples. Labels cover 37 solo packs. Both evaluation sets are developer-written and informed by the same catalog.

| Model | Original test | Additional challenge |
| --- | --- | --- |
| [Compact classifier](trained/metrics.json) | 58/74 | 31/37 |
| [Qwen2.5 0.5B adapter](trained/qwen/history.json) | 58/74 | 26/37 |

The default [JavaScript implementation](../../agent/router.mjs) runs the 674,956-byte quantized classifier locally. It sums weighted word and character features and ranks the classes. Its decisions matched the Python labels on both sets. The agent uses it only after ordinary genre matching fails. If the score is below 0.80 or its lead is below 0.14, the agent returns GENRE_UNCLEAR with suggestions.

The cutoff was selected after examining these examples. With it the classifier alone accepted 46 of 74 and 20 of 37, all correct on these sets. This excludes explicit-name routing. Scores are ranking signals and do not guarantee accuracy on new requests. Recheck with blind prompts before lowering the cutoff.

Run `node agent/route-bench.mjs` at the repository root to verify parity and measure warm latency. See [measurements](../../agent/results/router.json). In a separate working copy with the [Foundry environment](../README.md), run `python train.py` in this directory for the small classifier, or `python director.py` for both. These replace the local trained outputs. The full kit contains the Qwen adapter. The compact model ships in the lean checkout.
