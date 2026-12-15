# Phase 3 plan: one content agent

Status: **draft, waiting for the owner's OK**. No code is written yet.

## Goal

An indie game dev gives Torovia a devlog (their notes on what they built). One
agent, the **Content Agent**, sits down in the Content Studio and turns it into a
week of social posts the dev can review, fix and use.

We build one job that works before adding other roles.

## What the dev does

1. Adds their game's folder to the office.
2. Presses **+** and picks **Content Agent**.
3. The first time, answers five short questions: the game, who it's for, the tone,
   where they post, and what to never say. The answers are saved as the game brief.
4. Points the agent at a devlog.
5. Watches it work, then gets seven draft posts.
6. Approves, edits or rejects each one, and copies the good ones out.

**Torovia never posts anything by itself.** The dev copies posts out by hand. That
keeps a wrong or embarrassing post from ever going out on its own.

## What the agent makes

Files go in a `torovia/` folder inside the game's own folder:

| File                       | What it is                                                            |
| -------------------------- | --------------------------------------------------------------------- |
| `brief.md`                 | The five answers                                                      |
| `drafts/<date>/posts.json` | Seven posts: day, platform, text, what picture or clip to use, source |
| `feedback.md`              | What the dev approved or rejected, and why                            |

Rules for every post:

- Each post names the devlog line it came from. No invented features, dates,
  prices, player counts or quotes.
- It fits the platform's length limit.
- No two posts make the same point.
- If the devlog is too thin for seven honest posts, the agent makes fewer and says so.
- It describes the picture or clip to use. It doesn't make images in this phase.

## Steps

Each step is small, gets its own commit, and can be tested in under 2 minutes.

### Step 1: Get the job right, with no app changes

Write the agent's instructions and a made-up sample game with three devlogs (one
good, one messy, one nearly empty). Run it from the terminal. A Python script checks
the output: number of posts, lengths, repeats, and that every source line is real.

- **You test it:** read the seven posts. Would you post them?
- **Done when:** the script passes on all three devlogs and you'd use at least 4 of
  the 7 posts from the good one.

### Step 2: Show five real indie devs

Run their real devlogs through step 1 and send them the posts by hand. No app needed.
Ask: which would you post? What's wrong with the others? What do you do now instead?
Would you pay for this every week, and how much?

- **Go on if:** at least 3 of 5 would post 3 or more of their posts after light edits,
  and at least 1 asks for the next week's.
- **If not:** change the job, not the office. Go back to step 1.

These numbers are a starting guess, not a proven bar.

### Step 3: Start a Content Agent from the office

Add a **role** choice next to the + button: "Content Agent" or "Plain agent". The
office starts Claude with that role's instructions, and remembers the role after a
restart or when a conversation is resumed.

- **You test it:** start a Content Agent, restart the office, resume it. It still
  knows its job.

### Step 4: Make the role visible

The agent shows as "Content Agent" in the Team panel and above its head, and takes a
desk in the Content Studio. If that desk is taken, it uses any free one.

- **You test it:** start one and watch where it sits.

### Step 5: Review screen

A **Drafts** panel shows each post with Copy, Edit, Approve and Reject (with a reason).

- **You test it:** approve one, edit one, reject one, reload. Your choices are kept.

### Step 6: Learn from feedback

The agent reads `feedback.md` before each new batch, so the same mistake isn't made twice.

- **You test it:** reject a post for "too many emojis", run it again, and check.

## Not in this phase

Posting or scheduling automatically, making images or video, other roles, payments,
user accounts, and hosting it online.

## Before we start

- [ ] PR #16 merged (steps 4 and 5 build on the new office and Team panel)
- [ ] Claude logged in on the Mac's terminal (run `claude`, then `/login`)
- [ ] Five indie devs to ask for step 2

Step 1 needs only the login.

## Risks

| Risk                                             | What we do                                                                     |
| ------------------------------------------------ | ------------------------------------------------------------------------------ |
| Posts sound like AI                              | Step 1 judges this before any app work; the brief includes a writing sample    |
| It makes things up about the game                | Every post must point to a real devlog line, and the script checks it          |
| Devs like the office but not the posts           | Step 2 tests the posts without showing the office                              |
| Each dev needs their own Claude login, and usage | Measure usage per batch in step 1; check Anthropic's terms before selling      |
| The agent changes the dev's game files           | It's told to write only in `torovia/`, and Claude's permission prompts stay on |

## Questions for the owner

1. Which platforms first? Suggestion: **X and Bluesky**, since short text posts are the
   simplest to judge.
2. Do you know any indie devs to ask in step 2?

## Technical notes (for whoever builds it)

- **Role list:** a new `core/src/roles.ts` with id, name, Area label and instructions.
  The browser sends only a role id. The server looks it up in the list and ignores
  unknown ids, so a web page can never send its own instructions.
- **Protocol:** add an optional `role` to `LaunchAgent` in `core/asyncapi.yaml`, then
  regenerate `messages.ts`. Sent from `webview-ui/src/hooks/useLaunchActions.ts`.
- **Launch:** `buildLaunchCommand` in `server/src/providers/hook/claude/claude.ts` adds
  `--append-system-prompt`. It must also be added on `--resume`, so the role is saved in
  `PersistedAgent` (`core/src/schemas.ts`) and with resumable conversations.
- **Seats:** `findFreeSeat` in `officeState.ts` already prefers Areas, but only by
  Directory. Add the role's Area as a stage before that. Content Studio is already an Area.
- **Drafts:** the server reads and writes only `torovia/` inside a Directory the user
  added, resolves symlinks before checking the path, validates `posts.json`, and
  refuses read-only clients.
- **Tests:** launch arguments with and without a role, unknown role, resume, seat
  choice, and paths that try to leave the folder.
