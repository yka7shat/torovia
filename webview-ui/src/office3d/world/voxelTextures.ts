import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';

import {
  HQ2_GLOW_MID_COLOR,
  VOXEL_GRASS_COLOR,
  VOXEL_SKIRTING_HEIGHT,
  VOXEL_WALL_HEIGHT,
} from '../../constants.js';

/**
 * Tara HQ2: realistic surface textures, drawn in code at high resolution
 * (nothing copied from any game or asset pack). Unlike the old 16-pixel block
 * textures these are smooth (linear filtering + mipmaps), use fractal noise for
 * natural variation, and are sized in real units:
 *
 * - floors are mapped by world position (see worldUv.ts), one texture covering
 *   FLOOR_TEXTURE_METRES x FLOOR_TEXTURE_METRES of floor, so planks run across
 *   the whole room instead of repeating every block;
 * - walls repeat once per block (1 m), as their UVs are in world units.
 *
 * Textures meant to be tinted (planks, carpet, tile) are drawn in light neutral
 * tones, so a material colour tints them like the 2D floor colours.
 */

/** How many metres of floor one floor texture covers (each way). */
export const FLOOR_TEXTURE_METRES = 4;

type RGB = [number, number, number];

/** A small fixed random generator, so every texture looks the same every time. */
function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Seeded hash of a lattice point, 0..1. */
function hash(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 144269) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Smooth value noise that tiles every `period` lattice cells. */
function valueNoise(x: number, y: number, period: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const p = (v: number): number => ((v % period) + period) % period;
  const a = hash(p(x0), p(y0), seed);
  const b = hash(p(x0 + 1), p(y0), seed);
  const c = hash(p(x0), p(y0 + 1), seed);
  const d = hash(p(x0 + 1), p(y0 + 1), seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Tiling fractal noise (0..1) at a base frequency of `cells` per texture. */
function fbm(u: number, v: number, cells: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = cells;
  for (let o = 0; o < octaves; o++) {
    sum += amp * valueNoise(u * freq, v * freq, Math.max(1, Math.round(freq)), seed + o * 17);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function channels(hex: string): RGB {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const scale = ([r, g, b]: RGB, f: number): RGB => [r * f, g * f, b * f];

function draw(width: number, height: number, paint: (x: number, y: number) => RGB): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const image = ctx.createImageData(width, height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const [r, g, b] = paint(x, y);
        const i = (y * width + x) * 4;
        image.data[i] = Math.max(0, Math.min(255, Math.round(r)));
        image.data[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
        image.data[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
        image.data[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }
  return smooth(new CanvasTexture(canvas));
}

/** Smooth sampling: linear filtering, mipmaps, anisotropy, repeating. */
function smooth(texture: CanvasTexture): CanvasTexture {
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

// ── Outside ───────────────────────────────────────────────────────

/**
 * The outside of the building: red-brown brick in running bond, one metre per
 * texture (4 bricks across, 15 courses up), each brick its own shade, with
 * recessed light-grey mortar and fine surface grit.
 */
export function sidingTexture(): CanvasTexture {
  const size = 512;
  const courses = 16;
  const across = 4;
  const courseH = size / courses;
  const brickW = size / across;
  const mortar: RGB = [168, 160, 150];
  const brickBase: RGB[] = [
    [150, 72, 52],
    [138, 64, 46],
    [162, 84, 58],
    [124, 58, 44],
    [146, 78, 60],
  ];
  return draw(size, size, (x, y) => {
    const course = Math.floor(y / courseH);
    const offset = course % 2 === 0 ? 0 : brickW / 2;
    const bx = Math.floor((x + offset) / brickW) % across;
    const inX = (x + offset) % brickW;
    const inY = y % courseH;
    const grit = 0.9 + 0.2 * fbm(x / size, y / size, 32, 3, 3);
    if (inY < 3 || inX < 3) return scale(mortar, grit * (inY < 1 || inX < 1 ? 0.8 : 1));
    const id = hash(bx, course, 41);
    const base = brickBase[Math.floor(id * brickBase.length)];
    // Each brick slightly darker towards its edges, with clinker speckle.
    const edge = Math.min(inX - 3, brickW - inX, inY - 3, courseH - inY) < 2 ? 0.88 : 1;
    const speck = hash(x, y, 9) > 0.985 ? 0.7 : 1;
    const tone = 0.85 + id * 0.3;
    return scale(base, tone * grit * edge * speck);
  });
}

/**
 * The inside face of a wall, floor to ceiling (one texture spans the full wall
 * height): warm white painted plaster with a faint roller texture, over a
 * painted skirting board with a small lit bevel along its top.
 */
export function interiorWallTexture(): CanvasTexture {
  const width = 256;
  const height = Math.round(VOXEL_WALL_HEIGHT * width);
  const paint: RGB = [236, 231, 222];
  const skirting: RGB = [226, 222, 214];
  const band = Math.round(VOXEL_SKIRTING_HEIGHT * 0.65 * width);
  return draw(width, height, (x, y) => {
    const fromFloor = height - 1 - y;
    const n = fbm(x / width, y / height, 12, 5, 4);
    if (fromFloor < band) {
      // Bevel lit from above, a shadow line just under it.
      if (fromFloor === band - 1 || fromFloor === band - 2) return scale(skirting, 1.06);
      if (fromFloor === band - 3) return scale(skirting, 0.92);
      if (fromFloor < 2) return scale(skirting, 0.7);
      return scale(skirting, 0.97 + 0.03 * n);
    }
    // Shadow cast by the skirting's lip onto the wall just above it.
    const lip = fromFloor < band + 3 ? 0.86 : 1;
    return scale(paint, (0.965 + 0.05 * n) * lip);
  });
}

/** Lawn: fine blades of grass with soft lighter and darker patches. */
export function grassTexture(): CanvasTexture {
  const size = 256;
  const grass = channels(VOXEL_GRASS_COLOR);
  const dry: RGB = [150, 150, 80];
  const deep: RGB = [58, 104, 42];
  return draw(size, size, (x, y) => {
    const u = x / size;
    const v = y / size;
    const patch = fbm(u, v, 4, 11, 3);
    const blades = fbm(u, v, 64, 13, 2);
    let c = mix(deep, grass, 0.4 + patch * 0.7);
    c = mix(c, dry, Math.max(0, patch - 0.62) * 0.8);
    return scale(c, 0.78 + blades * 0.4);
  });
}

// ── Floors (light, for tinting) ───────────────────────────────────

/**
 * Oak plank floor covering FLOOR_TEXTURE_METRES square: boards about 18 cm
 * wide in random lengths with staggered ends, each its own tone, with fine
 * grain lines along the board, the odd knot, and thin dark seams.
 */
export function plankTexture(): CanvasTexture {
  const size = 1024;
  const pxPerMetre = size / FLOOR_TEXTURE_METRES;
  const rows = Math.round(FLOOR_TEXTURE_METRES / 0.18);
  const boardPx = size / rows;
  const rand = random(21);
  // Each row: board end positions (they wrap around the texture), sorted.
  const ends: number[][] = [];
  for (let r = 0; r < rows; r++) {
    const list: number[] = [];
    const start = rand() * size;
    let at = 0;
    while (at < size - 0.9 * pxPerMetre) {
      list.push((start + at) % size);
      at += (1.0 + rand() * 1.3) * pxPerMetre;
    }
    ends.push(list.sort((a, b) => a - b));
  }
  const light: RGB = [238, 226, 208];
  const dark: RGB = [192, 172, 148];
  return draw(size, size, (x, y) => {
    const row = Math.min(rows - 1, Math.floor(y / boardPx));
    const inY = y - row * boardPx;
    if (inY < 1.3) return [112, 96, 82]; // seam between boards
    const list = ends[row];
    let board = 0;
    for (let i = 0; i < list.length; i++) if (x >= list[i]) board = i + 1;
    board %= list.length;
    if (list.some((e) => Math.abs(x - e) < 1)) return [118, 102, 88];
    const id = hash(row, board, 77);
    const u = x / size;
    const v = y / size;
    // Grain: noise stretched along the board, plus fine streaks.
    const streak = fbm(u, v * 8, 4, 100 + row * 7 + board, 3);
    const fine = 0.5 + 0.5 * Math.sin((inY / boardPx) * 22 + streak * 9 + id * 40);
    let c = mix(dark, light, 0.3 + id * 0.6);
    c = scale(c, 0.9 + streak * 0.14 + (fine - 0.5) * 0.06);
    // The odd knot: a small dark ring.
    if (id > 0.82) {
      const kx = list[board] + ((id * 7919) % 1) * 0.6 * pxPerMetre;
      const dk = Math.hypot((x - kx) * 0.5, inY - boardPx / 2);
      if (dk < 5) c = scale(c, 0.7 + dk * 0.05);
    }
    // Micro-bevelled board edges: slightly darker on the long sides.
    if (inY < 3.5 || inY > boardPx - 2) c = scale(c, 0.9);
    return c;
  });
}

/** Loop-pile carpet tiles (50 cm), light for tinting, each tile laid a quarter-turn. */
export function fabricTexture(): CanvasTexture {
  const size = 512;
  const tile = size / (FLOOR_TEXTURE_METRES * 2);
  return draw(size, size, (x, y) => {
    const tx = Math.floor(x / tile);
    const ty = Math.floor(y / tile);
    const turned = (tx + ty) % 2 === 1;
    const u = x / size;
    const v = y / size;
    const pile = hash(x, y, 5);
    const row = turned ? Math.sin(x * 1.6) : Math.sin(y * 1.6);
    const cloud = fbm(u, v, 8, 6, 3);
    const seam = x % tile < 1 || y % tile < 1 ? 0.92 : 1;
    const value = 214 * (0.9 + pile * 0.07 + row * 0.02 + cloud * 0.03) * seam;
    return [value, value, value];
  });
}

/** Large 60 cm porcelain tiles with thin light grout and faint marble veining. */
export function tileTexture(): CanvasTexture {
  const size = 1024;
  const tile = size / (FLOOR_TEXTURE_METRES / 0.6);
  return draw(size, size, (x, y) => {
    const inX = x % tile;
    const inY = y % tile;
    if (inX < 2 || inY < 2) return [190, 186, 180];
    const u = x / size;
    const v = y / size;
    const id = hash(Math.floor(x / tile), Math.floor(y / tile), 3);
    const cloud = fbm(u, v, 6, 31, 4);
    const vein = Math.abs(Math.sin((u * 7 + v * 3 + cloud * 2.4 + id * 5) * Math.PI));
    const veinDark = vein < 0.04 ? 0.88 + vein * 3 : 1;
    const value = 238 * (0.94 + cloud * 0.07 + id * 0.02) * veinDark;
    return [value, value * 0.995, value * 0.985];
  });
}

/** Polished concrete / terrazzo for floors that had a plain pixel pattern. */
export function concreteTexture(): CanvasTexture {
  const size = 512;
  return draw(size, size, (x, y) => {
    const u = x / size;
    const v = y / size;
    const cloud = fbm(u, v, 6, 51, 5);
    const chip = hash(x >> 1, y >> 1, 53);
    const speck = chip > 0.993 ? 1.12 : chip < 0.006 ? 0.82 : 1;
    const value = 226 * (0.93 + cloud * 0.08) * speck;
    return [value, value, value];
  });
}

// ── Detail maps for furniture materials ───────────────────────────

/** Fine wood grain (light, multiplied by each part's colour), grain along U. */
export function woodGrainTexture(): CanvasTexture {
  const size = 512;
  return draw(size, size, (x, y) => {
    const u = x / size;
    const v = y / size;
    const ring = fbm(u, v * 4, 2, 61, 4);
    const lines = 0.5 + 0.5 * Math.sin((v * 60 + ring * 10) * Math.PI);
    const value = 255 * (0.82 + ring * 0.12 + lines * 0.06);
    return [value, value, value];
  });
}

/** Woven upholstery (light): a fine twill with soft slubs. */
export function upholsteryTexture(): CanvasTexture {
  const size = 256;
  return draw(size, size, (x, y) => {
    const twill = (x + y) % 4 < 2 ? 1 : 0.94;
    const slub = fbm(x / size, y / size, 32, 71, 3);
    const value = 255 * twill * (0.86 + slub * 0.14);
    return [value, value, value];
  });
}

/** Leaf texture (light): veins and soft mottling. */
export function leafTexture(): CanvasTexture {
  const size = 256;
  return draw(size, size, (x, y) => {
    const u = x / size;
    const v = y / size;
    const mottle = fbm(u, v, 12, 81, 4);
    const vein = Math.abs(Math.sin((u * 10 + v * 6) * Math.PI)) < 0.06 ? 1.12 : 1;
    const value = 255 * (0.68 + mottle * 0.32) * vein;
    return [value * 0.98, value, value * 0.96];
  });
}

/** Brushed-metal streaks (light). */
export function brushedTexture(): CanvasTexture {
  const size = 256;
  return draw(size, size, (x, y) => {
    const streak = valueNoise(x / 64, y * 1.5, 4, 91);
    const value = 255 * (0.88 + streak * 0.12);
    return [value, value, value];
  });
}

/** A soft round glow, white in the middle and fading out, for pools of light. */
export function glowTexture(): CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const glow = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    glow.addColorStop(0, 'white');
    glow.addColorStop(0.35, HQ2_GLOW_MID_COLOR);
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);
  }
  return new CanvasTexture(canvas);
}
