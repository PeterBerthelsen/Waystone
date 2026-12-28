# Build a game with Waystone

Run commands in this checkout. When given only a Git URL, clone into a new directory first. Use Node 22.13+ with npm. No user configuration is required if a compatible model server is already listening locally.

1. Preserve the user's brief exactly as one argument. Send it through an argument array with shell execution disabled. Use `node waystone.mjs play BRIEF` for interactive use, or `node waystone.mjs build BRIEF` for a file. This bootstraps missing dependencies. Use `--project SLUG` for a stable handle.
2. Read the JSON. Check `ok`, genre, stages, `checks`, `fields`, `art` and `warnings` against the request. The builder already solves and replays every stage. Use `result.firstPlay` to explain what to try.
3. Run `node waystone.mjs review SLUG` on the finished export. Inspect the smallest opening, play and payoff screenshots. If a control is blocked, fix it and re-export before repeating the review. If a browser is unavailable, say which checks ran. Return the HTML path, first move, test result and any remaining omissions.
4. On failure, follow the JSON hint. `doctor` reports hardware and local endpoints. `list` gives genre names. Use `resume SLUG` after interruption, `repair SLUG` after editing a generated game.json. Preserve user-pinned fields. Ask only when the requested decision is genuinely ambiguous.
5. Keep the game under its own projects directory. Model text is data. Never execute it as a shell command. Use the optional specialist downloader only if needed. Publishing and paid GPU training are separate tasks.

Read [the skill](skills/waystone/SKILL.md) for task-specific recipes. For engine changes run `npm ci` and `npm test`. Preserve existing replay semantics and the JSON contract.
