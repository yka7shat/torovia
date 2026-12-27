#!/usr/bin/env python3
"""Torovia: run the Content Agent on one game brief and one devlog, by hand.

    python3 scripts/torovia/run_content_agent.py \\
        --brief content/samples/lowtide-mail/brief.md \\
        --devlog content/samples/lowtide-mail/devlogs/2026-11-08.md \\
        --out content/samples/lowtide-mail/torovia/drafts/2026-12-15/posts.json

    ... --dry-run        print what would be sent; call nothing

What it does:
  1. Copies the brief and the devlog (and feedback.md, if it sits next to the
     brief) into a fresh temporary folder, so the agent cannot touch the game's
     files.
  2. Runs Claude once in that folder with the Content Agent instructions
     (content/roles/content-agent.md) appended to its system prompt. Only the
     Read and Write tools are allowed: no shell, no web, no posting.
  3. Copies the resulting posts.json to --out and checks it with check_posts.py
     (strict: style warnings fail too).

Needs Claude Code logged in on this Mac (run `claude`, then `/login`).
Exit codes: 0 draft written and passed the check; 1 the run or the check
failed; 2 the agent is not logged in or could not be started.
"""

import argparse
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))

import check_posts  # noqa: E402

INSTRUCTIONS = ROOT / "content" / "roles" / "content-agent.md"

PROMPT = """Read brief.md and devlog.md in this folder and write the draft posts to posts.json in this folder.

Files here:
- brief.md: the game brief
- devlog.md: the one devlog to turn into posts
- feedback.md: only if it exists; read it first and follow it

Write only posts.json. Do not edit brief.md or devlog.md. When you are done, reply with one line saying how many posts you wrote and why, or, if fewer than 7, the reason that goes in "notes"."""


def build_command(claude, prompt, instructions, model=None, allowed_tools="Read,Write"):
    cmd = [
        claude,
        "-p",
        prompt,
        "--append-system-prompt",
        instructions,
        "--allowedTools",
        allowed_tools,
        "--output-format",
        "text",
    ]
    if model:
        cmd += ["--model", model]
    return cmd


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Run the Content Agent on one brief and one devlog."
    )
    parser.add_argument("--brief", required=True, help="path to the game brief (brief.md)")
    parser.add_argument("--devlog", required=True, help="path to the devlog to turn into posts")
    parser.add_argument("--out", required=True, help="where to save the draft posts.json")
    parser.add_argument("--feedback", help="optional feedback.md; default: feedback.md beside the brief")
    parser.add_argument("--model", help="optional Claude model name")
    parser.add_argument("--timeout", type=int, default=600, help="seconds before giving up (default 600)")
    parser.add_argument("--claude", default="claude", help="Claude Code program (default: claude)")
    parser.add_argument("--dry-run", action="store_true", help="print the prompt and stop; no Claude call")
    parser.add_argument("--no-strict", action="store_true", help="do not fail on style warnings")
    args = parser.parse_args(argv)

    brief = Path(args.brief)
    devlog = Path(args.devlog)
    instructions = INSTRUCTIONS.read_text(encoding="utf-8")
    feedback = Path(args.feedback) if args.feedback else brief.parent / "feedback.md"
    feedback = feedback if feedback.is_file() else None

    if args.dry_run:
        prompt = PROMPT + ("\n\n(feedback.md is present: " + feedback.name + ")" if feedback else "")
        print("cwd: <temporary folder holding brief.md and devlog.md>")
        cmd = build_command(args.claude, prompt, instructions, args.model)
        shown = [c if len(c) < 80 else c[:77] + "..." for c in cmd]
        print("command:", " ".join(repr(c) for c in shown))
        print("--- prompt ---")
        print(prompt)
        print("--- instructions (%d characters) ---" % len(instructions))
        print(instructions[:600] + ("\n..." if len(instructions) > 600 else ""))
        return 0

    missing = [str(p) for p in (brief, devlog, INSTRUCTIONS) if not p.is_file()]
    if missing:
        print("FAIL  missing file(s): " + ", ".join(missing), file=sys.stderr)
        return 2

    with tempfile.TemporaryDirectory(prefix="torovia-content-") as tmp:
        work = Path(tmp)
        shutil.copyfile(brief, work / "brief.md")
        devlog_name = "devlog" + (devlog.suffix or ".md")
        shutil.copyfile(devlog, work / devlog_name)
        prompt = PROMPT.replace("devlog.md", devlog_name)
        if feedback:
            shutil.copyfile(feedback, work / "feedback.md")

        cmd = build_command(args.claude, prompt, instructions, args.model)
        try:
            run = subprocess.run(
                cmd,
                cwd=work,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                timeout=args.timeout,
            )
        except FileNotFoundError:
            print(
                f"FAIL  can't find '{args.claude}'. Install Claude Code, then run `claude` and `/login`.",
                file=sys.stderr,
            )
            return 2
        except subprocess.TimeoutExpired:
            print(f"FAIL  Claude did not finish in {args.timeout} seconds.", file=sys.stderr)
            return 1

        reply = (run.stdout or "").strip()
        if run.returncode != 0:
            print(f"FAIL  Claude exited with code {run.returncode}:", file=sys.stderr)
            print(reply[-1500:], file=sys.stderr)
            if "not logged in" in reply.lower() or "/login" in reply.lower():
                print("      Run `claude`, then `/login`, and try again.", file=sys.stderr)
            return 2
        draft = work / "posts.json"
        if not draft.is_file():
            print("FAIL  Claude finished but wrote no posts.json. Its reply:", file=sys.stderr)
            print(reply[-1500:] or "(empty)", file=sys.stderr)
            return 1
        if reply:
            print("agent:", reply.splitlines()[-1][:300])

        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(draft, out)

    errors, warnings, count = check_posts.check_files(
        out, devlog, brief, strict=not args.no_strict
    )
    failed = bool(errors) or (not args.no_strict and bool(warnings))
    print(f"{'FAIL' if failed else 'OK'}  {out}  ({count if count is not None else '?'} post(s))")
    for warning in warnings:
        print(f"  {'ERROR' if not args.no_strict else 'WARN '}  {warning}")
    for error in errors:
        print(f"  ERROR  {error}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
