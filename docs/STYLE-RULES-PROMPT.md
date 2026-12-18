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
