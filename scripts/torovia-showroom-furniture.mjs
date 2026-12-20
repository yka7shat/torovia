#!/usr/bin/env node
/**
 * Torovia: draws the three showroom furniture families and writes each piece's
 * folder (PNG files + manifest.json) into webview-ui/public/assets/furniture/.
 *
 *   node scripts/torovia-showroom-furniture.mjs
 *
 * The families are Nordic Studio (pale ash, sage, paper lamps), Midnight Arcade
 * (black metal, neon, gaming chairs) and Wizard Guild (carved walnut, brass,
 * plum velvet, candles). Every family has the same ten categories, so the
 * showroom layout can place them the same way. All art is original, drawn in
 * code with rectangles and pixels; the colours match SHOWROOM_* in
 * webview-ui/src/constants.ts.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import pngjs from 'pngjs';

const { PNG } = pngjs;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'webview-ui/public/assets/furniture');

// ── Palettes (keep in step with SHOWROOM_* in constants.ts) ────────
const STYLES = {
  nordic: {
    label: 'Nordic Studio',
    ink: '#3a3f3c',
    wood: '#e3d6c0',
    woodLight: '#f4ecdc',
    woodShade: '#c9b79a',
    fabric: '#9db39a',
    fabricLight: '#bccdb8',
    accent: '#f1ead9',
    metal: '#7c8a86',
    glow: '#ffe9bd',
  },
  arcade: {
    label: 'Midnight Arcade',
    ink: '#0b0d13',
    wood: '#232833',
    woodLight: '#48526a',
    woodShade: '#171b24',
    fabric: '#8b6dff',
    fabricLight: '#a48fff',
    accent: '#33e0ff',
    metal: '#aab4c4',
    glow: '#ff3d9a',
  },
  wizard: {
    label: 'Wizard Guild',
    ink: '#2a1c14',
    wood: '#6a4530',
    woodLight: '#8f6242',
    woodShade: '#3e281c',
    fabric: '#6b2d4a',
    fabricLight: '#8a3d60',
    accent: '#c9a24a',
    metal: '#d8b96a',
    glow: '#ffcf7a',
  },
};

const hex = (c) => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const shade = (c, f) =>
  `#${hex(c)
    .map((v) => Math.max(0, Math.min(255, Math.round(v * f))))
    .reduce((a, v) => (a << 8) | v, 0)
    .toString(16)
    .padStart(6, '0')}`;
const mix = (a, b, t) => {
  const A = hex(a);
  const B = hex(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t))
    .reduce((x, v) => (x << 8) | v, 0)
    .toString(16)
    .padStart(6, '0')}`;
};

function canvas(width, height) {
  const px = Array.from({ length: height }, () => Array(width).fill(null));
  const api = {
    width,
    height,
    px,
    set(x, y, c) {
      x = Math.round(x);
      y = Math.round(y);
      if (x >= 0 && y >= 0 && x < width && y < height) px[y][x] = c;
    },
    get(x, y) {
      return px[y]?.[x] ?? null;
    },
    rect(x, y, w, h, c) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) api.set(x + i, y + j, c);
    },
    box(x, y, w, h, fill, line) {
      api.rect(x, y, w, h, line);
      api.rect(x + 1, y + 1, w - 2, h - 2, fill);
    },
    /** A rectangle with its four corner pixels cut, for a softer edge. */
    soft(x, y, w, h, c) {
      api.rect(x, y, w, h, c);
      for (const [dx, dy] of [
        [0, 0],
        [w - 1, 0],
        [0, h - 1],
        [w - 1, h - 1],
      ])
        api.set(x + dx, y + dy, null);
    },
    line(x0, y0, x1, y1, c) {
      const dx = Math.abs(x1 - x0);
      const dy = -Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1;
      const sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (;;) {
        api.set(x0, y0, c);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) {
          err += dy;
          x0 += sx;
        }
        if (e2 <= dx) {
          err += dx;
          y0 += sy;
        }
      }
    },
    /** Horizontal and vertical 1-pixel lines. */
    h(x, y, w, c) {
      api.rect(x, y, w, 1, c);
    },
    v(x, y, h, c) {
      api.rect(x, y, 1, h, c);
    },
  };
  return api;
}

function writePng(file, c) {
  const png = new PNG({ width: c.width, height: c.height });
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      const i = (y * c.width + x) * 4;
      const value = c.px[y][x];
      if (!value) {
        png.data[i + 3] = 0;
        continue;
      }
      const [r, g, b] = hex(value);
      png.data[i] = r;
      png.data[i + 1] = g;
      png.data[i + 2] = b;
      png.data[i + 3] = 255;
    }
  }
  writeFileSync(file, PNG.sync.write(png));
}

function writeItem(id, manifest, sprites) {
  const dir = join(OUT, id);
  mkdirSync(dir, { recursive: true });
  for (const [name, c] of Object.entries(sprites)) writePng(join(dir, `${name}.png`), c);
  writeFileSync(join(dir, 'manifest.json'), `${JSON.stringify({ id, ...manifest }, null, 2)}\n`);
}

// ── Shared drawing helpers ─────────────────────────────────────────

