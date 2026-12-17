"""Train and evaluate five separate generative adapters."""

import argparse
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent))
import motion
from peft import PeftModel
from specialists import BASE, DEVICE, REV, digest, load, read, save

from courses import COURSES, dataset, valid


def detached(model):
    model.unload()
    if hasattr(model.get_base_model(), "peft_config"):
        del model.get_base_model().peft_config


def score(task, results, field):
    stats = {
        "n": len(results),
        "parsed": 0,
        "valid": 0,
        "exact": 0,
        "fields": 0,
        "possible": 0,
    }
    for r in results:
        stats["possible"] += len(r["target"])
        try:
            obj = json.loads(r[field])
        except ValueError:
            continue
        stats["parsed"] += 1
        if not valid(task, obj):
            continue
        stats["valid"] += 1
        stats["exact"] += int(obj == r["target"])
        stats["fields"] += sum(obj[k] == v for k, v in r["target"].items())
    return stats


def predict(tok, model, prompts):
    # Avoid fully masked left padding on MPS. Reassemble answers in request order.
    buckets = {}
    for i, prompt in enumerate(prompts):
        width = len(motion.prompt(tok, prompt))
        buckets.setdefault(width, []).append(i)
    out = [None] * len(prompts)
    for indices in buckets.values():
        for i in range(0, len(indices), 8):
            group = indices[i : i + 8]
            values = motion.predict(tok, model, [prompts[j] for j in group])
            for j, v in zip(group, values):
                out[j] = v
    return out


def run():
    p = argparse.ArgumentParser()
    p.add_argument("mode", choices=["train", "eval", "infer"])
    p.add_argument("--tasks", nargs="+", choices=list(COURSES), default=list(COURSES))
    p.add_argument("--out", type=Path, default=ROOT / "models")
    p.add_argument("--epochs", type=int, default=6)
    p.add_argument("--batch", type=int, default=6)
    p.add_argument("--expanded", action="store_true")
    p.add_argument("--resume", action="store_true")
    p.add_argument("--brief", type=Path)
    p.add_argument("--write", type=Path)
    p.add_argument("--minutes", type=int, default=0)
    a = p.parse_args()
    if not 1 <= a.epochs <= 24 or not 1 <= a.batch <= 16:
        p.error("Invalid training bounds")
    brief = read(a.brief) if a.brief else None
    started = time.monotonic()
    tok, model = load()
    print(DEVICE, BASE, flush=True)
    result = {}
    for task in a.tasks:
        folder = a.out / task
        motion.SYSTEM = COURSES[task][0]
        rows = dataset(task)
        if a.expanded:
            from expand import expanded

            rows = expanded(task, rows)
        assert all(valid(task, r["target"]) for r in rows)
        test = [r for r in rows if r["split"] == "test"]
        config = dict(
            revision=REV, instruction=motion.SYSTEM, epochs=a.epochs, batch=a.batch
        )
        if a.expanded:
            config["expanded"] = True
        if a.mode == "train":
            folder.mkdir(parents=True, exist_ok=True)
            if a.resume and (folder / "report.json").exists():
                if (
                    read(folder / "config.json") != config
                    or read(folder / "data.json") != rows
                    or digest(folder / "adapter_model.safetensors")
                    != read(folder / "history.json")["weights_sha256"]
                ):
                    raise ValueError("Changed job. Choose a new directory.")
                result[task] = read(folder / "report.json")
                print("Complete", task, flush=True)
                continue
            if a.minutes and time.monotonic() - started > 60 * a.minutes:
                break
            (folder / "report.json").unlink(missing_ok=True)
            save(folder / "data.json", rows)
            save(folder / "config.json", config)
            print("Training", task, flush=True)
            motion.train_motion(tok, model, rows, folder, a.epochs, a.batch)
        if (
            read(folder / "config.json")["instruction"] != motion.SYSTEM
            or digest(folder / "adapter_model.safetensors")
            != read(folder / "history.json")["weights_sha256"]
        ):
            raise ValueError("Incompatible model")
        if a.mode == "infer":
            prompts = brief[task]
            if isinstance(prompts, str):
                prompts = [prompts]
            if not isinstance(prompts, list) or not all(
                isinstance(x, str) and 0 < len(x) <= 480 for x in prompts
            ):
                p.error("Invalid brief")
        else:
            prompts = [r["text"] for r in test]
            raw = predict(tok, model, prompts)
        tuned = PeftModel.from_pretrained(model, str(folder)).eval()
        try:
            outputs = predict(tok, tuned, prompts)
        finally:
            detached(tuned)
        if a.mode == "infer":
            result[task] = []
            for q, v in zip(prompts, outputs):
                try:
                    obj = json.loads(v)
                except ValueError:
                    obj = None
                result[task].append(
                    dict(prompt=q, raw=v, value=obj if valid(task, obj) else None)
                )
        else:
            for r, x, y in zip(test, raw, outputs):
                r.update(base=x, tuned=y)
            save(folder / "predictions.json", test)
            result[task] = {k: score(task, test, k) for k in ("base", "tuned")}
            save(folder / "report.json", result[task])
        print(task, json.dumps(result[task]), flush=True)
    if a.write:
        save(a.write, result)


if __name__ == "__main__":
    run()
