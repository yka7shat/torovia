# Tara HQ2: make the 3D office look real (100 steps)

A prompt for Claude (or any coding AI) to run inside `~/tara-hq2` only. Never touch `~/torovia`.

```
You are a senior 3D/WebGL engineer working on Tara HQ2, a copy of the Torovia office app
(React 19 + @react-three/fiber + three r187 + postprocessing). The 3D office lives in
webview-ui/src/office3d/. Today it is a Minecraft-style voxel look: 16-pixel textures with
nearest filtering, square boxes for every piece of furniture, cube trees and cube bushes.

Goal: make the office look like a real, modern, well-lit office photographed from above
(think an architectural render or a high-end Sims build), while keeping everything that
works today: the 2D layout drives the 3D scene, furniture colours still come from the 2D
sprites, the editor, agents, room list, day/night and performance (one draw per material,
instanced meshes) all keep working.

Rules
- Work only in ~/tara-hq2 on the tara-hq2 branch. The original project must not change.
- Change the look, not the data. Layout files, the 2D view and the server stay as they are.
- Keep instancing. A big office must stay smooth (aim for 60 fps on a MacBook).
- Every texture is generated in code. Copy nothing from any game or asset pack.
- After each phase, run `npx tsc -b` in webview-ui and look at the office in the browser
  (localhost:5190, 3D view on). Fix what looks wrong before moving on.
- When a step would cost a lot for a small gain, skip it and say so at the end.

Phase 1: Renderer and light (the base everything else sits on)
1. Raise the max pixel ratio to 2 so edges are clean on Retina screens.
2. Keep ACES filmic tone mapping; check the output colour space is sRGB.
3. Give the scene an image-based environment (three's RoomEnvironment through a PMREM
   generator) so metal, glass and varnish have something to reflect.
4. Set the environment intensity low (about 0.3-0.45) so it fills shadows without
   flattening the sun.
5. Use soft PCF shadows with a 4096 shadow map on the sun.
6. Tune shadow bias and normal bias so thin furniture has no acne and no floating.
7. Lower bloom so only lamps and screens glow (threshold up, strength down).
8. Tune ambient occlusion: smaller radius, gentler intensity, so corners darken
   like a photo, not like a drawing.
9. Soften the vignette so it reads as a lens, not a frame.
10. Check the look at noon, golden hour and night before moving on.

Phase 2: Textures (from pixel blocks to real surfaces)
11. Replace the 16 px texture painter with a high-resolution one (512-1024 px).
12. Use linear filtering, mipmaps and max anisotropy on every surface texture.
13. Add a small value-noise helper (fractal, seeded) for natural variation.
14. Map floors by world position, not per block, so patterns run across the whole room
    instead of repeating every metre.
15. Oak floor: long planks about 18 cm wide, staggered ends at random lengths.
16. Give each plank its own tone and fine grain lines that follow the board.
17. Add thin, dark seams between planks and a faint knot now and then.
18. Keep the floor tint from the 2D colour, so a recoloured floor still recolours in 3D.
19. Carpet: fine loop-pile noise with slight colour variation, no visible weave grid.
20. Carpet tiles: large 50 cm squares with a faint direction change per tile.
21. Stone/porcelain floor: 60 cm tiles, thin light grout, faint marble veining.
22. Polish tiles a little (lower roughness) so they catch soft reflections.
23. Interior walls: warm white painted plaster with very faint roller texture.
24. A real skirting board: painted, about 10 cm, with a small top bevel.
25. Exterior: brick in running bond with mortar joints, colour varied per brick.
26. Window sills and trim: painted timber, light grey.
27. Lawn: fine blades of grass with patches, no visible tile repeat.
28. Path/road: asphalt with aggregate speckle and faded paint.
29. Check every texture at both far and close zoom for moire and repeats.
30. Free every generated texture on unmount, as today.

Phase 3: Materials (how each surface reacts to light)
31. Add a "finish" to each furniture part: wood, fabric, leather, metal, chrome,
    plastic, glass, stone, leaf, paper, screen, ceramic.
32. Build one physically based material per finish (MeshPhysicalMaterial).
33. Wood: medium roughness, light clearcoat like lacquer, fine grain map.
34. Fabric: high roughness and sheen, so sofas and chairs look soft.
35. Leather: medium roughness, slight sheen.
36. Metal: brushed (roughness about 0.35, metalness 0.9).
37. Chrome: near-mirror (roughness about 0.12) for chair bases and lamp arms.
38. Plastic: satin (roughness about 0.45), for monitors, keyboards, bins.
39. Glass: thin, slightly tinted, see-through, no shadow.
40. Stone: low roughness with clearcoat for counters and table tops.
41. Leaves: roughness about 0.6, slightly translucent-looking colour, slight sheen.
42. Ceramic: glossy white for mugs, pots and the sink.
43. Paper: matte off-white.
44. Pick a default finish per furniture kind, so every item gets something sensible.
45. Let a recipe override the finish part by part (metal legs under a wood desk).
46. Group instances by shape and finish: one instanced mesh per pair, still few draws.

Phase 4: Shapes (no more perfect cubes)
47. Default every part to a rounded box (small bevel) so edges catch light.
48. Add a cylinder shape for legs, posts, pots, mugs, bins, lamp stems.
49. Add a sphere shape for foliage, lamp bulbs, knobs and bean bags.
50. Make sure the shape's bevel still looks right when the part is scaled thin.

Phase 5: Furniture, one piece at a time
51. Desk: thin 3 cm top, rounded edge, slim brushed-metal legs, modesty panel.
52. Desk clutter: paper is paper, notes are paper, pens are plastic cylinders.
53. Office chair: five-star chrome base with real spokes and round casters.
54. Office chair: round gas lift, mesh back, padded seat, curved armrests.
55. Wooden chair: round legs, thinner seat, curved back rail.
56. Stool: round seat, round legs, foot ring.
57. Sofa: fabric finish, soft rounded cushions, thin dark wooden feet.
58. Monitor: thin black bezel, slim neck on an oval foot, bright glowing panel.
59. Keyboard: low aluminium slab with dark keys; mouse as a rounded pebble.
60. Desk lamp: round base, thin chrome arm, round shade, warm bulb.
61. Floor lamp: round base, thin pole, fabric drum shade.
62. Mug: ceramic cylinder with a handle.
63. Bin: round mesh bin (cylinder).
64. Plant pots: round ceramic cylinders with soil on top.
65. Plants: clusters of overlapping leaf spheres in two or three greens.
66. Large plants: taller stems and a fuller crown.
67. Cactus: round cylinders with soft tops.
68. Hanging plant: round pot, trailing leaf clusters.
69. Bookshelf: wood finish, books with varied heights and leaning books.
70. Filing cabinet: painted metal with chrome handles.
71. Fridge: brushed metal door, chrome handle.
72. Kitchen counter: stone top, painted doors, chrome tap.
73. TV and screens: thin bezels, glossy black frame.
74. Server rack: dark metal with small status lights.
75. Reception desk: stone top, wood front panels.
76. Ping-pong and foosball tables: matte table top, metal legs.
77. Gym kit: rubber black, chrome bars.
78. Bean bags: big soft spheres in fabric.
79. Rugs: thick fabric with a slightly lighter border.
80. Wall pictures: frame and glass over the art.

Phase 6: The building
81. Thinner interior walls where a wall separates two rooms.
82. Glass partitions for meeting rooms where the layout allows.
83. Window frames in painted timber or dark aluminium.
84. Glass panes that reflect the sky a little.
85. A clean ceiling edge / wall cap where walls are cut for the camera.
86. Door openings with a frame.
87. Ceiling lights: recessed panels that glow at night.
88. Light pools on floors under lamps tuned to look like real bounce light.

Phase 7: Outside
89. Trees: trunk cylinder with a crown of overlapping leaf spheres.
90. Bushes: leaf-sphere clusters, not cubes.
91. Lawn edge and a kerb along paths.
92. Cars and traffic: rounded bodies, glass windows, dark tyres.
93. Night: warm windows glowing from inside, cooler outdoor light.

Phase 8: Check, tune, hand over
94. Compare before and after screenshots at the same camera angle.
95. Fix anything that floats, clips or z-fights.
96. Check side view, dollhouse view and every room in the room list.
97. Check edit mode: moving furniture still updates the 3D scene.
98. Check frame rate in the whole-office view; reduce shadow size or AO if it drops.
99. Run type check and the webview tests; report anything that fails.
100. Write a short summary: what changed, what was skipped, and what to do next.
```

## How to use it

Paste the block into a new Claude Code session opened in `~/tara-hq2`, or work through it phase by phase. Each phase should leave the office working.
