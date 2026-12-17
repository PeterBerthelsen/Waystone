---
name: waystone
description: Build, verify, repair and export offline games with the Waystone repository or its local MCP server. Use for a Waystone URL, game brief, or an existing Waystone project.
---

# Waystone

Work in the checkout. Use the supplied repository URL if cloning is needed. Run `node waystone.mjs play BRIEF` for a desktop launch or `node waystone.mjs build BRIEF` for headless output. Pass BRIEF as a single literal argument. The CLI returns JSON. Read only the relevant recipe.

- [Create a game](references/build.md) for discovery, settings and output.
- [Repair an interrupted or unsolved game](references/repair.md) for saved state and recovery.
- [Use a small model](references/local.md) for server discovery, memory pressure or optional adapters.
- [Use MCP](references/mcp.md) when a tool client is available.

Check `ok`, `result.checks`, the stage count and warnings. Return the HTML path, what was verified and any unmet requirements. A replayed win demonstrates solvability. Quality still needs a player review.