/** The two soft legs of a Nordic piece, seen from the front. */
function nordicLegs(c, x, y, w, h, S) {
  c.v(x, y, h, S.woodShade);
  c.v(x + 1, y, h, S.wood);
  c.v(x + w - 2, y, h, S.wood);
  c.v(x + w - 1, y, h, S.woodShade);
  c.h(x, y + h - 1, w, S.ink);
}

/** A wooden drawer with a seam and a small pull. */
function drawer(c, x, y, w, h, S, pull = S.metal) {
  c.box(x, y, w, h, S.woodLight, S.ink);
  c.h(x + 2, y + 1, w - 4, S.wood);
  c.h(x + Math.floor(w / 2) - 2, y + Math.floor(h / 2), 5, pull);
}

/** A pixel cushion with a highlight along the top and a seam. */
function cushion(c, x, y, w, h, fill, line) {
  c.soft(x, y, w, h, fill);
  c.h(x + 2, y + 1, w - 4, shade(fill, 1.12));
  c.h(x + 2, y + h - 2, w - 4, shade(fill, 0.82));
  c.v(x + Math.floor(w / 2), y + 2, h - 4, line);
}

// ── Desks ─────────────────────────────────────────────────────────

function deskFront(style) {
  const S = STYLES[style];
  const c = canvas(48, 32);
  const top = style === 'arcade' ? 7 : 6;
  // Legs first, so the top overlaps them.
  for (const x of [4, 40]) {
    if (style === 'nordic') nordicLegs(c, x, top + 5, 4, 22, S);
    else if (style === 'arcade') {
      c.rect(x + 1, top + 4, 2, 23, S.metal);
      c.rect(x, top + 4, 1, 23, S.ink);
      c.rect(x + 3, top + 4, 1, 23, S.ink);
      c.h(x, 30, 4, S.ink);
    } else {
      c.box(x - 1, top + 4, 6, 23, S.wood, S.ink);
      c.h(x, top + 8, 4, S.accent);
      c.h(x, top + 22, 4, S.woodShade);
    }
  }
  // Top slab.
  c.soft(1, top, 46, 6, style === 'arcade' ? S.wood : S.woodLight);
  c.h(2, top, 44, style === 'wizard' ? S.woodLight : shade(S.woodLight, 1.03));
  c.h(1, top + 5, 46, S.woodShade);
  c.h(1, top + 6, 46, S.ink);
  if (style === 'arcade') {
    c.h(2, top + 1, 44, S.accent);
    c.h(2, top + 2, 44, shade(S.accent, 0.55));
    c.h(4, top + 7, 40, S.woodShade);
    c.h(6, top + 7, 8, S.glow);
  } else if (style === 'wizard') {
    for (const x of [2, 41]) {
      c.rect(x, top + 1, 5, 4, S.accent);
      c.rect(x + 1, top + 2, 3, 2, S.metal);
    }
    c.h(4, top + 3, 40, S.woodShade);
    c.h(4, top + 4, 40, S.wood);
  } else {
    c.h(3, top + 2, 42, S.wood);
    c.h(3, top + 3, 42, S.woodShade);
  }
  // Apron / drawer band.
  if (style === 'nordic') {
    c.rect(6, top + 7, 36, 7, S.wood);
    c.h(6, top + 7, 36, S.woodShade);
    drawer(c, 28, top + 8, 12, 5, S, S.metal);
    c.h(8, top + 13, 14, S.fabric);
  } else if (style === 'arcade') {
    c.rect(6, top + 7, 36, 5, S.woodShade);
    c.h(8, top + 8, 32, S.glow);
    c.h(8, top + 10, 32, S.wood);
    c.rect(34, top + 8, 6, 3, S.metal);
  } else {
    c.rect(6, top + 7, 36, 8, S.wood);
    c.h(6, top + 7, 36, S.woodLight);
    drawer(c, 9, top + 9, 12, 5, S, S.accent);
    drawer(c, 27, top + 9, 12, 5, S, S.accent);
    c.h(8, top + 14, 32, S.woodShade);
  }
  // A few things on top.
  if (style === 'nordic') {
    c.box(8, top - 4, 6, 4, S.accent, S.ink);
    c.h(9, top - 3, 4, S.fabric);
    c.rect(36, top - 2, 3, 2, S.fabric);
  } else if (style === 'arcade') {
    c.rect(34, top - 3, 8, 3, S.ink);
    c.h(35, top - 2, 6, S.accent);
    c.rect(8, top - 2, 3, 2, S.glow);
  } else {
    c.box(7, top - 4, 7, 4, S.accent, S.ink);
    c.h(8, top - 3, 5, S.metal);
    c.rect(37, top - 3, 2, 3, S.accent);
    c.rect(36, top - 5, 4, 2, S.glow);
  }
  return c;
}

