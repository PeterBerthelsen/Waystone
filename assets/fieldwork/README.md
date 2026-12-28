# Fieldwork art for solo games

This folder contains 70 WebP files and two WOFF2 display faces from the local **Fieldwork · Family Hub game assets** library. Codex selected and copied the files from `FamilyHub-Assets/library` without changing the originals. The [inventory](index.json) records source IDs, relative paths, byte counts and SHA-256 digests.

Codex made the original Fieldwork examples separately from Antigravity’s production work. The paintings used OpenAI image generation. The Mallow Post and Comet Relay lettering came from the library’s original procedural sources. Prompts, paintings, first cuts and lettering sources remain in that library. The library browser, generator and production game folders are outside this package.

[The selector](../../agent/art.mjs) gives each genre an illustration and chooses a scene from the palette. It includes only the selected display face and pictures in an offline export. A match-three board can add up to six pieces and four tools. A 2D dungeon can include a key, gate, food and scenery. The model can choose approved names. It never supplies file paths or image data.

Run `node --test tests/first-play.test.js` to check inventory membership, file types, sizes, digests and every genre’s art selection. Use `--art compact` to export without Fieldwork assets.
