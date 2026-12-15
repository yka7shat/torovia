# Agent work log: Content Agent job and office roles

Branch `feature/content-agent-build` (worktree `.claude/worktrees/agents`), built
on `feature/content-agent` + `feature/voxel-campus`. Plan:
`docs/torovia/phase-3-content-agent.md`. Owner approved steps 1, 3, 4 plus extras.

## 2026-12-15 — Part A: the Content Agent job (step 1)

**Claude login check.** One tiny call (`claude -p "Reply with exactly: OK"` in a
temp folder) answered `Not logged in · Please run /login`. Claude Code 2.1.346
is installed but not logged in. Per the task, the writing is marked
**UNTESTED**: the instructions were not run against the real model, so nobody
has judged seven real posts yet. No login was attempted.

**What was built.**

- `content/roles/content-agent.md`: the instructions. Input: game brief +
  one devlog (+ `feedback.md` when present). Output: one `posts.json` with up
  to 7 posts (`day`, `platform`, `text`, `media`, `source`, plus top-level
  `notes` whenever fewer than 7). Honesty rules (one real devlog line per
  post, one post per line, no invented features/dates/prices/numbers/links/
  quotes, thin devlog → fewer posts + reason), voice rules (first-person indie
  dev, concrete, no hype words, no announcement-speak, no hashtag/emoji piles,
  no engagement bait, no markdown, no two posts on one point), media rules and
  a self-check list.
- Sample game `content/samples/lowtide-mail/`: `brief.md` (five answers plus a
  writing sample and a "never say" list) and three devlogs: good
  (`2026-11-08.md`, 8 concrete facts), messy (`2026-11-15.md`, bullets, typos,
  TODOs, 4 usable facts), nearly empty (`2026-11-22.md`, 3 sentences).
- `scripts/torovia/check_posts.py`: hard rules = valid JSON and shape, 0–7
  posts, <7 needs `notes`, day 1–7, platform `x`/`bluesky`, X ≤ 280 / Bluesky
  ≤ 300 characters, source is an exact trimmed whole devlog line and is not
  reused, exact/near-repeat detection (shared content words ≥ 50% or wording
  ≥ 72% alike), media prefix + description, and no invented digits, links or
  multi-word quotes (must appear in the devlog or brief; links/numbers may
  also come from the brief). Warnings (fail only with `--strict`): hype words,
  hashtag pile, hashtags on Bluesky, emoji pile, markdown, `!!`, two posts on
  the same platform on the same day.
- `scripts/torovia/test_check_posts.py`: 47 tests. Good seven-post draft and
  thin/messy/zero-post drafts pass; every bad example above is caught.
- `scripts/torovia/run_content_agent.py`: runs Claude once in a temp folder
  holding copies of the brief and devlog, with the instructions appended to the
  system prompt and only Read + Write tools; copies `posts.json` out and runs
  the checker with `--strict`. `--dry-run` works and prints the prompt.
  A real invocation against the not-logged-in CLI fails cleanly with exit 2 and
  the `/login` hint.

**Tested:** `python3 scripts/torovia/test_check_posts.py` → 47 tests OK.
Runner dry-run OK. Runner real call → "Not logged in" handled.
**Untested:** the writing itself (no model run happened).

**Decisions.** Character counts are Unicode code points (plain `len()`), which
is conservative for emoji. Post days are 1–7 and two posts on the same platform
and day are only a warning so a good draft is not failed on scheduling taste.
Style is a warning by default and an error under `--strict` (the runner uses
`--strict`). The seven-post draft inside the tests is a test fixture, not an
agent run.
