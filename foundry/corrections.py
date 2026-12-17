"""Append reviewed labels to a copy of the choice curriculum. No auto-labeling."""

import json
import sys
from pathlib import Path


def merge(path, folder=Path(__file__).parent / "data"):
    tasks = {p.stem: p for p in folder.glob("*.json")}
    groups = {}
    norm = lambda s: " ".join(s.casefold().split())
    for i, line in enumerate(path.read_text(encoding="utf8").splitlines(), 1):
        if not line.strip():
            continue
        record = json.loads(line)
        task = record["task"]
        label = record["label"]
        text = record["text"].strip()
        if (
            task not in tasks
            or not 1 <= len(text) <= 400
            or set(record) != {"text", "label", "task"}
        ):
            raise ValueError(f"Invalid task, fields or length on line {i}")
        if task not in groups:
            d = json.loads(tasks[task].read_text())
            groups[task] = (d, {norm(r["text"]): r for r in d["rows"]})
        data, known = groups[task]
        if label not in data["options"]:
            raise ValueError(f"Invalid label for {task} on line {i}")
        if norm(text) in known:
            prior = known[norm(text)]
            if prior["split"] != "train" or prior["label"] != label:
                raise ValueError(f"Conflicting label or held-out example on line {i}")
            continue
        row = {"text": text, "label": label, "split": "train"}
        known[norm(text)] = row
        data["rows"].append(row)
    if not groups:
        raise ValueError("No examples found")
    for task, (data, _) in groups.items():
        tasks[task].write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n")
        print(task, "training rows", sum(r["split"] == "train" for r in data["rows"]))


if __name__ == "__main__":
    merge(Path(sys.argv[1]))