function deskSide(style) {
  const S = STYLES[style];
  const c = canvas(32, 48);
  const top = style === 'arcade' ? 9 : 8;
  for (const x of [3, 25]) {
    if (style === 'nordic') nordicLegs(c, x, top + 6, 4, 33, S);
    else if (style === 'arcade') {
      c.rect(x + 1, top + 5, 2, 34, S.metal);
      c.rect(x, top + 5, 1, 34, S.ink);
      c.rect(x + 3, top + 5, 1, 34, S.ink);
    } else c.box(x - 1, top + 5, 6, 34, S.wood, S.ink);
  }
  c.soft(1, top, 30, 7, style === 'arcade' ? S.wood : S.woodLight);
  c.h(1, top + 6, 30, S.woodShade);
  c.h(1, top + 7, 30, S.ink);
  if (style === 'arcade') c.h(2, top + 1, 28, S.accent);
  if (style === 'wizard') {
    c.rect(2, top + 1, 4, 5, S.accent);
    c.rect(26, top + 1, 4, 5, S.accent);
    c.h(6, top + 4, 20, S.woodShade);
  }
  // Side panel / drawer stack.
  if (style === 'nordic') {
    c.rect(5, top + 8, 22, 8, S.wood);
    c.h(5, top + 8, 22, S.woodShade);
    c.h(7, top + 11, 18, S.woodLight);
    c.h(7, top + 14, 18, S.woodShade);
  } else if (style === 'arcade') {
    c.rect(5, top + 8, 22, 7, S.woodShade);
    c.h(6, top + 9, 20, S.glow);
    c.rect(7, top + 12, 18, 2, S.wood);
  } else {
    c.rect(5, top + 8, 22, 10, S.wood);
    c.h(5, top + 8, 22, S.woodLight);
    c.h(7, top + 12, 18, S.woodShade);
    c.h(7, top + 16, 18, S.woodShade);
    c.rect(14, top + 10, 4, 2, S.accent);
    c.rect(14, top + 14, 4, 2, S.accent);
  }
  return c;
}

// ── Chairs ────────────────────────────────────────────────────────

function chairFront(style) {
  const S = STYLES[style];
  const c = canvas(16, 16);
  if (style === 'nordic') {
    c.rect(3, 1, 10, 6, S.wood);
    c.rect(4, 2, 8, 4, S.fabric);
    c.h(3, 1, 10, S.woodLight);
    c.h(4, 6, 8, S.woodShade);
    c.rect(2, 8, 12, 3, S.accent);
    c.h(2, 10, 12, S.woodShade);
    for (const x of [3, 11]) {
      c.v(x, 11, 4, S.wood);
      c.v(x + 1, 11, 4, S.woodShade);
    }
    c.h(3, 15, 10, S.ink);
  } else if (style === 'arcade') {
    c.rect(2, 0, 12, 8, S.wood);
    c.rect(3, 1, 10, 6, S.woodLight);
    c.rect(1, 2, 3, 5, S.glow);
    c.rect(12, 2, 3, 5, S.glow);
    c.rect(6, 3, 4, 1, S.accent);
    c.rect(3, 9, 10, 3, S.woodLight);
    c.h(4, 10, 8, S.fabric);
    c.v(8, 12, 2, S.metal);
    c.rect(5, 14, 6, 1, S.metal);
    c.rect(3, 15, 2, 1, S.ink);
    c.rect(11, 15, 2, 1, S.ink);
  } else {
    c.rect(3, 0, 10, 8, S.wood);
    c.rect(4, 1, 8, 6, S.fabric);
    c.h(3, 0, 10, S.woodLight);
    c.rect(2, 2, 2, 5, S.accent);
    c.rect(12, 2, 2, 5, S.accent);
    c.rect(7, 1, 2, 2, S.accent);
    c.rect(2, 8, 12, 3, S.fabric);
    c.h(2, 10, 12, S.woodShade);
    for (const x of [3, 11]) {
      c.v(x, 11, 4, S.wood);
      c.v(x + 1, 11, 4, S.woodShade);
      c.rect(x - 1, 13, 4, 1, S.accent);
    }
    c.h(3, 15, 10, S.ink);
  }
  return c;
}

function chairBack(style) {
  const S = STYLES[style];
  const c = canvas(16, 16);
  if (style === 'nordic') {
    c.rect(3, 1, 10, 7, S.wood);
    c.rect(4, 2, 8, 5, S.woodLight);
    c.h(3, 1, 10, S.woodLight);
    c.rect(2, 8, 12, 3, S.wood);
    c.h(2, 10, 12, S.woodShade);
    for (const x of [3, 11]) {
      c.v(x, 11, 4, S.wood);
      c.v(x + 1, 11, 4, S.woodShade);
    }
    c.h(3, 15, 10, S.ink);
  } else if (style === 'arcade') {
    c.rect(2, 0, 12, 8, S.wood);
    c.rect(3, 1, 10, 6, S.woodLight);
    c.rect(1, 2, 3, 5, S.glow);
    c.rect(12, 2, 3, 5, S.glow);
    c.rect(7, 2, 2, 4, S.accent);
    c.rect(3, 9, 10, 3, S.wood);
    c.v(8, 12, 2, S.metal);
    c.rect(5, 14, 6, 1, S.metal);
  } else {
    c.rect(3, 0, 10, 8, S.wood);
    c.rect(4, 1, 8, 6, S.woodLight);
    c.h(3, 0, 10, S.woodLight);
    for (const x of [4, 7, 10]) c.v(x, 2, 4, S.woodShade);
    c.rect(2, 8, 12, 3, S.wood);
    c.h(2, 10, 12, S.woodShade);
    for (const x of [3, 11]) c.v(x, 11, 4, S.wood);
    c.h(3, 15, 10, S.ink);
  }
  return c;
}

