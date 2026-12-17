"""One T4 only. Upload synthetic examples and code, then verify both models and release."""

import sys, os, json, io, zipfile, hashlib, base64
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "wave3"))
from session_train import run


def script():
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for item in [
            "specialists.py",
            "motion.py",
            "requirements.txt",
            "router/train.py",
            "router/director.py",
            "router/curriculum.json",
        ]:
            z.write(ROOT.parent / item, item)
    raw = buf.getvalue()
    return f"""import os,sys,subprocess,json,hashlib,base64,io,zipfile
from pathlib import Path
blob=base64.b64decode('{base64.b64encode(raw).decode()}')
assert hashlib.sha256(blob).hexdigest()=='{hashlib.sha256(raw).hexdigest()}'
root=Path('/content/waystone_router')
with zipfile.ZipFile(io.BytesIO(blob)) as z:z.extractall(root)
os.environ.update(TOKENIZERS_PARALLELISM='false',HF_HUB_DISABLE_TELEMETRY='1')
subprocess.run([sys.executable,'-m','pip','install','-q','-r','requirements.txt'],cwd=root,check=True)
try:
 subprocess.run([sys.executable,'-u','router/director.py'],cwd=root,check=True)
finally:
 with zipfile.ZipFile('/content/waystone_router.zip','w',zipfile.ZIP_DEFLATED) as z:
  for p in root.rglob('*'):
   if p.is_file() and p.suffix in ('.safetensors','.py','.txt','.json'):z.write(p,p.relative_to(root))
"""


def check(target):
    with zipfile.ZipFile(target) as z:
        assert z.testzip() is None
        read = lambda path: z.read("router/trained/" + path)
        meta = json.loads(read("metrics.json"))
        assert meta["device"] == "cuda"
        qwen = json.loads(read("qwen/history.json"))
        assert qwen["device"] == "cuda"
        for file, sha in [
            ("router.json", meta["sha256"]),
            ("qwen/adapter_model.safetensors", qwen["weights_sha256"]),
        ]:
            assert hashlib.sha256(read(file)).hexdigest() == sha
        scores = dict(
            compact={k: meta[k] for k in ["test", "challenge"]},
            qwen={
                k: sum(r["exact"] for r in json.loads(read("qwen/" + k + ".json")))
                for k in ["test", "challenge"]
            },
        )
        for name in [
            "router.json",
            "metrics.json",
            "test.json",
            "challenge.json",
            "qwen/test.json",
            "qwen/challenge.json",
            "qwen/system.json",
            "qwen/adapter_model.safetensors",
            "qwen/history.json",
            "qwen/adapter_config.json",
        ]:
            p = ROOT / "trained" / name
            p.parent.mkdir(exist_ok=True, parents=True)
            p.write_bytes(read(name))
        print(scores)
        return scores


if __name__ == "__main__":
    os.umask(0o077)
    run(
        Path(sys.argv[1]).resolve(),
        make_job=script,
        check=check,
        filename="waystone_router.zip",
        name_hint="two genre routers",
        limit=1200,
    )
