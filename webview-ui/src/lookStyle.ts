import type { ColorValue } from './components/ui/types.js';
import type { LookGrade, ToroviaLook } from './constants.js';
import { hslToRgb, rgbToHsl } from './office/colorize.js';

/**
 * Torovia: colour maths for the office looks. Pure functions (no DOM, no
 * three.js), shared by the 3D scene, the 2D office and the tests.
 */

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** True when a grade leaves colours alone (Cedar's path stays exact). */
export function isIdentityGrade(grade: LookGrade): boolean {
  return grade.hue === 0 && grade.sat === 1 && grade.bright === 1;
}

/** Parse #rrggbb (alpha ignored) into 0-255 channels. */
export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Parse #rrggbb into 0-1 channels. */
function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1, 7), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Apply a grade to a hex colour: hue shift (deg), saturation scale, lightness scale. */
export function gradeHex(hex: string, grade: LookGrade): string {
  if (isIdentityGrade(grade)) return hex;
  const [r, g, b] = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  const nh = (((h + grade.hue) % 360) + 360) % 360;
  const [nr, ng, nb] = hslToRgb(nh, clamp01(s * grade.sat), clamp01(l * grade.bright));
  return `#${[nr, ng, nb]
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** A ground colour under a look: an explicit remap entry first, then the grade. */
export function groundHex(hex: string, look: ToroviaLook): string {
  const remapped = look.grounds.remap[hex];
  if (remapped) return remapped;
  return gradeHex(hex, look.grounds.grade);
}

/** Shift a 2D layout colour's HSL settings by a look's [hue, saturation, brightness]. */
export function shiftColorValue(
  color: ColorValue,
  shift: readonly [number, number, number],
): ColorValue {
  const [dh, ds, db] = shift;
  if (dh === 0 && ds === 0 && db === 0) return color;
  return {
    ...color,
    h: (((color.h + dh) % 360) + 360) % 360,
    s: Math.max(0, Math.min(100, color.s + ds)),
    b: Math.max(-100, Math.min(100, color.b + db)),
  };
}

const clamp255 = (v: number): number => Math.max(0, Math.min(255, Math.round(v)));

/** RGB channels after grading a hex colour (for three.js Color set). */
export function gradeRgb(hex: string, grade: LookGrade): [number, number, number] {
  return hexToRgb(gradeHex(hex, grade));
}

/**
 * An optional colour wash laid over the office (behind the particles).
 * `color` repaints hue and saturation while keeping the office's light, which
 * is what turns warm cedar into a blue midnight; `soft-light` only warms.
 */
export function lookTint(
  look: ToroviaLook,
): { color: string; mode: 'color' | 'soft-light'; opacity: number } | null {
  switch (look.id) {
    case 'storybook':
      return { color: '#ffd9a8', mode: 'soft-light', opacity: 0.24 };
    case 'neon-rain':
      return { color: '#3346b8', mode: 'color', opacity: 0.45 };
    default:
      return null;
  }
}

/**
 * A CSS filter that gives the office canvases the look's grade in one pass.
 * Cedar returns 'none', so the original office renders exactly as before.
 * Retro Handheld crushes the office to a green LCD; the overlay adds the grid.
 */
export function lookCssFilter(look: ToroviaLook): string {
  switch (look.id) {
    case 'storybook':
      return 'saturate(0.8) brightness(1.22) contrast(0.8) sepia(0.08)';
    case 'neon-rain':
      return 'saturate(1.28) brightness(0.94) contrast(1.06) hue-rotate(-6deg)';
    case 'retro-handheld':
      return 'grayscale(0.92) sepia(0.85) hue-rotate(52deg) saturate(2.2) brightness(1.02) contrast(1.05)';
    default:
      return 'none';
  }
}

/** CSS custom properties that re-theme every panel and control inside a look. */
export function lookCssVars(look: ToroviaLook): Record<string, string> {
  const p = look.panel;
  return {
    '--color-bg': p.bg,
    '--color-bg-dark': p.bgDark,
    '--color-bg-thumb': p.bgThumb,
    '--color-border': p.border,
    '--color-accent': p.accent,
    '--color-accent-bright': p.accentBright,
    '--color-text': p.text,
    '--color-text-muted': p.textMuted,
    '--color-text-solid': p.textSolid,
    '--color-text-muted-solid': p.textMutedSolid,
    '--color-btn-bg': p.btnBg,
    '--color-btn-hover': p.btnHover,
    '--color-active-bg': p.activeBg,
    '--color-shadow': p.shadow,
    '--shadow-pixel': `2px 2px 0px ${p.shadow}`,
    '--color-panel': p.panel,
    '--color-panel-hover': p.panelHover,
  };
}

// ── Contrast (WCAG 2.1 relative luminance) ────────────────────────────────────

/** Parse #rrggbb, rgb(r,g,b) or rgba(r,g,b,a) (composited over `under`). */
function cssRgb(css: string, under?: string): [number, number, number] {
  const c = css.trim();
  if (c.startsWith('#')) return hexToRgb(c);
  const inside = c.slice(c.indexOf('(') + 1, c.indexOf(')'));
  const parts = inside.split(',').map((v) => Number(v.trim()));
  if (parts.length >= 4 && parts[3] < 1) {
    const base = under ? cssRgb(under) : [255, 255, 255];
    return [0, 1, 2].map((i) => parts[i] * parts[3] + base[i] * (1 - parts[3])) as [
      number,
      number,
      number,
    ];
  }
  return [parts[0], parts[1], parts[2]];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const lin = (v: number): number => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG contrast ratio between two CSS colours (an alpha foreground is laid over the background). */
export function contrastRatio(foreground: string, background: string): number {
  const bg = relativeLuminance(cssRgb(background));
  const fg = relativeLuminance(cssRgb(foreground, background));
  const hi = Math.max(bg, fg);
  const lo = Math.min(bg, fg);
  return (hi + 0.05) / (lo + 0.05);
}

/** Parse a hex colour into 0-1 channels for a shader uniform. */
export function hexToUnit(hex: string): [number, number, number] {
  return channels(hex);
}

/** Clamp a value into 0-1 (kept here so the overlay and shaders share one helper). */
export function unit(v: number): number {
  return clamp01(v);
}

/** Mix two hex colours (t = 0 → a, 1 → b) and return a hex colour. */
export function mixHex(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const k = clamp01(t);
  return `#${[0, 1, 2]
    .map((i) =>
      clamp255(ca[i] + (cb[i] - ca[i]) * k)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}
