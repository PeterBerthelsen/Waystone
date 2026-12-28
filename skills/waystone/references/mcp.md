# MCP

Start `node /absolute/path/to/waystone.mjs mcp` over stdio. Discover tools with `tools/list`. Send the literal brief and optional project slug to `waystone_build`. Use `waystone_play` only for a requested desktop launch.

Call `waystone_review` with `{"project":"basket"}` using the returned slug. Optionally set `browser` to `chrome`, `chromium` or `webkit`. Check `isError`, `structuredContent.ok` and the report path. Keep the path with the export. Use `waystone_export` with `{"project":"basket","art":"compact"}` to change the artwork and rerun review.

Use `waystone_verify` to solve again, `waystone_repair` after edits and `waystone_resume` after interruption. `waystone_doctor` and `waystone_list` help with recovery.
