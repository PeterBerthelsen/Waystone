"""Waystone Foundry. Train sparse task adapters on the last Qwen MLP.
The frozen prefix is evaluated once. Gradients are exact for the selected
projection under a one-token, closed-choice objective. No model code is loaded.
"""

import argparse
import hashlib
import json
import os
import string
import time
from pathlib import Path

import torch
from peft import LoraConfig, PeftModel, get_peft_model
from torch.nn.functional import cross_entropy
from transformers import AutoModelForCausalLM, AutoTokenizer

ROOT = Path(__file__).resolve().parent
BASE = "Qwen/Qwen2.5-0.5B-Instruct"
REV = "7ae557604adf67be50417f59c2c2f167def9a775"
TARGET = "model.layers.23.mlp.down_proj"
CODES = string.ascii_uppercase + string.digits + string.ascii_lowercase
DEVICE = (
    "cuda"
    if torch.cuda.is_available()
    else "mps"
    if torch.backends.mps.is_available()
    else "cpu"
)
torch.set_num_threads(min(4, os.cpu_count() or 1))


def read(p):
    return json.loads(Path(p).read_text())


def save(p, v):
    Path(p).write_text(json.dumps(v, indent=2, ensure_ascii=False) + "\n")


def digest(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def load():
    source = os.environ.get("QWEN_DIR", BASE)
    args = (
        {"trust_remote_code": False, "revision": REV}
        if source == BASE
        else {"trust_remote_code": False, "local_files_only": True}
    )
    tok = AutoTokenizer.from_pretrained(source, **args)
    model = AutoModelForCausalLM.from_pretrained(
        source,
        dtype=torch.float32 if DEVICE == "cpu" else torch.float16,
        attn_implementation="eager" if DEVICE == "mps" else "sdpa",
        **args,
    )
    model.requires_grad_(False).to(DEVICE).eval()
    assert model.config.hidden_size == 896 and model.config.num_hidden_layers == 24
    return tok, model


def spec(task):
    path = ROOT / "data" / (task + ".json")
    if path.parent != ROOT / "data" or not path.is_file():
        raise ValueError("Unknown task")
    return read(path)


def encode(tok, d, text):
    opts = " ".join(
        f"{CODES[i]}={value}" for i, value in enumerate(d["options"].values())
    )
    messages = [
        {
            "role": "system",
            "content": d["instruction"] + " Reply with one code. " + opts,
        },
        {"role": "user", "content": text},
    ]
    return tok.apply_chat_template(messages, tokenize=True, add_generation_prompt=True)


def choices(tok, d):
    ids = [tok.encode(c, add_special_tokens=False) for c in CODES[: len(d["options"])]]
    assert len(ids) == len(d["options"]) and all(len(x) == 1 for x in ids)
    return [x[0] for x in ids]


def batch_ids(tok, seq):
    n = max(map(len, seq))
    ids = torch.tensor(
        [s + [tok.pad_token_id] * (n - len(s)) for s in seq], device=DEVICE
    )
    end = torch.tensor([len(s) - 1 for s in seq], device=DEVICE)
    return ids, end


@torch.no_grad()
def capture(tok, model, d, texts, batch):
    # Right padding never influences earlier positions under causal attention.
    enc = [encode(tok, d, text) for text in texts]
    order = sorted(range(len(enc)), key=lambda k: len(enc[k]))
    collected = {}

    def hook(key):
        def grab(mod, inputs):
            collected[key] = inputs[0][idx, end].float().cpu()

        return grab

    hooks = [
        model.get_submodule(TARGET).register_forward_pre_hook(hook("x")),
        model.model.norm.register_forward_pre_hook(hook("r")),
    ]
    x = []
    r = []
    try:
        for start in range(0, len(order), batch):
            group = order[start : start + batch]
            ids, end = batch_ids(tok, [enc[i] for i in group])
            idx = torch.arange(len(group), device=DEVICE)
            model.model(input_ids=ids, use_cache=False)
            x.append(collected["x"])
            r.append(collected["r"])
    finally:
        for h in hooks:
            h.remove()
    inverse = torch.argsort(torch.tensor(order))
    return torch.cat(x)[inverse], torch.cat(r)[inverse]


def scoring(tok, model, d):
    w = model.lm_head.weight[choices(tok, d)].detach().float().cpu()
    scale = model.model.norm.weight.detach().float().cpu()
    eps = model.config.rms_norm_eps

    def score(h):
        z = h * torch.rsqrt(h.square().mean(-1, keepdim=True) + eps)
        return (z * scale) @ w.T

    return score


def assess(logits, y, indices):
    z = logits[indices]
    t = y[indices]
    preds = z.argmax(-1)
    n = int((preds == t).sum())
    return dict(
        correct=n,
        total=len(t),
        accuracy=round(n / len(t), 4),
        loss=round(cross_entropy(z, t).item(), 5),
    )


def train(tok, model, task, out, args):
    started = time.time()
    d = spec(task)
    rows = d["rows"]
    labels = list(d["options"])
    texts = [r["text"] for r in rows]
    y = torch.tensor([labels.index(r["label"]) for r in rows])
    splits = {
        s: torch.tensor([i for i, r in enumerate(rows) if r["split"] == s])
        for s in ["train", "val", "test"]
    }
    assert all(len(v) > 0 for v in splits.values())
    assert len(set(texts)) == len(texts)
    export = out / task
    export.mkdir(exist_ok=True, parents=True)
    source_hash = digest(ROOT / "data" / (task + ".json"))
    cache = None
    if args.cache:
        from safetensors.torch import load_file, save_file

        cache = Path(args.cache) / (
            task
            + "-"
            + source_hash[:16]
            + "-"
            + REV[:8]
            + "-"
            + DEVICE
            + "-v2.safetensors"
        )
        cache.parent.mkdir(exist_ok=True, parents=True)
    if cache and cache.exists():
        features = load_file(str(cache))
        x, r = features["x"], features["r"]
    else:
        x, r = capture(tok, model, d, texts, args.batch)
        if cache:
            save_file({"x": x, "r": r}, str(cache))
    assert torch.isfinite(x).all() and torch.isfinite(r).all()
    score = scoring(tok, model, d)
    baseline = score(r)
    rank = args.rank or (32 if len(labels) > 20 else 8)
    torch.manual_seed(args.seed)
    A = torch.nn.Linear(x.shape[1], rank, bias=False)
    B = torch.nn.Linear(rank, r.shape[1], bias=False)
    torch.nn.init.zeros_(B.weight)
    opt = torch.optim.AdamW(
        [*A.parameters(), *B.parameters()], lr=args.lr, weight_decay=0.02
    )
    best = float("inf")
    train_idx = splits["train"]
    val = splits["val"]
    test = splits["test"]
    baseline[test] = infer(tok, model, d, [texts[i] for i in test], args.batch)

    def logits(index):
        return score(r[index] + B(A(x[index])))

    for epoch in range(1, args.epochs + 1):
        for ix in train_idx[torch.randperm(len(train_idx))].split(32):
            opt.zero_grad(set_to_none=True)
            loss = cross_entropy(logits(ix), y[ix], label_smoothing=0.035)
            loss.backward()
            torch.nn.utils.clip_grad_norm_([*A.parameters(), *B.parameters()], 2)
            opt.step()
        with torch.no_grad():
            v = cross_entropy(logits(val), y[val]).item()
            if v < best:
                best = v
                epoch_best = epoch
                weights = [m.weight.detach().clone() for m in (A, B)]
            if epoch - epoch_best >= 12:
                break
    # Standard PEFT adapter with alpha/r = 1. No frozen prefix is exported.
    cfg = LoraConfig(
        task_type="CAUSAL_LM",
        target_modules=[TARGET],
        r=rank,
        lora_alpha=rank,
        lora_dropout=0,
        bias="none",
    )
    peft = get_peft_model(model, cfg)
    layer = model.get_submodule(TARGET)
    with torch.no_grad():
        layer.lora_A.default.weight.copy_(weights[0])
        layer.lora_B.default.weight.copy_(weights[1])
    peft.save_pretrained(export, safe_serialization=True, save_embedding_layers=False)
    config = read(export / "adapter_config.json")
    config.update(base_model_name_or_path=BASE, revision=REV, inference_mode=True)
    save(export / "adapter_config.json", config)
    (export / "README.md").unlink(missing_ok=True)
    peft.unload()
    if hasattr(model, "peft_config"):
        del model.peft_config
    # Evaluate reloaded adapters on actual held-out token sequences.
    active = PeftModel.from_pretrained(model, str(export)).eval()
    try:
        actual = infer(tok, active, d, [texts[i] for i in test], args.batch)
    finally:
        active.unload()
        if hasattr(model, "peft_config"):
            del model.peft_config
    with torch.no_grad():
        results = baseline.clone()
        results[test] = actual
        tuned = assess(results, y, test)
        base = assess(baseline, y, test)
        expected = score(r[test] + (x[test] @ weights[0].T) @ weights[1].T)
        agreement = int((expected.argmax(-1) == actual.argmax(-1)).sum())
    predictions = [
        {
            "text": texts[i],
            "target": labels[y[i]],
            "baseline": labels[baseline[i].argmax()],
            "trained": labels[results[i].argmax()],
        }
        for i in test
    ]
    report = dict(
        task=task,
        base=BASE,
        revision=REV,
        device=DEVICE,
        rank=rank,
        parameters=sum(w.numel() for w in weights),
        seed=args.seed,
        learning_rate=args.lr,
        epoch=epoch_best,
        train=len(train_idx),
        validation=len(val),
        baseline=base,
        trained=tuned,
        cached_vs_reload=agreement,
        seconds=round(time.time() - started, 2),
        training_data_sha256=source_hash,
        weights_sha256=digest(export / "adapter_model.safetensors"),
    )
    save(export / "predictions.json", predictions)
    save(export / "report.json", report)
    print(
        task,
        base["correct"],
        "->",
        tuned["correct"],
        "/",
        len(test),
        "epoch",
        epoch_best,
        report["seconds"],
        "s",
        flush=True,
    )
    return report


@torch.no_grad()
def infer(tok, model, d, texts, batch=16):
    outputs = []
    c = choices(tok, d)
    w = model.get_output_embeddings().weight[c].float()
    enc = [encode(tok, d, text) for text in texts]
    for i in range(0, len(enc), batch):
        ids, end = batch_ids(tok, enc[i : i + batch])
        body = model.get_base_model() if isinstance(model, PeftModel) else model
        hidden = body.model(input_ids=ids, use_cache=False).last_hidden_state
        outputs.append(
            (hidden[torch.arange(len(end), device=DEVICE), end].float() @ w.T).cpu()
        )
    return torch.cat(outputs)


def available():
    return sorted(p.stem for p in (ROOT / "data").glob("*.json"))


def check_weights(path, task, data_folder=ROOT / "data"):
    source = data_folder / (task + ".json")
    labeled = read(source)
    expected = spec(task)
    if labeled["instruction"] != expected["instruction"] or list(
        labeled["options"].items()
    ) != list(expected["options"].items()):
        raise ValueError("Incompatible choice mapping for " + task)
    rep = read(path / task / "report.json")
    if (
        rep["revision"] != REV
        or rep["training_data_sha256"] != digest(source)
        or rep["weights_sha256"] != digest(path / task / "adapter_model.safetensors")
    ):
        raise ValueError("Incompatible checkpoint for " + task)
    return rep


def run():
    p = argparse.ArgumentParser()
    p.add_argument("mode", choices=["train", "infer", "report", "list"])
    p.add_argument("--tasks", nargs="+", default=available(), choices=available())
    p.add_argument("--epochs", type=int, default=48)
    p.add_argument("--rank", type=int)
    p.add_argument("--seed", type=int, default=17)
    p.add_argument("--lr", type=float, default=0.004)
    p.add_argument("--cache")
    p.add_argument("--batch", type=int, default=16)
    p.add_argument("--out", type=Path, default=ROOT / "adapters")
    p.add_argument("--resume", action="store_true")
    p.add_argument("--text")
    p.add_argument("--write", type=Path)
    args = p.parse_args()
    if (
        args.epochs < 1
        or args.batch < 1
        or args.lr <= 0
        or (args.rank is not None and not 1 <= args.rank <= 256)
    ):
        p.error("Use positive epochs, batch size, learning rate and rank up to 256.")
    if args.mode == "list":
        for t in args.tasks:
            print(t, spec(t)["instruction"])
        return
    if args.mode != "report":
        tok, model = load()
    records = {}
    for task in args.tasks:
        path = args.out / task
        if args.mode == "train" and not (
            args.resume and (path / "report.json").exists()
        ):
            records[task] = train(tok, model, task, args.out, args)
        else:
            rep = check_weights(args.out, task)
            if args.mode == "infer":
                if not args.text or len(args.text) > 1800:
                    raise ValueError("Use --text with 1–1800 characters")
                d = spec(task)
                net = PeftModel.from_pretrained(model, str(path)).eval()
                try:
                    probs = infer(tok, net, d, [args.text])[0].softmax(-1)
                finally:
                    net.unload()
                    if hasattr(model, "peft_config"):
                        del model.peft_config
                scores = {k: round(float(v), 5) for k, v in zip(d["options"], probs)}
                records[task] = dict(choice=max(scores, key=scores.get), scores=scores)
            else:
                records[task] = rep
    if args.write:
        save(args.write, records)
    if args.mode != "train":
        print(json.dumps(records, indent=2))


if __name__ == "__main__":
    run()
