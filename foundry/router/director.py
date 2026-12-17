"""Train an independent generative Qwen router on the exact same dataset as the compact model."""

import json, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))
import motion
from specialists import load, save, DEVICE
from peft import PeftModel
from train import train
from collections import defaultdict


def run():
    here = Path(__file__).resolve().parent
    data = json.loads((here / "curriculum.json").read_text())
    out = here / "trained"
    train(data, out, DEVICE)
    tok, base = load()
    motion.SYSTEM = (
        "Choose the single most suitable Waystone game pack for this description. Output a JSON object with one field pack. Choices "
        + ", ".join(data["labels"])
        + "."
    )
    rows = [
        dict(text=r["text"], target={"pack": r["label"]}, split=r["split"])
        for r in data["rows"]
    ]
    folder = out / "qwen"
    folder.mkdir(parents=True, exist_ok=True)
    motion.train_motion(tok, base, rows, folder, 6, 8)
    save(folder / "system.json", motion.SYSTEM)
    net = PeftModel.from_pretrained(base, str(folder)).eval()
    for split in ("test", "challenge"):
        test = [r for r in rows if r["split"] == split]
        lengths = defaultdict(list)
        for r in test:
            lengths[len(motion.prompt(tok, r["text"]))].append(r)
        for group in lengths.values():
            for i in range(0, len(group), 10):
                batch = group[i : i + 10]
                result = motion.predict(tok, net, [r["text"] for r in batch])
                for r, s in zip(batch, result):
                    r["response"] = s
                    try:
                        r["exact"] = json.loads(s) == r["target"]
                    except ValueError:
                        r["exact"] = False
        save(folder / (split + ".json"), test)
        print(split, sum(q["exact"] for q in test), "/", len(test), flush=True)


if __name__ == "__main__":
    run()