function chairSide(style) {
  const S = STYLES[style];
  const c = canvas(16, 16);
  if (style === 'nordic') {
    c.rect(2, 1, 3, 8, S.wood);
    c.rect(3, 2, 2, 6, S.woodLight);
    c.rect(4, 8, 9, 3, S.accent);
    c.h(4, 10, 9, S.woodShade);
    c.v(5, 11, 4, S.wood);
    c.v(11, 11, 4, S.wood);
    c.h(4, 15, 9, S.ink);
  } else if (style === 'arcade') {
    c.rect(1, 0, 4, 9, S.wood);
    c.rect(2, 1, 3, 7, S.woodLight);
    c.rect(1, 2, 1, 5, S.glow);
    c.rect(4, 8, 9, 4, S.woodLight);
    c.h(5, 9, 7, S.fabric);
    c.v(8, 12, 2, S.metal);
    c.rect(5, 14, 7, 1, S.metal);
    c.rect(4, 15, 2, 1, S.ink);
    c.rect(12, 15, 2, 1, S.ink);
  } else {
    c.rect(1, 0, 4, 9, S.wood);
    c.rect(2, 1, 3, 7, S.fabric);
    c.rect(1, 2, 1, 5, S.accent);
    c.rect(4, 8, 9, 3, S.fabric);
    c.h(4, 10, 9, S.woodShade);
    c.v(5, 11, 4, S.wood);
    c.v(11, 11, 4, S.wood);
    c.rect(4, 13, 2, 1, S.accent);
    c.rect(11, 13, 2, 1, S.accent);
    c.h(4, 15, 9, S.ink);
  }
  return c;
}

// ── Monitors ──────────────────────────────────────────────────────

function monitorFront(style) {
  const S = STYLES[style];
  const c = canvas(16, 32);
  // Stand and neck.
  c.box(5, 26, 6, 3, style === 'wizard' ? S.accent : S.wood, S.ink);
  c.rect(7, 22, 2, 5, style === 'wizard' ? S.accent : S.metal);
  // Bezel and screen.
  const bezel = style === 'arcade' ? S.wood : style === 'wizard' ? S.accent : S.accent;
  c.box(1, 4, 14, 19, bezel, S.ink);
  const screen = style === 'arcade' ? '#101a2e' : style === 'wizard' ? '#274a3c' : '#cfe6ee';
  c.rect(2, 5, 12, 16, screen);
  if (style === 'arcade') {
    c.h(2, 5, 12, S.accent);
    c.h(2, 20, 12, S.glow);
    c.h(3, 9, 5, S.glow);
    c.h(3, 12, 8, S.accent);
    c.h(3, 15, 4, S.glow);
  } else if (style === 'wizard') {
    c.h(3, 7, 10, S.woodShade);
    c.rect(6, 9, 4, 4, S.glow);
    c.rect(5, 10, 1, 2, S.metal);
    c.rect(10, 10, 1, 2, S.metal);
    c.h(3, 18, 10, S.accent);
  } else {
    c.h(3, 8, 8, shade(screen, 1.1));
    c.h(3, 12, 10, S.wood);
    c.h(3, 15, 6, S.fabric);
    c.rect(11, 6, 2, 2, S.fabric);
  }
  return c;
}

function monitorBack(style) {
  const S = STYLES[style];
  const c = canvas(16, 32);
  c.box(5, 26, 6, 3, style === 'wizard' ? S.accent : S.wood, S.ink);
  c.rect(7, 22, 2, 5, S.metal);
  c.box(1, 4, 14, 19, style === 'arcade' ? S.wood : style === 'wizard' ? S.wood : S.wood, S.ink);
  if (style === 'arcade') {
    c.rect(3, 8, 10, 9, S.woodShade);
    for (const y of [10, 13, 16]) c.h(4, y, 8, S.woodLight);
    c.rect(7, 18, 2, 2, S.glow);
  } else if (style === 'wizard') {
    c.rect(3, 8, 10, 10, S.woodShade);
    c.h(4, 11, 8, S.accent);
    c.h(4, 15, 8, S.accent);
    c.rect(7, 12, 2, 2, S.metal);
  } else {
    c.rect(3, 8, 10, 10, S.wood);
    c.h(4, 11, 8, S.woodShade);
    c.h(4, 15, 8, S.woodShade);
    c.rect(7, 18, 2, 1, S.metal);
  }
  return c;
}

function monitorSide(style) {
  const S = STYLES[style];
  const c = canvas(16, 32);
  c.box(4, 26, 7, 3, style === 'wizard' ? S.accent : S.wood, S.ink);
  c.rect(6, 23, 3, 4, S.metal);
  c.box(3, 4, 10, 19, style === 'arcade' ? S.wood : style === 'wizard' ? S.wood : S.wood, S.ink);
  if (style === 'arcade') {
    c.rect(4, 6, 8, 15, '#101a2e');
    c.h(4, 6, 8, S.accent);
    c.h(4, 20, 8, S.glow);
  } else if (style === 'wizard') {
    c.rect(4, 6, 8, 15, S.woodShade);
    c.h(5, 9, 6, S.accent);
    c.h(5, 17, 6, S.accent);
  } else {
    c.rect(4, 6, 8, 15, S.wood);
    c.h(5, 9, 6, S.woodShade);
    c.h(5, 17, 6, S.woodShade);
  }
  return c;
}

// ── Meeting tables ────────────────────────────────────────────────

