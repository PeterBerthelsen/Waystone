# Build

Run from the root with Node 22.13+ and npm. Use `node waystone.mjs list` if the genre is unclear. Name the genre, one view, a supported character, number of stages, and any numeric tuning. Put the title in quotes after “called”. Use a fresh lowercase slug with `--project` to keep editions separate.

Use an argument array and preserve punctuation. Each build returns a project slug, path, accepted model fields, named checks and any repairs. The project includes state.json, game.json, proof.json and index.html. Verify the HTML opens locally. Additional mechanics require engine changes.
