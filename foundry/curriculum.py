"""Generate the Waystone supervised curriculum. Split by phrase before adding context."""

import json
from pathlib import Path

ROOT = Path(__file__).parent
catalog = json.loads((ROOT / "catalog.json").read_text())
out = ROOT / "data"
out.mkdir(exist_ok=True)


def task(
    name,
    instruction,
    source,
    frames=(
        "{}",
        "Make a game with {}.",
        "I want {} please.",
        "Design a new adventure, {}.",
        "For my next game use {}",
    ),
):
    options = {}
    rows = []
    for line in source.strip().splitlines():
        key, desc, train, val, test = line.split("|")
        options[key] = desc
        for split, phrases in [("train", train), ("val", val), ("test", test)]:
            for phrase in phrases.split(";"):
                assert phrase.strip()
                for frame in frames if split == "train" else ["{}"]:
                    rows.append(dict(text=frame.format(phrase), label=key, split=split))
    assert len({r["text"].casefold() for r in rows}) == len(rows), name
    (out / (name + ".json")).write_text(
        json.dumps(
            dict(instruction=instruction, options=options, rows=rows),
            ensure_ascii=False,
            indent=1,
        )
        + "\n"
    )
    print(name, len(rows))


task(
    "animator",
    "Pick the requested main character action.",
    """
Idle|idle|idle;wait;stand still;resting;breathe quietly;do nothing|pausing at a gate;staying put|Let her catch her breath.;He just stands there on the dock.;Loop a little breathing while stationary.
Walk|walk|walk;strolling;ambles;hike on foot;take slow steps;walking|march along the path;go for a stroll|Have my bear saunter across the garden.;One foot after the other at a leisurely pace.;She wanders down the trail.
Run|run|run;sprint;dash;running;race ahead;bolt away|make a fast getaway;jog uphill|My courier should hurry to the finish.;He takes off at top speed.;Gallop around the lake.
Jump|jump|jump;hop;leap;jumping;bounce up;vault|spring into the air;skip over a gap|Send my rabbit soaring over a puddle.;Clear that fence in one bound.;Lift off and land again.
React|startle|react;flinch;startled;look shocked;surprise;recoil|gasp in surprise;respond to a bump|The little fox jerks back in fright.;Give the bear a sudden double take.;She gets a scare when the door opens.
Wave|wave hand|wave;greet;wave goodbye;waving;raise a paw in greeting;say hello|greet the visitors;bid farewell|My runner signals hello to her friends.;He lifts a hand to welcome us.;Have the hare wave at the audience.
Bow|bow|bow;curtsy;take a bow;bend forward;bowing;show respect|dip the head in thanks;a formal salute with a bow|He bends at the waist after the show.;Thank the crowd with a deep nod.;My fox should bow before the queen.
""",
    (
        "{}",
        "Animate the fox to {}.",
        "I want a character to {}",
        "In the game have a panda {}.",
        "Make the hare {} now.",
    ),
)

task(
    "performance",
    "Select the emotional style of the movement. Default to neutral.",
    """
neutral|ordinary|normal;regular;plain;neutral;standard;default;balanced|just everyday motion;usual animation|Nothing special for the movement.;Use the stock animation.;A fox crosses the bridge.
tired|heavy tired|sleepy;tired;exhausted;sluggish;heavy;weary;slow and sagging|low energy;dragging their feet|The panda can barely stay awake.;Each step is a struggle.;Move as if carrying a huge sack.
joyful|bouncy happy|happy;joyful;cheerful;bouncy;excited;playful;full of energy|delighted;elated|Give her a spring in her step.;He just won the festival prize!;The jubilant bunny skips down the path.
nervous|nervous|nervous;twitchy;timid;afraid;worried;anxious;scared|shaky;fearful|My fox is on edge.;He glances around in panic.;A jittery little greeting.
majestic|regal proud|regal;majestic;royal;noble;proud;dignified;confident|stately;heroic|She walks like a queen.;A grand entrance for the king.;Have him hold his head high.
gentle|gentle soft|gentle;calm;graceful;soft;relaxed;peaceful;delicate|soothing;serene|Move with the lightness of a feather.;Let the motion feel tender.;Her steps are quiet and smooth.
""",
    (
        "{}",
        "Make it {}.",
        "A {} fox jumps.",
        "I want a {} walk cycle.",
        "Animate a {} wave.",
    ),
)

