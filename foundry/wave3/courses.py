"""Synthetic Waystone briefs with disjoint target combinations."""

from pathlib import Path
import json, itertools, random

GROUPS = json.loads(Path(__file__).with_name("genres.json").read_text())
PACKS = {p["id"]: p for group in GROUPS.values() for p in group}
# Name, informal phrase and concrete compiler parameters.
DOMAINS = {
    "cast": (
        "Create an animal courier. JSON species, body length and width in cm, accessory and jacket color.",
        [
            (
                "species",
                [
                    ("fox", "red fox", "fox"),
                    ("rabbit", "bunny", "rabbit"),
                    ("bear", "bear cub", "bear"),
                    ("mouse", "field mouse", "mouse"),
                    ("raccoon", "masked raccoon", "raccoon"),
                    ("lynx", "tufted wildcat", "lynx"),
                ],
            ),
            (
                "body",
                [
                    ("small", "compact", [30, 20]),
                    ("stout", "stocky", [38, 29]),
                    ("tall", "long legged", [46, 22]),
                ],
            ),
            (
                "gear",
                [
                    ("scarf", "neck wrap", "scarf"),
                    ("pack", "backpack", "pack"),
                    ("cape", "short cloak", "cape"),
                ],
            ),
            (
                "jacket",
                [
                    ("coral", "orange red", "coral"),
                    ("teal", "blue green", "teal"),
                    ("gold", "mustard", "gold"),
                    ("violet", "purple", "violet"),
                ],
            ),
        ],
    ),
    "gait": (
        "Animate a courier. JSON locomotion style, frames at 24 fps, stride in cm, foot clearance in cm, arm arc and torso lean in degrees.",
        [
            (
                "cycle",
                [
                    ("walk", "walking", ["walk", 42, 7]),
                    ("run", "sprinting", ["run", 78, 19]),
                    ("sneak", "tiptoe", ["sneak", 32, 5]),
                    ("hop", "bunny hops", ["hop", 50, 22]),
                    ("march", "parade step", ["march", 48, 18]),
                ],
            ),
            (
                "frames",
                [
                    ("slow", "unhurried", 40),
                    ("steady", "regular tempo", 32),
                    ("brisk", "lively tempo", 24),
                    ("fast", "very quick", 16),
                ],
            ),
            (
                "swing",
                [
                    ("quiet arms", "minimal arm swing", 12),
                    ("relaxed arms", "natural arm swing", 28),
                    ("strong arms", "wide arm swing", 46),
                ],
            ),
            (
                "lean",
                [
                    ("upright", "straight back", 0),
                    ("slight tilt", "lean a little", 8),
                    ("forward lean", "lean far forward", 18),
                ],
            ),
        ],
    ),
    "prop": (
        "Build a modular outdoor asset. JSON mesh family, height in cm, detail count and palette.",
        [
            (
                "mesh",
                [
                    (a, b, a)
                    for a, b in [
                        ("fir", "evergreen tree"),
                        ("maple", "leafy tree"),
                        ("crystal", "gem cluster"),
                        ("mushroom", "toadstool"),
                        ("arch", "stone gateway"),
                        ("cabin", "little cottage"),
                        ("lantern", "lamp post"),
                        ("rock", "boulder"),
                    ]
                ],
            ),
            (
                "height",
                [
                    ("low", "small", 90),
                    ("medium", "regular size", 175),
                    ("high", "tall", 280),
                ],
            ),
            (
                "details",
                [
                    ("simple", "two details", 2),
                    ("trimmed", "three details", 3),
                    ("ornate", "five details", 5),
                ],
            ),
            (
                "palette",
                [
                    ("spring", "fresh green", "spring"),
                    ("autumn", "gold leaves", "autumn"),
                    ("winter", "icy blue", "winter"),
                    ("dusk", "purple sunset", "dusk"),
                ],
            ),
        ],
    ),
    "world": (
        "Create a deterministic overland world. JSON climate, height amplitude and frequency, river width, vegetation density and route topology.",
        [
            (
                "climate",
                [
                    ("meadow", "green valley", "meadow"),
                    ("tundra", "snow fields", "tundra"),
                    ("autumn", "fall forest", "autumn"),
                    ("twilight", "purple hills", "twilight"),
                ],
            ),
            (
                "relief",
                [
                    ("flat", "open plain", [12, 3]),
                    ("rolling", "gentle hills", [62, 5]),
                    ("highlands", "steep hills", [140, 8]),
                ],
            ),
            (
                "river",
                [
                    ("dry", "no water", 0),
                    ("stream", "narrow creek", 90),
                    ("river", "broad river", 210),
                ],
            ),
            (
                "grove",
                [
                    ("sparse", "few trees", 12),
                    ("wooded", "scattered trees", 30),
                    ("dense", "many trees", 56),
                ],
            ),
            (
                "roads",
                [
                    ("loop", "ring path", "loop"),
                    ("fork", "branching paths", "fork"),
                    ("cross", "crossroads", "cross"),
                ],
            ),
        ],
    ),
}
for name, packs in GROUPS.items():
    DOMAINS[name] = (
        "Design a Waystone "
        + name
        + " challenge. JSON pack id, tier, talent, medal index, crystal reward and native settings. Use the requested pack.",
        [
            ("pack", [(p["id"], p["alias"], p["id"]) for p in packs]),
            (
                "tier",
                [
                    ("easy", "beginner", 0),
                    ("standard", "normal", 1),
                    ("hard", "expert", 2),
                ],
            ),
            (
                "talent",
                [
                    ("first skill", "ability A", "first"),
                    ("second skill", "ability B", "second"),
                    ("draft", "let me choose", "draft"),
                ],
            ),
            (
                "medal",
                [
                    ("primary goal", "first objective", 0),
                    ("secondary goal", "second objective", 1),
                ],
            ),
            (
                "reward",
                [("double", "two crystals", 2), ("triple", "three crystals", 3)],
            ),
        ],
    )