function meetingTable(style) {
  const S = STYLES[style];
  const c = canvas(32, 48);
  const top = 10;
  for (const x of [4, 25]) {
    if (style === 'nordic') nordicLegs(c, x, top + 5, 4, 30, S);
    else if (style === 'arcade') {
      c.rect(x + 1, top + 4, 2, 31, S.metal);
      c.rect(x, top + 4, 1, 31, S.ink);
    } else c.box(x - 1, top + 4, 6, 31, S.wood, S.ink);
  }
  if (style === 'nordic') {
    c.soft(1, top, 30, 7, S.woodLight);
    c.soft(3, top + 1, 26, 5, S.wood);
    c.h(2, top + 6, 28, S.woodShade);
    c.h(1, top + 7, 30, S.ink);
    // A little bowl in the middle.
    c.rect(14, top - 2, 4, 2, S.fabric);
  } else if (style === 'arcade') {
    c.rect(1, top, 30, 6, S.wood);
    c.h(2, top, 28, S.accent);
    c.h(2, top + 5, 28, S.glow);
    for (const x of [8, 16, 24]) c.rect(x, top + 2, 3, 2, S.woodShade);
  } else {
    c.soft(1, top, 30, 8, S.wood);
    c.h(2, top + 1, 28, S.woodLight);
    c.h(2, top + 6, 28, S.woodShade);
    c.rect(3, top + 3, 26, 1, S.accent);
    // Candles in the middle.
    for (const x of [13, 17]) {
      c.rect(x, top - 4, 2, 5, S.accent);
      c.rect(x, top - 6, 2, 2, S.glow);
    }
  }
  return c;
}

// ── Sofas ─────────────────────────────────────────────────────────

function sofaFront(style) {
  const S = STYLES[style];
  const c = canvas(32, 16);
  const body = style === 'nordic' ? S.woodLight : style === 'arcade' ? S.wood : S.wood;
  // Feet.
  for (const x of [3, 27]) {
    if (style === 'nordic') {
      c.v(x, 13, 2, S.wood);
      c.v(x + 1, 13, 2, S.woodShade);
    } else if (style === 'arcade') c.rect(x, 13, 2, 2, S.metal);
    else c.rect(x, 13, 2, 2, S.accent);
  }
  // Back and arms.
  c.box(2, 2, 28, 8, body, S.ink);
  c.box(1, 7, 30, 7, body, S.ink);
  c.h(2, 3, 28, shade(body, 1.1));
  // Cushions.
  for (const [x, w] of [
    [4, 10],
    [15, 8],
    [24, 5],
  ]) {
    cushion(
      c,
      x,
      8,
      w,
      5,
      style === 'nordic' ? S.accent : style === 'arcade' ? S.woodLight : S.fabric,
      S.woodShade,
    );
  }
  if (style === 'nordic') {
    c.rect(4, 4, 6, 4, S.fabric);
    c.rect(22, 4, 5, 4, S.fabricLight);
    c.h(2, 14, 28, S.woodShade);
  } else if (style === 'arcade') {
    c.h(2, 9, 28, S.glow);
    c.h(3, 6, 26, S.accent);
    for (const x of [2, 29]) c.v(x, 8, 6, S.glow);
  } else {
    c.h(2, 4, 28, S.woodLight);
    for (let x = 5; x < 28; x += 4) c.rect(x, 5, 1, 1, S.accent);
    c.h(2, 14, 28, S.accent);
  }
  return c;
}

function sofaBack(style) {
  const S = STYLES[style];
  const c = canvas(32, 16);
  const body = style === 'nordic' ? S.wood : style === 'arcade' ? S.wood : S.wood;
  for (const x of [3, 27]) {
    if (style === 'nordic') c.v(x, 13, 2, S.woodShade);
    else if (style === 'arcade') c.rect(x, 13, 2, 2, S.metal);
    else c.rect(x, 13, 2, 2, S.accent);
  }
  c.box(1, 2, 30, 12, body, S.ink);
  if (style === 'nordic') {
    c.h(2, 3, 28, S.woodLight);
    c.h(3, 7, 26, S.woodShade);
    c.h(3, 11, 26, S.woodShade);
  } else if (style === 'arcade') {
    c.h(2, 3, 28, S.woodLight);
    c.h(3, 6, 26, S.glow);
    c.h(3, 10, 26, S.accent);
  } else {
    c.h(2, 3, 28, S.woodLight);
    for (let x = 5; x < 28; x += 5) {
      c.rect(x, 6, 1, 1, S.accent);
      c.rect(x, 10, 1, 1, S.accent);
    }
    c.h(2, 14, 28, S.accent);
  }
  return c;
}

function sofaSide(style) {
  const S = STYLES[style];
  const c = canvas(16, 32);
  const body = style === 'nordic' ? S.woodLight : S.wood;
  for (const y of [4, 26]) {
    if (style === 'nordic') c.v(3, y, 2, S.woodShade);
    else if (style === 'arcade') c.rect(3, y, 2, 2, S.metal);
    else c.rect(3, y, 2, 2, S.accent);
  }
  c.box(2, 2, 12, 28, body, S.ink);
  c.box(1, 6, 14, 20, body, S.ink);
  if (style === 'nordic') {
    cushion(c, 4, 9, 8, 14, S.accent, S.woodShade);
    c.h(2, 4, 12, S.woodLight);
    c.rect(3, 6, 10, 3, S.fabric);
  } else if (style === 'arcade') {
    c.rect(4, 8, 8, 16, S.woodLight);
    c.h(3, 10, 10, S.glow);
    c.h(3, 22, 10, S.accent);
  } else {
    c.rect(4, 8, 8, 16, S.fabric);
    c.h(3, 9, 10, S.woodLight);
    for (let y = 12; y < 24; y += 4) c.rect(7, y, 1, 1, S.accent);
  }
  return c;
}

