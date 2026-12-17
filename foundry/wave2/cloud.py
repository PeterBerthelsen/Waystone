"""Pack a self-contained notebook or train one bounded batch via Google's CLI."""

import argparse
import base64
import hashlib
import io
import json
import subprocess
import time
import uuid
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FILES = [
    "specialists.py",
    "requirements.txt",
    "motion.py",
    "wave2/courses.py",
    "wave2/expand.py",
    "wave2/wave.py",
]


def sources():
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for p in FILES:
            z.write(ROOT.parent / p, p)
    return buf.getvalue()


def script(expanded=True, minutes=25):
    blob = sources()
    return f"""import zipfile,base64,hashlib,io,subprocess,sys,os
from pathlib import Path
work=Path('/content/waystone_wave2')
work.mkdir(exist_ok=True)
payload=base64.b64decode('{base64.b64encode(blob).decode()}')
assert hashlib.sha256(payload).hexdigest()=='{hashlib.sha256(blob).hexdigest()}'
with zipfile.ZipFile(io.BytesIO(payload)) as z:
    z.extractall(work)
def run(*args):
    subprocess.run([sys.executable,'-u',*args],cwd=work,check=True)
os.environ.update(HF_HUB_DISABLE_TELEMETRY='1',TOKENIZERS_PARALLELISM='false')
run('-m','pip','install','-q','-r','requirements.txt')
run('-c','import torch; assert torch.cuda.is_available(), "Select a Colab GPU runtime"; print(torch.cuda.get_device_name(0))')
def archive():
    with zipfile.ZipFile('/content/waystone_wave2.zip','w',zipfile.ZIP_DEFLATED) as z:
        for p in work.rglob('*'):
            if p.is_file() and p.suffix in ('.py','.txt','.json','.safetensors') and '__pycache__' not in p.parts:z.write(p,p.relative_to(work))
try:
    run('wave2/wave.py','train','--out','wave2/models','--resume','--batch','8','--epochs','6','--minutes','{minutes}',*(['--expanded'] if {expanded!r} else []))
finally:archive()
reports=list((work/'wave2/models').glob('*/report.json'))
print(len(reports),'of 5 checkpoints complete.')
for r in sorted(reports):print(r.parent.name,r.read_text())
"""


def notebook(out):
    cells = []

    def cell(what, body):
        v = dict(
            id="wave2-" + str(len(cells)),
            cell_type=what,
            metadata={},
            source=body.splitlines(True),
        )
        if what == "code":
            compile(body, "cell", "exec")
            v.update(execution_count=None, outputs=[])
        cells.append(v)

    cell(
        "markdown",
        """# Waystone · Five generative specialists
Choose a GPU under **Runtime → Change runtime type**. Check your available compute units. Run the two code cells in order. This notebook trains the expanded curriculum on a shared Qwen2.5-0.5B-Instruct base, with a fresh LoRA for each job. It includes the source and synthetic examples. No Google Drive access is needed.

The trainer downloads the open model from Hugging Face. It stops starting new jobs after 25 minutes. A started job may finish after that point. This timer cannot cap account usage. Rerun the training cell on the same runtime to skip completed tasks. Download before disconnecting and deleting the runtime. An interrupted job restarts from the beginning.""",
    )
    cell("code", script())
    cell(
        "code",
        """from google.colab import files
files.download('/content/waystone_wave2.zip')""",
    )
    cell(
        "markdown",
        """Unzip the results locally. Set WAVE_MODELS to the absolute path of the extracted wave2/models folder when building in Waystone. Check each report before use. The models emit structured plans. The engine and Blender integration run on your computer.""",
    )
    out.write_text(
        json.dumps(
            dict(
                nbformat=4,
                nbformat_minor=5,
                metadata=dict(
                    accelerator="GPU",
                    kernelspec=dict(
                        name="python3", display_name="Python 3", language="python"
                    ),
                ),
                cells=cells,
            ),
            indent=1,
        )
    )


def launch(out):
    out.mkdir(parents=True, exist_ok=False)
    name = "waystone-" + uuid.uuid4().hex[:10]
    job = out / "train_wave2.py"
    job.write_text(script())
    print("Starting one T4 session", name, flush=True)

    def cli(action, *args, timeout=150):
        subprocess.run(
            ["colab", action, "-s", name, *map(str, args)], check=True, timeout=timeout
        )

    cli("new", "--gpu", "T4", timeout=300)
    target = out / "waystone_wave2.zip"
    try:
        try:
            cli("exec", "--timeout", "360", "-f", job, timeout=2100)
        finally:
            cli("download", "/content/waystone_wave2.zip", target, timeout=180)
    finally:
        try:
            cli("stop")
        except subprocess.SubprocessError:
            time.sleep(2)
            cli("stop")
    with zipfile.ZipFile(target) as z:
        assert z.testzip() is None
        for t in ["model", "rig", "level", "enemy", "test"]:
            print(t, json.loads(z.read("wave2/models/" + t + "/report.json")))


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument(
        "--launch", type=Path, help="New local directory to receive a single T4 job"
    )
    a = p.parse_args()
    if a.launch:
        launch(a.launch.resolve())
    else:
        notebook(ROOT / "Waystone-Wave2.ipynb")
