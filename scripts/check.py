#!/usr/bin/env python3
"""Torovia: run every check with one command and print a short summary.

    python3 scripts/check.py            lint, types, tests and build
    python3 scripts/check.py --quick    lint, types and webview tests only

Prints one line per check. When one fails, its last error lines are shown and
the full output is saved in the system temp folder. Exits 1 if anything failed.
"""
import argparse
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ANSI = re.compile(r"\x1b\[[0-9;]*[A-Za-z]")
ERROR = re.compile(r"\berror\b|✖|FAIL|AssertionError|not ok", re.I)
TOTAL = re.compile(r"^\s*Tests\s+.*\d+ (passed|failed)|^# (pass|fail) \d+")

# The build step repeats lint and types, so the full run leaves those to it.
BUILD = ("build (with lint and types)", ["npm", "run", "build"])
QUICK = [
    ("lint", ["npm", "run", "lint"]),
    ("types", ["npm", "run", "check-types"]),
    ("webview types", ["npx", "--prefix", "webview-ui", "tsc", "-b", "webview-ui"]),
    ("webview tests", ["npm", "run", "test:webview"]),
]
FULL = [BUILD, ("all tests", ["npm", "test"])]


def run(name, command):
    start = time.time()
    try:
        result = subprocess.run(
            command, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True
        )
    except FileNotFoundError:
        sys.exit(f"Can't find '{command[0]}'. Load Node first (nvm), then try again.")
    lines = ANSI.sub("", result.stdout).splitlines()
    ok = result.returncode == 0
    totals = "; ".join(" ".join(line.split()) for line in lines if TOTAL.search(line))
    print(f"{'PASS' if ok else 'FAIL'}  {name}  {time.time() - start:.0f}s  {totals}".rstrip(), flush=True)
    if not ok:
        log = Path(tempfile.gettempdir()) / f"torovia-{name.split()[0]}.log"
        log.write_text("\n".join(lines))
        for line in ([l for l in lines if ERROR.search(l)] or lines)[-12:]:
            print("      " + line.strip()[:200])
        print(f"      full output: {log}")
    return ok


def main():
    parser = argparse.ArgumentParser(description="Run Torovia's checks, print a short summary.")
    parser.add_argument("--quick", action="store_true", help="skip the build and server tests")
    steps = QUICK if parser.parse_args().quick else FULL
    results = [run(*step) for step in steps]
    print("ALL PASSED" if all(results) else f"{results.count(False)} FAILED")
    sys.exit(0 if all(results) else 1)


if __name__ == "__main__":
    main()