// ── Coffee tables ─────────────────────────────────────────────────

function coffeeTable(style) {
  const S = STYLES[style];
  const c = canvas(32, 32);
  const top = 12;
  if (style === 'nordic') {
    for (const x of [4, 25]) nordicLegs(c, x, top + 4, 3, 14, S);
    c.soft(1, top, 30, 6, S.woodLight);
    c.soft(3, top + 1, 26, 4, S.wood);
    c.h(2, top + 5, 28, S.woodShade);
    c.h(1, top + 6, 30, S.ink);
    c.rect(5, top - 3, 8, 3, S.fabric);
    c.rect(20, top - 2, 5, 2, S.accent);
    c.h(6, top - 2, 6, S.woodLight);
  } else if (style === 'arcade') {
    for (const x of [4, 25]) {
      c.rect(x, top + 4, 2, 14, S.metal);
      c.rect(x + 1, top + 4, 1, 14, shade(S.metal, 1.2));
    }
    c.rect(1, top, 30, 5, '#1a2438');
    c.h(1, top, 30, S.accent);
    c.h(2, top + 4, 28, S.glow);
    c.rect(5, top - 3, 6, 3, S.woodShade);
    c.rect(18, top - 2, 7, 2, S.woodLight);
  } else {
    for (const x of [4, 25]) {
      c.box(x - 1, top + 4, 4, 14, S.wood, S.ink);
      c.rect(x - 1, top + 8, 4, 1, S.accent);
    }
    c.soft(1, top, 30, 7, S.wood);
    c.h(2, top + 1, 28, S.woodLight);
    c.h(2, top + 5, 28, S.woodShade);
    c.h(3, top + 3, 26, S.accent);
    for (const [x, y, col] of [
      [6, top - 4, S.fabric],
      [12, top - 3, '#6fbf8a'],
      [19, top - 4, '#b05a7a'],
    ]) {
      c.rect(x, y, 3, 5, col);
      c.rect(x + 1, y - 2, 1, 2, S.accent);
    }
  }
  return c;
}

// ── Shelves ───────────────────────────────────────────────────────

function shelf(style) {
  const S = STYLES[style];
  const c = canvas(32, 16);
  if (style === 'nordic') {
    c.box(1, 1, 30, 14, S.woodLight, S.ink);
    c.h(2, 6, 28, S.wood);
    c.h(2, 11, 28, S.wood);
    for (let i = 0; i < 6; i++) {
      const x = 3 + i * 4.5;
      c.rect(x, 3, 3, 3, [S.fabric, S.wood, S.fabricLight][i % 3]);
      c.rect(x, 8, 3, 3, [S.wood, S.fabric, S.accent][i % 3]);
    }
    c.rect(24, 2, 5, 4, S.wood);
    c.rect(25, 3, 3, 2, S.woodShade);
  } else if (style === 'arcade') {
    c.box(1, 1, 30, 14, S.woodShade, S.ink);
    for (let x = 3; x < 29; x += 3) for (let y = 3; y < 13; y += 3) c.rect(x, y, 1, 1, S.woodLight);
    c.h(2, 6, 28, S.wood);
    c.h(2, 11, 28, S.wood);
    for (let i = 0; i < 5; i++) {
      c.rect(3 + i * 5, 3, 4, 2, i % 2 ? S.glow : S.accent);
      c.rect(3 + i * 5, 8, 4, 2, i % 2 ? S.accent : S.fabric);
    }
    c.h(3, 13, 26, S.accent);
  } else {
    c.box(1, 1, 30, 14, S.wood, S.ink);
    c.h(2, 6, 28, S.woodLight);
    c.h(2, 11, 28, S.woodLight);
    for (let i = 0; i < 5; i++) {
      c.rect(3 + i * 5, 3, 3, 3, S.accent);
      c.h(3 + i * 5, 4, 3, S.woodShade);
      c.rect(3 + i * 5, 8, 3, 3, i === 1 ? '#6fbf8a' : S.fabric);
    }
    c.rect(24, 8, 4, 3, '#6fbf8a');
    c.h(2, 13, 28, S.accent);
  }
  return c;
}

// ── Floor lamps ───────────────────────────────────────────────────