task(
    "art",
    "Choose a visual palette for this game.",
    """
alpine|ice and snow|alpine;snow;icy mountain;frost;winter;glacier;white peaks|snowy cliffs;ice cave|Use chilly blue peaks.;A ski lodge in a blizzard.;Frosted summits at dawn.
orchard|green and gold|orchard;green forest;harvest;apple grove;lush garden;meadow;autumn|gold fields;green trees|The woods are turning yellow.;Pear trees in a sunny field.;Give it leafy shades of green.
lagoon|tropical blues|lagoon;beach;turquoise sea;ocean;tropical island;coral;underwater|blue coast;seaside|Set it on a sandy shore.;A dolphin in azure waters.;Palm trees on a reef.
ember|fire and lava|ember;lava;volcano;fiery;flames;red hot;fire|molten rock;red sparks|Orange light from a furnace.;A blazing inferno.;The mountain erupts with glowing magma.
""",
)

task(
    "balancer",
    "Choose challenge level. Use standard unless a difficulty is specified.",
    """
easy|easy|easy;beginner;gentle challenge;for kids;forgiving;simple;relaxing|very casual;little difficulty|Let my youngest win.;Keep it accessible to newcomers.;No stress at all please.
standard|normal|standard;normal difficulty;balanced;medium;fair;regular;default|moderate challenge;everyday|Somewhere in the middle.;Use the usual rules.;Let me race a car.
hard|hard|hard;challenging;tough;expert;extreme;punishing;difficult|very tricky;veteran|Give experienced players a real test.;I want to struggle to win.;Make it brutal.
""",
)


