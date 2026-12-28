# Local inference

Run `node waystone.mjs doctor`. Set `WAYSTONE_API` to a loopback server including `/v1` and `WAYSTONE_MODEL` to a listed model ID. If the caller has no endpoint, direct Waystone with an explicit brief and `--model off`.

Waystone supplies the first move and asks only for open choices. Give the game a quoted name, theme and power to skip inference. Inspect `model`, `fields` and `warnings` before crediting a model. A failed call can leave a playable recipe export.

`WAYSTONE_LOW_MEMORY=1` defaults to compact art and 2D. Explicit 3D, characters and `--art painted` take priority. Blender is optional.
