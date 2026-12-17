"""Additional language variation for cloud training, keeping all holdouts fixed."""

from copy import deepcopy

from courses import COURSES

SYNONYMS = {
    "round": "spherical",
    "wide": "broad",
    "tall": "elongated",
    "tiny": "pocket sized",
    "flat crown": "smooth top",
    "short tufts": "little ears",
    "pointed ears": "sharp tufts",
    "high horns": "towering crest",
    "teal": "sea green",
    "red": "vermilion",
    "blue": "deep blue",
    "gold": "amber",
    "slow": "unhurried",
    "quick": "rapid",
    "steady": "measured",
    "brisk": "lively",
    "flutter": "double flap",
    "stretch": "open the wings wide",
    "swoop": "sweep down",
    "twitch": "a small flick",
    "scan": "look both ways",
    "look left": "turn left",
    "look right": "turn right",
    "face forward": "eyes ahead",
    "brick": "masonry",
    "pine": "evergreens",
    "ruin": "ancient columns",
    "stone": "boulders",
    "close": "short range",
    "nearby": "moderate reach",
    "watchful": "alert within four tiles",
    "far sighted": "long reach",
    "stand still": "hold position",
    "pace sideways": "patrol horizontally",
    "pace vertically": "patrol up and down",
    "circle": "move in a square",
    "pursue": "follow me",
    "hesitate": "pause then follow",
    "shy": "back away",
    "feint": "advance and retreat",
    "wall collision": "walk into a wall",
    "invalid click": "out of range input",
    "jump rejection": "reject a skipped tile",
    "full input audit": "all input checks",
    "direct clear": "get the key and leave",
    "snack first": "pick up fruit first",
    "return home": "revisit spawn",
    "locked door first": "try the exit without the key",
    "replay": "verify playback",
    "tamper test": "reject a bad checksum",
    "repeat run": "play twice",
    "all replay checks": "check every replay invariant",
}
for direction in ["north", "south"]:
    for name, alias in [
        ("columns", "uprights"),
        ("staircase", "steps"),
        ("bar", "horizontal beam"),
        ("pillars", "isolated posts"),
    ]:
        SYNONYMS[direction + " " + name] = alias + " in the " + direction
for i, k in enumerate(["two", "three", "four", "five"]):
    SYNONYMS[k + " feathers"] = str(i + 2) + " plumes"


def expanded(task, rows):
    more = []
    seen = set()
    for r in rows:
        if r["split"] != "train":
            continue
        parts = [
            next(cue for cue, v in vals.items() if r["target"][k] == v)
            for k, vals in COURSES[task][1]
        ]
        if tuple(parts) in seen:
            continue
        seen.add(tuple(parts))
        alt = [SYNONYMS[k] for k in parts]
        for cues in [alt, parts[::-1], alt[1:] + alt[:1], parts[::2] + alt[1::2]]:
            more.append(
                dict(
                    text="I would like " + ", ".join(cues) + ".",
                    target=deepcopy(r["target"]),
                    split="train",
                )
            )
    return rows + more
