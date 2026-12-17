# Waystone 0.5 delivery guide

Links under `dist/` refer to generated files. Open them locally in the [full v1 kit](https://github.com/PeterBerthelsen/Waystone/releases/download/v1.0.0/Waystone-v1.0.0.zip).

The [research catalog](FEATURES.csv) contains the original acceptance tests. This document records the current implementation against all 118 capabilities. A working example does not establish production readiness. The [verification notes](VERIFICATION.md) describe exactly what ran.

## Game starters

Use the [single-prompt playbook](PLAYBOOK.md) for all 74 moves, example prompts and stage goals. Each of the 37 genre packs supports three offline editions. Originals use the first ability, the second ability and a shared charge for the finale. Qwen4 can direct each level separately. In compact mode, Qwen2.5 0.5B chooses a title, palette and opening move. All 333 shipped stages have replayable solo finishes.

| ID | Genre | Original | Qwen edition | Compact | Projects |
|---|---|---|---|---|---|
| G001 | Runner & endless arcade | [Lantern Run](../dist/gallery/runner.html) | [Midnight Express](../dist/gallery/qwen-runner.html) | [Midnight Runner](../dist/gallery/compact-runner.html) | [Full](../content/tour/runner.json) · [Small](../content/compact/runner.json) |
| G002 | Platformer & precision traversal | [Leapwood](../dist/gallery/platform.html) | [Tinkle Ascent](../dist/gallery/qwen-platform.html) | [Wind Chime Climber](../dist/gallery/compact-platform.html) | [Full](../content/tour/platform.json) · [Small](../content/compact/platform.json) |
| G003 | Arcade arena & score attack | [Wisp Hollow](../dist/gallery/arena.html) | [Emberfall Festival](../dist/gallery/qwen-arena.html) | [Starfall](../dist/gallery/compact-arena.html) | [Full](../content/tour/arena.json) · [Small](../content/compact/arena.json) |
| G004 | Metroidvania & exploration | [Echo Garden](../dist/gallery/explore.html) | [Lepidoptera: Wings Unbound](../dist/gallery/qwen-explore.html) | [Moth's Wings](../dist/gallery/compact-explore.html) | [Full](../content/tour/explore.json) · [Small](../content/compact/explore.json) |
| G005 | Action-adventure & dungeon | [Twin Locks](../dist/gallery/dungeon.html) | [Depths of the Drowned Sanctum](../dist/gallery/qwen-dungeon.html) | [Sunken Temples](../dist/gallery/compact-dungeon.html) | [Full](../content/tour/dungeon.json) · [Small](../content/compact/dungeon.json) |
| G006 | Roguelike & roguelite | [Moon Vault](../dist/gallery/rogue.html) | [Brine Hollow](../dist/gallery/qwen-rogue.html) | [Salt Mine Campaign](../dist/gallery/compact-rogue.html) | [Full](../content/tour/rogue.json) · [Small](../content/compact/rogue.json) |
| G007 | Survival & crafting | [Pine & Flint](../dist/gallery/survival.html) | [Frostpine Refuge](../dist/gallery/qwen-survival.html) | [North's Winter Craft](../dist/gallery/compact-survival.html) | [Full](../content/tour/survival.json) · [Small](../content/compact/survival.json) |
| G008 | Fighting & brawling | [Petal Clash](../dist/gallery/duel.html) | [Waltz of Thorned Crowns](../dist/gallery/qwen-duel.html) | [Rival Rhythms](../dist/gallery/compact-duel.html) | [Full](../content/tour/duel.json) · [Small](../content/compact/duel.json) |
| G009 | First- and third-person action | [Prism Relay](../dist/gallery/capture.html) | [Salt Mirror Relay](../dist/gallery/qwen-capture.html) | [Salt Flats Relay Capture Points](../dist/gallery/compact-capture.html) | [Full](../content/tour/capture.json) · [Small](../content/compact/capture.json) |
| G010 | Top-down action & scrolling arcade | [Aurora Drift](../dist/gallery/scroll.html) | [Lantern Tide](../dist/gallery/qwen-scroll.html) | [Sailing Through Lanterns](../dist/gallery/compact-scroll.html) | [Full](../content/tour/scroll.json) · [Small](../content/compact/scroll.json) |
| G011 | Stealth & horror | [Quiet Steps](../dist/gallery/stealth.html) | [Velvet Thief in the Snow](../dist/gallery/qwen-stealth.html) | [Snowy Veil](../dist/gallery/compact-stealth.html) | [Full](../content/tour/stealth.json) · [Small](../content/compact/stealth.json) |
| G012 | Match-three & tile puzzles | [Orchard Rush](../dist/gallery/match3.html) | [Cherry Soda Bottling Contest](../dist/gallery/qwen-match3.html) | [Cherry Soda Bottling Contest Match-3](../dist/gallery/compact-match3.html) | [Full](../content/tour/match3.json) · [Small](../content/compact/match3.json) |
| G013 | Logic, physics & spatial puzzles | [Lantern Freight](../dist/gallery/push.html) | [Cargo Run at Altitude](../dist/gallery/qwen-push.html) | [Sorting Airships](../dist/gallery/compact-push.html) | [Full](../content/tour/push.json) · [Small](../content/compact/push.json) |
| G014 | Word, learning & trivia | [Wild Wisdom](../dist/gallery/quiz.html) | [Cosmic Classroom](../dist/gallery/qwen-quiz.html) | [Planetary Quest](../dist/gallery/compact-quiz.html) | [Full](../content/tour/quiz.json) · [Small](../content/compact/quiz.json) |
| G015 | Board, abstract & tabletop | [Coral Lines](../dist/gallery/lines.html) | [Reef at Low Tide](../dist/gallery/qwen-lines.html) | [Reef at Low Tide](../dist/gallery/compact-lines.html) | [Full](../content/tour/lines.json) · [Small](../content/compact/lines.json) |
| G016 | Cards, deckbuilding & drafting | [Crown & Current](../dist/gallery/cards.html) | [Lantern Trick Bazaar](../dist/gallery/qwen-cards.html) | [Royal Night Market Card Game](../dist/gallery/compact-cards.html) | [Full](../content/tour/cards.json) · [Small](../content/compact/cards.json) |
| G017 | Party & social deduction | [Secret Compass](../dist/gallery/party.html) | [Whisper Needle](../dist/gallery/qwen-party.html) | [Riddle Racer](../dist/gallery/compact-party.html) | [Full](../content/tour/party.json) · [Small](../content/compact/party.json) |
| G018 | Adventure, hidden object & escape room | [Observatory](../dist/gallery/escape.html) | [The Horologist's Last Hour](../dist/gallery/qwen-escape.html) | [Clockmaker Escape Room](../dist/gallery/compact-escape.html) | [Full](../content/tour/escape.json) · [Small](../content/compact/escape.json) |
| G019 | Visual novel & interactive fiction | [The Last Ferry](../dist/gallery/story.html) | [The Postmaster of Lost Things](../dist/gallery/qwen-story.html) | [Lost Memories](../dist/gallery/compact-story.html) | [Full](../content/tour/story.json) · [Small](../content/compact/story.json) |
| G020 | Turn-based RPG & creature collection | [Willow League](../dist/gallery/rpg.html) | [Lantern March of Hollow Woods](../dist/gallery/qwen-rpg.html) | [Lantern Parade Creatures](../dist/gallery/compact-rpg.html) | [Full](../content/tour/rpg.json) · [Small](../content/compact/rpg.json) |
| G021 | Action RPG & loot | [Amber Run](../dist/gallery/loot.html) | [Dunes of Amber](../dist/gallery/qwen-loot.html) | [Amber Dunes](../dist/gallery/compact-loot.html) | [Full](../content/tour/loot.json) · [Small](../content/compact/loot.json) |
| G022 | Tactical RPG & squad strategy | [Tidebound](../dist/gallery/tactics.html) | [The Last Light](../dist/gallery/qwen-tactics.html) | [Last Lighthouse](../dist/gallery/compact-tactics.html) | [Full](../content/tour/tactics.json) · [Small](../content/compact/tactics.json) |
| G023 | Co-op expeditions | [Crystal Caverns](../dist/gallery/expedition.html) | [Shardlight Rescue](../dist/gallery/qwen-expedition.html) | [Crystal Cave Expedition](../dist/gallery/compact-expedition.html) | [Full](../content/tour/expedition.json) · [Small](../content/compact/expedition.json) |
| G024 | Tower defense | [Beacon Keep](../dist/gallery/defense.html) | [Vesper Bell Ridge](../dist/gallery/qwen-defense.html) | [Dusk's Tower](../dist/gallery/compact-defense.html) | [Full](../content/tour/defense.json) · [Small](../content/compact/defense.json) |
| G025 | Real-time strategy | [Frontier Guild](../dist/gallery/rts.html) | [Copper Vein Run](../dist/gallery/qwen-rts.html) | [Copper Frontier](../dist/gallery/compact-rts.html) | [Full](../content/tour/rts.json) · [Small](../content/compact/rts.json) |
| G026 | Grand strategy & 4X | [Island Council](../dist/gallery/empire.html) | [Tidebound Compact](../dist/gallery/qwen-empire.html) | [Island Council](../dist/gallery/compact-empire.html) | [Full](../content/tour/empire.json) · [Small](../content/compact/empire.json) |
| G027 | City builder & tycoon | [Harbor Works](../dist/gallery/builder.html) | [Cetacea Bay](../dist/gallery/qwen-builder.html) | [Whale Harbour City Builder](../dist/gallery/compact-builder.html) | [Full](../content/tour/builder.json) · [Small](../content/compact/builder.json) |
| G028 | Factory & automation | [Copper Valley](../dist/gallery/factory.html) | [Pollen Engine](../dist/gallery/qwen-factory.html) | [Clockwork Bees](../dist/gallery/compact-factory.html) | [Full](../content/tour/factory.json) · [Small](../content/compact/factory.json) |
| G029 | Life, farming & cozy simulation | [Honey Acre](../dist/gallery/farm.html) | [Skyplot Harvest](../dist/gallery/qwen-farm.html) | [Rooftop Farming](../dist/gallery/compact-farm.html) | [Full](../content/tour/farm.json) · [Small](../content/compact/farm.json) |
| G030 | Sandbox, voxel & building | [Cloud Mason](../dist/gallery/sandbox.html) | [Floating Skyline Architect](../dist/gallery/qwen-sandbox.html) | [Skyline Sandbox](../dist/gallery/compact-sandbox.html) | [Full](../content/tour/sandbox.json) · [Small](../content/compact/sandbox.json) |
| G031 | Vehicle, flight & space simulation | [Sky Post](../dist/gallery/flight.html) | [Summit Courier](../dist/gallery/qwen-flight.html) | [Alpine Post Office](../dist/gallery/compact-flight.html) | [Full](../content/tour/flight.json) · [Small](../content/compact/flight.json) |
| G032 | Rhythm & music | [Neon Pulse](../dist/gallery/rhythm.html) | [Lantern Wing Sonata](../dist/gallery/qwen-rhythm.html) | [Firefly Symphony](../dist/gallery/compact-rhythm.html) | [Full](../content/tour/rhythm.json) · [Small](../content/compact/rhythm.json) |
| G033 | Racing & kart | [Sunset Circuit](../dist/gallery/race.html) | [Canyon Ember Sprint](../dist/gallery/qwen-race.html) | [Sunset Canyon Grand Prix](../dist/gallery/compact-race.html) | [Full](../content/tour/race.json) · [Small](../content/compact/race.json) |
| G034 | Sports & team games | [Tidal Cup](../dist/gallery/sport.html) | [Seaside Showdown](../dist/gallery/qwen-sport.html) | [Soccer's Final](../dist/gallery/compact-sport.html) | [Full](../content/tour/sport.json) · [Small](../content/compact/sport.json) |
| G035 | MOBA & team objectives | [Three Crossings](../dist/gallery/moba.html) | [Three Crossings at Moonrise](../dist/gallery/qwen-moba.html) | [Moonrise](../dist/gallery/compact-moba.html) | [Full](../content/tour/moba.json) · [Small](../content/compact/moba.json) |
| G036 | Battle royale & large arenas | [Last Light](../dist/gallery/royale.html) | [Tidefall Ridge](../dist/gallery/qwen-royale.html) | [Island Rising](../dist/gallery/compact-royale.html) | [Full](../content/tour/royale.json) · [Small](../content/compact/royale.json) |
| G037 | MMO & persistent social worlds | [Port Meridian](../dist/gallery/world.html) | [The Cartographer's Tides](../dist/gallery/qwen-world.html) | [Tidal Tales](../dist/gallery/compact-world.html) | [Full](../content/tour/world.json) · [Small](../content/compact/world.json) |

## Blueprints & local inference

| ID | Feature | Delivery and limits |
|---|---|---|
| F001 | Capability check | Genre and session preflight in Studio. Unsupported modes and some missing games are refused. Other unsupported mechanics may still be simplified. |
| F002 | Versioned game manifest | Manifests include art and save formats. Classic designs load. Future blueprint versions open in a read-only dialog. Old replay checksums can differ. |
| F003 | Pack registry | Static version checks and a dependency cycle test. No dynamically installed packs. |
| F004 | Narrow model context | Per-pack instructions, schema and example under docs/packs. |
| F005 | Constrained decoding | Schema-constrained compact generation exercised on llama-server. JSON object mode tested on Qwen4. Plain text mode remains available. |
| F006 | Intent preservation | Before generation Studio displays the chosen pack, view, hosting mode and seats. Explicit numeric constraints are pinned. |
| F007 | Scoped edits & undo | Field edits, revision-checked stage patches and tab history. Room regeneration keeps other room records intact. |
| F008 | Diagnosis & repair | Validated corrections and a small fallback design request. New solo campaigns can retry six alternate seeds when a stage lacks a winning trace. Explicit seeds and existing edits stay fixed. |
| F009 | Hierarchical generation | Ordinary solo prompts include level direction. Story, quiz and compact modes have scoped tasks. Room edits retain neighboring rooms. |
| F010 | Playable examples by pack | Three complete example sets with 111 solo stages each and per-pack schemas, moves and prompts. |
| F011 | Model evaluation suite | Two local Qwen models ran the 37 genre prompts. The [additional comparison](VERIFICATION.md) repeats seven unseen prompts twice, tracking call sizes, decoding mode, elapsed time and simulation results. |
| F012 | Design review assistant | Studio reviews tuning and validation failures, lists action counts and final scores, and plays back a winning route on request. No aesthetic critic. |

## Runtime & composition

| ID | Feature | Delivery and limits |
|---|---|---|
| F013 | Renderer-independent world | Shared state and rules for the new views. Classic games use a separate simulation. |
| F014 | Multiple clocks | Fixed, turn and audio clocks. The rhythm player uses Web Audio when running. |
| F015 | Scene lifecycle | Reversible roguelike rooms preserve keys, enemies and pickups. World travel preserves relic locations. No general scene hierarchy. |
| F016 | Prefabs & variants | Tested inheritance of settings and visual overrides plus campaign base settings. No arbitrary child prefab graph. |
| F017 | Commands, events & queries | Command validation, projections, HUD queries and bounded event traces. |
| F018 | Seeded simulation & replay | All 333 released stages replayed to matching checksums in Node, Chrome and WebKit. Diagnostic commands and tick comparisons work locally. |
| F019 | Rules without generated code | Up to twelve declarative rules. Supported events vary by pack. |
| F020 | Modes and flow | Campaign selection, retry, unlocks, completion state, lobby, readiness and rematch. No universal flow editor. |
| F021 | Physics adapters | Tested Rapier adapters and snapshots. Examples use custom collision rules. |
| F022 | AI movement & perception | Pathfinding, sight, sound investigation, stealth and selected room fog. No volumetric 3D navigation mesh. |
| F023 | NPC decisions & bots | Tiered rivals for selected packs and deterministic solo strategies. Bots do not cover every seat or goal. |
| F024 | World streaming | A 65 by 65 island map generates one full region with eight neighboring summaries. Revisit masks retain collected relics in local checkpoints and server restarts. Travel uses directional transitions. |

## Studio & authoring tools

| ID | Feature | Delivery and limits |
|---|---|---|
| F025 | Project workspace | Local named copies, import, rename, last project and tab history. Immutable stage files provide portable revisions. |
| F026 | Scene tree & inspector | Campaign editor, pack inspector, map and source view. No arbitrary entity tree. |
| F027 | Behavior sheets | Bounded event sheet and trigger trace. Custom switch-to-platform wiring is still open. |
| F028 | 2D room editor | Editable connected 8×8 rooms, retained state, collision brush, gate and seed per room. Transitions use fixed gate positions. |
| F029 | 3D scene editor | Clickable Three.js placement, orbit and matching 2D collision grid. No transform hierarchy or arbitrary mesh edits. |
| F030 | Graph authoring | Branching scene editor with reachable-ending checks. The story targets alternate endings. Node indices can change on deletion. |
| F031 | Data tables & balance | Numeric ranges, editable questions, campaign settings and stage playtests. No general data-table dependency graph. |
| F032 | Play from here | Play from a chosen stage in Studio and reopen a matching local diagnostic trace. No breakpoints. |
| F033 | Multi-client lab | Isolated browser players and a 72-client loopback lab. No built-in four-pane network inspector. |
| F034 | Profiler & content budgets | HTML size limits, GLB budgets, primitive counts and local timing reports. No per-device GPU certification. |
| F035 | Team workflows | File-per-stage round trips and hash-checked patch merging. Concurrent writes to the same stage are refused. |

## 2D graphics & worlds

| ID | Feature | Delivery and limits |
|---|---|---|
| F036 | Native sprite renderer | Canvas 2D with themed scenery, procedural sprites and original cover art. Full 2D bundles exclude Three.js. |
| F037 | Pixel-art profiles | Pixel option disables smoothing. No guarantee of pixel-perfect scaling at every device ratio. |
| F038 | Atlas & frame animation | Animated fox cutout and 192-frame transparent sprite sheet. No arbitrary atlas import UI. |
| F039 | Tile maps & import | Tiled orthogonal collision import and snapped object parser. Studio rejects object layers until gameplay adapters exist. |
| F040 | Orthographic cameras | Overhead and isometric Canvas board rendering share inverse picking. A full 2D camera stack remains open. |
| F041 | 2D movement library | Jump buffer, grace time, moving ledge carry, checkpoints, ring switches, wing shrine, seeded hurdle spacing and recovery tokens. |
| F042 | World projections | Selectable isometric rendering and inverse picking for flat boards. Hex conversion helpers remain separate from game rules. |
| F043 | 2D lighting & effects | Glows, palettes, score bursts and switchable motion. No shadow-casting light engine in 2D. |
| F044 | 2D rigs & cutouts | Directional fox cutout has moving legs, arms, tail and a replaceable scarf. No imported skeletal rig editor. |

## 3D graphics & worlds

| ID | Feature | Delivery and limits |
|---|---|---|
| F045 | Three.js compatibility | Existing three-dimensional games load and run with their named pivots. |
| F046 | Materials, lighting & quality tiers | Shadows, directional lighting and quality settings in the 3D board renderer. Low mode disables shadow maps. |
| F047 | Camera rigs | Overhead, follow, orbit, first person and two independent scissored cameras for supported 3D couch games. Automatic camera collision remains open. |
| F048 | Locomotion & traversal | Trail movement and grid-based characters. No full-body traversal framework. |
| F049 | Skeletal animation | Skinned stag, animation mixer, cross-fades and six baked clips. |
| F050 | Terrain & set dressing | Procedural island height fields, terrain-aware foliage, rocky shores, forest generation, beveled boards and gates. No sculpting tool. |
| F051 | Large worlds & culling | Region-local coordinates bound rendering near the origin. Detailed active terrain and simplified neighbors use separate geometry. No continuous open-world streaming. |
| F052 | Surface interaction & IK | Bramble uses two-bone leg placement on the sampled slopes. Tested with a real skinned GLB through an idle to run blend. Hand constraints and general grip authoring remain open. |
| F053 | Mixed 2D and 3D | Canvas textures and sprite badges in Three.js. No arbitrary layered scene compositor. |

## Art pipeline & content

| ID | Feature | Delivery and limits |
|---|---|---|
| F054 | Asset catalog | Seven original GLBs with IDs, source paths, required joints and budgets. |
| F055 | Separate art profiles | Rigid cast, skinned stag, architecture, plane and kart profiles validated on real models. |
| F056 | Editable Blender source | Cast, Bramble and Workshop scenes. Clean export and procedural rebuild verified independently. |
| F057 | Asset quality gates | Staged checks on geometry, pose samples, sockets, resource embedding and source files with backup before replacement. |
| F058 | Visual review booth | [Motion lab](MOTION.md) with paired local Qwen trials, measured retries, a scrubber, clip tuning and GLB export. Art lab with camera presets, contact sheets, aircraft propeller, door motion and driver turn. |
| F059 | Modular character recipes | Three rigid silhouettes share seven animated actions and editable Blender reels, the stag has baked clips and the cutout supports dye selection. No general body assembly. |
| F060 | Optimization pipeline | Mesh pruning and resampling with clip-duration and joint comparison. No automated perceptual difference threshold. |
| F061 | 2D asset processing | Art lab exports a transparent 24 by 8 frame fox sheet with stable anchors. No external atlas packer. |
| F062 | Content provenance | License notices, original ownership metadata and per-game GLB selection. No external review workflow. |
| F063 | Streaming bundles | The optional static channel uses a service worker and verified cache fallback. Each version downloads as one HTML game. |

## Gameplay systems

| ID | Feature | Delivery and limits |
|---|---|---|
| F064 | Objective & score library | Separate finish rules, timeouts, goal caps and deterministic score traces. No global simultaneous finish policy. |
| F065 | Grids and boards | Shared grid math, legal moves, turns, path queries and private projections. |
| F066 | Stats, effects & abilities | Two special moves per genre. Per-stage choices, a one-charge draft and timed effects are available in solo play. Each move has a replay test. |
| F067 | Encounters & waves | Waves, timed rounds, escalating tiers and terminal tests on released examples. No universal safe-interval proof. |
| F068 | Inventory & crafting | Gathering, shelter, basket crafting and transaction utilities. Capacity and crafting recipes vary by game. |
| F069 | Quests & conversations | Directed story paths, quests, scene validation and room return. No general quest graph for every game. |
| F070 | Progression & collection | Per-genre performance goals, local bests, story ending collection and server awards. Special moves refresh when starting a stage. |
| F071 | Procedural levels | Validated door and key paths with per-room seeds. No exhaustive proof for every custom layout. |
| F072 | Racing & vehicles | Three track layouts, gate order, altitude changes, splits, turbo and best ghosts. Original kart and aircraft GLBs. |
| F073 | Factions & strategy | Tactics roles, extended reach, scouting, research, production queues, a one-turn empire treaty and workshops. No broad diplomatic simulation. |
| F074 | Economy & world simulation | Escalating employment goals, factory waypoints and stock conservation, limited daily water, rain and crop growth. No wall-clock economy. |
| F075 | Construction & editable worlds | Local and shared skyline goals, grid ownership, and fixed construction constraints. No arbitrary voxels or terrain. |
| F076 | Sports and competitive rules | Regulation, overtime, substitution boosts and match reset. No bracket or league scheduler. |

## Input, UI, sound & accessibility

| ID | Feature | Delivery and limits |
|---|---|---|
| F077 | Action maps | Keyboard rebinding for real-time movement, touch and gamepads. Classic inputs stay fixed. |
| F078 | Adaptive interface | Responsive controls and HUD. Mobile browser viewport tested. |
| F079 | Accessibility baseline | Larger captions, numbered gems, move feedback, board cursor announcements, reduced motion and adjustable solo speed. Comprehensive screen reader and device audits remain open. |
| F080 | Localization | Partial English and Spanish menu strings and automatic dialogue direction. A complete translation catalog is open. |
| F081 | Audio mixer | Independent effects and procedural music volume, saved preferences and pause handling. No positional music mixer. |
| F082 | Feedback & cinematics | Animated swaps and falls, choice transitions, illustrated scenes, tones, charge feedback and score bursts. No general cinematic director. |
| F083 | Rhythm & latency | Web Audio clock, beat offset, combo, hit requirements and replay. Physical latency calibration remains open. |

## Identity, storage & player services

| ID | Feature | Delivery and limits |
|---|---|---|
| F084 | Offline profiles | Browser checkpoints, portable JSON, local campaign stars and best runs. Storage failures are surfaced in settings and at win. |
| F085 | Family Hub sign-in | Hub wrapper reads parent member context. Live identity integration unverified. |
| F086 | Host capability handshake | Source, nonce and content checks with a two-client iframe harness. No full feature negotiation. |
| F087 | Standalone sign-in | Guest and username sessions work locally. Optional Google route built with test config only. |
| F088 | Guest upgrade & recovery | Guest upgrade, password-protected one-time recovery code creation, redemption and session revocation. No external recovery delivery. |
| F089 | Cloud save synchronization | Revision checks and three previous server saves per slot. No background device merge. |
| F090 | Verified admission | Server sessions and seat checks, optional Firebase verification. No production identity audit. |
| F091 | Privacy & family controls | Block, unblock, room mute, reports, spectator restriction and private hand projections. No guardian console or deletion workflow. |
| F092 | Results & rankings | Server-only room result writes, per-pack rankings and separate local records. No public competitive anti-cheat certification. |
| F093 | Social layer | Code invitations and closed spectator mode. No persistent friend lists or group presence. |
| F094 | Live progression | Server-side first win, daily win per UTC day per pack, treasure and match rewards. Duplicate grants are ignored. No storefront or seasonal service. |

## Multiplayer & networking

| ID | Feature | Delivery and limits |
|---|---|---|
| F095 | One session interface | Common command interface with local, room and Hub paths. Transports have distinct lifecycles. |
| F096 | Local multiplayer | Private pass screens for card and voting turns. Shared-device public turns, gamepad controls and two-player split cameras on supported 3D games. Pass screens only protect against casual viewing. |
| F097 | Hub rooms | Generated Hub parents and two rule bundles tested locally. No live Family Hub registration or deployment. |
| F098 | Ghost races | Local best ghosts in three vehicle and runner games. Hub signals are implemented but the live ghost race is unverified. |
| F099 | Turn-based authority | Server validates current turn, match ID and input sequence. |
| F100 | Hidden information | Sealed party votes, four card hands and reserve filtering tested on reconnect. Quiz content is public. |
| F101 | Authoritative real-time rooms | Fixed-step Node room authority with real browser and simulated clients. No clustered match routing. |
| F102 | Prediction & reconciliation | Capped visual prediction for selected action packs. Ack latency and correction distances measured in the loopback lab. |
| F103 | Recovery & late join | Reconnect, suspended server restart and late spectators. Fixed-step timeout handling varies by pack. |
| F104 | Teams & spectators | Cooperative squads and public spectators, private-room refusals and filtered spectator state. No team editor. |
| F105 | Matchmaking & allocation | Version-compatible local queue and private room opt-out. No regional scheduling. |
| F106 | Rollback option | Live duel axes can be replayed up to eight ticks late. Duplicate rejection and cross-runtime replay checks passed. No peer rollback protocol. |
| F107 | Moderated communications | Preset messages, persistent player mute and server-disabled signals. Free chat and media remain unavailable. |
| F108 | Persistent worlds | Persistent region state and four-player shared worlds. A restart test preserves inventory and prevents duplicate relics. No sharded MMO deployment. |

## Delivery, testing & operations

| ID | Feature | Delivery and limits |
|---|---|---|
| F109 | Export profiles | Offline games, hosted static version channel, room service, Apple test shells and Hub components. |
| F110 | Validation & automated play | All 333 stages have verified clears. Generation retries alternative seeds when allowed. Studio can show a solution. This does not assess human enjoyment or every prompt. |
| F111 | Continuous integration | Local verification includes cross-engine replay, 111 offline games, Studio, campaign progression, special moves, rig tests and Hub bridge. Hosted CI has not run. |
| F112 | Rules & identity tests | Local SQLite identity tests, permissions, one-time recovery and synthetic Firestore checks. Live provider identity is unverified. |
| F113 | Network failure lab | 72 clients across 18 rooms for 125 seconds with simulated delays. Reconnect, stale inputs, private state, rematches and restart tests. No WAN benchmark. |
| F114 | Diagnostics & telemetry | Reopen a matching local diagnostic report with seed, chapter and accepted commands. Room reports exclude private command streams. |
| F115 | Release management | Content-addressed static releases. Corrupt download, active version isolation, offline reload and rollback tested in Chrome. |
| F116 | Mobile and desktop shells | Apple Silicon macOS and iOS simulator launch confirmed for Orchard Rush. Physical devices, Android and store distribution remain open. |
| F117 | Mod support | Data-only imported designs, stage patches and declarative effects. No public signed mod distribution. |
| F118 | Hosting & reliability | Health and admission status, verified backup, graceful drain with checkpointing, container recipe, 18-room load test. Public deployment, operator budget, long-duration load and failover remain open. |
