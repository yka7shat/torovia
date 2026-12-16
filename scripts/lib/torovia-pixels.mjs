/**
 * Torovia: a tiny pixel-art toolkit for scripts that draw furniture sprites.
 *
 * A canvas is a grid of '#rrggbb' strings (null = transparent). Draw with the
 * shape helpers, then call outline() to add a dark edge around the whole piece
 * and writeItem() to save the PNGs and the manifest.json the asset loader reads.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import pngjs from 'pngjs';

const { PNG } = pngjs;

export const hex = (c) => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (rgb) =>
  `#${rgb
    .map((v) => Math.max(0, Math.min(255, Math.round(v))))
    .reduce((a, v) => (a << 8) | v, 0)
    .toString(16)
    .padStart(6, '0')}`;
/** Multiply a colour's channels (0.8 = darker, 1.2 = lighter). */
export const shade = (c, f) => toHex(hex(c).map((v) => v * f));
/** Blend a toward b by t (0..1). */
export const mix = (a, b, t) => {
  const B = hex(b);
  return toHex(hex(a).map((v, i) => v + (B[i] - v) * t));
};

export function canvas(width, height) {
  const px = Array.from({ length: height }, () => Array(width).fill(null));
  const c = {
    width,
    height,
    px,
    set(x, y, col) {
      x = Math.round(x);
      y = Math.round(y);
      if (x >= 0 && y >= 0 && x < width && y < height) px[y][x] = col;
    },
    get(x, y) {
      return px[y]?.[x] ?? null;
    },
    rect(x, y, w, h, col) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.set(x + i, y + j, col);
    },
    /** A filled rectangle with a 1-pixel border. */
    box(x, y, w, h, fill, line) {
      c.rect(x, y, w, h, line);
      c.rect(x + 1, y + 1, w - 2, h - 2, fill);
    },
    /** A rectangle with its corner pixels cut, for a softer shape. */
    soft(x, y, w, h, col) {
      c.rect(x, y, w, h, col);
      for (const [dx, dy] of [
        [0, 0],
        [w - 1, 0],
        [0, h - 1],
        [w - 1, h - 1],
      ])
        c.set(x + dx, y + dy, null);
    },
    h(x, y, w, col) {
      c.rect(x, y, w, 1, col);
    },
    v(x, y, h, col) {
      c.rect(x, y, 1, h, col);
    },
    line(x0, y0, x1, y1, col) {
      const dx = Math.abs(x1 - x0);
      const dy = -Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1;
      const sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (;;) {
        c.set(x0, y0, col);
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
    /** A filled ellipse centred on (cx, cy) with radii rx, ry. */
    oval(cx, cy, rx, ry, col) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const nx = (x - cx) / (rx + 0.5);
          const ny = (y - cy) / (ry + 0.5);
          if (nx * nx + ny * ny <= 1) c.set(x, y, col);
        }
    },
    /** Replace one colour with another inside a rectangle (for quick shading). */
    recolor(x, y, w, h, from, to) {
      for (let j = y; j < y + h; j++)
        for (let i = x; i < x + w; i++) if (c.get(i, j) === from) c.set(i, j, to);
    },
    /** Pixels in a checker pattern, for sparkles, dithering and texture. */
    dots(x, y, w, h, col, step = 2, phase = 0) {
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) if ((i + j + phase) % step === 0) c.set(x + i, y + j, col);
    },
    /** Darken the bottom/right edge of every filled run: a cheap drop of shading. */
    shadeEdges(f = 0.78) {
      const copy = px.map((row) => row.slice());
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const v = copy[y][x];
          if (!v) continue;
          const below = copy[y + 1]?.[x];
          if (!below) px[y][x] = shade(v, f);
        }
    },
    /** Draw a dark edge on every empty pixel that touches the piece. */
    outline(ink) {
      const copy = px.map((row) => row.slice());
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          if (copy[y][x]) continue;
          const touches = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([dx, dy]) => copy[y + dy]?.[x + dx]);
          if (touches) px[y][x] = ink;
        }
    },
    /** A mirrored copy (left-right). */
    mirrored() {
      const m = canvas(width, height);
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) m.px[y][x] = px[y][width - 1 - x];
      return m;
    },
  };
  return c;
}

export function writePng(file, c) {
  const png = new PNG({ width: c.width, height: c.height });
  for (let y = 0; y < c.height; y++)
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
  writeFileSync(file, PNG.sync.write(png));
}

/** Write one furniture folder: <outDir>/<id>/{<sprite>.png, manifest.json}. */
export function writeItem(outDir, id, manifest, sprites) {
  const dir = join(outDir, id);
  mkdirSync(dir, { recursive: true });
  for (const [name, c] of Object.entries(sprites)) writePng(join(dir, `${name}.png`), c);
  writeFileSync(join(dir, 'manifest.json'), `${JSON.stringify({ id, ...manifest }, null, 2)}\n`);
}
