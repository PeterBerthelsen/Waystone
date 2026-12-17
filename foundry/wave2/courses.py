"""Independent factor combinations are split before paraphrasing."""

from itertools import product

# Each factor has four paired language cues and output fragments.
COURSES = {
    "model": (
        "Design a clockwork owl for Blender. Emit JSON with body radii in cm, crest height in cm, wing feather count, and enamel color.",
        [
            (
                "body",
                {
                    "round": [37, 30, 38],
                    "tall": [30, 26, 46],
                    "wide": [42, 28, 33],
                    "tiny": [28, 23, 30],
                },
            ),
            (
                "crest",
                {
                    "flat crown": 0,
                    "short tufts": 10,
                    "pointed ears": 18,
                    "high horns": 26,
                },
            ),
            (
                "feathers",
                {
                    "two feathers": 2,
                    "three feathers": 3,
                    "four feathers": 4,
                    "five feathers": 5,
                },
            ),
            (
                "paint",
                {"teal": "jade", "red": "coral", "blue": "indigo", "gold": "honey"},
            ),
        ],
    ),
    "rig": (
        "Animate the owl armature. Emit JSON with loop frames at 24 fps, five wing spread angles and five head yaw angles in degrees.",
        [
            ("frames", {"quick": 16, "brisk": 24, "steady": 36, "slow": 48}),
            (
                "wing",
                {
                    "flutter": [0, 28, 0, 28, 0],
                    "stretch": [0, 35, 65, 35, 0],
                    "swoop": [0, 62, 30, 12, 0],
                    "twitch": [0, 18, 4, 0, 0],
                },
            ),
            (
                "head",
                {
                    "look left": [0, 14, 34, 18, 0],
                    "look right": [0, -14, -34, -18, 0],
                    "scan": [0, 32, 0, -32, 0],
                    "face forward": [0, 0, 0, 0, 0],
                },
            ),
        ],
    ),
    "level": (
        "Lay out an 8 by 8 Waystone vault in row-major order from 0. Emit JSON with north and south wall cell lists and terrain value.",
        [
            (
                "north",
                {
                    "north columns": [10, 18, 26, 13, 21, 29],
                    "north staircase": [9, 10, 19, 20, 29, 30],
                    "north bar": [17, 18, 19, 20, 21, 22],
                    "north pillars": [9, 13, 26, 30],
                },
            ),
            (
                "south",
                {
                    "south columns": [34, 42, 50, 37, 45, 53],
                    "south staircase": [33, 34, 43, 44, 53, 54],
                    "south bar": [41, 42, 43, 44, 45, 46],
                    "south pillars": [33, 37, 50, 54],
                },
            ),
            ("tile", {"brick": 1, "pine": 2, "ruin": 3, "stone": 4}),
        ],
    ),
    "enemy": (
        "Program a vault wisp. Emit JSON with sensing radius, idle turn sequence and alert turn sequence. Commands are wait, seek, flee, west, east, north or south.",
        [
            ("radius", {"close": 2, "nearby": 3, "watchful": 4, "far sighted": 6}),
            (
                "idle",
                {
                    "stand still": ["wait"],
                    "pace sideways": ["east", "west"],
                    "pace vertically": ["south", "north"],
                    "circle": ["east", "south", "west", "north"],
                },
            ),
            (
                "alert",
                {
                    "pursue": ["seek"],
                    "hesitate": ["wait", "seek"],
                    "shy": ["flee", "wait"],
                    "feint": ["seek", "flee", "seek", "wait"],
                },
            ),
        ],
    ),
    "test": (
        "Write a Waystone vault playtest as JSON. Emit input probes, navigation steps and replay checks. Use only the supplied test vocabulary.",
        [
            (
                "probe",
                {
                    "wall collision": ["wall"],
                    "invalid click": ["range"],
                    "jump rejection": ["skip"],
                    "full input audit": ["wall", "range", "skip"],
                },
            ),
            (
                "route",
                {
                    "direct clear": ["key", "gate"],
                    "snack first": ["fruit", "key", "gate"],
                    "return home": ["key", "start", "gate"],
                    "locked door first": ["locked", "key", "gate"],
                },
            ),
            (
                "checks",
                {
                    "replay": ["restore"],
                    "tamper test": ["restore", "corrupt"],
                    "repeat run": ["restore", "repeat"],
                    "all replay checks": ["restore", "corrupt", "repeat"],
                },
            ),
        ],
    ),
}
FRAMES = [
    "{}",
    "Please create this version, {}.",
    "For the moon temple use {}.",
    "I need {} for this game.",
    "My requested design is {}.",
    "Build a new variant with {}.",
    "Implement this brief for the next scene, {}.",
]


