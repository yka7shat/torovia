# Torovia goals (reconciled 2026-12-18)

This note replaces the conflicting goal lines in the older copies (`~/torovia`,
`~/tara-hq2`). When another note disagrees, this one wins.

## What Torovia is

A command center where people watch and manage their AI agents as characters in
a customizable 3D voxel office. It is for solo founders, creators, agencies,
builders and teams: not only indie game developers or marketing teams.

A fresh user should understand what Torovia does within 10 seconds of opening it.

## Decisions already made

- **Tara chat is the main chat.** It answers through Claude Code signed in on
  the owner's Mac (`server/src/taraChat.ts`). ChatGPT stays listed as "not
  connected yet".
- The old "Tara manager" engine (commit `ec70c32`) was an experiment. Do not
  bring it back.
- **Minimal style in daylight is the default.** Blocky, Realistic and Clay stay
  as choices.
- Colours and furniture never change when the style or the lighting changes.
  Only the look (materials, light, shadows) does.
- Until real agents join, the office shows a clearly labelled **demo team**.
- Room labels, agent tags and the toolbar use a clean, readable font at a size
  that can be read at the starting zoom. (This reverses two earlier commits
  that shrank the tags and brought back the pixel font in the toolbar.)

## Where the code lives

- `~/tara-hq-3d` is the one codebase. Work happens on branches here.
- `~/.codex/worktrees/tara-hq/torovia` (branch `feature/tara-hq`) is the live
  copy the launcher opens on port 3100. Change it only with the owner's OK.
- `~/torovia` and `~/tara-hq2` are older copies. Read them; do not edit them.

## Conflicts found between the copies

| Topic | Older note | Decision |
|---|---|---|
| Product | 2D pixel-art side view, marketing team, indie game devs (`CLAUDE.md`) | 3D voxel command center for everyone |
| Chat | "Provider connections are deferred" (`docs/tara-hq/README.md`) | Tara answers through signed-in Claude Code |
| Labels and font | Commits `852daa2` and `fe4b4c0` shrank the labels and brought back the pixel font | Bigger labels, clean font |
| Launcher path | `CLAUDE.md` says the office runs from `~/torovia/dist` | The LaunchAgent runs `~/.codex/worktrees/tara-hq/torovia` |

## Not yet approved (ideas only)

Branches with work that was never merged here: `feature/content-agent-build`
(Content Agent role), `feature/furniture-styles` (three furniture families),
`feature/look-styles` (Storybook, Neon Rain, Retro Handheld looks). Each is a new
feature and needs the owner's approval before it is merged.
