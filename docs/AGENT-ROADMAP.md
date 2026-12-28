# Agent workflow roadmap

The target experience is one Git URL and one game brief given to an existing coding agent. That agent should return a verified, playable offline game without asking the player to learn an editor.

## Working now

- A public repository, [root instructions](../AGENTS.md), [reusable skill](../skills/waystone/SKILL.md), four short recipes, lean bootstrap and hardware diagnostics.
- One [CLI and MCP workflow](AGENT.md) for model discovery, solo game creation, recovery, replay checks, repair, export, phone review and desktop launch. Projects retain design, proof, state and HTML. Studio is optional.
- [First-play checks](FIRST-PLAY.md) for offline touch input, exact export bytes, replay of the observed session, interrupted play, reduced motion and retry. Painted and compact exports use the same design. The automatic builder can link up to eight rooms in a roguelike.
- A compact trained router, 37 solo packs, campaigns, abilities, medals, built-in presentation and settings. Prebuilt characters avoid a Blender dependency. Low-memory mode favors 2D.
- Eight optional [Wave 3](../foundry/wave3/README.md) adapters for structured authoring, a versioned hash registry and a tested local release mirror. The standard builder uses baked plans. Optional weights are distributed with the [v1 release](https://github.com/PeterBerthelsen/Waystone/releases/tag/v1.0.0).
- [Acceptance measurements](ACCEPTANCE.md) for the single-brief path, model size comparisons, offline launches, retries and performance. See the [original roadmap](ROADMAP.md) for broader engine work.

## Next release gates

1. **Independent agent trials.** Test the GitHub URL with multiple existing agents in isolated workspaces on macOS, Linux and Windows. Measure foundation setup separately from model loading and browser opening. Record user interventions, retries, cold installs, peak memory, latency and failures.
2. **Blind brief tests.** Freeze a new suite of natural requests per genre before tuning. Include vague, contradictory and out-of-catalog requests. Score intended mechanics, visual identity, controls, difficulty, replay validity and omissions independently. Compare additional small models and a recipes-only baseline.
3. **Player feedback.** Test first-session comprehension, level pacing, failure recovery, repeat play and accessibility on phones and desktops. Record frame-time percentiles and input latency on low-memory hardware. Prioritize the weakest genres from actual sessions.
4. **Optional specialist distribution.** Add signed release provenance, per-model licensing, resumable downloads, disk quotas, an offline mirror command and a supported path for invoking individual adapters directly from MCP.
5. **Extensions.** Define a versioned manifest for genre ID, settings schema, assets, controls, runtime hooks, compatible engine versions, capabilities and a deterministic test seed. Provide a scaffold command, schema checks, a sandboxed preview, replay fixtures, save migrations and an offline export check. Require explicit installation of code extensions. Keep generated model output declarative. Verify one independent pack from install through removal before promising a public plug-in API.

Third-party extensions and arbitrary code generation remain future work.