task(
    "architect",
    "Choose grid terrain cover.",
    """
open|open ground|open field;no obstacles;empty map;flat space;unobstructed;bare land|open terrain;wide clearing|Leave lots of room to move.;A featureless plain.;No cover anywhere.
pines|few trees|sparse pines;scattered trees;small grove;few trees;light woodland;thin forest|isolated trees;little copse|A handful of firs.;Space trees far apart.;Just two or three oaks.
forest|dense forest|thick woods;dense forest;many trees;overgrown;lush jungle;lots of pines|packed woodland;tree canopy|Fill every corner with trees.;An impenetrable rainforest.;Crowd the map with evergreens.
ruins|ancient ruins|ruins;old towers;crumbling walls;ancient temple;broken castle;ruined city|fallen columns;ancient stones|Cover from collapsed buildings.;A medieval fortress in pieces.;Lost remnants of a palace.
rocky|boulders|rocky;boulders;cliffs;rocks;large stones;stony terrain|granite formations;rock piles|Huge slabs of granite.;Big rocks cover the board.;Rugged stone outcrops.
""",
)
task(
    "sculptor",
    "Select an existing character mesh for the hero.",
    """
fox|fox|fox;vixen;red fox;fox cub;orange canine;bushy tailed fox|arctic fox;foxy hero|A little red kit with a fluffy tail.;Play as a clever fox.;A white snow fox.
hare|rabbit|hare;rabbit;bunny;long ears;cottontail;jackrabbit|snowshoe hare;bunny rabbit|An Easter bunny.;Give the runner long floppy ears.;A carrot loving rabbit.
panda|panda bear|panda;panda bear;bamboo bear;giant panda;black and white bear;bear|panda cub;black bear|A round bear eating bamboo.;A tiny baby panda.;A bear with black eye patches.
bramble|deer|stag;deer;antlers;bramble;reindeer;elk|fawn;antlered hero|A majestic buck.;A woodland deer.;A little moose with huge antlers.
""",
)
task(
    "renderer",
    "Select dimensional rendering mode.",
    """
2d|flat 2D|2d;flat;pixel art;sprites;two dimensional;flat board;hand drawn;2-d|sprite art;2d view|Like a drawing on paper.;Use flat illustrations.;A retro pixel game.
3d|spatial 3D|3d;3-d;three dimensional;low poly;3D models;polygonal;volumetric;spatial|3d graphics;low polygon|Show depth with solid models.;A world of sculpted miniatures.;Render in three dimensions.
""",
)
task(
    "pace",
    "Select the scope of a solo game.",
    """
short|single round|single level;one stage;quick round;short;one off;fast session;tiny|snack sized;single challenge|A minute on my break.;I only have time for one round.;One little scene please.
medium|three stages|three stages;3 levels;trilogy;medium length;small campaign;three chapters;standard campaign|three acts;mini campaign|Beginning middle and end.;A trio of challenges.;Give me a few levels.
long|six stages|six stages;6 levels;long campaign;epic;many chapters;marathon;lengthy|big saga;extended play|Enough for a whole evening.;A half dozen challenges.;Plenty of stages to master.
""",
)
task(
    "session",
    "Choose how players connect to play.",
    """
solo|solo|solo;one player;single player;on my own;alone;just me;by myself|one person;only me|I play without anyone else.;An adventure for one.;Singleplayer offline.
local|shared device|couch;pass the phone;local multiplayer;hotseat;shared screen;one keyboard;same device|split keyboard;pass and play|We take turns with the tablet.;Two of us on one laptop.;I sit beside my brother and share the controls.
room|online room|online;remote;network multiplayer;private room;join code;over the internet;separate devices|across the internet;invite link|My friend is in another country.;Play over wifi from two phones.;Connect our computers.
""",
)
task(
    "narrator",
    "Select a story guide and keepsake motif.",
    """
tide|sailor and compass|sailor;ocean;ship;nautical;pirates;sea voyage;compass|lost at sea;boat|A captain looking for land.;Wind fills the sails.;Find the way home across the waves.
time|clockmaker and watch|clockmaker;time travel;clock;watch;rewind;lost time;hours|time loop;time machine|Stuck repeating yesterday.;Everything freezes at midnight.;Fix the past before the next tick.
court|queen and crown|royal;palace;king;queen;crown;castle;monarch|prince;royalty|A battle for the throne.;The missing princess.;Find the heir to a kingdom.
music|musician and flute|music;flute;song;musician;melody;orchestra;concert|singing;band|Find a forgotten tune.;The silent violin.;A bard on tour.
post|postmaster and letter|letter;mail;post office;postmaster;envelope;postcard;delivery|parcel;mailbox|A message without an address.;The courier lost a package.;Mystery of the missing stamp.
""",
)
task(
    "mechanic",
    "Select how solo powers are assigned.",
    """
first|first talent|first talent;first power;ability one;power A;first ability;first option;skill 1|talent one;pick first|Give me the top skill.;I want the former ability.;Lock in option number one.
second|second talent|second talent;second power;ability two;power B;second ability;second option;skill 2|talent two;pick second|Select the latter skill.;Give me option number two.;Equip the second move.
draft|player chooses|draft;choose at start;let me pick;choose a talent;player choice;pick a power;both available|offer a choice;select a skill|Don't decide my power for me.;Let players choose their perk.;Show both abilities before play.
rotate|rotate powers|alternate talents;rotate powers;cycle through skills;different power each level;vary abilities;mix up perks;switch skills|alternate skills;changing powers|Swap the move after each chapter.;Mix up the available talents.;I want variety across stages.
""",
)


