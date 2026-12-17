"""Combine engine-authored examples with locally synthesized mechanic briefs."""

from pathlib import Path
import sys, json, re

ROOT = Path(__file__).resolve().parent
# Freeze a second set of natural requests before training.
extra = """match3|I want to exchange neighboring sweets to start chain reactions.
lines|Two people take turns making an unbroken row of counters on a board.
cards|Win a hand by following suit or playing a trump.
quiz|Pick one of four answers about astronomy and keep a tally of correct replies.
push|The porter can only move a parcel by leaning against it. Get them all onto loading pads.
party|At our gathering we all secretly choose north or west after an ambiguous hint.
story|A decision at a fork in the plot should lead to a different finale.
escape|Investigate a sealed laboratory, decode its locks and get out.
rhythm|Tap each column when a falling note reaches the line in time with the song.
tactics|Command a pair of scouts to occupy the beacon before the other squad.
rpg|Collect strange allies, make them stronger and beat the final keeper.
rogue|Find a key in randomly arranged passages where monsters move in step with me.
survival|Scavenge timber, eat fruit and last until morning under a roof.
builder|Manage a settlement and balance its housing, roads, jobs and taxes.
factory|I need to ship mined resources through a production line to a processing plant.
farm|Cultivate vegetables, irrigate them, then collect ripe produce before the cold comes.
sandbox|Reproduce a colored construction plan by piling up cubes.
empire|Take over the continent while developing technology and managing a treasury.
defense|Place defenders on bends in a winding trail so waves can't get to the end.
rts|Spend income as it arrives to produce units that advance on the enemy headquarters.
moba|Push a lane alongside my followers to break the other side's crystal.
platform|Hop between floating islands, gathering stars all the way to the highest ledge.
explore|A locked upper route should open after the character learns a second aerial jump.
runner|The scenery should speed past automatically while I leap over obstacles for distance.
arena|Weave between hazards in a small open field and grab stars before the clock expires.
dungeon|I want floor switches to open the door while spirits drift around the chamber.
expedition|Rescue downed companions and carry the cave treasures back together.
loot|Level my hero with collectible charms and pick rare upgrades at a shrine.
duel|I want to parry my opponent in a one-on-one showdown.
stealth|Get into the building and reach the key without entering a patrol's field of view.
scroll|Pilot upwards through falling space junk and clear a path with bursts of light.
capture|Secure the marked objectives in an open three dimensional map.
race|Drive a little vehicle through each gate for several laps on a closed course.
flight|Climb and descend as I fly a glider through aerial rings.
sport|Dribble a ball past the defender and put it in the opposing net.
royale|The game ends when only one player remains in the contracting circle.
world|Explore neighboring islands and remember which treasures I already picked up."""


def norm(s):
    return " ".join(re.findall("[a-z0-9]+", s.lower()))


def make(teacher):
    base = json.loads((ROOT.parent / "data/director.json").read_text())
    labels = list(base["options"])
    rows = []
    seen = set()

    def put(split, label, text):
        key = norm(text)
        if not key or key in seen:
            return
        seen.add(key)
        rows.append(dict(split=split, label=label, text=text))

    for r in base["rows"]:
        if r["split"] != "train":
            put(**r)
    for line in extra.splitlines():
        label, text = line.split("|")
        put("challenge", label, text)
    for r in base["rows"]:
        if r["split"] == "train":
            put(**r)
    catalog = json.loads((ROOT.parent / "catalog.json").read_text())
    vocab = json.loads((ROOT / "vocab.json").read_text())
    for k in labels:
        c = catalog[k]
        for txt in vocab[k]:
            put("train", k, txt)
        cues = vocab[k][0].split()
        for name, desc in c["moves"]:
            put("train", k, name + ". " + desc)
        for t in teacher["rows"].get(k, []):
            if t.count(" ") >= 3 and any(re.search(r"\b" + q, t.lower()) for q in cues):
                put("train", k, t)
    assert sum(r["split"] == "test" for r in rows) == 74
    assert sum(r["split"] == "challenge" for r in rows) == 37
    return dict(teacher=teacher["teacher"], labels=labels, rows=rows)


if __name__ == "__main__":
    d = make(json.loads(Path(sys.argv[1]).read_text()))
    (ROOT / "curriculum.json").write_text(
        json.dumps(d, indent=1, ensure_ascii=False) + "\n"
    )
    print(len(d["rows"]))