function floorLamp(style) {
  const S = STYLES[style];
  const c = canvas(16, 32);
  if (style === 'nordic') {
    c.line(4, 30, 7, 12, S.wood);
    c.line(12, 30, 8, 12, S.wood);
    c.line(8, 30, 8, 12, S.woodShade);
    c.soft(4, 3, 8, 9, S.accent);
    c.rect(5, 4, 6, 7, S.glow);
    c.h(4, 12, 8, S.wood);
    c.h(4, 30, 8, S.ink);
  } else if (style === 'arcade') {
    c.rect(7, 6, 2, 24, S.metal);
    c.rect(3, 29, 10, 2, S.ink);
    c.rect(6, 3, 4, 22, S.accent);
    c.rect(7, 4, 2, 20, S.glow);
    c.rect(5, 2, 6, 2, S.metal);
  } else {
    c.rect(7, 8, 2, 22, S.accent);
    c.rect(4, 29, 8, 2, S.accent);
    c.rect(3, 9, 10, 2, S.accent);
    for (const [x, y, h] of [
      [3, 4, 5],
      [7, 1, 8],
      [11, 5, 4],
    ]) {
      c.rect(x, y, 2, h, S.accent);
      c.rect(x, y - 2, 2, 2, S.glow);
    }
  }
  return c;
}

// ── Plants ────────────────────────────────────────────────────────

function plant(style) {
  const S = STYLES[style];
  const c = canvas(16, 32);
  const pot = style === 'wizard' ? S.accent : style === 'arcade' ? S.wood : S.woodLight;
  c.box(4, 23, 8, 8, pot, S.ink);
  c.h(4, 23, 8, shade(pot, 1.12));
  if (style === 'wizard') c.h(5, 25, 6, S.metal);
  if (style === 'arcade') c.h(5, 24, 6, S.accent);
  const leaf = style === 'nordic' ? S.fabric : style === 'arcade' ? S.accent : '#6f8f5a';
  c.v(7, 10, 14, style === 'wizard' ? S.wood : S.woodShade);
  for (const [x, y, w, h] of [
    [2, 14, 6, 3],
    [9, 12, 5, 3],
    [1, 19, 5, 3],
    [10, 18, 5, 3],
    [4, 8, 5, 3],
    [8, 6, 4, 3],
  ]) {
    c.soft(x, y, w, h, leaf);
    c.h(x + 1, y, w - 2, shade(leaf, 1.15));
  }
  if (style === 'arcade') {
    c.rect(5, 10, 1, 1, S.glow);
    c.rect(10, 16, 1, 1, S.glow);
  }
  if (style === 'wizard') {
    c.rect(5, 22, 1, 1, S.glow);
    c.rect(10, 21, 1, 1, S.glow);
  }
  return c;
}

// ── Signature pieces ──────────────────────────────────────────────

function signature(style) {
  const S = STYLES[style];
  const c = canvas(32, 48);
  if (style === 'nordic') {
    // Paper Moon Arch.
    c.rect(4, 42, 24, 2, '#cfc3ad');
    c.box(3, 6, 4, 38, S.woodShade, S.ink);
    c.box(25, 6, 4, 38, S.woodShade, S.ink);
    c.box(1, 4, 30, 5, S.woodLight, S.ink);
    c.h(3, 5, 26, S.wood);
    c.h(2, 8, 28, S.ink);
    for (const [x, y, s] of [
      [8, 15, 9],
      [14, 12, 11],
      [23, 17, 7],
    ]) {
      c.v(x + Math.floor(s / 2), 9, y - 9, S.metal);
      c.soft(x - 1, y - 1, s + 2, s + 2, '#fff6dd');
      c.soft(x, y, s, s, S.accent);
      c.rect(x + 1, y + 1, s - 2, s - 2, S.glow);
      c.h(x + 2, y + 2, s - 4, shade(S.glow, 1.05));
    }
    c.box(7, 38, 18, 4, S.woodLight, S.ink);
    c.h(8, 39, 16, S.wood);
    c.v(9, 42, 3, S.woodShade);
    c.v(22, 42, 3, S.woodShade);
  } else if (style === 'arcade') {
    // Claw machine.
    c.box(3, 14, 26, 30, S.wood, S.ink);
    c.h(4, 16, 24, S.woodLight);
    c.rect(6, 30, 20, 10, S.ink);
    c.h(7, 32, 18, S.glow);
    c.box(3, 3, 26, 11, '#182a44', S.ink);
    for (const x of [4, 27]) c.v(x, 4, 9, S.accent);
    c.h(4, 4, 24, S.accent);
    c.h(4, 12, 24, S.glow);
    c.rect(5, 2, 22, 3, S.glow);
    c.rect(15, 6, 1, 5, S.metal);
    c.rect(13, 10, 5, 1, S.metal);
    for (const [x, col] of [
      [8, S.glow],
      [15, '#ffcf6a'],
      [22, S.accent],
    ]) {
      c.rect(x, 8, 4, 3, col);
      c.rect(x + 1, 7, 2, 1, shade(col, 1.15));
    }
    c.rect(13, 36, 6, 2, S.accent);
    c.rect(14, 40, 4, 2, S.metal);
  } else {
    // Alchemy Station.
    c.box(2, 22, 28, 5, S.wood, S.ink);
    c.h(3, 23, 26, S.woodLight);
    for (const x of [4, 24]) c.box(x, 27, 4, 17, S.wood, S.ink);
    c.box(4, 30, 10, 6, S.ink, S.ink);
    c.rect(5, 31, 8, 3, '#6fbf8a');
    c.h(5, 31, 8, '#8fd9a4');
    c.rect(4, 29, 10, 1, S.metal);
    for (const [x, col] of [
      [17, S.fabric],
      [21, '#b05a7a'],
      [25, '#6fbf8a'],
    ]) {
      c.rect(x, 17, 3, 5, col);
      c.rect(x + 1, 15, 1, 2, S.accent);
    }
    c.rect(22, 3, 2, 19, S.accent);
    c.rect(18, 3, 6, 2, S.accent);
    c.h(3, 28, 26, S.accent);
    c.rect(14, 8, 3, 3, S.glow);
  }
  return c;
}

