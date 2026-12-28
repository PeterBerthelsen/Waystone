# Build

Run from the root with Node 22.13+ and npm. Use `node waystone.mjs list` if the genre is unclear. Name the genre, one view, a supported character, number of stages, and any numeric tuning. Put the title in quotes after “called”. Use a fresh lowercase slug with `--project` to keep editions separate.

Keep the brief literal in an argument array. The model fills only the gaps. For example, `A 3D roguelike with an owl, three linked rooms, pines, a quarry and a tower` makes one journey with three rooms. Add `two stages` to play two such journeys. A match-three can use fruit, gems or treats. Use `--art compact` for vector pieces and a smaller file.

The project contains `state.json`, `game.json`, `proof.json` and `index.html`. Report warnings and compare `result.firstPlay` to the visible controls. Run `node waystone.mjs review SLUG` and open the screenshots next to its report. Return the HTML file. Additional mechanics require engine changes.
