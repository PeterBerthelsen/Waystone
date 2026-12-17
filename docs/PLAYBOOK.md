# Single-prompt playbook

Links under `dist/` refer to generated files. Open them locally in the [full v1 kit](https://github.com/PeterBerthelsen/Waystone/releases/download/v1.0.0/Waystone-v1.0.0.zip).

Choose a genre below and paste the example into Studio. Each heading opens the corresponding original campaign. Use **Campaign** to change the special move, stage palette, difficulty tier or tuning after generation. **Test every level** searches for a winning route. **Watch solution** plays one such route inside Studio without awarding progress.

The first star comes from finishing. Two extra stars reward the goals shown on the title screen. The targets below are for the first stage of the original. Targets may change as difficulty increases.

Each stage with a special move has one charge. In a draft, using one move spends the shared charge. Choose with the on-screen buttons or Q and E. A move that needs a selected target keeps its charge until you make a legal selection.

## [Orchard Rush](../dist/gallery/match3.html)

> Design a solo 2D match-three campaign. Three stages inspired by a cherry soda bottling contest. Give it a fresh title.

Tap two neighboring gems. A row of four earns a shuffle. Cascades multiply the score without spending more moves.

- **Q · Prism**  Select a gem then clear its entire colour.
- **E · Crosswind**  Select a gem then sweep its row and column.
- **Opening goals**  Chain 3 cascades and Save 5 moves

[Play Qwen4](../dist/gallery/qwen-match3.html) · [Qwen4 project](../content/tour/match3.json) · [Play compact](../dist/gallery/compact-match3.html) · [Compact project](../content/compact/match3.json) · [Schema](packs/match3.schema.json)

## [Coral Lines](../dist/gallery/lines.html)

> Design a solo 3D abstract board campaign. Three stages inspired by a coral reef at low tide. Give it a fresh title.

Place one stone per turn. Diagonals count. Build two possible lines so the rival cannot block both.

- **Q · Echo**  Keep the turn after your next stone.
- **E · Erode**  Lift the last rival stone.
- **Opening goals**  10 actions or fewer and 6 actions or fewer

[Play Qwen4](../dist/gallery/qwen-lines.html) · [Qwen4 project](../content/tour/lines.json) · [Play compact](../dist/gallery/compact-lines.html) · [Compact project](../content/compact/lines.json) · [Schema](packs/lines.schema.json)

## [Crown & Current](../dist/gallery/cards.html)

> Design a solo 2D trick taking card game campaign. Three stages inspired by the royal night market. Give it a fresh title.

The crown suit beats every other suit. Save a high card for a late trick. The crown rotates between tricks on later stages.

- **Q · Coronation**  Give the crown to the suit of your next play.
- **E · Glimpse**  See the next rival card before you play.
- **Opening goals**  Win by 2+ and Keep the reserve

[Play Qwen4](../dist/gallery/qwen-cards.html) · [Qwen4 project](../content/tour/cards.json) · [Play compact](../dist/gallery/compact-cards.html) · [Compact project](../content/compact/cards.json) · [Schema](packs/cards.schema.json)

## [Wild Wisdom](../dist/gallery/quiz.html)

> Design a solo 2D trivia quiz on planets campaign. Three stages inspired by an interplanetary school trip. Give it a fresh title.

Read all four answers. You need half right in the first round, then two thirds, then a perfect score.

- **Q · Narrow**  Remove two wrong answers.
- **E · Second chance**  Retry the next wrong answer.
- **Opening goals**  Perfect round and No retries

[Play Qwen4](../dist/gallery/qwen-quiz.html) · [Qwen4 project](../content/tour/quiz.json) · [Play compact](../dist/gallery/compact-quiz.html) · [Compact project](../content/compact/quiz.json) · [Schema](packs/quiz.schema.json)

## [Lantern Freight](../dist/gallery/push.html)

> Design a solo 3D crate puzzle campaign. Three stages inspired by sorting parcels on an airship. Give it a fresh title.

Move next to a crate and push it toward a gold ring. Undo a move if a corner traps you.

- **Q · Winch**  Face a crate from below to pull it back one tile.
- **E · Home**  Return to the bottom left without moving crates.
- **Opening goals**  30 actions or fewer and 22 actions or fewer

[Play Qwen4](../dist/gallery/qwen-push.html) · [Qwen4 project](../content/tour/push.json) · [Play compact](../dist/gallery/compact-push.html) · [Compact project](../content/compact/push.json) · [Schema](packs/push.schema.json)

## [Secret Compass](../dist/gallery/party.html)

> Design a solo 2D party game campaign. Three stages inspired by a compass that tells riddles. Give it a fresh title.

Read the clue, then choose a direction. Later rounds use indirect clues. Votes stay sealed until everyone answers.

- **Q · Compass**  Learn whether the answer lies on the vertical axis.
- **E · Mirror**  Reveal the opposite direction.
- **Opening goals**  Perfect round and Miss at most once

[Play Qwen4](../dist/gallery/qwen-party.html) · [Qwen4 project](../content/tour/party.json) · [Play compact](../dist/gallery/compact-party.html) · [Compact project](../content/compact/party.json) · [Schema](packs/party.schema.json)

## [The Last Ferry](../dist/gallery/story.html)

> Design a solo 2D visual novel with a lost key campaign. Three stages inspired by a postmaster who delivers memories. Give it a fresh title.

Reach an ending, then take a different branch. The paths menu remembers which endings you have discovered.

- **Q · Rewind**  Go back one choice.
- **E · Foresight**  Read a glimpse of each next scene.
- **Opening goals**  Find the marked path and No detours

[Play Qwen4](../dist/gallery/qwen-story.html) · [Qwen4 project](../content/tour/story.json) · [Play compact](../dist/gallery/compact-story.html) · [Compact project](../content/compact/story.json) · [Schema](packs/story.schema.json)

## [Observatory](../dist/gallery/escape.html)

> Design a solo 3D escape room campaign. Three stages inspired by a clockmaker stranded in an observatory. Give it a fresh title.

Inspect the blue cabinets. Collect three artifacts and visit the gold door. Later locks require a sequence from your journal.

- **Q · Lens**  Reveal the coordinates of a missing clue.
- **E · Decoder**  Fill the next lock symbol after finding all clues.
- **Opening goals**  7 actions or fewer and 5 actions or fewer

[Play Qwen4](../dist/gallery/qwen-escape.html) · [Qwen4 project](../content/tour/escape.json) · [Play compact](../dist/gallery/compact-escape.html) · [Compact project](../content/compact/escape.json) · [Schema](packs/escape.schema.json)

## [Neon Pulse](../dist/gallery/rhythm.html)

> Design a solo 2D rhythm game campaign. Three stages inspired by a firefly orchestra. Give it a fresh title.

Use 1–4 or tap the lanes as each gem touches the line. An early wrong press breaks the streak. Adjust timing in Design.

- **Q · Grace**  Widen timing for the next eight beats.
- **E · Encore**  Double points for eight beats.
- **Opening goals**  Half-chart combo and 85 points per beat

[Play Qwen4](../dist/gallery/qwen-rhythm.html) · [Qwen4 project](../content/tour/rhythm.json) · [Play compact](../dist/gallery/compact-rhythm.html) · [Compact project](../content/compact/rhythm.json) · [Schema](packs/rhythm.schema.json)

## [Tidebound](../dist/gallery/tactics.html)

> Design a solo 2D tactical RPG campaign. Three stages inspired by the last lighthouse. Give it a fresh title.

Select your scout and move it up to two cells. Wardens move one. Occupy the gold beacon or outlast the rival squad.

- **Q · March**  Give your selected unit one extra tile of reach.
- **E · Rally**  Restore two health to your selected unit.
- **Opening goals**  Save both scouts and 16 actions or fewer

[Play Qwen4](../dist/gallery/qwen-tactics.html) · [Qwen4 project](../content/tour/tactics.json) · [Play compact](../dist/gallery/compact-tactics.html) · [Compact project](../content/compact/tactics.json) · [Schema](packs/tactics.schema.json)

## [Willow League](../dist/gallery/rpg.html)

> Design a solo 3D creature collection campaign. Three stages inspired by a lantern parade of forest spirits. Give it a fresh title.

Collect every spirit and the key. Use a snack to train your leader and swap to a stronger companion before meeting the keeper.

- **Q · Chorus**  Train all collected spirits together.
- **E · Feast**  Turn spare food into hearts.
- **Opening goals**  Train to level 3 and Keep 5 hearts

[Play Qwen4](../dist/gallery/qwen-rpg.html) · [Qwen4 project](../content/tour/rpg.json) · [Play compact](../dist/gallery/compact-rpg.html) · [Compact project](../content/compact/rpg.json) · [Schema](packs/rpg.schema.json)

## [Moon Vault](../dist/gallery/rogue.html)

> Design a solo 2D roguelike campaign. Three stages inspired by a salt mine lost beneath the waves. Give it a fresh title.

Find a key and reach the far corner. Step onto a foe to clear it. An adjacent foe costs a heart. Apples restore two hearts.

- **Q · Veil**  Freeze nearby creatures for six steps.
- **E · Lantern**  Clear all creatures within two tiles.
- **Opening goals**  Keep 4 hearts and 24 actions or fewer

[Play Qwen4](../dist/gallery/qwen-rogue.html) · [Qwen4 project](../content/tour/rogue.json) · [Play compact](../dist/gallery/compact-rogue.html) · [Compact project](../content/compact/rogue.json) · [Schema](packs/rogue.schema.json)

## [Pine & Flint](../dist/gallery/survival.html)

> Design a solo 2D survival crafting campaign. Three stages inspired by a winter camp in the north. Give it a fresh title.

Each six actions bring nightfall. Gather three wood for shelter, then craft a basket to double the food from fruit.

- **Q · Granary**  Trade two wood for five food.
- **E · Bonfire**  Burn one wood for four hearts.
- **Opening goals**  Craft the basket and Save 4 food

[Play Qwen4](../dist/gallery/qwen-survival.html) · [Qwen4 project](../content/tour/survival.json) · [Play compact](../dist/gallery/compact-survival.html) · [Compact project](../content/compact/survival.json) · [Schema](packs/survival.schema.json)

## [Harbor Works](../dist/gallery/builder.html)

> Design a solo 3D city builder campaign. Three stages inspired by a harbour for migrating whales. Give it a fresh title.

Place homes and shops beside roads. A matched pair generates four coins a month. Finish with at least 30 coins and positive income.

- **Q · Festival**  Gain three coins for each pair of homes and shops.
- **E · Grant**  Build the next two structures for free.
- **Opening goals**  Bank 70 coins and Employ 3 households

[Play Qwen4](../dist/gallery/qwen-builder.html) · [Qwen4 project](../content/tour/builder.json) · [Play compact](../dist/gallery/compact-builder.html) · [Compact project](../content/compact/builder.json) · [Schema](packs/builder.schema.json)

## [Copper Valley](../dist/gallery/factory.html)

> Design a solo 2D factory game campaign. Three stages inspired by clockwork bees delivering pollen. Give it a fresh title.

Connect the top-left mine to the bottom-right mill. Run a shift to ship ore. Disconnect a belt to stockpile ore for later.

- **Q · Overdrive**  Double mine output for three cycles.
- **E · Express**  Move up to eight stored crates on the next connected cycle.
- **Opening goals**  Leave no stock and 17 actions or fewer

[Play Qwen4](../dist/gallery/qwen-factory.html) · [Qwen4 project](../content/tour/factory.json) · [Play compact](../dist/gallery/compact-factory.html) · [Compact project](../content/compact/factory.json) · [Schema](packs/factory.schema.json)

## [Honey Acre](../dist/gallery/farm.html)

> Design a solo 2D farming game campaign. Three stages inspired by a rooftop vegetable garden. Give it a fresh title.

Tap empty soil to plant and tap again to water. Water the next day too. Harvest the gold crop on day three.

- **Q · Sunburst**  Ripen all watered crops now.
- **E · Bees**  Plant empty neighbours around growing crops.
- **Opening goals**  Before day 7 and 21 actions or fewer

[Play Qwen4](../dist/gallery/qwen-farm.html) · [Qwen4 project](../content/tour/farm.json) · [Play compact](../dist/gallery/compact-farm.html) · [Compact project](../content/compact/farm.json) · [Schema](packs/farm.schema.json)

## [Cloud Mason](../dist/gallery/sandbox.html)

> Design a solo 3D voxel sandbox campaign. Three stages inspired by skyline architects on floating islands. Give it a fresh title.

Match the number on each tower. Build adds one floor, Remove takes one away. A green tower has the right height.

- **Q · Scaffold**  Raise every unfinished site by one floor.
- **E · Level**  Trim all overbuilt sites to target.
- **Opening goals**  14 actions or fewer and Finish in build mode

[Play Qwen4](../dist/gallery/qwen-sandbox.html) · [Qwen4 project](../content/tour/sandbox.json) · [Play compact](../dist/gallery/compact-sandbox.html) · [Compact project](../content/compact/sandbox.json) · [Schema](packs/sandbox.schema.json)

## [Island Council](../dist/gallery/empire.html)

> Design a solo 2D 4x campaign. Three stages inspired by a council of trading islands. Give it a fresh title.

Research increases your reach. Claim open land near your flags. Research is worth two points and each new tile earns one.

- **Q · Treaty**  Trade four coins for a turn without rival expansion.
- **E · Guild**  Collect two coins per technology.
- **Opening goals**  Win by 2+ and Research 3 upgrades

[Play Qwen4](../dist/gallery/qwen-empire.html) · [Qwen4 project](../content/tour/empire.json) · [Play compact](../dist/gallery/compact-empire.html) · [Compact project](../content/compact/empire.json) · [Schema](packs/empire.schema.json)

## [Beacon Keep](../dist/gallery/defense.html)

> Design a solo 2D tower defense campaign. Three stages inspired by a hilltop bell tower at dusk. Give it a fresh title.

Tap beside the path to build a tower for three coins. Spend two to upgrade its range. Protect the gate through every wave.

- **Q · Frost**  Slow the lane for six seconds.
- **E · Surge**  Triple tower speed for five seconds.
- **Opening goals**  Keep 6 hearts and Bank 5 coins

[Play Qwen4](../dist/gallery/qwen-defense.html) · [Qwen4 project](../content/tour/defense.json) · [Play compact](../dist/gallery/compact-defense.html) · [Compact project](../content/compact/defense.json) · [Schema](packs/defense.schema.json)

## [Frontier Guild](../dist/gallery/rts.html)

> Design a solo 3D real-time strategy campaign. Three stages inspired by a race to settle the copper frontier. Give it a fresh title.

Queue scouts for two supplies. Click a rally point near the rival base. Invest three in a workshop to improve new scouts.

- **Q · Rush**  Complete the active production queue.
- **E · Fortify**  Reinforce all deployed allies by three health.
- **Opening goals**  Build a workshop and Keep 10 base health

[Play Qwen4](../dist/gallery/qwen-rts.html) · [Qwen4 project](../content/tour/rts.json) · [Play compact](../dist/gallery/compact-rts.html) · [Compact project](../content/compact/rts.json) · [Schema](packs/rts.schema.json)

## [Three Crossings](../dist/gallery/moba.html)

> Design a solo 2D MOBA campaign. Three stages inspired by the three crossings at moonrise. Give it a fresh title.

Advance with your wave. Use Space to pulse nearby rivals. Escort your orbs across the lane until the opposing crystal falls.

- **Q · Recall**  Return home and restore four base health.
- **E · Rally**  Reinforce nearby allies and reset your pulse.
- **Opening goals**  Under 90s and Keep 8 base health

[Play Qwen4](../dist/gallery/qwen-moba.html) · [Qwen4 project](../content/tour/moba.json) · [Play compact](../dist/gallery/compact-moba.html) · [Compact project](../content/compact/moba.json) · [Schema](packs/moba.schema.json)

## [Leapwood](../dist/gallery/platform.html)

> Design a solo 2D precision platformer campaign. Three stages inspired by climbing a giant wind chime. Give it a fresh title.

Use arrows and Space or tap a ledge. Collect every star and reach the upper-left gate. The glowing flag marks your checkpoint.

- **Q · Spring**  Launch straight up even while airborne.
- **E · Float**  Slow your fall for five seconds.
- **Opening goals**  Under 28s and Under 15s

[Play Qwen4](../dist/gallery/qwen-platform.html) · [Qwen4 project](../content/tour/platform.json) · [Play compact](../dist/gallery/compact-platform.html) · [Compact project](../content/compact/platform.json) · [Schema](packs/platform.schema.json)

## [Echo Garden](../dist/gallery/explore.html)

> Design a solo 3D metroidvania campaign. Three stages inspired by a moth recovering its wings. Give it a fresh title.

Find the wing charm on the right. Use a second jump in midair to cross the missing ledge and reach the gate on the left.

- **Q · Recall**  Warp back to the checkpoint with your wing.
- **E · Vault**  Launch high enough to skip a ledge.
- **Opening goals**  Under 22s and Under 12s

[Play Qwen4](../dist/gallery/qwen-explore.html) · [Qwen4 project](../content/tour/explore.json) · [Play compact](../dist/gallery/compact-explore.html) · [Compact project](../content/compact/explore.json) · [Schema](packs/explore.schema.json)

## [Lantern Run](../dist/gallery/runner.html)

> Design a solo 2D endless runner campaign. Three stages inspired by a midnight train running late. Give it a fresh title.

Press Space or tap to jump before each crate. Milestones record your splits. Race the translucent ghost of your best clear.

- **Q · Phase**  Pass through crates for five seconds.
- **E · Stride**  Leap forward six metres.
- **Opening goals**  Catch 7 sky tokens and Keep 5 hearts

[Play Qwen4](../dist/gallery/qwen-runner.html) · [Qwen4 project](../content/tour/runner.json) · [Play compact](../dist/gallery/compact-runner.html) · [Compact project](../content/compact/runner.json) · [Schema](packs/runner.schema.json)

## [Wisp Hollow](../dist/gallery/arena.html)

> Design a solo 2D 2D arena campaign. Three stages inspired by a falling star festival. Give it a fresh title.

Gather stars before time runs out. Space repels nearby wisps. Collect several stars in quick succession for a streak bonus.

- **Q · Magnet**  Attract nearby stars for five seconds.
- **E · Nova**  Push every wisp to the far side of the field.
- **Opening goals**  Chain 4 stars and Keep 4 hearts

[Play Qwen4](../dist/gallery/qwen-arena.html) · [Qwen4 project](../content/tour/arena.json) · [Play compact](../dist/gallery/compact-arena.html) · [Compact project](../content/compact/arena.json) · [Schema](packs/arena.schema.json)

## [Twin Locks](../dist/gallery/dungeon.html)

> Design a solo 3D action adventure campaign. Three stages inspired by restoring a sunken temple. Give it a fresh title.

Light every switch by walking over it. The exit turns green when the last seal opens. Bring everyone to the gate.

- **Q · Link**  Activate the nearest unlit ring from a distance.
- **E · Ward**  Ignore wisps for six seconds.
- **Opening goals**  Under 18s and Keep 5 hearts

[Play Qwen4](../dist/gallery/qwen-dungeon.html) · [Qwen4 project](../content/tour/dungeon.json) · [Play compact](../dist/gallery/compact-dungeon.html) · [Compact project](../content/compact/dungeon.json) · [Schema](packs/dungeon.schema.json)

## [Crystal Caverns](../dist/gallery/expedition.html)

> Design a solo 2D cave expedition campaign. Three stages inspired by a crystal cave rescue. Give it a fresh title.

Gather enough crystals together. Space near a fallen teammate revives them. Everyone must reach the green gate.

- **Q · Camp**  Restore four hearts and gain a short shield.
- **E · Tether**  Pull every visible crystal to you.
- **Opening goals**  Under 24s and Keep 5 hearts

[Play Qwen4](../dist/gallery/qwen-expedition.html) · [Qwen4 project](../content/tour/expedition.json) · [Play compact](../dist/gallery/compact-expedition.html) · [Compact project](../content/compact/expedition.json) · [Schema](packs/expedition.schema.json)

## [Amber Run](../dist/gallery/loot.html)

> Design a solo 2D action RPG campaign. Three stages inspired by an amber collector in the dunes. Give it a fresh title.

Every charm raises your level. Choose a permanent boon at level three. Recover enough charms and reach the shrine.

- **Q · Forge**  Unlock your boon choice immediately.
- **E · Alchemist**  Trade two hearts for a five-second sprint.
- **Opening goals**  Choose a boon and Keep 12 hearts

[Play Qwen4](../dist/gallery/qwen-loot.html) · [Qwen4 project](../content/tour/loot.json) · [Play compact](../dist/gallery/compact-loot.html) · [Compact project](../content/compact/loot.json) · [Schema](packs/loot.schema.json)

## [Petal Clash](../dist/gallery/duel.html)

> Design a solo 3D brawler campaign. Three stages inspired by rivals at a spring dance. Give it a fresh title.

Approach the rival and use Space to pulse. Hold Shift to guard briefly. Watch your stamina, then counter when the guard drops.

- **Q · Feint**  Swap places and stun the rival for one second.
- **E · Resolve**  Refill guard and shield for three seconds.
- **Opening goals**  Under 15s and Keep 5 hearts

[Play Qwen4](../dist/gallery/qwen-duel.html) · [Qwen4 project](../content/tour/duel.json) · [Play compact](../dist/gallery/compact-duel.html) · [Compact project](../content/compact/duel.json) · [Schema](packs/duel.schema.json)

## [Quiet Steps](../dist/gallery/stealth.html)

> Design a solo 2D stealth campaign. Three stages inspired by a velvet thief in the snow. Give it a fresh title.

Collect the key and escape at the far right. Hold Shift to sneak. Space makes a sound that draws nearby guards to your last position.

- **Q · Decoy**  Lure the patrol to the opposite corner.
- **E · Cloak**  Walk undetected for five seconds.
- **Opening goals**  Under 12s and Keep 5 hearts

[Play Qwen4](../dist/gallery/qwen-stealth.html) · [Qwen4 project](../content/tour/stealth.json) · [Play compact](../dist/gallery/compact-stealth.html) · [Compact project](../content/compact/stealth.json) · [Schema](packs/stealth.schema.json)

## [Aurora Drift](../dist/gallery/scroll.html)

> Design a solo 2D scrolling arcade campaign. Three stages inspired by sailing through drifting lanterns. Give it a fresh title.

Collect energy and dodge falling debris. Space clears a small area. Keep moving as new hazards arrive.

- **Q · Reverse**  Send all drifters back to the top.
- **E · Tractor**  Pull in nearby stars for six seconds.
- **Opening goals**  Chain 4 stars and Keep 4 hearts

[Play Qwen4](../dist/gallery/qwen-scroll.html) · [Qwen4 project](../content/tour/scroll.json) · [Play compact](../dist/gallery/compact-scroll.html) · [Compact project](../content/compact/scroll.json) · [Schema](packs/scroll.schema.json)

## [Prism Relay](../dist/gallery/capture.html)

> Design a solo 3D capture points campaign. Three stages inspired by a relay through the salt flats. Give it a fresh title.

Walk through every marked ring once. A secured point turns green. Use Space to push away wisps.

- **Q · Blink**  Warp to the nearest open point.
- **E · Haste**  Sprint between points for six seconds.
- **Opening goals**  Under 14s and Keep 5 hearts

[Play Qwen4](../dist/gallery/qwen-capture.html) · [Qwen4 project](../content/tour/capture.json) · [Play compact](../dist/gallery/compact-capture.html) · [Compact project](../content/compact/capture.json) · [Schema](packs/capture.schema.json)

## [Sunset Circuit](../dist/gallery/race.html)

> Design a solo 2D car racing campaign. Three stages inspired by a sunset canyon grand prix. Give it a fresh title.

Pass numbered gates in order. Tap a gate for steering assist or accelerate with Up and steer with Left and Right. Shift brakes.

- **Q · Slingshot**  Boost for two seconds.
- **E · Apex**  Aim at the next gate and brake into the turn.
- **Opening goals**  Under 20s and Under 14s

[Play Qwen4](../dist/gallery/qwen-race.html) · [Qwen4 project](../content/tour/race.json) · [Play compact](../dist/gallery/compact-race.html) · [Compact project](../content/compact/race.json) · [Schema](packs/race.schema.json)

## [Sky Post](../dist/gallery/flight.html)

> Design a solo 2D flight simulator campaign. Three stages inspired by an alpine postal service. Give it a fresh title.

Follow the numbered gates. The second number is altitude. Space cycles heights 0, 1 and 2. Tap a gate to steer toward it.

- **Q · Trim**  Match the altitude of the next ring.
- **E · Autopilot**  Steer to the next ring at its altitude.
- **Opening goals**  Under 24s and Under 12s

[Play Qwen4](../dist/gallery/qwen-flight.html) · [Qwen4 project](../content/tour/flight.json) · [Play compact](../dist/gallery/compact-flight.html) · [Compact project](../content/compact/flight.json) · [Schema](packs/flight.schema.json)

## [Tidal Cup](../dist/gallery/sport.html)

> Design a solo 3D soccer campaign. Three stages inspired by a seaside cup final. Give it a fresh title.

Move the ball into the right goal. Use Space near the ball for a stronger pass. A tie at full time starts sudden death.

- **Q · Interception**  Move to the ball and stop it.
- **E · Breakaway**  Dash forward with a fresh kick.
- **Opening goals**  Clean sheet and Under 36s

[Play Qwen4](../dist/gallery/qwen-sport.html) · [Qwen4 project](../content/tour/sport.json) · [Play compact](../dist/gallery/compact-sport.html) · [Compact project](../content/compact/sport.json) · [Schema](packs/sport.schema.json)

## [Last Light](../dist/gallery/royale.html)

> Design a solo 2D battle royale campaign. Three stages inspired by the last island above the tide. Give it a fresh title.

Stay inside the contracting ring. Pulse at close range. The last surviving runner wins.

- **Q · Refuge**  Blink to the centre and shield briefly.
- **E · Ring out**  Push nearby rivals outside the safe circle.
- **Opening goals**  Keep 4 hearts and Clear 3 rivals by pulse

[Play Qwen4](../dist/gallery/qwen-royale.html) · [Qwen4 project](../content/tour/royale.json) · [Play compact](../dist/gallery/compact-royale.html) · [Compact project](../content/compact/royale.json) · [Schema](packs/royale.schema.json)

## [Port Meridian](../dist/gallery/world.html)

> Design a solo 2D shared world campaign. Three stages inspired by a cartographer mapping the tides. Give it a fresh title.

Pick up relics, choose a compass heading to sail between islands and bring the collection to the gate. Later stages require visits to more islands.

- **Q · Survey**  Chart a neighbouring region with fresh relics.
- **E · Caravan**  Draw every local relic to your position.
- **Opening goals**  Chart 4 islands and Gather 3 extra relics

[Play Qwen4](../dist/gallery/qwen-world.html) · [Qwen4 project](../content/tour/world.json) · [Play compact](../dist/gallery/compact-world.html) · [Compact project](../content/compact/world.json) · [Schema](packs/world.schema.json)
