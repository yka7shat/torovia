# Office looks — build log

Branch `feature/look-styles` (worktree `.claude/worktrees/looks`, based on
`origin/feature/voxel-campus`). The live office (`~/torovia`, port 3100) and its
`dist/` were not touched. Pictures come from a test dev server on
`127.0.0.1:5196` with a temporary `HOME`.

## What was built

Four switchable looks. The office opens in **Cedar**, the original look, with
exactly the same colours, sky and panels as before; the other three are opt-in.

| Look               | Mood                               | Signature detail                                                         |
| ------------------ | ---------------------------------- | ------------------------------------------------------------------------ |
| **Cedar**          | Warm late-afternoon cedar office   | Original sunbeams and lamp-lit nights (unchanged)                        |
| **Storybook**      | Soft pastel picture-book afternoon | Blossom petals, cream paper edge, warm wash                              |
| **Neon Rain**      | Blue midnight, wet neon street     | Slanted cyan/magenta rain and wet-light haze                             |
| **Retro Handheld** | Pocket console                     | Low-resolution 3D, 16-colour olive palette, LCD dot grid and glass glare |

Each look defines its own sky rows, moon, sun/fill scale, fog, bloom, vignette,
wall/floor/rug/furniture grades, glass and light pools, label colours, panel
theme, 2D shifts, palette and pixel ratio in `webview-ui/src/constants.ts`
(`TOROVIA_LOOKS`). Colours are centralised there; no look data is scattered
through components.

## How switching works

- `webview-ui/src/lookSetting.ts` — the chosen id, persisted in
  `localStorage` under `torovia.lookStyle`; `useLook()` re-renders subscribers.
  Missing/unknown ids fall back to Cedar, and choosing Cedar clears the key.
- `webview-ui/src/lookStyle.ts` — pure colour maths: HSL grading, ground
  remapping, WCAG contrast, CSS variables for the panels, the office CSS filter
  and the optional colour wash.
- `webview-ui/src/components/SettingsModal.tsx` — “Office Look” picker with a
  radio group of the four names and the chosen look’s signature line. Works on
  desktop and mobile because it lives in Settings.
- `webview-ui/src/App.tsx` — sets the look’s CSS variables on the app root,
  wraps only the office canvases in the look’s CSS filter, paints the optional
  colour wash, and mounts the overlay. Panels and toolbar keep readable colours.
- `webview-ui/src/LookOverlay.tsx` — full-screen, pointer-transparent canvas:
  Storybook petals and paper edge, Neon Rain streaks and haze, Retro LCD grid
  and glare. Cedar renders no overlay at all.
- `webview-ui/src/office3d/Sky.tsx` + `dayNight.ts` — `skyAt(hour, look)` reads
  the look’s sky, moon, fog, bloom and vignette. The no-look path is the old
  code, so Cedar stays exact.

## Iterations

Pictures: `docs/torovia/looks-final/` — for every look, the 2D office and the
3D overhead at noon and night plus a side view at noon.

1. **First pass** — look data, sky and overlays existed, but nothing mounted
   them and there was no picker. Wired the picker, theme variables, filter,
   wash and overlay into `App`.
2. **Storybook 3D was milky white.** The look’s fog density (0.0075) put a cream
   veil over the whole office. Reduced it to 0.0018 (night 0.003); the scene is
   crisp again. Neon Rain’s fog was reduced the same way (0.008 → 0.0035) so the
   noon view keeps its detail.
3. **Neon Rain 2D still read as warm brick.** Added a blue `color` wash over the
   office (`mix-blend-mode: color`), which repaints hue/saturation while keeping
   the light: the same room reads blue-violet, with rain over it.
4. **Storybook looked like Cedar with petals.** Added a stronger pastel grade
   (`brightness 1.22`, `contrast 0.8`, `saturate 0.8`), a soft-light peach wash,
   cream paper border and petals. The 3D sky is already storybook pastel.

## Checks

- `python3 scripts/check.py` — **all passed**: build with lint and types,
  450 webview tests, 1,055 tests total.
- `webview-ui/test/lookStyle.test.ts` — 6 focused tests: Cedar is identity
  (grade, ground, CSS filter, panel vars unchanged), the other looks grade and
  remap, 2D shifts stay in range, every panel meets WCAG AA (`≥ 4.5:1`) for body
  text on the background and on buttons, and the handheld palette is 16 unique
  colours with `dpr 0.62` and `pixelated`.
- Screenshots reviewed at noon, golden hour and night, 2D and 3D.

## Known limitations

- The 3D scene’s wall and furniture **materials** are still the cedar assets for
  every look. Storybook and Neon Rain get their identity from sky, fog, bloom,
  lighting, wash, filter, panels and overlay, not from re-coloured meshes. The
  look data already carries `walls`, `floorGrade`, `rugGrade` and
  `furnitureGrade` for a future material pass.
- Storybook therefore reads as a warmer, softer cedar office rather than a fully
  repainted pastel room. It is clearly distinct, but the “pastel furniture”
  promise in the mood line is only partly delivered.
- The CSS filter wraps the 3D canvas, so its floating labels and room names pick
  up the look’s grade too. This is intended (they belong to the scene), but it
  means the 3D HUD text is tinted in Neon Rain/Retro.
- Cedar’s inline CSS variables mirror `index.css` by hand. A future token change
  must update both; the test asserts the current values.
