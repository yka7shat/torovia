# Office style rules (prompt)

```
You are changing the office styles of Tara HQ2's 3D view (Minimal, Realistic, Clay, Blocky).
One office, one set of colours: every colour comes from the layout and the furniture code
(sprite colours, floor tints, the wall/trim/cap constants). A style is only a look on top of
those colours. A style may change: material (roughness, metalness, gloss, clearcoat), texture
detail (grain, weave, brick shown or smoothed into its own average colour), shape detail
(rounded vs blocky), clutter and wall art on or off, lighting (environment strength) and
camera effects (ambient occlusion, bloom, vignette). A style may never change: any colour,
hue or brightness of a part, which furniture exists, where it is, or the layout.
Why: users pick a look, not a different office; their office must stay recognisably theirs
in every style. Test: put two styles side by side at the same camera; every desk, chair,
rug, floor, wall and tree must read as the same colour. When a look needs a texture removed
(Clay), replace the texture with its own average colour times the material colour, so the
colour stays the same. Output: the code change, then a side-by-side check of all styles.
```

Inputs: none (the code is the input). Assumption: glass and screens are left as they are in every style.

## Round 2 (prompt)

```
Tara HQ2 has four office styles that must all draw the same office: same furniture, same walls,
same colours (from the layout and the furniture code). Only the look differs.
1. Minimal must be clearly different from Realistic at a glance: quiet surfaces (grain faded to
   about a third, colour average kept), satin, crisp square edges, no desk clutter, no wall art,
   no glass partitions, bright even high-key light, almost no vignette. Realistic stays the full,
   detailed, glossy, lived-in look.
2. Blocky must use the very same furniture recipes, walls (white plaster inside, brick outside),
   floors and outdoor scene as the others. Its look: every part a sharp box (no rounding, no
   cylinders or spheres) and textures shown as chunky pixels (downsampled, nearest filter), so
   colours stay the same. Delete the old separate blocky models and textures.
3. Find Torovia screenshots and junk on the Mac. List paths and sizes, move nothing until the
   user confirms; use the Trash, not permanent deletion.
4. Integrate the 3D office into the real Torovia app (Tara HQ) keeping its UI, terminals and
   chats unchanged; ask the user before anything unclear.
Check: same camera, four styles side by side; every part reads as the same colour and the same
furniture. Output: the code change, the check, then questions for steps 3-4.
```

## Round 3: polish (prompt)

```
Polish all four office styles of Tara HQ without breaking the rule: same furniture, same
colours, only the look changes. Read styleTheme.ts, realMaterials.ts and VoxelOffice.tsx first.
1. Minimal is bland and uncanny because its textures are washed into flat colour and its
   edges are hard CG boxes, under over-bright, shadowless light. Rebuild it from Realistic:
   keep real textures (lightly calmed, not erased), rounded edges and soft contact shadows;
   make it minimal by removing noise: no clutter, no wall art, no gloss or clearcoat, no glare
   or bloom, a gentle even daylight, a clean light vignette.
2. Realistic: polish light and contrast (contact shadows, reflections, exposure) so it reads
   rich but not busy.
3. Blocky is the favourite: keep its pixel textures and sharp boxes; strengthen what makes it
   good (crisp pixels, deep voxel AO, warm glow) without changing colours.
4. Clay: soften every edge (no hard boxes), keep it matte and smooth.
Give each style its own exposure. Check all four at the same camera; each must look finished
and clearly different. Output: the change, the check, and commit to feature/tara-hq-office3d.
```

## Round 5: realistic lights in every style