task(
    "playtester",
    "Route a playtest failure to the first diagnostic step.",
    """
schema|validate game file|schema error;missing settings;invalid game;field out of range;unexpected key;validation failed;illegal seed|invalid pack;unknown property|The level count exceeds the allowed maximum.;Required title is absent.;Avatar is incompatible with view.
solver|check reachability|solver timeout;cannot win;unreachable goal;trapped player;no winning route;impossible map;blocked path|no exit path;insufficient turns|Cannot reach the last gem before time runs out.;The door sits behind a wall.;Nobody has been able to finish stage five.
replay|check deterministic replay|checksum mismatch;replay differs;non deterministic;desync;replay divergence;different final state;same input different result|replay mismatch;seed drift|Playback picked another winner.;Running identical commands twice gives different scores.;Restored simulation disagrees with the recording.
render|inspect graphics and assets|blank screen;missing mesh;black canvas;texture error;shader failed;low frame rate;WebGL crash|model invisible;missing textures|Everything runs at five frames a second.;The GLB failed to load.;I hear sounds but see nothing.
input|inspect controls|stuck key;no input;button inactive;touch failed;controller disconnected;unresponsive controls;keyboard lag|cannot click;tap ignored|My character keeps moving after I let go.;Nothing happens when I press space.;The joystick doesn't respond.
""",
    (
        "{}",
        "Bug report — {}",
        "QA observed {}.",
        "During play I saw {}.",
        "Issue in level two, {}",
    ),
)
# The game rule descriptions and aliases supply training examples. Fresh requests
# below supply one validation and two test prompts per genre.
genres = """
match3|align jewels|Swap fruit into rows of three.;Make combos by trading adjacent candies.
lines|place stones in a row|Win by connecting four pieces.;Try to complete a diagonal before your opponent.
cards|win the trick|The highest numbered card takes the pot.;Trump your opponent with a royal suit.
quiz|answer questions|Test my history knowledge.;Pick the correct fact from four possibilities.
push|slide crates|Shove boxes onto warehouse targets.;Move cargo onto the marked docks.
party|secret ballots|A group votes after hearing clues.;Guess a direction in secret with friends.
story|many endings|The choices I make change the narrative.;Give me a book with branching paths.
escape|locked chamber|Search cabinets for clues and open the door.;Get me out of a locked observatory.
rhythm|follow the music|Press keys in time to a song.;Hit the notes as they fall.
tactics|turn based squad|Move units on squares one turn at a time.;Hold a beacon with a squad for several turns.
rpg|befriend monsters|Raise a team of magical pets.;Train spirits to beat the gatekeeper.
rogue|random caves|The monsters move only after I take a step.;A different dungeon and key on every run.
survival|make a shelter|Collect logs and berries before nightfall.;Stay fed and build a hut.
builder|manage a town|Make roads and homes on a budget.;Keep a small city's finances afloat.
factory|route materials|Automate the movement of ore to a mill.;Meet quotas using belts and machinery.
farm|grow vegetables|Water seedlings until harvest.;Tend a field of pumpkins every day.
sandbox|stack blocks|Match a tower blueprint with cubes.;Let me place and remove coloured bricks.
empire|expand borders|Research technology while conquering territory.;Grow my nation across a continent.
defense|guard the path|Hold off successive groups at my gate.;Protect a route with sentry towers.
rts|real time economy|Build up resources and rush a rival base.;Command scouts without waiting for turns.
moba|lane control|Lead a minion wave to a crystal.;March down a lane with allied units.
platform|jump up ledges|Hop from rock to rock to the summit.;Collect stars on floating platforms.
explore|unlock double jump|Get new abilities to revisit earlier areas.;Find wings and return to an unreachable ledge.
runner|automatic sprint|Leap over obstacles on an endless track.;Compete against a recording of my run.
arena|dodge and collect|Stay clear of floating orbs while grabbing stars.;Chase a high score in a single arena.
dungeon|step on switches|Press floor plates to unlock a gate.;Light two rings in a dungeon.
expedition|revive fellow explorers|Bring friends out of a cavern with crystals.;Help downed teammates as we flee underground.
loot|level up with charms|Pick up rare items and get stronger.;Unlock boons while collecting treasure.
duel|one on one|Face a single opponent in the ring.;Time your guard against a sparring partner.
stealth|avoid guards|Sneak past patrols without being spotted.;Stay out of the guards' sight.
scroll|vertical arcade|Evade descending debris on a moving screen.;Pilot through falling objects and gather energy.
capture|secure zones|Take control of three marked positions.;Claim objectives in a first person view.
race|complete laps|Drive through checkpoints around a circuit.;Steer a fast car around bends.
flight|pilot a plane|Fly a craft through hoops in the sky.;Adjust altitude and dock a shuttle.
sport|score goals|Kick a ball into a net.;Get the puck across their goal line.
royale|last survivor|Stay alive as the safe circle gets smaller.;Be the last one in a closing ring.
world|shared zones|Gather relics in a persistent online universe.;Meet other people across connected regions.
"""
genre_rows = []
for line in genres.strip().splitlines():
    key, val, test = line.split("|")
    c = catalog[key]
    seeds = list(
        dict.fromkeys(
            [key, *c["aliases"], c["description"].replace(";", ","), c["name"]]
        )
    )
    genre_rows.append("|".join([key, c["aliases"][0], ";".join(seeds), val, test]))
