# Motion replay fixtures

`v1-wins.json.gz` freezes 333 wins from Waystone v1.0 at `ca1a18299fcb09618b22075fa40cbb2ebf90d196`. In an isolated checkout, run `npm ci` and `npm run stages`. Read `dist/campaigns`, `dist/tour-proofs` and `dist/compact-proofs` in that order. Within each directory, read each pack’s JSON array in filename order and skip `results.json`. Concatenate the arrays, serialize once with `JSON.stringify` and compress with `gzipSync`. Keep this baseline independent of the current engine.

`touch.json` preserves the opening stage and first accepted phone command for 19 real-time games in a local Qwen4 run. The test reuses the input at eight start ticks and nine later checkpoints for each game. These 1,368 short traces check agreement between runtimes at intermediate positions. They do not measure frame rate or physical touch latency.
