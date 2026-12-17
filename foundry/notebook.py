"""Build the uploadable, self-contained Colab notebook from audited source."""

import base64
import hashlib
import json
from io import BytesIO
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parent
parts = [
    "catalog.json",
    "curriculum.py",
    "specialists.py",
    "motion.py",
    "advise.py",
    "requirements.txt",
    "corrections.py",
]
blob = BytesIO()
with ZipFile(blob, "w", ZIP_DEFLATED) as z:
    for part in parts:
        z.write(ROOT / part, part)
data = blob.getvalue()
cells = []


def add(kind, s):
    cell = dict(
        id="waystone-%02d" % len(cells),
        cell_type=kind,
        metadata={},
        source=s.strip().splitlines(keepends=True),
    )
    if kind == "code":
        cell.update(outputs=[], execution_count=None)
    cells.append(cell)


def md(s):
    add("markdown", s)


def code(s):
    add("code", s)


md("""
# Waystone · Train small game specialists
Select **Runtime → Change runtime type → GPU** in Colab. Check your compute unit balance and rate before connecting. The default pilot trains three adapters. Choose **all** below for all 50 choice adapters and one motion generator. Run the cells in order, download your results, then disconnect and delete the runtime. The time check below cannot cap Colab billing.

The training source and synthetic curriculum are embedded. The runtime downloads [Qwen2.5 0.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct) from Hugging Face and installs Python libraries. No API keys, Drive mount, external trainer, or background jobs. Runtime storage is temporary. The models use a shared frozen backbone and PEFT adapters. No game assets are uploaded.
""")
code("""
#@title 1 · Choose the workload
suite = "pilot" #@param ["pilot","all","powers","general","motion","custom"]
custom = "art, performance, power_farm" #@param {type:"string"}
add_examples = False #@param {type:"boolean"}
restore_download = False #@param {type:"boolean"}
minutes_before_next_job_stops = 25 #@param {type:"integer"}
epochs_choice = 48 #@param {type:"integer"}
epochs_motion = 6 #@param {type:"integer"}
run_name = "first-run" #@param {type:"string"}
import sys, os, json, time, io, hashlib, zipfile, subprocess, base64, re
from pathlib import Path
import torch
assert torch.cuda.is_available(), "Choose a GPU runtime before training."
assert re.fullmatch(r"[a-zA-Z0-9_-]{1,48}",run_name)
assert 1<=epochs_choice<=150 and 1<=epochs_motion<=20 and minutes_before_next_job_stops>0
print(torch.cuda.get_device_name(0), "·", round(torch.cuda.get_device_properties(0).total_memory/2**30,1), "GiB")
root = Path("/content/waystone")/run_name
root.mkdir(exist_ok=True,parents=True)
os.chdir(root)
os.environ.update(TOKENIZERS_PARALLELISM="false",HF_HUB_DISABLE_TELEMETRY="1")
""")
md("""## 2 · Prepare the training files
The compressed cell below contains only the seven source files listed in its output. Inspect them in Colab's Files pane. The same source ships in the local kit. Use a new run name when changing the training settings or the data. The trainer skips already completed tasks in the current run.""")
code(
    '''#@title Extract the trainer and curriculum
payload=base64.b64decode("'''
    + base64.b64encode(data).decode()
    + '''")
assert hashlib.sha256(payload).hexdigest()=="'''
    + hashlib.sha256(data).hexdigest()
    + """"
with zipfile.ZipFile(io.BytesIO(payload)) as z:
    for name in z.namelist():
        assert Path(name).name==name
        Path(name).write_bytes(z.read(name))
        print(name)
"""
)
code("""
#@title Install pinned training libraries and build the examples
def execute(*args):
    subprocess.run([sys.executable,"-u",*map(str,args)],check=True,cwd=root)
execute("-m","pip","install","-q","-r","requirements.txt")
execute("curriculum.py")
available=sorted(p.stem for p in Path("data").glob("*.json"))
power=[t for t in available if t.startswith("power_")]
general=[t for t in available if t not in power]
selected={"pilot":["art","performance","power_farm"],"all":available+["motion"],
          "powers":power,"general":general,"motion":["motion"],
          "custom":[s.strip() for s in custom.split(",") if s.strip()]}[suite]
assert selected and set(selected)<=set(available+["motion"])
print("Selected",len(selected),selected)
""")
md("""## 3 · Optional resume
To continue after losing a runtime, choose **restore_download** in cell 1 and upload a results ZIP from this notebook. Only restore your own runs. Finished tasks are skipped. An interrupted task restarts from the beginning. Use the same training settings. Files in this run take priority.

For fresh human corrections, select **add_examples** with a fresh run name. Upload one UTF-8 JSONL file. Each line should contain one choice label from the corresponding data file, such as `{"task":"art","text":"Set it high on a snowy ridge","label":"alpine"}`. Include that task in your suite. These examples become training rows. Exact overlaps with held-out phrases are rejected. The ZIP includes your text. Keep private information out. Restores automatically reuse the previous corrections.""")
code("""
#@title Restore completed jobs if selected
from google.colab import files
if restore_download:
    uploaded=files.upload()
    assert len(uploaded)==1
    with zipfile.ZipFile(io.BytesIO(next(iter(uploaded.values())))) as z:
        assert sum(i.file_size for i in z.infolist())<100_000_000
        for name in z.namelist():
            p=Path(name)
            if name=="corrections.jsonl" and not p.exists():p.write_bytes(z.read(name))
            if p.name not in {"adapter_config.json","adapter_model.safetensors","predictions.json","report.json","history.json","motion_data.json"}: continue
            if not ((len(p.parts)==3 and p.parts[0]=="adapters" and p.parts[1] in available) or
                    (len(p.parts)==2 and p.parts[0]=="motion_adapter")):continue
            p.parent.mkdir(parents=True,exist_ok=True)
            if not p.exists():p.write_bytes(z.read(name))
if add_examples:
    assert not restore_download and not Path("adapters").exists(), "Use a fresh run for new labels."
    uploaded=files.upload()
    assert len(uploaded)==1
    Path("corrections.jsonl").write_bytes(next(iter(uploaded.values())))
if Path("corrections.jsonl").exists():
    execute("corrections.py","corrections.jsonl")
print("Working directory",root)
""")
md("""## 4 · Train sequentially
The GPU computes frozen features once for each choice task. The small projection fits on CPU. The motion job trains six transformer layers with LoRA on the GPU. No job starts after the time threshold. A running job can finish later. Rerun this cell to continue. You can interrupt training and run the download cell while still connected.""")
code("""
#@title Fit and export adapters
def completed(t):
    if t=="motion":return Path("motion_adapter/predictions.json").exists()
    return Path("adapters",t,"report.json").exists()
def archive():
    with zipfile.ZipFile("waystone-results.zip","w",zipfile.ZIP_DEFLATED) as z:
        for t in available+["motion"]:
            if not completed(t):continue
            folder=Path("motion_adapter") if t=="motion" else Path("adapters",t)
            for p in sorted(folder.iterdir()):
                if p.suffix in (".safetensors",".json"):z.write(p)
        for p in sorted(Path("data").glob("*.json")):z.write(p)
        for name in ("catalog.json","curriculum.py","specialists.py","advise.py","motion.py","requirements.txt","corrections.py"):z.write(name)
        if Path("corrections.jsonl").exists():z.write("corrections.jsonl")
        z.writestr("run.json",json.dumps(dict(selected=selected,epochs_choice=epochs_choice,epochs_motion=epochs_motion)))
start=time.monotonic()
try:
    for name in selected:
        if completed(name):
            print("Already trained",name)
            continue
        if time.monotonic()-start>=60*minutes_before_next_job_stops:
            print("Time threshold reached before",name)
            break
        print("Training",name,flush=True)
        if name=="motion":execute("motion.py","train","--epochs",epochs_motion,"--batch",4)
        else:execute("specialists.py","train","--tasks",name,"--epochs",epochs_choice,"--cache","features")
        archive()
finally:
    archive()
""")
md("""## 5 · Review scores and try a prompt
Each score compares the same constrained choices with and without an adapter. These small synthetic tests estimate phrase recognition. They do not measure how fun a game is. Motion evaluation holds out action and style pairings. Use the local Waystone validator to check outputs before applying them.""")
code("""
#@title Review and sample
prompt="Set it in a village surrounded by snowy peaks." #@param {type:"string"}
done=[t for t in selected if completed(t) and t!="motion"]
for t in done:
    r=json.loads(Path("adapters",t,"report.json").read_text())
    print(t,r["baseline"]["correct"],"→",r["trained"]["correct"],"/",r["trained"]["total"])
if done:execute("specialists.py","infer","--tasks",*done[:3],"--text",prompt)
if "motion" in selected and completed("motion"):
    execute("motion.py","infer","--text","Make a joyful Jump.")
""")
code("""
#@title 6 · Download before disconnecting
archive()
files.download("waystone-results.zip")
print("After the download finishes, disconnect and delete your runtime.")
""")
md(
    """Keep the archive. It includes all completed jobs and their inference code. On your computer unzip into a new folder, install PyTorch and the pinned requirements, then run the included Python scripts. A complete **all** run can be used with the local game builder by setting WAYSTONE_MODELS to the extracted folder. Check scores before replacing an existing run."""
)
nb = dict(
    nbformat=4,
    nbformat_minor=5,
    metadata=dict(
        kernelspec=dict(display_name="Python 3", language="python", name="python3"),
        accelerator="GPU",
        colab=dict(name="Waystone-Foundry.ipynb"),
    ),
    cells=cells,
)
for c in cells:
    if c["cell_type"] == "code":
        compile("".join(c["source"]), c["id"], "exec")
(ROOT / "Waystone-Foundry.ipynb").write_text(
    json.dumps(nb, ensure_ascii=False, indent=1) + "\n"
)