assert len(genre_rows) == len(catalog)
task(
    "director",
    "Choose the Waystone game genre.",
    "\n".join(genre_rows),
    ("{}", "I want a {} game.", "Make a solo game about {}."),
)


# One binary adapter per game. Each side has three additional training cues,
# one independent validation cue and three unseen effect requests.
powers = """
match3|clear one color;matching colour;all red gems|one hue|Get rid of every blue tile.;Clear gems of the same shade.;Remove a color across the board.
match3|cross shape;row and column;sweep lines|clear a row|Wipe the vertical and horizontal lines.;Make a plus shaped blast.;Clear two intersecting lines.
lines|extra turn;play again;place twice|another go|Let me move twice in a row.;Give me two placements.;Skip their turn.
lines|remove rival stone;undo opponent;lift stone|erase a piece|Delete their last move.;Make an enemy token disappear.;Take away their newest piece.
cards|change trump;choose crown;change suit|make my suit trump|Let my next play decide the winning suit.;Move the crown to my cards.;Change which suit beats the others.
cards|peek;reveal their card;see ahead|spy on opponent|Show me what they will play.;Look at the other hand.;Know their next card.
quiz|remove answers;eliminate options;fifty fifty|reduce choices|Hide two incorrect responses.;Only leave a pair of options.;Cut the selection in half.
quiz|try again;redo;retry mistake|extra attempt|Let me guess twice.;A wrong answer should give me another shot.;Forgive one bad pick.
push|pull crate;drag box;reverse push|tug a box|Bring the cargo towards me.;Pull a block away from the wall.;Move a crate backwards.
push|teleport home;return to start;reset position|warp to bottom left|Send me back to the beginning.;Reset just my character.;Take me to the starting square.
party|vertical hint;axis clue;north or south|is it vertical|Tell me which axis to use.;Does it point up or down?;Help me tell vertical from horizontal.
party|opposite direction;inverse clue;mirror hint|reverse compass|Show what faces the other way.;Reveal the direction across from the answer.;Give me a backwards hint.
story|undo;go back;reverse choice|last decision|Change what I just chose.;Revisit the previous scene.;Take one step backwards.
story|look ahead;preview;future|see outcomes|Predict what happens next.;Show me where both paths lead.;Let me read a little further before choosing.
escape|find clue;locate item;coordinates|missing object|Tell me where to look.;Point to an undiscovered artifact.;Reveal the location of the last clue.
escape|solve lock;fill symbol;decode combination|code help|Complete part of the sequence.;Give me the next digit.;Help open the lock after collecting everything.
rhythm|wider timing;forgive late taps;easy beats|timing tolerance|Let early taps count.;Make it easier to hit notes.;Give me more time around each beat.
rhythm|double score;more points;score bonus|multiply points|Get twice the reward.;Boost my score for a few notes.;Make every hit worth extra.
tactics|move farther;more range;extra step|movement boost|Walk an additional square.;Increase my scout's reach.;Get across the map faster.
tactics|heal scout;restore health;recover unit|heal teammate|Repair a wounded unit.;Restore two hearts.;Keep my selected ally alive.
rpg|train team;all spirits;level together|group training|Improve every companion.;Teach the whole party at once.;Strengthen all my pets.
rpg|food for hearts;eat;heal|recover with snacks|Spend rations to recover.;Convert leftovers into health.;Use fruit for healing.
rogue|freeze;pause creatures;stop movement|hold enemies still|Make them unable to move.;Stall nearby monsters for a while.;Paralyze the creatures.
rogue|clear area;remove creatures;banish|empty nearby tiles|Make the monsters disappear.;Get rid of everything close to me.;Clear threats within two spaces.
survival|food;supplies;wood for rations|fight hunger|Get more to eat.;Turn logs into meals.;Stock the pantry.
survival|hearts;heal;burn wood|restore health|Light a fire to recover.;Trade timber for extra life.;Mend my injuries.
builder|income;gain coins;money for houses|earn cash|Pay me for pairs of buildings.;Raise funds with shops.;Get more currency.
builder|free building;waive cost;free construction|cost nothing|Place two structures without paying.;Skip construction costs.;Give me a pair of free houses.
factory|increase output;double production;faster mine|more ore|Produce twice as much material.;Boost the mine for three cycles.;Extract resources faster.
factory|ship stock;move crates;clear backlog|deliver boxes|Transport a batch of stored goods.;Empty the warehouse.;Push more containers down the belt.
farm|ripen;instant harvest;finish growing|mature plants|Make watered fields ready right away.;Speed up my crops.;Let me harvest now.
farm|plant nearby;spread seeds;fill empty plots|more seedlings|Grow plants next to existing ones.;Sow adjacent ground.;Expand my garden automatically.
sandbox|add floor;raise sites;build up|increase height|Make unfinished towers taller.;Add one layer to short stacks.;Build all incomplete sites at once.
sandbox|trim excess;cut down;lower towers|remove extras|Fix blocks that are too tall.;Shorten the oversized stacks.;Shave off the extra floors.
empire|stop expansion;peace;prevent growth|pause rivals|Keep my neighbour from taking land.;Pay to halt their advance.;Stop rival borders growing.
empire|earn coins;research bonus;technology income|funds from tech|Reward inventions with cash.;Give me gold for discoveries.;Make research pay.
defense|slow lane;freeze;slow enemies|sluggish wave|Reduce how fast they approach.;Delay the incoming crowd.;Make everyone on the path move slowly.
defense|speed up towers;triple rate;fast sentries|tower boost|Let my guards act more often.;Make the towers much faster.;Triple the pace of my defenders.
rts|finish queue;instant training;complete production|rush build|Skip the wait for reinforcements.;Make queued units ready now.;Finish what the base is producing.
rts|heal allies;boost health;reinforce units|strengthen troops|Give every scout extra hearts.;Help all units survive longer.;Increase health of deployed friends.
moba|return home;heal base;teleport back|repair base|Get back to spawn.;Restore my team's headquarters.;Warp home immediately.
moba|nearby allies;reset pulse;strengthen team|local reinforcements|Support the friends next to me.;Recharge my ability.;Buff the group around me.
platform|jump higher;spring up;midair launch|boost upwards|Give me another jump in the air.;Shoot straight up above the platform.;Help me gain height.
platform|slow fall;glide;float down|gentle descent|Make gravity weaker on the way down.;Let me drift like a feather.;Keep me from dropping so quickly.
explore|return checkpoint;warp back;recall wing|go back to save point|Take the charm to the last checkpoint.;Teleport me backwards.;Return to where I saved.
explore|high jump;skip ledge;vault upwards|launch into air|Let me jump over a platform.;Boost me up to the next floor.;Get above that high shelf.
runner|ghost through crates;ignore boxes;phase through|pass barriers|Run right through obstacles.;Make crates intangible.;Let boxes pass through me.
runner|leap forward;dash ahead;extra distance|surge ahead|Move me six metres instantly.;Take a giant step.;Let me cover ground quickly.
arena|pull stars;magnet;attract collectibles|draw pickups|Bring nearby stars to me.;Collect stars from a distance.;Make rewards fly towards me.
arena|repel wisps;push away;clear area|scatter enemies|Move the wisps across the map.;Send danger far away.;Drive everyone back.
dungeon|activate ring;remote switch;trigger plate|light a ring|Turn on the closest pad.;Press a button from far away.;Light up a switch without touching it.
dungeon|ignore wisps;protection;invincible|safe passage|Walk through hazards unharmed.;Stop spirits hurting me.;Shield me for a moment.
expedition|heal;shield;hearts|recover life|Protect me while I recover.;Restore lost health.;Give me temporary protection.
expedition|pull crystals;magnet;grab treasure|attract gems|Bring the visible crystals to me.;Collect gems from across the cave.;Draw in loot.
loot|immediate boon;unlock upgrade;choose perk|early reward|Give me my power choice now.;Skip the wait for an upgrade.;Pick a bonus immediately.
loot|sprint;run fast;speed for hearts|trade life for speed|Let me move quicker.;Spend health on a burst of speed.;Race ahead for five seconds.
duel|swap places;stun;switch positions|trade spots|Put me where the rival stands.;Daze my opponent.;Change places with the other player.
duel|refill guard;shield;protect|recover defence|Block incoming moves.;Give me protection for three seconds.;Restore my guard meter.
stealth|distract guards;lure away;send patrol away|divert sentries|Draw attention to another corner.;Make guards look elsewhere.;Get the patrol out of my path.
stealth|hide;invisible;undetected|sneak past|Let me walk unseen.;Make me disappear for a moment.;Stop them spotting me.
scroll|reset drifters;push back;return to top|reverse debris|Send all the objects upwards.;Move hazards back where they started.;Clear the falling obstacles.
scroll|attract stars;collect stars;magnet|pull rewards|Bring the pickups closer.;Gather stars from a distance.;Draw nearby collectibles towards me.
capture|warp;teleport;nearest point|instant travel|Jump straight to an open marker.;Move instantly to the closest objective.;Skip the journey to a point.
capture|run faster;sprint;speed|dash between zones|Increase my running pace.;Give me six seconds of fast movement.;Let me race across the map.
race|speed boost;accelerate;go faster|extra speed|Give me a burst of acceleration.;I need straight line speed.;Outpace the other cars.
race|steering assist;brake;cornering|help turning|Line me up with the next gate.;Slow down before bends.;Keep me on track in curves.
flight|adjust height;altitude only;match height|vertical assist|Let me steer but set the altitude.;Get me level with the hoop.;Automatically climb or descend.
flight|auto steering;pilot for me;fly automatically|take the controls|Guide my vehicle through the ring.;Do both steering and height for me.;Aim the craft without my input.
sport|stop ball;intercept;block|chase ball|Get to the ball and halt it.;Prevent the ball from rolling.;Take possession defensively.
sport|dash forward;kick;advance|offensive rush|Let me kick again right away.;Sprint towards the goal.;Give me a running kick.
royale|safe center;warp inside;shield|move to middle|Bring me back into the safe zone.;Protect me at the centre.;Teleport away from the edge.
royale|push rivals;knock out;repel|force others out|Move the competition beyond the boundary.;Shove players outside the circle.;Send my rivals over the edge.
world|chart map;new region;explore|discover area|Reveal the neighbouring zone.;Find somewhere else to search.;Show another region on the map.
world|pull relics;gather objects;magnet|collect locally|Bring nearby artifacts to me.;Attract all treasures in this zone.;Grab every local relic.
"""
for key, c in catalog.items():
    rows = []
    lines = [
        line.split("|")
        for line in powers.strip().splitlines()
        if line.startswith(key + "|")
    ]
    assert len(lines) == 2
    for pos, (_, train, val, test), (name, desc) in zip(
        ("first", "second"), lines, c["moves"]
    ):
        seeds = list(dict.fromkeys([name.lower(), desc.lower(), *train.split(";")]))
        rows.append("|".join([pos, name + " — " + desc, ";".join(seeds), val, test]))
    task(
        "power_" + key,
        "Choose which ability best matches this request.",
        "\n".join(rows),
        (
            "{}",
            "I want {}.",
            "Give me the power to {}",
            "For my " + key + " game use {}.",
            "My favourite ability is {}",
            "I need {} please.",
            "Pick a perk for {}.",
        ),
    )