COURSES = DOMAINS


def expected(task, indices):
    plan = {k: vals[n][2] for n, (k, vals) in zip(indices, DOMAINS[task][1])}

    if task in GROUPS:
        opts = PACKS[plan["pack"]]["options"]
        tuning = {}
        for name, (lo, hi, base) in opts.items():
            if name in ("offset", "days") and task == "table":
                continue
            if len(opts) > 1 and name not in ("target", "beats"):
                continue
            delta = {
                "distance": 10,
                "beats": 4,
                "target": 100 if plan["pack"] == "match3" else 1,
            }.get(name, 1)
            tuning[name] = min(hi, max(lo, base + (plan["tier"] - 1) * delta))
        plan["settings"] = tuning
    return plan


def valid(task, obj):
    if not isinstance(obj, dict):
        return False
    fields = DOMAINS[task][1]
    if task in GROUPS:
        options = PACKS.get(
            obj.get("pack") if isinstance(obj.get("pack"), str) else "", {}
        ).get("options", {})
        settings = obj.get("settings")
        if not isinstance(settings, dict) or not all(
            k in options and type(n) == int and options[k][0] <= n <= options[k][1]
            for k, n in settings.items()
        ):
            return False
        if bool(options) != bool(settings):
            return False
    return len(obj) == len(fields) + int(task in GROUPS) and all(
        k in obj and any(json.dumps(obj[k]) == json.dumps(x[2]) for x in choices)
        for k, choices in fields
    )


def dataset(task):
    fields = DOMAINS[task][1]
    rng = random.Random(901 + list(DOMAINS).index(task))
    # Reserve combinations within each species, mesh, gait, biome or genre.
    rows = []
    for i in range(len(fields[0][1])):
        pool = list(itertools.product(*(range(len(f[1])) for f in fields[1:])))
        rng.shuffle(pool)
        for j, rest in enumerate(pool):
            ns = (i, *rest)
            vals = [choices[n] for n, (_, choices) in zip(ns, fields)]
            parts = [v[0] for v in vals]
            aliases = [v[1] for v in vals]
            target = expected(task, ns)
            split = "test" if j < 2 else "val" if j < 4 else "train"
            if split == "train":
                labels = [
                    a if rng.random() < 0.5 else b for a, b in zip(parts, aliases)
                ]
                lines = [", ".join(parts), "Make " + ", ".join(labels) + "."]
                if task in GROUPS:
                    lines[1] = "Game " + parts[0] + ". " + ", ".join(labels[1:]) + "."
                if task in ("cast", "gait"):
                    lines.append("I want " + ", ".join(aliases) + ".")
                if task == "gait":
                    lines.append("Animate " + ", ".join(parts) + ".")
            elif split == "val":
                lines = ["Use " + ", ".join(parts) + "."]
            else:
                lines = ["For the next scene use " + ", ".join(parts) + "."]
            for text in lines:
                rows.append(dict(text=text, target=target, split=split))
    assert len({r["text"] for r in rows}) == len(rows)
    return rows


if __name__ == "__main__":
    for task in DOMAINS:
        rows = dataset(task)
        print(
            task, [sum(x["split"] == k for x in rows) for k in ("train", "val", "test")]
        )
