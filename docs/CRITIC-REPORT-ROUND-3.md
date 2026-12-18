# Tara HQ: critics, round 3 (deep research). What looks bad, and the plan

Five Sonnet researchers, one focus each, looked at fresh screenshots of every
style (overview and close-up), read the code, and researched real references
(Linear, Vercel, Gather.town, Two Point Hospital, Crossy Road, Habbo, Kenney,
Synty, Monument Valley, Teardown, Townscaper, clay renders, three.js archviz).

| Focus | Score | One line |
|---|---|---|
| Style variety | **2/10** | The four styles are the same picture. Same sun, same shadows, same tone map, same bevel. |
| Agent characters | **3/10** | About 5 px dots from the default camera; from above you see a hair slab. No face, no company colour, and shirts clash with the status colours. |
| Furniture | **4/10** | Flat low-contrast slabs, identical in rows, paper squares as the only clutter, nothing grounded. |
| Motion | **4/10** | The people move, but the world, panels, load and status changes are static. |
| UI polish | **4/10** | The scene is not framed, there are two type systems, no surface scale, solid grey borders, and DEMO three times. |

## What looks bad right now (merged, worst first)

### Styles (the biggest problem)
1. All four styles share the sun, sky fill, shadow softness and tone mapping. Only small grade numbers differ.
2. Clay is not chunky: its bevel (0.07) is the same as Minimal's.
3. Minimal still has textures, so it looks like Realistic.
4. Blocky's pixel texture is too fine to see, and it has no hard edges or hard shadows.
5. There is no miniature cue for Clay (tilt-shift) and no depth or photo cue for Realistic.
6. The View menu thumbnails look alike.

### Agents
7. They are too small and too thin (about 4 heads tall, 0.10 m arms); a stick at this zoom.
8. From above only the hair shows; the face is never seen.
9. Copies differ only by a darker shirt; silhouettes are identical.
10. Shirt colours are the status colours (blue, green, orange), so status is hard to read.
11. There is no company colour (Claude, OpenAI/Codex, Gemini, Grok).
12. Faces are tiny (0.035 m eyes).
13. Sitting is weak: straight legs sink behind the desk.
14. Animation is too subtle to see (1.2% breathing, 0.07 rad typing).
15. Nothing anchors them to the floor (no ring, no contact shadow).

### Furniture
16. Desks are flat beige trays with no edge band or under-shadow, all identical.
17. Desk clutter is the same white paper squares everywhere.
18. Plants read as lumpy dark cubes.
19. Chairs are grey smudges, all the same.
20. Nothing is grounded; there are no contact shadows under furniture.
21. Monitors are thin slabs.
22. Sofas, meeting tables, ping-pong, racks, cabinets and the reception desk are flat and plain.
23. Everything repeats identically.

### Motion
24. Nothing in the world moves (plants, screens, steam).
25. There is no load intro; the office pops in.
26. Cards, the tray and menus appear and disappear instantly.
27. Status changes snap, with no "done" moment.
28. The waiting pulse is a fast warning light, not a person asking.
29. The 3D scene ignores reduced motion.

### UI
30. The 3D scene bleeds to the window edge like an embed; it is not framed.
31. Surface colours are ad hoc and borders are solid grey.
32. Floating chrome is flat black slabs, not glass.
33. DEMO appears three times, and there are two footer bars.
34. The type scale has too many sizes.
35. Buttons have no press state or transitions.

## Rules kept

- The floor plan and furniture positions do not change.
- Name tags stay small.
- 60 fps.
- No company logos, only colour and simple shapes.
- Office material colours stay. Lighting, grade and per-style surface treatment may change, as the user asked for major change.

## Round 9: what was done

### Styles
- Each style now has one signature effect (`post.look` in `styleTheme.ts`): Minimal uses neutral tone mapping, Realistic AgX film tone mapping with fine grain and more contrast, Clay a tilt-shift blur so it reads as a toy model, Blocky a 2 px pixelation of the whole frame (#1, #3, #4, #5).

### Agents
- Rebuilt as chunky characters about 3 heads tall, 1.3x bigger than before, with bigger faces, eye shine, outlines and eight hair styles (#7, #8, #9, #12).
- Clothes now show the AI company, not the status: Claude orange, OpenAI/Codex green, Gemini blue, Grok black, others grey (`PROVIDER_LOOKS` in `constants.ts`). Status stays on the ring, marker and tag dot (#10, #11).
- The name tag has a thin edge in the company colour; the work card and the Everyone list show a small company chip. No logos.
- The server's `providerId` now reaches the office character.
- Knees bend when sitting; breathing, typing and the needs-you pulse are bigger; a soft contact shadow sits under each agent (#13, #14, #15).

### Furniture
- Desks have a thicker top over a dark apron, so the edge reads from above (#16).
- Desk props vary by desk: paper, sticky notes, mugs, phones, succulents, headphones, notebooks, each slightly turned (#17, #23).
- Plants have a fuller crown with bright tips on top (#18).
- A soft contact shadow sits under every floor item (`furnitureShadows.ts`) (#20).

### Motion and UI
- On load, the camera flies in from further out and turned a little (#25).
- The work card, menus, tray and list rows slide in (220 ms, cubic-bezier(0.16, 1, 0.3, 1)), and buttons press in (#26, #35).
- Reduced motion turns these off (#29, partly).

### Not done yet
- #2 (Clay bevel), #6 (menu thumbnails), #19 (chair variety), #21, #22 (other furniture models), #24 (ambient motion), #27, #28, #30 to #34.

## Round 10: what was done

- Chairs come in three models, in the same colours: task chair, high-back with a headrest, and a low armless chair. A fixed seed per item picks the model, so it is stable across reloads (#19, #23).
- About a third of monitors are wide, and every monitor has a rounded back housing (#21).
- Sofas have a throw pillow against each arm (#22).
- Leaves on plants and trees sway gently through a shared shader clock (`ambientMotion.ts`, `AmbientClock.tsx`). It holds still under reduced motion (#24, #29).
- When an agent finishes, its ring bursts outward and its marker pops (#27).
- On desktop, the office sits in a rounded, framed window with an 8 px gap. Floating panels are frosted glass with a hairline border (#30, #31, #32).
- DEMO now appears once, on the bottom note, instead of three times (#33).
- On a narrow office, the connection pill moves to the bottom so it no longer covers the toolbar.
- The View menu snapshots were retaken (key `v2`), so the thumbnails show each style's new look (#6).

### Still open
- #2 (Clay bevel), #28 (a calmer waiting pulse), #34 (type scale), screen flicker.
