# Engineering guide

## Format 2

A pack is a named game loop with a version, supported play modes and bounded settings. The model returns data. Only maintained code adds new game logic. See [the scope table](STATUS.md) for individual features.

| Step | Implementation |
| --- | --- |
| Route | tools/author.js identifies a pack, renderer, profile, seats and requested settings. tools/model.js is the loopback model client. |
| Compose | A scoped JSON request sets tuning. Quiz and story content use a specialized pass. tools/compose.js builds connected themed grids. |
| Compile | core/catalog.js owns the choices. core/contract.js validates imports, produces the schema and derives a compatibility manifest. The short content hash is a compatibility label. SHA-256 export digests are listed separately. |
| Simulate | core/runtime.js owns state, commands, projection, recording and replay. packs/table.js, grid.js, action.js and platform.js contain the actual game loops. The host supplies cells, choices and normalized axes. |
| Present | render/flat.js and render/spatial.js consume the same state. host/play.js owns input, the live phase, settings, save slots and UI. Game logic can run in Node without a canvas. |
| Connect | host/session.js handles transport. server/rooms.js validates room input. server/accounts.js handles identities and persistent data. See [room setup](ROOMS.md). |
| Author | studio/workbench.js, scene.js, content.js and art.js provide pack controls, editable maps, story paths, questions and animation review. |
| Export | tools/build.js resolves the project graph in a private esbuild namespace. tools/bundle.js selects the view and actor. tools/release.js creates portable examples, contracts and offline games. |

![Grid and clickable 3D scene inspector](scene.png)

### Directing a solo campaign

For a fresh game, the default adapter runs a genre pass and sends groups of up to three stages to the director. Each stage may override its palette and choose `first`, `second` or `draft` in `talent`. The solo command numbers 11 and 12 correspond to Q and E. A draft consumes the shared charge on the first successful move. Manual imports may omit the talent. The catalog lives in [core/talents.js](../core/talents.js) and the effects live in [packs/talents.js](../packs/talents.js). Two performance goals in [core/medals.js](../core/medals.js) determine extra stars.

[tools/finish.js](../tools/finish.js) verifies a legal winning recording, including a save and restore. It tries up to six more seeds when an unpinned new level resists the driver. Numeric pins apply across levels. An explicit seed, a prior design or a linked room layout disables seed replacement. Unsolved designs stay available for manual testing. The solution viewer in Studio plays a recorded clear without awarding progress.

For limited local inference, [compact mode](../tools/compact.js) uses JSON Schema. The engine supplies stage tuning, tier progression and seeded state. [Authored fragments](../tools/fragments.js) supply the branching structure and supported question banks. The compact path is for new pack designs. It expects a server that honors JSON Schema constraints.

### Extending a pack

1. Register an ID, family, descriptions, aliases, numeric bounds and supported seats in core/catalog.js. Keep the version stable only for compatible changes.
2. Update core/contract.js for any additional data. Validate sizes, references, host support and gameplay constraints. Update the model example and add one negative prompt case. Use a new version and migration for a breaking change.
3. Implement init, act, display and the clock-specific update in the family module. Use the seeded random functions in core/math.js. A refused command should leave state unchanged. Filter private fields in project and include a spectator test before enabling rooms.
4. Map new visual items in both renderers. New art needs a manifest entry, rights information and tested limits. Update the editor when new inputs are required.
5. Add a terminal scenario under tools/verify-packs.js and tests for legal actions, errors and save round trips. Update the expected catalog count and release listings when adding a pack.

core/physics.js holds optional Rapier adapters. core/tools.js and core/services.js supply coordinate conversion, scene links, prefab patches, inventories, modifiers, zone eviction, timelines and rollback. Several are isolated utilities with unit tests. Shipping examples use simpler bespoke gameplay loops. Check the actual importing pack before relying on a service.

### Campaign files and checks

[Run the release checks](VERIFICATION.md) with npm run verify. npm run release creates the gallery, four showcases, two Hub wrappers, single-mode developer traces and the solo campaign solutions. tools/tour.js collects a fresh local model run. It writes under dist by default, leaving the checked-in content/tour untouched.

Use npm run project -- split followed by the campaign JSON and a fresh directory for separate level files. Use join followed by that directory and a new output file to reconstruct a campaign. The order array in project.json determines the sequence. The apply command takes an original JSON, a stage patch and an unused output path. It refuses a changed stage hash. The compare command takes two trace files or two solo diagnostic reports. It identifies the first divergent tick for a real-time recording or the first different action for a turn-based game. Keep original designs and recordings together. Gameplay changes in this release can invalidate 0.2 saved replay checksums. The six classic design files remain supported.

