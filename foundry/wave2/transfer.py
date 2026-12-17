"""Second evaluation with hand-written requests. Keep these prompts out of training."""

import json
import subprocess
import sys
from pathlib import Path

from courses import COURSES

here = Path(__file__).resolve().parent
questions = {
    "model": [
        (
            "My blue owl should be tall. Give her a flat crown and three feathers per wing.",
            [1, 0, 1, 2],
        ),
        (
            "Give me a tiny red automaton with five feathers and a pair of high horns.",
            [3, 3, 3, 1],
        ),
        (
            "Two feathers are enough for this wide golden bird with short tufts.",
            [2, 1, 0, 3],
        ),
        (
            "Round greenish teal bird, four feathers, ears that come to a point.",
            [0, 2, 2, 0],
        ),
    ],
    "rig": [
        (
            "Take it slow. Spread both wings wide once and keep looking straight ahead.",
            [3, 1, 3],
        ),
        ("A quick flutter, glance to the right.", [0, 0, 1]),
        ("Have the owl swivel left then right while doing a steady swoop.", [2, 2, 2]),
        ("A brisk little twitch with her head turned left.", [1, 3, 0]),
    ],
    "level": [
        ("Build a stone map with a north bar and south staircase.", [2, 1, 3]),
        ("Pine forest. Columns up north, separate pillars in the south.", [0, 3, 1]),
        ("Staircase on top, columns at the bottom. Made of brick.", [1, 0, 0]),
        ("Use the ruin theme with north pillars above a south bar.", [3, 2, 2]),
    ],
    "enemy": [
        ("Keep still until I come within two steps. Then pursue me.", [0, 0, 0]),
        (
            "A watchful ghost that circles around and backs off when I approach.",
            [2, 3, 2],
        ),
        ("Far sighted. It should feint after pacing vertically.", [3, 2, 3]),
        ("Pace sideways and hesitate when someone gets nearby.", [1, 1, 1]),
    ],
    "test": [
        (
            "Walk into the wall. Then find the key and exit. Check the replay.",
            [0, 0, 0],
        ),
        (
            "Start with an invalid click, take a snack first and play the same run twice.",
            [1, 1, 2],
        ),
        (
            "Run a full input audit, return home with the key and do all replay checks.",
            [3, 2, 3],
        ),
        (
            "Reject a skipped tile and try the locked door first. Corrupt the replay to check detection.",
            [2, 3, 1],
        ),
    ],
}
if __name__ == "__main__":
    import tempfile

    with tempfile.TemporaryDirectory() as d:
        source = Path(d) / "prompts.json"
        dest = Path(d) / "responses.json"
        source.write_text(
            json.dumps({k: [q for q, _ in v] for k, v in questions.items()})
        )
        subprocess.run(
            [
                sys.executable,
                str(here / "wave.py"),
                "infer",
                "--brief",
                str(source),
                "--write",
                str(dest),
            ],
            check=True,
        )
        result = json.loads(dest.read_text())
        for t, rows in result.items():
            for r, (_, indices) in zip(rows, questions[t]):
                r["expected"] = {
                    k: list(vals.values())[i]
                    for i, (k, vals) in zip(indices, COURSES[t][1])
                }
                r["exact"] = r["value"] == r["expected"]
            print(
                t,
                "exact",
                sum(r["exact"] for r in rows),
                "valid",
                sum(r["value"] is not None for r in rows),
            )
        (here / "transfer.json").write_text(json.dumps(result, indent=2) + "\n")