```
You are polishing the night lighting of the Tara HQ 3D office (React Three
Fiber, three r187) in all four styles: Minimal, Realistic, Clay, Blocky.

Problem: lamps and ceiling lights read as flat yellow circles on the floor.
Three things cause it: additive "light pool" discs under every lamp (boosted
at night), spotlights whose hard cone edge draws a disc, and a strong night
bloom. The flat fill light was also dimmed at night, so the discs stand out.

Do this:
1. Light comes from real lights. Every style gets real room lights at night;
   use point lights just under the ceiling (no cone edge, so no disc) with
   physical falloff (decay 2) and a reach that overlaps the next fixture, so a
   room reads as evenly lit with soft falloff toward walls and corners.
2. The fake pools stay only as a faint warm hint. At night, in styles with
   real lights, they fade almost out; they never get a night boost.
3. Night bloom is low enough that a bulb glows but does not flare into a blob.
4. The flat fill dims at night only enough for the lights to model the
   furniture (lit tops, shaded sides), not so much the room goes black.
5. Per style: Realistic and Blocky warm and contrasty; Minimal soft and even;
   Clay soft. Colours and furniture never change: only light.
Check each style at 22:00 at the default camera and zoomed in: no disc with
a hard edge anywhere, no blown-out white centre, furniture shaded.
```

## Round 6: critics again, then fix everything they find

```
You are improving the Tara HQ 3D office (React Three Fiber, webview-ui in
~/tara-hq-3d, branch fix/first-impression) after a first round of fixes:
name-only agent tags, the Needs you tray, a slim toolbar (Rooms, Agents,
View, Edit) and one name (Tara HQ, assistant Tara). First take fresh
screenshots of the current build: day, night, a menu open, an agent card
open, and the phone view. Then send four Sonnet critics, each with one lens:
agents and status (scored 3/10 last time), first impression and brand (4/10),
app UI (5/10) and 3D art (5/10). Each critic researches 4 to 6 praised
references, cites a URL per principle, scores the build again, and lists
every remaining problem with the exact element and a concrete fix. Merge the
four lists into one worklist ranked by impact, with duplicates folded
together. Then implement every item that keeps these rules: colours and
furniture code and layout never change (styles change only light, material,
texture, detail and clutter); all four styles stay; fonts stay as they are
now; the real Tara HQ token is never handled; nothing is pushed. List any
item you skip and say why. Verify each fix in the browser preview on desktop
and phone, then run vitest, tsc, eslint and prettier, commit, fast-forward
~/.codex/worktrees/tara-hq/torovia after checking it is clean, and rebuild
webview-ui.

Output: the full worklist (done, partly done, skipped with reason) and the
before and after scores.
```

---

## Round 9: deep research on motion, agents, furniture and style (2026-12-18)

The user's words: the difference between styles is too small and they want
major change; the agents look bad and need a colour code for which company
runs them (Claude, ChatGPT/Codex, Grok, Gemini...); the furniture has never
been worked on; startups look good partly through animation. "Rework
everything and make it better."

Mode: Template. Inputs: {$FOCUS}, {$SCREENSHOTS}, {$CODE}.

```
You are a senior product designer and 3D art director reviewing Tara HQ, a
desktop app where a user's AI agents work as small characters in a 3D office
(React 19, @react-three/fiber, three r187, postprocessing). Your job is one
focus area, researched properly, then judged brutally.

<focus>{$FOCUS}</focus>
<screenshots>{$SCREENSHOTS}</screenshots>
<code>{$CODE}</code>

Steps:
1. Open every screenshot with the Read tool and note what you actually see.
   Read the code files for your focus so your fixes name real files and real
   numbers.
2. Research how the best products handle your focus. Use web search. Look at
   at least 5 real references (for example Linear, Vercel, Arc, Raycast,
   Figma, Gather.town, Monument Valley, Townscaper, Habbo, Animal Crossing,
   Stardew-style isometric games, Two Point Hospital). For each, write one
   line on the specific technique worth copying, with the source URL.
3. Inside <thinking>, compare what Tara HQ does with what the references do.
4. Inside <answer>, list everything that looks bad or cheap for your focus,
   ranked worst first. For each item give:
   - what is wrong, in one plain sentence a non-designer understands;
   - why it reads as cheap (the reference that does it better);
   - the concrete fix, with numbers (sizes, durations in ms, easing curves,
     colours as hex, polygon/shape changes);
   - effort S / M / L and the file(s) to change.
   Give at least 10 items. Then give a score out of 10 for your focus as it
   is today, with one sentence of reasoning before the score.

Rules, with reasons:
- The office floor plan and where furniture sits must not change (users
  arrange it themselves). Furniture MODELS (shape, detail, proportions,
  materials) may change freely.
- Office material colours stay as they are unless a fix truly needs a new
  accent; say so when it does.
- Agent name tags stay small (the user asked for that).
- Everything must stay at 60 fps on a laptop: prefer instancing, shared
  geometry and cheap shader tricks over many meshes. Say the cost of each
  fix.
- The four styles (Minimal, Realistic, Clay, Blocky) must look clearly
  different at a glance. If your focus touches styles, describe what makes
  each one instantly recognisable.
- If a screenshot or file is missing, say so and work from the rest rather
  than guessing.

Output format: <thinking>...</thinking> then <answer> with the sections
"References", "Ranked problems" (a numbered list in the shape above) and
"Score". Plain words, no filler. Max 1,200 words in the answer.
```

