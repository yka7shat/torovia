# Tara HQ (Torovia): what four critics said, and what's been done

Four Sonnet critics reviewed screenshots of the office on 2026-12-18. Each
studied well-known products first and judged against them.

| Critic | Score | Verdict |
|---|---|---|
| Agents and status | 3/10 | Showing what needs you is the one job that matters, and it was hidden in tiny text over the desks. A busy developer wouldn't keep it open all day. |
| First impression and brand | 4/10 | Looked like "another ChatGPT wrapper with a SimCity floorplan bolted on." It used three names and had no memorable look. |
| App UI | 5/10 | The chat side is as good as ChatGPT. The office controls felt like a game's debug overlay. |
| 3D art | 5/10 | A warm, muddy brown spreadsheet of identical desks with no focal point. The four styles barely differ. |

References they used: Linear, Raycast, Arc, Figma, Things 3, Teenage
Engineering, Devin, Cursor agents, Gather, Two Point Hospital, Unpacking,
Townscaper and Mini Motorways.

## What they flagged, and where it stands

| # | Problem | Status |
|---|---|---|
| 1 | Agent tags were tiny, lavender and overlapping, and "needs approval" looked the same as "done" | **Fixed.** Tags show the name only, on a dark pill with a status dot. Agents that need you get a coloured border and a pulse. Tags no longer overlap. Click an agent to see its work. |
| 2 | No way to see what needs you at a glance | **Fixed.** The *Needs you* tray lists every stuck or waiting agent, with Show and Open buttons. |
| 3 | Three names: Torovia, Tara HQ, 3D beta | **Fixed.** The product is Tara HQ and the assistant is Tara. |
| 4 | About 11 equal-weight toolbar buttons | **Fixed.** The toolbar is Rooms, Agents, View ▾ and Edit ▾, the clock sits apart, and zoom is a small stack. |
| 5 | Clutter: v1.3 stamp, "3D beta" strip, duplicate labels | **Mostly fixed.** The stamp and strip are gone. The demo banner remains. |
| 6 | The model picker said "ChatGPT" while the footer said "Claude Code" | **Open.** The footer should name the chosen model. |
| 7 | Faint grey text ("Sunrise", "0" counts, footer) | **Open.** Raise secondary text to at least #9a9fa8 and hide zero counts. |
| 8 | The office has no visual hierarchy: floor, desks and walls are all the same mid-brown | **Open.** Lighten the floor a step, keep desks lighter than the floor, and darken the outer ring. This changes light only, not colours. |
| 9 | Rooms look alike; only the labels tell them apart | **Open.** Give each room a signature prop or floor finish, within the furniture rules. |
| 10 | The four styles are too close, especially at night | **Partly fixed.** Lighting has been redone. Each style still needs its own night look pushed further. |
| 11 | The outside looks unfinished, with oversaturated grass and a placeholder road | **Open.** |
| 12 | The phone view is cramped | **Partly fixed.** The tray starts folded and the phone layout has been fitted. The critics suggest a list-first phone screen. |
| 13 | No alert when Tara HQ is in the background | **Open.** Add a dock badge and a notification naming the agent and what it needs. |
| 14 | The tray has no Approve or Deny buttons | **Open.** It needs a backend permission API; for now you approve in the terminal. |

## Where the critics clashed with your choices

- **One style instead of four:** you chose four styles.
- **Fewer desks:** your rule is that furniture doesn't change.
- **Pixel font only for in-world text:** the office UI now uses the clean
  font, and the pixel font stays on in-world labels.

## Kept, as they recommended

- The chat empty state and its suggestion cards.
- The style-card picker.
- The warm wood, white walls and coloured rugs.
- The Office / Split / Panel switch.
- The idea of agents as people in rooms.
