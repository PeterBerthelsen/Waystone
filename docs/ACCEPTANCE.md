# Local agent acceptance · 15 December 2026

For the 1.1 tests, see [First playable and phone review](FIRST-PLAY.md). This page preserves the earlier baseline.

## Single brief

> Build me a 3D endless runner about a raccoon crossing snowy peaks with three stages and 65 metres.

![Snowy Peak Crossing](../agent/results/snowy.png)

A local Qwen2.5 0.5B Instruct model saw the brief and the list of MCP tools on a clean Git clone. It chose waystone_build. The CLI installed dependencies, used the local endpoint to name the game Snowy Peak Crossing, built the three stages and replayed a win in each. The game met all seven recorded constraints. The process took **2.786 seconds** including tool selection and bootstrap, with a warm npm cache and model already loaded. It required **zero manual interventions**. Blender was unavailable to this test.

The [single-brief harness](../agent/results/single-brief.json) supplies the checkout, connects MCP, forwards the original brief and supplies a project slug. The model chooses a tool and the harness stops on a wrong choice. A [separate guided test](../agent/results/sequence.json) gave it four task labels. It correctly chose setup, build, verify and resume. The first title response in that test was truncated and automatic retry succeeded. This tests a bounded tool agent. Independent cloning, shell use by a third-party agent and a public GitHub URL remain untested.

## Two model sizes and 37 genres

| Metric | [Qwen2.5 0.5B](../agent/results/qwen05.json) | [Qwen4 35B A3B](../agent/results/qwen4.json) |
| --- | ---: | ---: |
| Verified exports | 37/37 | 37/37 |
| Replayed stage wins | 111/111 | 111/111 |
| Genre, view, stage count, theme and power preserved | 37/37 | 37/37 |
| Title accepted from local model | 37/37 | 37/37 |
| Median first build, including CLI process | 399 ms | 636 ms |
| Median cached resume, including CLI process | 81 ms | 79 ms |
| Median first build, inside command | 316 ms | 573 ms |
| Median cached resume, inside command | 10 ms | 9 ms |

The matrix specifies the genre and settings, leaving the title open. It tests execution across the catalog. It does not measure free-form genre selection. See the [router trials](../foundry/router/README.md) for that question. The tests ran on one Mac with Node 26.14.0 and installed local models. The lean dependency tree took 34 MiB on disk against 406 MiB for the developer tree.

[Browser results](../agent/results/browser.json) cover those 74 files plus the single-brief runner. Headless Chrome opened each local file offline, clicked Play, waited for the game surface and sent input. All 75 passed with no HTTP requests or page exceptions. Median time to the game surface in an already running browser was 94 ms. Solver tests establish a winning route. Browser tests check startup. Human playthroughs and frame-time measurements remain open.

## Performance and recovery

[Timing data](../agent/results/timing.json) compares the same 37 completed projects per model. Separate CLI resumes took 3,164 ms and 2,954 ms in total. Sequential resumes on one persistent MCP server, including startup and IPC, took 136.31 ms and 113.47 ms. That is **23.2× and 26.0×** for this repeated check. It depends on unchanged artifacts. Fresh builds include inference and rendering costs.

The full test suite passed 64 tests plus engine and asset audits. Regression tests cover a changed HTML file, changed pinned settings, a different brief under the same slug, an unsolved fixed seed, automatic recovery with an unpinned seed, a vague request and malformed model responses. Wildways also passed its 37-launch offline browser test, a keyboard-driven stage clear, reward persistence after reload and a mobile viewport check.

## Reproduce

Use a fresh clone for each acceptance mode. Set WAYSTONE_API to the local /v1 endpoint with the model listed first. For this harness use a local endpoint that needs no key. The default brief in the guided run also requests the first skill.

```sh
WAYSTONE_SINGLE_BRIEF=1 node agent/accept.mjs 'Build me a 3D endless runner about a raccoon crossing snowy peaks with three stages and 65 metres.'
```

Run `node agent/accept.mjs` in the second clone. For the matrix, select the smaller endpoint and run `node agent/bench.mjs qwen05 --fresh`, then select the larger endpoint and run `node agent/bench.mjs qwen4 --fresh`. Run `node agent/timing.mjs projects` against that clone. With the full developer dependencies and Chrome installed, run `node agent/browser-bench.mjs projects acceptance qwen05 qwen4`. These measurement tools write local result files.

[Next tests](AGENT-ROADMAP.md) · [CLI and MCP](AGENT.md) · [Wave 3](../foundry/wave3/README.md)