### Optional versioned hosting

The following commands write local files. No deployment, cloud services or private credentials are needed to generate them.

```sh
npm run channel -- stage content/showcase/frostwood.json dist/channel
npm run channel -- promote DIGEST_FROM_STAGE dist/channel
npm run channel -- rollback dist/channel
```

Use the actual 64-character SHA-256 digest from stage. Promote a second version before trying rollback. Serve that directory at its own path on localhost or HTTPS with JavaScript MIME support for sw.js. The release pointer is switched atomically. An active page retains its game until reload. A bad download reuses the last verified cached build. Initial installation needs a successful fetch. The host controls the release pointer. Its checksum checks the download and does not authenticate the publisher. Use a separate channel per title.

## Classic trails and arenas

A model chooses nine fields. The prompt stays the same size even as the renderer grows. A generated title is plain text. Identifiers resolve through enumerated choices. The engine accepts no executable code, custom paths or shader strings in a blueprint.

| Layer | Owner | Contract |
| --- | --- | --- |
| Intent | tools/intent.js | Preserve simple literal character, dye and double-jump requests. Check explicit course lengths. Limit an “only” edit to the requested field. Negated or ambiguous language needs review. |
| Inference | tools/model.js | Send a short system prompt and optionally a previous game. Parse plain or fenced JSON. Return errors to the model for up to two corrections. Keep the last valid design on failure. |
| Content | engine/blueprint.js | Validate enums, bounds, arena combinations and unknown keys. Older designs with no ability default to standard. |
| Simulation | engine/simulation.js | Compile immutable level data once. Allocate fresh play state per run. Advance one 60 Hz tick from directional input and action edges. No DOM, audio, WebGL or inference. |
| Abilities | engine/abilities.js | Supply optional jump, hit, pickup and dash rules through a named registry. |
| Presentation | engine/view.js and landscape.js | Animate named pivots, instance scenery, map state to meshes, build lighting and follow the player. Visual randomness uses a separate seeded generator. |
| Host | engine/player.js | Convert keyboard and touch events into input, accumulate fixed ticks, update the HUD and play sounds. Dispose resources on exit. |
| Authoring | studio/ and tools/studio.js | Local editor, history, model adapter and export. Preview and standalone entry points share the player. |
| Distribution | tools/bundle.js | Inline scripts, CSS, font, selected GLB and notices in one file. Studio includes all characters. |

## Coordinates and playability

The simulation stores lateral offset x, height y and increasing travel distance z. A ten-metre course section can bend. The renderer maps an actor to `(center(z) + x, y, -z)`. Arena coordinates are local to the clearing. Obstacles and characters use gameplay extents independent of art detail.

A simulation tick advances by 1/60 second. Input is `{x, z, jump, dash}`. Positive z moves forward. Score, health, cooldowns and time belong to the simulation. Procedural poses, shadows and effects are cosmetic. Rebuild the same level with its JSON and the same engine version.

`engine/probe.js` steers toward shards and jumps before obstacles using the same input as a player. A pass demonstrates one winning run. A miss calls for manual review. Survival requires live dodging and is marked for manual review. The probe cannot judge fun, visibility, art quality or faithful interpretation of an idea. The automated suite also tests expiry, loss, victory, damage, movement abilities and repair prompts.

## Extending classic trails and arenas

**Another passive ability** can start in `abilities.js`. Add a key, display hint and one of the supported hooks. Add a short description to the model brief and Studio label. Write a deterministic tick test and rebuild the handoff files with `npm run kit`.

**Another section** needs a token in `choices.course`, an entry in the model brief, compile logic for the collision data, a renderer using those same coordinates, and a probe or test showing how to pass it. Keep all simulation changes inside the fixed tick. Check gaps after bends and boosts at high speed. Review the JSON validator for mode compatibility.

**Another genre** should get its own compact vocabulary and compiler, state initializer, tick, objective and playability tests. Choose it before sending the brief so the small model only sees choices for that genre. Reuse the renderer, animation contract, input and export layers where they fit. Keep the old schema and examples executable when adding a new format.

**Another character** starts with the [art contract](ART.md). Register the GLB in `engine/view.js`, add its ID to `choices.hero`, update the Blender export list and rebuild the kit. The editor derives its portrait and selection button from the registry.

After any extension run `npm test`, restart Studio, run `npm run smoke`, and inspect at least one exported game. Repeat the inference test if changing the prompt or validator.
