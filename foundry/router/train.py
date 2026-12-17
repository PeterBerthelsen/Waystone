"""Train a compact sparse-input genre router. Its exported matrix runs in JavaScript."""

from collections import Counter
from pathlib import Path
import re, math, json, base64, time, hashlib
import torch
import torch.nn.functional as F
import numpy as np
from torch import nn


def pieces(text):
    words = re.findall("[a-z0-9]+", text.lower())
    out = set()
    for word in words:
        if len(word) < 2:
            continue
        out.add("=" + word)
        word = "^" + word + "$"
        for n in (3, 4, 5):
            for i in range(len(word) - n + 1):
                out.add(word[i : i + n])
    return out


def train(data, folder, device):
    started = time.time()
    torch.manual_seed(97)
    labels = data["labels"]
    rows = data["rows"]
    bag = [pieces(r["text"]) for r in rows]
    splits = {
        s: [i for i, r in enumerate(rows) if r["split"] == s]
        for s in ("train", "val", "test", "challenge")
    }
    count = Counter(g for i in splits["train"] for g in bag[i])
    vocab = sorted(
        k for k, v in count.items() if v >= 2 and v < len(splits["train"]) * 0.42
    )
    lookup = {t: i for i, t in enumerate(vocab)}
    weights = [
        round(
            (math.log((len(splits["train"]) + 1) / (count[k] + 1)) ** 0.63)
            * (2.2 if k.startswith("=") else 1),
            5,
        )
        for k in vocab
    ]
    x = torch.zeros(len(rows), len(vocab))
    for i, keys in enumerate(bag):
        for k in keys:
            if k in lookup:
                x[i, lookup[k]] = weights[lookup[k]]
    x = F.normalize(x, dim=-1).to(device)
    y = torch.tensor([labels.index(r["label"]) for r in rows], device=device)
    m = nn.Linear(len(vocab), len(labels), bias=False).to(device)
    opt = torch.optim.AdamW(m.parameters(), lr=0.095, weight_decay=0.027)
    best = float("inf")
    best_epoch = 0
    train = splits["train"]
    v = splits["val"]
    tr = torch.tensor(train, device=device)
    for epoch in range(1, 61):
        for ids in tr[torch.randperm(len(train), device=device)].split(96):
            opt.zero_grad(set_to_none=True)
            logits = m(F.dropout(x[ids], p=0.22, training=True))
            loss = F.cross_entropy(logits, y[ids], label_smoothing=0.015)
            loss.backward()
            opt.step()
        with torch.no_grad():
            loss = F.cross_entropy(m(x[v]), y[v]).item()
            if loss < best:
                best = loss
                best_epoch = epoch
                best_w = m.weight.detach().clone()
            if epoch - best_epoch >= 10:
                break
    scale = float(best_w.abs().max()) / 127
    q = (best_w.T / scale).round().clamp(-127, 127).to(torch.int8).contiguous()
    pred = x @ (q.float() * scale)
    info = {
        "version": 1,
        "labels": labels,
        "vocab": vocab,
        "idf": weights,
        "scale": scale,
        "matrix": base64.b64encode(q.cpu().numpy().tobytes()).decode(),
    }
    folder.mkdir(exist_ok=True, parents=True)
    raw = json.dumps(info, separators=(",", ":")).encode()
    (folder / "router.json").write_bytes(raw)
    metrics = {
        "device": str(device),
        "train": len(train),
        "validation": len(v),
        "epoch": best_epoch,
        "parameters": q.numel(),
        "bytes": len(raw),
        "seconds": round(time.time() - started, 2),
        "sha256": hashlib.sha256(raw).hexdigest(),
    }
    for split in ("test", "challenge"):
        cases = []
        for i in splits[split]:
            vals = pred[i].softmax(-1)
            cases.append(
                dict(
                    prompt=rows[i]["text"],
                    target=labels[y[i]],
                    choice=labels[vals.argmax()],
                    confidence=round(float(vals.max()), 6),
                )
            )
        (folder / (split + ".json")).write_text(json.dumps(cases, indent=2))
        metrics[split] = dict(
            correct=sum(r["target"] == r["choice"] for r in cases), total=len(cases)
        )
    (folder / "metrics.json").write_text(json.dumps(metrics, indent=2))
    print(metrics, flush=True)


if __name__ == "__main__":
    device = "cuda" if torch.cuda.is_available() else "cpu"
    torch.set_num_threads(3)
    train(json.loads(Path("curriculum.json").read_text()), Path("trained"), device)