// ── Write everything ──────────────────────────────────────────────

const GROUPS = [
  {
    key: 'DESK',
    name: 'Desk',
    category: 'desks',
    scheme: '2-way',
    front: { w: 48, h: 32, fw: 3, fh: 2 },
    side: { w: 32, h: 48, fw: 2, fh: 3 },
  },
  {
    key: 'CHAIR',
    name: 'Work Chair',
    category: 'chairs',
    scheme: '3-way-mirror',
    front: { w: 16, h: 16, fw: 1, fh: 1 },
    back: { w: 16, h: 16, fw: 1, fh: 1 },
    side: { w: 16, h: 16, fw: 1, fh: 1 },
  },
  {
    key: 'MONITOR',
    name: 'Monitor',
    category: 'electronics',
    scheme: '3-way-mirror',
    surfaces: true,
    front: { w: 16, h: 32, fw: 1, fh: 2 },
    back: { w: 16, h: 32, fw: 1, fh: 2 },
    side: { w: 16, h: 32, fw: 1, fh: 2 },
  },
  {
    key: 'SOFA',
    name: 'Sofa',
    category: 'chairs',
    scheme: '3-way-mirror',
    front: { w: 32, h: 16, fw: 2, fh: 1 },
    back: { w: 32, h: 16, fw: 2, fh: 1 },
    side: { w: 16, h: 32, fw: 1, fh: 2 },
  },
];

const SINGLES = [
  { key: 'TABLE', name: 'Meeting Table', category: 'desks', w: 32, h: 48, fw: 2, fh: 3 },
  { key: 'COFFEE', name: 'Coffee Table', category: 'desks', w: 32, h: 32, fw: 2, fh: 2 },
  { key: 'SHELF', name: 'Shelf', category: 'storage', w: 32, h: 16, fw: 2, fh: 1, wall: true },
  { key: 'LAMP', name: 'Floor Lamp', category: 'decor', w: 16, h: 32, fw: 1, fh: 2 },
  { key: 'PLANT', name: 'Plant', category: 'decor', w: 16, h: 32, fw: 1, fh: 2 },
  { key: 'SIGNATURE', name: 'Signature Piece', category: 'decor', w: 32, h: 48, fw: 2, fh: 2 },
];

const DRAW = {
  DESK: deskFront,
  CHAIR: chairFront,
  MONITOR: monitorFront,
  TABLE: meetingTable,
  SOFA: sofaFront,
  COFFEE: coffeeTable,
  SHELF: shelf,
  LAMP: floorLamp,
  PLANT: plant,
  SIGNATURE: signature,
};

for (const [style, S] of Object.entries(STYLES)) {
  const prefix = style.toUpperCase();
  for (const group of GROUPS) {
    const id = `${prefix}_${group.key}`;
    const members = [];
    const sprites = {};
    for (const dir of ['front', 'back', 'side']) {
      const dims = group[dir];
      if (!dims) continue;
      const draw =
        dir === 'front'
          ? DRAW[group.key]
          : dir === 'back'
            ? group.key === 'CHAIR'
              ? chairBack
              : group.key === 'MONITOR'
                ? monitorBack
                : sofaBack
            : group.key === 'CHAIR'
              ? chairSide
              : group.key === 'MONITOR'
                ? monitorSide
                : sofaSide;
      const name = `${id}_${dir.toUpperCase()}`;
      sprites[name] = draw(style);
      members.push({
        type: 'asset',
        id: name,
        file: `${name}.png`,
        width: dims.w,
        height: dims.h,
        footprintW: dims.fw,
        footprintH: dims.fh,
        orientation: dir,
        ...(dir === 'side' && group.scheme === '3-way-mirror' ? { mirrorSide: true } : {}),
      });
    }
    writeItem(
      id,
      {
        name: `${S.label} ${group.name}`,
        category: group.category,
        type: 'group',
        groupType: 'rotation',
        rotationScheme: group.scheme,
        canPlaceOnWalls: false,
        canPlaceOnSurfaces: group.surfaces ?? false,
        backgroundTiles: group.key === 'PLANT' || group.key === 'MONITOR' ? 1 : 0,
        members,
      },
      sprites,
    );
  }
  for (const single of SINGLES) {
    const id = `${prefix}_${single.key}`;
    const name = `${id}_FRONT`;
    const sprite = DRAW[single.key](style);
    writeItem(
      id,
      {
        name: `${S.label} ${single.name}`,
        category: single.category,
        type: 'asset',
        canPlaceOnWalls: single.wall ?? false,
        canPlaceOnSurfaces: false,
        backgroundTiles: single.key === 'PLANT' ? 1 : 0,
        width: single.w,
        height: single.h,
        footprintW: single.fw,
        footprintH: single.fh,
        file: `${name}.png`,
      },
      { [name]: sprite },
    );
  }
}

console.log(
  `Wrote ${Object.keys(STYLES).length * (GROUPS.length + SINGLES.length)} showroom furniture items to ${OUT}`,
);
