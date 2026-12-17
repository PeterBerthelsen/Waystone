"""Run the eight Colab jobs using saved CLI authorization and temporary runtime records."""

import argparse
import hashlib
import json
import os
import signal
import sys
import time
import uuid
import zipfile
from pathlib import Path

from cloud import script


class RuntimeMemory:
    def __init__(self):
        self.sessions = {}

    def get(self, name):
        return self.sessions.get(name)

    def add(self, s):
        self.sessions[s.name] = s

    def remove(self, name):
        self.sessions.pop(name, None)

    def list(self):
        return self.sessions.copy()

    def log_event(self, *args, **kwargs):
        pass


def check_archive(path):
    scores = {}
    with zipfile.ZipFile(path) as bundle:
        if bundle.testzip() is not None:
            raise ValueError("Damaged download")
        for t in (
            "cast",
            "gait",
            "world",
            "prop",
            "table",
            "arcade",
            "frontier",
            "journey",
        ):
            folder = "wave3/models/" + t + "/"
            history = json.loads(bundle.read(folder + "history.json"))
            if (
                hashlib.sha256(
                    bundle.read(folder + "adapter_model.safetensors")
                ).hexdigest()
                != history["weights_sha256"]
            ):
                raise ValueError("Weight checksum failed")
            scores[t] = json.loads(bundle.read(folder + "report.json"))["tuned"]
    return scores


def run(
    out,
    *,
    make_job=script,
    check=check_archive,
    name_hint="eight adapters",
    filename="waystone_wave3.zip",
    limit=2100,
):
    from login import configure
    from colab_cli.commands import execution, files, session
    from colab_cli.consumption import format_consumption_status

    # Colab CLI 0.8.1 keeps the AuthorizedSession on the shared client.
    # The CLI persists Google authorization in Keychain. Runtime records are temporary.
    state = configure(sys.stdin.isatty())
    state._store = RuntimeMemory()
    state._history = RuntimeMemory()
    name = "waystone-" + uuid.uuid4().hex[:10]
    out.mkdir(parents=True, exist_ok=False)
    job = out / ("train_" + Path(filename).stem + ".py")
    job.write_text(make_job())
    target = out / filename

    def stage(label, **data):
        print(label, flush=True)
        path = out / "status.json"
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(dict(stage=label, session=name, **data), indent=2))
        tmp.replace(path)

    def alarm(*_):
        raise TimeoutError("Runtime limit reached")

    signal.signal(signal.SIGALRM, alarm)
    stage("Checking Google authorization")
    try:
        info = state.client.get_consumption_user_info()
        print(format_consumption_status(info))
        before = info.paid_compute_units_balance
        if info.paid_compute_units_balance <= 0:
            stage("No compute units available")
            return
    except BaseException as e:
        stage("Sign-in failed", error=type(e).__name__)
        raise
    stage("Requesting one T4")
    try:
        signal.alarm(300)
        session.new(session=name, gpu="T4")
        signal.alarm(limit)
        stage("GPU allocated. Training " + name_hint)
        try:
            from contextlib import redirect_stdout

            class Progress:
                def write(self, line):
                    import re

                    m = re.search(
                        r"WAVE3_(BEGIN|DONE) (cast|gait|prop|world|table|frontier|arcade|journey)\b",
                        line,
                    )
                    if m:
                        with (out / "progress.txt").open("a") as f:
                            print(m[0], file=f)
                    return sys.__stdout__.write(line)

                def flush(self):
                    sys.__stdout__.flush()

                def isatty(self):
                    return False

            with redirect_stdout(Progress()):
                execution.exec_command(session=name, file=str(job), timeout=600)
        finally:
            stage("Downloading results")
            signal.alarm(180)
            files.download(
                session=name,
                remote_path="/content/" + filename,
                local_path=str(target),
            )
    except BaseException as e:
        stage("Job interrupted", error=type(e).__name__)
        raise
    finally:
        signal.alarm(0)
        if state.store.get(name):
            for attempt in range(3):
                try:
                    signal.alarm(120)
                    session.stop(session=name)
                    break
                except Exception:
                    if attempt == 2:
                        stage(
                            "Check active runtimes in Colab. Could not verify shutdown"
                        )
                        raise
                    time.sleep(2)
                finally:
                    signal.alarm(0)
            print("T4 released.", flush=True)
        balance = {}
        try:
            after = state.client.get_consumption_user_info()
            balance = dict(
                start=before,
                finish=after.paid_compute_units_balance,
                assignments_after=after.assignments_count,
            )
        except Exception:
            pass
        state._client = None
    try:
        scores = check(target)
    except Exception:
        stage("Session closed. Incomplete results")
        raise
    stage(
        "Complete. T4 released and verified " + name_hint,
        scores=scores,
        balance=balance,
    )
    print(out)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    os.umask(0o077)
    # configure(False) uses only saved authorization in a noninteractive process.
    try:
        run(args.destination.resolve())
    except BaseException as e:
        print(
            "Stopped:",
            type(e).__name__,
            "Check the messages above. Keep Google codes private.",
            file=sys.stderr,
        )
        raise SystemExit(1)
