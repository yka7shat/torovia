# Content Agent: instructions, sample game and checker

This folder holds the **Content Agent** job (Phase 3, step 1): the instructions it
follows, a made-up sample game with three devlogs to try it on, and the script
that checks its drafts.

> **Status of the writing: UNTESTED.** Claude Code was not logged in on this Mac
> when this was built (`claude -p` answers "Not logged in · Please run /login"),
> so the instructions have **not** been run against the real model yet. What
> _is_ tested: the checker, its 47 tests, the runner's prompt assembly and its
> not-logged-in error.

## What is here

| Path                                         | What it is                                                                                                                                                                                  |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `roles/content-agent.md`                     | The Content Agent's instructions. The office appends this exact text to Claude's system prompt; the server copies it into `core/src/roles.ts` (a server test fails if the two drift apart). |
| `samples/lowtide-mail/brief.md`              | Made-up game brief for "Lowtide Mail" (the five answers: game, who it's for, tone + writing sample, where they post, never say).                                                            |
| `samples/lowtide-mail/devlogs/2026-11-08.md` | The good devlog: eight concrete things, enough for seven posts.                                                                                                                             |
| `samples/lowtide-mail/devlogs/2026-11-15.md` | The messy devlog: bullets, typos, TODO items, three or four usable facts.                                                                                                                   |
| `samples/lowtide-mail/devlogs/2026-11-22.md` | The nearly empty devlog: three sentences, one real thing (a save bug won).                                                                                                                  |
| `scripts/torovia/check_posts.py`             | The checker.                                                                                                                                                                                |
| `scripts/torovia/test_check_posts.py`        | Tests: good drafts pass, bad ones are caught.                                                                                                                                               |
| `scripts/torovia/run_content_agent.py`       | Runs Claude once on a brief + devlog in a temp folder, saves `posts.json`, then runs the checker.                                                                                           |

## Check a draft

```sh
python3 scripts/torovia/check_posts.py content/samples/lowtide-mail/torovia/drafts/2026-12-15/posts.json \
  --devlog content/samples/lowtide-mail/devlogs/2026-11-08.md \
  --brief content/samples/lowtide-mail/brief.md
```

Add `--strict` to make style warnings (hype words, hashtag or emoji piles,
markdown, double punctuation, two posts on one platform on one day) fail too.
The runner uses `--strict`.

What it fails on:

- not a JSON file, or not the agreed shape (top-level `game`, `devlog`, `posts`,
  optional `notes`; each post `day`, `platform`, `text`, `media`, `source`)
- more than 7 posts; fewer than 7 without a non-empty `notes` saying why
- `day` not a whole number 1–7; `platform` not `x` or `bluesky`
- text over 280 characters on X or 300 on Bluesky
- a `source` that is not one whole line of the devlog (trimmed, exact), a
  multi-line source, or two posts citing the same line
- two posts with the same text, or nearly the same words (repeat check)
- `media` not starting with `image: `, `clip: ` or `none: `, or with no
  description after it
- a number, a link or a multi-word quote in the post text that is not in the
  devlog (or the brief, for links and numbers) — catches invented facts

## Run the tests

```sh
python3 scripts/torovia/test_check_posts.py
```

## Run the agent by hand

```sh
# 1. See what would be sent (no Claude call):
python3 scripts/torovia/run_content_agent.py \
  --brief content/samples/lowtide-mail/brief.md \
  --devlog content/samples/lowtide-mail/devlogs/2026-11-08.md \
  --out content/samples/lowtide-mail/torovia/drafts/2026-12-15/posts.json --dry-run

# 2. Run it for real (needs `claude` logged in: run `claude`, then `/login`):
python3 scripts/torovia/run_content_agent.py \
  --brief content/samples/lowtide-mail/brief.md \
  --devlog content/samples/lowtide-mail/devlogs/2026-11-08.md \
  --out content/samples/lowtide-mail/torovia/drafts/2026-12-15/posts.json
```

The runner copies the brief and devlog into a temporary folder so the agent
cannot touch the game's files, allows only the Read and Write tools, and runs
the checker afterwards. It never posts anything.

## Sample draft in the tests

`test_check_posts.py` contains a hand-written seven-post draft for the good
devlog. It is a **test fixture** (it proves the checker accepts a clean draft),
not a real agent run, and it is not a promise of what the model will write.