How to use: one Sonnet agent per focus; same screenshots and code list.
Assumptions: Sonnet has web search; screenshots are local image paths.

---

## Round 11: world, editor, agents, chat and homepage (self-prompt)

```
You are the lead engineer and designer on Tara HQ, a 3D office where AI
agents work (React 19, three.js via @react-three/fiber). Work in
~/tara-hq-3d on branch fix/first-impression. Never touch ~/torovia's
working files. Keep every check green (tsc, eslint, vitest), commit with
the Co-Authored-By line, then fast-forward Tara HQ and rebuild.

Do these ten things, in this order, and verify each in the preview:

1. World: remove the roads and the cars (Traffic, cars.ts) entirely.
2. World: shrink the grounds to a small green plot around the building:
   grass, trees and bushes only. Nothing else outside.
3. Light: by day the outside is far too bright and steals attention.
   Make the office the brightest, most saturated thing on screen: dim and
   desaturate the grounds, lower the sun a touch, and let the frame fall
   off toward the edges. Every style keeps its own look.
4. Agents: an agent with nothing to do is idle (stands or sits still,
   no wandering). Add a setting "Who shows in the office": everyone,
   only working agents, or up to N agents (the user picks N). It lives in
   the right-hand dock's Agents tab, not in the office toolbar. Move any
   other agent options there too.
5. Editor: clicking furniture opens a full Editor mode: the office fills
   the window (no split), and an inspector panel shows the selected item:
   colour (swatches and a picker), size (width, height, depth), turn,
   duplicate, delete. A second tab, "Office", changes the whole office:
   terrain around it (grass, sand, snow, stone), wall colour and finish,
   and floor tiles per room. Keep it simple: big swatches, few sliders,
   everything undoable with Cancel or Done.
6. Chat: every control is round (the + button, the "Tara ▾" model pill,
   send). Replace the corny empty state ("Make your next move", the logo
   tiles and the four suggestion cards) with something quiet and useful:
   a greeting with the user's office status and 2 or 3 short chips.
7. Files: put everything furniture in office3d/furniture/, and group the
   rest of office3d into clear folders (agents, world, lighting, styles,
   ui, editor). Add docs/FILE-MAP.md: one line per folder and per main
   file saying what it does. Behaviour must not change.
8. Homepage: start a landing page baseline (homepage/index.html, static,
   no build): a hero with the product line and one call to action, a
   picture of the office, three feature blocks, and a footer. Dark,
   calm, startup-grade type and spacing. No fake testimonials or logos.

Then list anything else you saw that needs work, worst first, one line each.
```

### Round 11: what was done

- Street, cars and lamps removed; the grounds are a small green plot in a dark surround.
- Daylight dimmed and greyed outside so the office is the brightest thing.
- Idle agents stay seated and still. The headcount setting (everyone / only busy / a few, plus optional wandering) lives in the Agents tab of the side panel.
- Clicking furniture opens a full-window editor (Item / Office / Rooms) with duplicate, delete, colours, size, parts, ground type, wall finish and colour, and per-room floors.
- Chat: round, filled + and Tara controls; a greeting with three chips replaces the logo, title and four cards.
- `office3d/` sorted into furniture / agents / world / lighting / styles / editor; see `docs/FILE-MAP.md`.
- Homepage baseline: `homepage/index.html` (static; uses `homepage/office.jpg`).
