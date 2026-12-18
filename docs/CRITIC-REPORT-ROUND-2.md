# Tara HQ: critics, round 2. Everything that needs work

Four Sonnet critics reviewed the 2026-12-18 build (screenshots: day, night,
agent card, phone). Each one researched reference products first.

| Critic | Round 1 | Round 2 | One line |
|---|---|---|---|
| Agents and status | 3 | **5** | The tray fixed "hidden". But the panel disagreed with the office, the tray was read-only and the tags are tiny. |
| App UI | 5 | **6.5** | Calmer, one system. A bottom slab, mixed fonts and three stacked top rows remained. |
| 3D art | 5 | **6** | Better light and exterior. Still one brown value band, cloned pods, rooms told apart only by labels. |
| Brand and first impression | 4 | **5** | Names fixed. The first screen still reads as demo data plus status chrome, with no single next step. |

Status key: ✅ done this round · ◐ partly done · ⬜ open · ✋ skipped on purpose (reason given)

## Agents and status

| # | Item | Status |
|---|---|---|
| A1 | The Agents panel said "office is quiet, 0 need you" while the tray showed 2 | ✅ The empty state now explains that the office people are demos, with a **Start an agent** button. Zero counts are hidden. |
| A2 | The tray was read-only and unordered | ✅ Longest wait first, with "just now / 4m". The whole row flies to the agent. Icons: **!** for approval, **?** for a question. Real agents keep **Open**. |
| A3 | No signal when the window is in the background | ✅ The window title shows "(2) Tara HQ" for real agents that need you. ⬜ A Dock badge and sound need the Electron side. |
| A4 | The agent card collided with the View menu | ✅ Card and menus are now one popup at a time. |
| A5 | Agent tags too small to scan (all four critics) | ✋ You asked for smaller, name-only tags. Your call. A middle option: 12px minimum on screen. |
| A6 | No overview of all agents in the office (a "crew strip") | ✅ Round 7: "Everyone (n)" in the tray: dot, name, status, needs-you first. When nobody needs you the tray becomes "Your team". |
| A7 | Agents off screen are invisible when zoomed in | ✅ Round 8: an arrow pill at the screen edge for each off-screen agent that needs you; click to fly there. |
| A8 | The card is thin: no "waiting since", and the question is not prominent | ✅ The tray shows wait time. Round 7: when an agent asks, the card leads with the question and a full-width "Answer in terminal". |
| A9 | Tray can't be snoozed; covers the NE rooms | ✅ Round 8: "Later" hides a row for 10 minutes. The header still folds the tray. |
| A10 | Approve / Deny from the tray | ✋ Needs a backend permission API. Approve in the terminal for now. |
| A11 | Agents look identical from above | ✋ Agents already wear distinct clothing colours; a second accent on the tags would fight the status colours. |

## App UI

| # | Item | Status |
|---|---|---|
| U1 | Full-width black slab at the bottom of the office (all critics) | ✅ It was a bug: the new zoom buttons used an old class name and stretched full width. Now a small +/− stack. |
| U2 | Two font worlds: pixel font on the demo bar, toast and pills | ✅ Demo bar, tray, What's-new toast and Connecting pill all use the UI font. In-world labels keep the pixel font. |
| U3 | "Connecting…" pill always visible | ✅ Shows only after 3 s without a connection. In the real app it doesn't show. |
| U4 | "Updated to v1.3!" toast lingered 20 s over the controls | ✅ Auto-closes after 6 s. ⬜ Move it into Settings, What's new. |
| U5 | Muted grey text too faint (#a0a0a0) | ✅ Raised to #b4b4b4. |
| U6 | "Terminals 0 / Agents 0" counts | ✅ Hidden when zero. Footer says "No agents connected". |
| U7 | Agents panel looked like a form: purpose box with an apology, search over zero agents | ✅ Purpose folds to "+ Add an office purpose". Counts appear only with agents; search only with 5 or more. |
| U8 | Top chrome is three stacked rows (Tara HQ / lone "+" / Office-Split-Panel) | ✅ Round 7: one bar. Tara HQ, "+ New agent", terminal tabs, the layout switch, ··· and a gear. |
| U9 | View menu cards too big | ✅ Round 7: 272px menu, 16:9 thumbs, hints in tooltips. |
| U10 | Chat header: a small grey "New conversation" | ✅ Round 7: left-aligned 14px title. |
| U11 | Suggestion cards low contrast | ✅ Round 7: #232427 fill, #ffffff24 border. |
| U12 | Clock pill has no job ("Midday") | ◐ Round 7: the word is gone (just the time), and the clock is hidden on phones. It still opens the lighting panel. |
| U13 | Settings is a small grey word next to "···" | ✅ Round 7: a gear icon button. |

## 3D art (within the rules: no colour or furniture changes)

| # | Item | Status |
|---|---|---|
| R1 | No value hierarchy; Minimal is the flattest style | ◐ Minimal: contrast −0.03 → 0, AO 1.35 → 1.7. ⬜ Brighten the atrium as a focal point. |
| R2 | Rooms told apart only by labels | ◐ At night each room type gets its own light: meeting, podcast and studio cooler; lobby and lounge warmer and 25% brighter. ⬜ Per-room wall art (whiteboard, poster). |
| R3 | Night corners murky | ◐ Night vignette 0.15 → 0.08. ⬜ A cool moon rim light outside. |
| R4 | Cloned desk pods | ⬜ [M] Clutter only on the pods near the atrium; the rest bare. |
| R5 | Exterior unfinished: flat grass, clone trees, bare wall base | ◐ Round 7: tree sizes now vary 0.6–1.55×. ⬜ Contact shadows, a hedge strip, a car park. Grass colour stays (colour rule). |
| R6 | Lamp dots look like noise by day | ✅ Round 7: bulbs are their own mesh; unlit by day, they glow at night. |
| R7 | Four styles too close (Minimal, Realistic and Clay look like twins) | ◐ Round 7: Realistic gets a deeper grade (contrast, AO, bloom, vignette); Clay gets wide soft AO and a lifted matte grade. ⬜ Blocky posterised shading. |
| R8 | Walls read as one white line | ✋ A darker wall top is a colour change (rule). Night window glow now breaks up the outer walls. |
| R9 | Blue-white checker strip around the wall base at night | ✅ Round 8: it was the outer windows going dark. They now glow warm at night, as if lit from inside. |

## Brand and first impression

| # | Item | Status |
|---|---|---|
| B1 | No hero and no single next step on first run | ✅ Round 7: a one-time welcome card over the office: Start an agent, or Look around first. |
| B2 | Model and provider names leak ("Claude", "Claude Code on this Mac") | ✅ Round 8: the composer says "Tara"; the engine shows only inside the menu ("Tara runs on"). The hint reads "Runs on this Mac · Connections". There is no Fast/Smart split in the backend, so none is invented. |
| B3 | No moment of delight | ⬜ [L] A camera ease-in on load, desks pulse on tray hover; respect reduced motion. |
| B4 | Phone view crowded | ✅ Tray folded and clock hidden on phones. Round 8: the ☰ menu and bottom +/^ bar keep their jobs (Settings, conversations, launching agents) but now match the dark rounded toolbar. |

## Kept, as every critic recommended

- The Needs you tray.
- Name-only tags with click-for-work.
- The four-item toolbar.
- One name (Tara HQ, assistant Tara).
- The chat empty state.
- The per-room night lights.
- Blocky's look.
