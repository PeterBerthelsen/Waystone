"""Supervised multi-token generation of Waystone motion clips."""

import argparse
import json
import random
import time
from pathlib import Path

import torch
from peft import LoraConfig, PeftModel, get_peft_model
from torch.nn.functional import cross_entropy
from torch.nn.utils.rnn import pad_sequence

from specialists import BASE, DEVICE, REV, ROOT, digest, load, read, save

SYSTEM = "Write a Waystone animation clip. Return compact JSON with seconds, energy, weight, follow, optional height for Jump and accents. No other text."
ACTIONS = {
    "Idle": 2.4,
    "Walk": 1.04,
    "Run": 0.64,
    "Jump": 1.0,
    "React": 0.72,
    "Wave": 1.6,
    "Bow": 1.8,
}
STYLES = {
    "neutral": (1, 0.6, 0.45, 0.65, 0.45, []),
    "tired": (1.3, 0.32, 0.85, 0.38, 0.22, [[0.5, 0, 15, 0]]),
    "joyful": (0.9, 0.95, 0.25, 0.92, 0.7, [[0.4, 8, -9, 18]]),
    "nervous": (0.85, 0.75, 0.4, 0.8, 0.38, [[0.3, -22, 5, 6], [0.6, 20, 3, 8]]),
    "majestic": (1.15, 0.68, 0.7, 0.52, 0.58, [[0.5, 0, -12, 12]]),
    "gentle": (1.2, 0.4, 0.3, 0.55, 0.34, [[0.6, 7, 6, 2]]),
}
PHRASES = [
    "Make a {s} {a}.",
    "{a} in a {s} mood",
    "{a}, {s}",
    "Create a {s} fox. Action {a}.",
    "Animate a hare with {s} movement. {a}.",
    "{s} {a} for the panda.",
    "The actor should be {s} during the {a} clip.",
    "For the next scene, the {a} animation should feel {s}.",
]


def clip(a, s):
    scale, e, w, f, h, marks = STYLES[s]
    data = dict(seconds=round(ACTIONS[a] * scale, 2), energy=e, weight=w, follow=f)
    if a == "Jump":
        data["height"] = h
    data["accents"] = marks
    return data


def generate_rows():
    # Every action holds out two style pairings entirely. All other combinations
    # use six training phrasings and a separate validation pattern.
    rows = []
    for i, a in enumerate(ACTIONS):
        for j, s in enumerate(STYLES):
            held = (i + j) % 3 == 0
            for k in [7] if held else range(7):
                rows.append(
                    dict(
                        action=a,
                        style=s,
                        text=PHRASES[k].format(a=a, s=s),
                        split="test" if held else "val" if k == 6 else "train",
                        target=clip(a, s),
                    )
                )
    return rows


def prompt(tok, text):
    return tok.apply_chat_template(
        [{"role": "system", "content": SYSTEM}, {"role": "user", "content": text}],
        tokenize=True,
        add_generation_prompt=True,
    )


def pack(tok, r):
    pre = prompt(tok, r["text"])
    target = tok.encode(
        json.dumps(r["target"], separators=(",", ":")), add_special_tokens=False
    ) + [tok.eos_token_id]
    return torch.tensor(pre + target[:-1]), torch.tensor(
        [-100] * (len(pre) - 1) + target
    )


def loss(model, batch, pad):
    x, y = zip(*batch)
    ids = pad_sequence(x, batch_first=True, padding_value=pad).to(DEVICE)
    labels = pad_sequence(y, batch_first=True, padding_value=-100).to(DEVICE)
    body = model.get_base_model()
    hidden = body.model(input_ids=ids, use_cache=False).last_hidden_state
    use = labels != -100
    # Project only target positions, chunked to keep peak memory low.
    logits = body.lm_head(hidden[use])
    return cross_entropy(logits.float(), labels[use])


@torch.no_grad()
def predict(tok, model, texts):
    # MPS SDPA with a cached causal mask is sensitive to batch shape.
    if DEVICE == "mps":
        model.set_attn_implementation("eager")
    inputs = [prompt(tok, t) for t in texts]
    width = max(map(len, inputs))
    x = torch.tensor(
        [[tok.pad_token_id] * (width - len(ids)) + ids for ids in inputs], device=DEVICE
    )
    y = model.generate(
        input_ids=x,
        attention_mask=x.ne(tok.pad_token_id).long(),
        max_new_tokens=82,
        do_sample=False,
        pad_token_id=tok.pad_token_id,
        eos_token_id=tok.eos_token_id,
        use_cache=True,
    )
    return tok.batch_decode(y[:, width:], skip_special_tokens=True)


