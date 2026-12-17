"""One local process per build. Load the shared Qwen backbone only once."""

import json
import os
import sys
from pathlib import Path

from peft import PeftModel

from motion import ACTIONS, STYLES, predict
from specialists import ROOT, available, check_weights, digest, infer, load, read, spec


def advise(req):
    tok, model = load()
    output = {}
    folder = Path(os.environ.get("WAYSTONE_MODELS", ROOT))
    adapters = folder / "adapters"
    for task, text in req["queries"].items():
        if (
            task not in available()
            or not isinstance(text, str)
            or not 0 < len(text) <= 1800
        ):
            raise ValueError("Invalid query")
        d = spec(task)
        rep = check_weights(adapters, task, folder / "data")
        net = PeftModel.from_pretrained(model, str(adapters / task)).eval()
        try:
            probs = infer(tok, net, d, [text])[0].softmax(-1)
        finally:
            net.unload()
            if hasattr(model, "peft_config"):
                del model.peft_config
        labels = list(d["options"])
        top = labels[int(probs.argmax())]
        # A retrospective pilot screen, not a claim of production readiness.
        eligible = (
            rep["trained"]["correct"] > rep["baseline"]["correct"]
            and rep["trained"]["accuracy"] >= 0.6666
            and float(probs.max()) >= 0.70
        )
        output[task] = dict(
            input=text,
            choice=top,
            selected=top if eligible else None,
            scores={k: round(float(v), 4) for k, v in zip(labels, probs)},
        )
    if req.get("action"):
        action = req["action"]
        style = req.get("style") or output["performance"]["selected"] or "neutral"
        assert action in ACTIONS and style in STYLES
        path = folder / "motion_adapter"
        if read(path / "history.json")["weights_sha256"] != digest(
            path / "adapter_model.safetensors"
        ):
            raise ValueError("Motion weights mismatch")
        net = PeftModel.from_pretrained(model, str(path)).eval()
        prompt = f"Make a {style} {action}."
        raw = predict(tok, net, [prompt])[0]
        output["motion"] = dict(input=prompt, raw=raw, style=style)
    return output


if __name__ == "__main__":
    print(json.dumps(advise(json.load(sys.stdin))))
