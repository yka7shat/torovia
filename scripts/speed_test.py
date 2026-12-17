#!/usr/bin/env python3
"""Torovia: measure how fast the 3D office draws, by day and by night.

    python3 scripts/speed_test.py                 8 demo agents, 3 samples each
    python3 scripts/speed_test.py --agents 0      an empty office
    python3 scripts/speed_test.py --shots DIR     also save a picture of each

Two numbers per scene: "fps" as you would see it (Chrome stops at the screen's
rate, usually 60), and "uncapped", the most the machine could draw, which shows
a slowdown long before fps drops. Uses demo data on 127.0.0.1 only; starts its
own preview and stops it afterwards. Exits 1 if either number is under --min
(default 55). When Chrome itself holds an empty page below that (it can on a low
battery), fps only has to keep up with the empty page, and a note says so.
Compare numbers only from the same machine, with nothing heavy running.
"""
import argparse
import json
import os
import signal
import statistics
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORT = 5198
URL = f"http://127.0.0.1:{PORT}/"
SCENES = [("day", 13), ("night", 21)]


def up():
    try:
        urllib.request.urlopen(URL, timeout=1).close()
        return True
    except OSError:
        return False


def probe(**options):
    result = subprocess.run(
        ["node", "scripts/speed-probe.mjs", json.dumps({"url": URL, **options})],
        cwd=ROOT, capture_output=True, text=True, timeout=300,
    )
    if result.returncode:
        sys.exit("Speed probe failed:\n" + "\n".join(result.stderr.strip().splitlines()[:6]))
    return json.loads(result.stdout.strip().splitlines()[-1])


def main():
    parser = argparse.ArgumentParser(description="Measure the 3D office's frame rate.")
    parser.add_argument("--agents", type=int, default=8)
    parser.add_argument("--runs", type=int, default=3)
    parser.add_argument("--settle", type=float, default=10, help="seconds for agents to sit down")
    parser.add_argument("--min", type=float, default=55)
    parser.add_argument("--shots", type=Path, help="folder for pictures")
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    if up():
        sys.exit(f"Port {PORT} is already in use; stop that first.")
    server = subprocess.Popen(
        ["npx", "vite", "--host", "127.0.0.1", "--port", str(PORT), "--strictPort"],
        cwd=ROOT / "webview-ui", stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        start_new_session=True,
    )
    slow = False
    try:
        for _ in range(60):
            if up():
                break
            time.sleep(0.5)
        else:
            sys.exit("The preview didn't start.")
        for name, hour in SCENES:
            common = dict(hour=hour, agents=args.agents, runs=args.runs, settle=args.settle)
            shot = str((args.shots / f"{name}.png").resolve()) if args.shots else None
            seen = probe(uncapped=False, shot=shot, **common)
            most = probe(uncapped=True, shot=None, **common)
            fps = [s["fps"] for s in seen["samples"]]
            middle = statistics.median(fps)
            uncapped = statistics.median(s["fps"] for s in most["samples"])
            limit = seen["limit"]
            bad = middle < min(args.min, limit * 0.9) or uncapped < args.min
            slow = slow or bad
            print(
                f"{'SLOW' if bad else 'OK  '}  {name:5}  fps {middle:.0f}"
                f" (lowest {min(fps):.0f})"
                f"  uncapped {uncapped:.0f}"
                f"  draws/frame {seen['samples'][-1]['draws']}"
                f"  errors {len(seen['errors'])}",
                flush=True,
            )
            if limit < args.min:
                print(f"      note: Chrome holds even an empty page to {limit:.0f} fps (low battery?)")
            for error in seen["errors"]:
                print("      " + error[:200])
    finally:
        os.killpg(server.pid, signal.SIGTERM)
        server.wait()
    sys.exit(1 if slow else 0)


if __name__ == "__main__":
    main()