def train_motion(tok, base, rows, out, epochs, batch):
    torch.manual_seed(17)
    rng = random.Random(17)
    cfg = LoraConfig(
        task_type="CAUSAL_LM",
        r=16,
        lora_alpha=32,
        lora_dropout=0,
        bias="none",
        layers_to_transform=[18, 19, 20, 21, 22, 23],
        target_modules=["q_proj", "v_proj", "down_proj"],
    )
    m = get_peft_model(base, cfg)
    train = [pack(tok, r) for r in rows if r["split"] == "train"]
    val = [pack(tok, r) for r in rows if r["split"] == "val"]
    params = [p for p in m.parameters() if p.requires_grad]
    print(
        "Motion parameters",
        sum(p.numel() for p in params),
        "train",
        len(train),
        "validation",
        len(val),
        flush=True,
    )
    optim = torch.optim.AdamW(params, lr=0.00065, weight_decay=0.01)
    best = 1e8
    history = []
    for ep in range(1, epochs + 1):
        rng.shuffle(train)
        m.train()
        start = time.time()
        total = 0
        for i in range(0, len(train), batch):
            group = train[i : i + batch]
            optim.zero_grad(set_to_none=True)
            value = loss(m, group, tok.pad_token_id)
            value.backward()
            torch.nn.utils.clip_grad_norm_(params, 1.0, error_if_nonfinite=True)
            optim.step()
            total += float(value.detach()) * len(group)
        m.eval()
        with torch.no_grad():
            v = sum(
                float(loss(m, val[i : i + batch], tok.pad_token_id))
                * len(val[i : i + batch])
                for i in range(0, len(val), batch)
            ) / len(val)
        rec = dict(
            epoch=ep,
            train_loss=round(total / len(train), 6),
            val_loss=round(v, 6),
            seconds=round(time.time() - start, 2),
        )
        history.append(rec)
        print(rec, flush=True)
        if v < best:
            best = v
            best_epoch = ep
            m.save_pretrained(out, safe_serialization=True, save_embedding_layers=False)
            info = read(out / "adapter_config.json")
            info.update(base_model_name_or_path=BASE, revision=REV)
            save(out / "adapter_config.json", info)
            (out / "README.md").unlink(missing_ok=True)
        save(
            out / "history.json",
            dict(
                epoch=best_epoch,
                history=history,
                train=len(train),
                val=len(val),
                parameters=sum(p.numel() for p in params),
                revision=REV,
                device=DEVICE,
                weights_sha256=digest(out / "adapter_model.safetensors"),
            ),
        )
    m.unload()
    if hasattr(base, "peft_config"):
        del base.peft_config


def main():
    p = argparse.ArgumentParser()
    p.add_argument("mode", choices=["train", "infer", "eval"])
    p.add_argument("--out", type=Path, default=ROOT / "motion_adapter")
    p.add_argument("--text")
    p.add_argument("--batch", type=int, default=4)
    p.add_argument("--epochs", type=int, default=6)
    a = p.parse_args()
    if a.epochs < 1 or a.batch < 1:
        p.error("Use positive epochs and batch size.")
    rows = generate_rows()
    tok, model = load()
    if a.mode == "train":
        a.out.mkdir(exist_ok=True, parents=True)
        save(a.out / "motion_data.json", rows)
        train_motion(tok, model, rows, a.out, a.epochs, a.batch)
    test = [r for r in rows if r["split"] == "test"]
    texts = [r["text"] for r in test]
    if a.mode != "infer":
        raw = predict(tok, model, texts)
    if (
        digest(a.out / "adapter_model.safetensors")
        != read(a.out / "history.json")["weights_sha256"]
    ):
        raise ValueError("Weight mismatch")
    tuned = PeftModel.from_pretrained(model, str(a.out)).eval()
    if a.mode == "infer":
        assert a.text and len(a.text) < 1801
        print(predict(tok, tuned, [a.text])[0])
        return
    results = predict(tok, tuned, texts)
    for r, b, t in zip(test, raw, results):
        r.update(baseline=b, trained=t)
    save(a.out / "predictions.json", test)
    for key in ("baseline", "trained"):
        parsed = []
        for r in test:
            try:
                parsed.append(json.loads(r[key]) == r["target"])
            except ValueError:
                pass
        print(
            key,
            "parseable",
            len(parsed),
            "exact",
            sum(parsed),
            "out of",
            len(test),
            flush=True,
        )


if __name__ == "__main__":
    main()