def dataset(task):
    _, fields = COURSES[task]
    rows = []
    for indices in product(range(4), repeat=len(fields)):
        # Stratify over combinations. Hold back 1/8 each for validation and evaluation.
        i, j, k = indices[:3]
        bucket = (i * 3 + j * 5 + k + (indices[-1] * 2 if len(fields) == 4 else 0)) % 8
        split = "test" if bucket == 0 else "val" if bucket == 4 else "train"
        cues = []
        target = {}
        for n, (name, vals) in zip(indices, fields):
            cue, val = list(vals.items())[n]
            cues.append(cue)
            target[name] = val
        for frame in (
            [FRAMES[-1]]
            if split == "test"
            else [FRAMES[-2]]
            if split == "val"
            else FRAMES[: 2 if task == "model" else 4]
        ):
            rows.append(
                dict(text=frame.format(", ".join(cues)), target=target, split=split)
            )
    return rows


def valid(t, o):
    def integer(v, a, b):
        return type(v) is int and a <= v <= b

    def array(v, n, a, b):
        return isinstance(v, list) and len(v) == n and all(integer(x, a, b) for x in v)

    if not isinstance(o, dict) or set(o) != {k for k, _ in COURSES[t][1]}:
        return False
    if t == "model":
        return (
            array(o["body"], 3, 20, 48)
            and integer(o["crest"], 0, 28)
            and integer(o["feathers"], 2, 6)
            and o["paint"] in ["jade", "indigo", "coral", "honey"]
        )
    if t == "rig":
        return (
            integer(o["frames"], 12, 72)
            and o["frames"] % 4 == 0
            and all(
                array(o[k], 5, lo, hi) and o[k][0] == o[k][-1] == 0
                for k, lo, hi in [("wing", 0, 70), ("head", -40, 40)]
            )
        )
    if t == "level":
        if not integer(o["tile"], 1, 4):
            return False
        for key, lo, hi in [("north", 1, 31), ("south", 32, 62)]:
            a = o[key]
            if (
                not isinstance(a, list)
                or not 1 <= len(a) <= 9
                or not array(a, len(a), lo, hi)
                or len(a) != len(set(a))
            ):
                return False
        walls = set(o["north"] + o["south"])
        seen = {0}
        q = [0]
        for p in q:
            for n in [p - 8, p + 8, p - 1, p + 1]:
                if 0 <= n < 63 and n not in seen | walls and abs(n % 8 - p % 8) <= 1:
                    seen.add(n)
                    q.append(n)
        return len(seen) == 63 - len(walls) and bool(seen & {55, 62})
    if t == "enemy":
        return integer(o["radius"], 2, 7) and all(
            isinstance(o[k], list)
            and 1 <= len(o[k]) <= 6
            and all(
                x in ["wait", "seek", "flee", "east", "west", "north", "south"]
                for x in o[k]
            )
            for k in ["idle", "alert"]
        )
    return all(o[k] in v.values() for k, v in COURSES[t][1])


if __name__ == "__main__":
    for t in COURSES:
        rows = dataset(t)
        print(t, [sum(r["split"] == k for r in rows) for k in ["train", "val", "test"]])
        print("invalid", sum(not valid(t, r["target"]) for r in rows))
