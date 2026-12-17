"""Verify downloaded Colab weights and rerun our prose benchmark locally."""

import argparse
import json
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path
from session_train import check_archive
from transfer import questions
from courses import COURSES, dataset
from expand import expanded

ROOT = Path(__file__).parent.resolve()


def read(p):
    return json.loads(p.read_text())


def save(p, doc):
    p.write_text(json.dumps(doc, indent=2) + "\n")


def compare(archive, output):
    results = check_archive(archive)
    folder = output / "wave2/models"
    folder.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(archive) as z:
        for task in COURSES:
            dest = folder / task
            dest.mkdir(exist_ok=True)
            for filename in [
                "adapter_model.safetensors",
                "adapter_config.json",
                "config.json",
                "data.json",
                "history.json",
                "predictions.json",
                "report.json",
            ]:
                entry = "wave2/models/" + task + "/" + filename
                (dest / filename).write_bytes(z.read(entry))
            if read(dest / "data.json") != expanded(task, dataset(task)):
                raise ValueError("Different curriculum in " + task)
            if read(dest / "history.json")["device"] != "cuda":
                raise ValueError("Expected CUDA run")
    with tempfile.TemporaryDirectory() as tmp:
        prompts = Path(tmp) / "prompts.json"
        save(prompts, {t: [q for q, _ in pairs] for t, pairs in questions.items()})
        responses = Path(tmp) / "responses.json"
        subprocess.run(
            [
                sys.executable,
                str(ROOT / "wave.py"),
                "infer",
                "--out",
                str(folder),
                "--brief",
                str(prompts),
                "--write",
                str(responses),
            ],
            check=True,
        )
        answers = read(responses)
    local = read(ROOT / "transfer.json")
    report = {}
    for task, rows in answers.items():
        for row, ref in zip(rows, local[task], strict=True):
            assert row["prompt"] == ref["prompt"]
            row["expected"] = ref["expected"]
            row["exact"] = row["value"] == row["expected"]
        report[task] = dict(
            combinations=len(read(folder / task / "predictions.json")),
            colab_exact=results[task]["exact"],
            local_exact=read(ROOT / "models" / task / "report.json")["tuned"]["exact"],
            prose=len(rows),
            colab_prose=sum(r["exact"] for r in rows),
            local_prose=sum(r["exact"] for r in local[task]),
        )
    save(output / "transfer.json", answers)
    save(output / "comparison.json", report)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("archive", type=Path)
    args = parser.parse_args()
    compare(args.archive, args.archive.resolve().parent / "evaluated")
