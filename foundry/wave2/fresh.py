"""Compare three frozen runs on requests written after the checkpoint selection."""

from pathlib import Path
import sys, json, subprocess
from courses import COURSES

source = {
    "model": [
        ("2001", "A wide, flat-crowned red owl with two feathers on each side."),
        (
            "1323",
            "Four feathers and high horns on a tall owl. The enamel should be gold.",
        ),
        ("3230", "Please model a tiny teal bird with pointed ears and five feathers."),
        (
            "0112",
            "Give the round blue creature three feathers and short tufts on its head.",
        ),
        (
            "0023",
            "Make it round with a smooth flat crown, four wing feathers and golden paint.",
        ),
        ("2130", "Use a wide body, short tufts and five teal feathers per wing."),
    ],
    "rig": [
        ("303", "The owl should flutter slowly, keeping its face forward."),
        ("211", "I need a steady wing stretch and a glance to the right."),
        ("032", "Give its wings a quick twitch while it scans both ways."),
        ("120", "Have Pip look left and do a brisk swoop."),
        ("301", "As the wings flutter at a slow tempo, turn the head to the right."),
        ("223", "Keep facing straight ahead through a steady swoop."),
    ],
    "level": [
        ("312", "Make the ruins form north pillars and a south staircase."),
        ("201", "Pines in a bar in the north, with columns in the south."),
        ("123", "Build the north staircase in stone and add a south bar."),
        ("030", "Make both the north columns and south pillars out of brick."),
        ("222", "I want a north bar and a south bar using ruin tiles."),
        (
            "131",
            "Switch to pine trees. Put stairs on the north side and pillars on the south side.",
        ),
    ],
    "enemy": [
        ("302", "Make a far sighted but shy wisp that will stand still at rest."),
        (
            "011",
            "When I am close it should hesitate. Otherwise it should pace sideways.",
        ),
        ("233", "A watchful spirit that moves in a circle and feints."),
        ("120", "Pace vertically until I am nearby, then pursue me."),
        (
            "230",
            "I want the watchful enemy to circle around until it starts pursuing me.",
        ),
        ("313", "A far sighted scout that paces sideways and responds with a feint."),
    ],
    "test": [
        ("012", "Check wall collision and pick up a snack first. Repeat the run."),
        ("301", "Perform a full input audit and a direct clear with a tamper test."),
        ("130", "After an invalid click, try the locked door first. Check the replay."),
        (
            "223",
            "Check jump rejection, have Pip return home, then run all replay checks.",
        ),
        (
            "103",
            "Probe an invalid click and take the direct route to the exit, with all replay checks.",
        ),
        (
            "331",
            "I want a full input audit, followed by the locked door first and then a tamper test.",
        ),
    ],
}
root = Path(__file__).resolve().parent
run = Path(sys.argv[1]).resolve()
out = run / "fresh"
out.mkdir(exist_ok=True)


def save(name, data):
    (out / name).write_text(json.dumps(data, indent=2) + "\n")


save("prompts.json", {t: [q for _, q in rows] for t, rows in source.items()})
report = {}
for mode, path in [("mac", root / "models"), ("colab", run / "evaluated/wave2/models")]:
    subprocess.run(
        [
            sys.executable,
            str(root / "wave.py"),
            "infer",
            "--brief",
            str(out / "prompts.json"),
            "--write",
            str(out / (mode + ".json")),
            "--out",
            str(path),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
    )
    raw = json.loads((out / (mode + ".json")).read_text())
    for task, rows in raw.items():
        for r, (code, q) in zip(rows, source[task], strict=True):
            assert r["prompt"] == q
            r["goal"] = {
                field: list(values.values())[int(n)]
                for n, (field, values) in zip(code, COURSES[task][1], strict=True)
            }
            r["exact"] = r["value"] == r["goal"]
    save(mode + ".json", raw)
    report[mode] = {k: sum(r["exact"] for r in v) for k, v in raw.items()}
report["mixed"] = {
    k: report["mac" if k in ("model", "test") else "colab"][k] for k in source
}
print(report)
save("summary.json", report)
