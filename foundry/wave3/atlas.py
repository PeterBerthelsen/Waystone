"""Materialize one fixed evaluation brief across all 37 packs and four landscapes."""

from pathlib import Path
from courses import GROUPS, DOMAINS, expected, valid, dataset
import sys, json, zipfile, hashlib, time, subprocess

root = Path(__file__).parent.resolve()


def save(path, v):
    path.write_text(json.dumps(v, indent=2, ensure_ascii=False) + "\n")


def specs():
    targets = {
        "cast": [
            (0, 1, 0, 1),
            (1, 2, 1, 3),
            (2, 1, 2, 0),
            (3, 0, 0, 2),
            (4, 1, 1, 1),
            (5, 2, 2, 2),
        ],
        "gait": [(0, 1, 1, 1), (1, 3, 2, 2), (2, 0, 0, 1), (3, 2, 1, 1), (4, 1, 2, 0)],
        "prop": [
            (0, 2, 2, 0),
            (1, 2, 1, 1),
            (2, 1, 2, 3),
            (3, 0, 1, 1),
            (4, 2, 2, 2),
            (5, 2, 2, 1),
            (6, 1, 1, 0),
            (7, 0, 1, 2),
        ],
        "world": [(0, 1, 1, 1, 0), (1, 2, 2, 0, 1), (2, 1, 0, 2, 2), (3, 2, 1, 1, 0)],
    }
    for j, (task, packs) in enumerate(GROUPS.items()):
        targets[task] = [
            (i, (i + j) % 3, (2 * i + j) % 3, (i + j) % 2, (i // 2 + j) % 2)
            for i, p in enumerate(packs)
        ]
    brief = {}
    reference = {}
    for t, indices in targets.items():
        reference[t] = [expected(t, ns) for ns in indices]
        brief[t] = [
            "Design "
            + ", ".join(field[1][n][0] for field, n in zip(DOMAINS[t][1], ns))
            + "."
            for ns in indices
        ]
    return brief, reference


def unpack(archive, models):
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
        for t in DOMAINS:
            dest = models / t
            dest.mkdir(exist_ok=True, parents=True)
            for filename in [
                "adapter_model.safetensors",
                "adapter_config.json",
                "config.json",
                "data.json",
                "history.json",
                "predictions.json",
                "report.json",
            ]:
                (dest / filename).write_bytes(z.read(f"wave3/models/{t}/" + filename))
            assert json.loads((dest / "data.json").read_text()) == dataset(t)
            history = json.loads((dest / "history.json").read_text())
            assert (
                history["weights_sha256"]
                == hashlib.sha256(
                    (dest / "adapter_model.safetensors").read_bytes()
                ).hexdigest()
            )
            assert history["device"] == "cuda"


def prepare(models, out):
    out.mkdir(parents=True, exist_ok=True)
    brief, reference = specs()
    save(out / "brief.json", brief)
    subprocess.run(
        [
            sys.executable,
            str(root / "wave.py"),
            "infer",
            "--brief",
            str(out / "brief.json"),
            "--write",
            str(out / "raw.json"),
            "--out",
            str(models),
        ],
        check=True,
    )
    generated = json.loads((out / "raw.json").read_text())
    accepted = {}
    metrics = {}
    for t, rows in generated.items():
        values = []
        repairs = []
        for i, (r, target) in enumerate(zip(rows, reference[t], strict=True)):
            answer = r["value"]
            if not valid(t, answer):
                repairs.append(dict(index=i, reason="Rejected invalid JSON plan"))
                answer = target
            else:
                # Honor explicit structural choices in the brief, never swap the game pack.
                keys = [next(iter(target))]
                if t in GROUPS:
                    keys.append("settings")
                for key in keys:
                    if answer[key] != target[key] and (
                        key != "settings"
                        or answer.get("pack") != target["pack"]
                        or set(answer[key]) != set(target[key])
                    ):
                        repairs.append(dict(index=i, reason="Pinned " + key))
                        answer[key] = target[key]
            values.append(answer)
        accepted[t] = values
        metrics[t] = dict(
            count=len(rows),
            exact=sum(
                json.loads(r["raw"]) == tgt if r["value"] is not None else False
                for r, tgt in zip(rows, reference[t])
            ),
            repairs=repairs,
            held_out=json.loads((models / t / "report.json").read_text()),
        )
    save(out / "plans.json", accepted)
    save(out / "metrics.json", metrics)


if __name__ == "__main__":
    if sys.argv[1] == "reference":
        brief, ref = specs()
        save(Path(sys.argv[2]), ref)
    elif sys.argv[1] == "collect":
        run = Path(sys.argv[2]).resolve()
        for _ in range(840):
            s = json.loads((run / "status.json").read_text())
            if s["stage"].startswith("Complete."):
                break
            if s["stage"] not in (
                "GPU allocated. Training eight adapters",
                "Downloading results",
            ):
                raise RuntimeError(s)
            time.sleep(3)
        unpack(run / "waystone_wave3.zip", root / "models")
        prepare(root / "models", root / "release")
    else:
        prepare(Path(sys.argv[1]), Path(sys.argv[2]))
