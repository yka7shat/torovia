import { CanvasTexture, NearestFilter, RepeatWrapping, SRGBColorSpace } from 'three';

import {
  VOXEL_CEDAR_COLOR,
  VOXEL_GRASS_COLOR,
  VOXEL_SIDING_COLOR,
  VOXEL_SKIRTING_COLOR,
  VOXEL_SKIRTING_HEIGHT,
  VOXEL_WALL_HEIGHT,
} from '../../constants.js';

/**
 * Torovia: Minecraft-style 16-pixel block textures, drawn in code (nothing is
 * copied from any game). Each is crisp (no blur between pixels) and repeats
 * once per block. Textures meant to be tinted (planks, fabric, tiles) are drawn
 * in light greys, so a material colour tints them like the 2D floor colours.
 */

const SIZE = 16;

/** A small fixed random generator, so every texture looks the same every time. */
function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function draw(
  width: number,
  height: number,
  paint: (x: number, y: number) => [number, number, number],
): CanvasTexture {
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
  const texture = new CanvasTexture(canvas);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

const scale = ([r, g, b]: [number, number, number], f: number): [number, number, number] => [
  r * f,
  g * f,
  b * f,
];

/**
 * The outside of the building: stained cedar siding, four horizontal boards per
 * block, each lit along its top edge and shadowed under its lip, with staggered
 * board ends and a slightly different shade per board.
 */
export function sidingTexture(): CanvasTexture {
  const wood = channels(VOXEL_SIDING_COLOR);
  const rand = random(7);
  const shades: number[] = Array.from({ length: 16 }, () => 0.86 + rand() * 0.22);
  const grain: number[] = Array.from({ length: SIZE * SIZE }, () => 0.93 + rand() * 0.12);
  return draw(SIZE, SIZE, (x, y) => {
    const board = Math.floor(y / 4);
    const inBoard = y % 4;
    const end = board % 2 === 0 ? 5 : 12;
    if (x === end) return scale(wood, 0.62); // board end
    const id = board * 2 + (x > end ? 1 : 0);
    // Light catches the top of each board; its lip shades the one below.
    const lip = inBoard === 0 ? 1.16 : inBoard === 3 ? 0.62 : 1;
    return scale(wood, shades[id % shades.length] * grain[y * SIZE + x] * lip);
  });
}

/**
 * The inside face of a wall, floor to ceiling: warm vertical cedar slats with
 * thin dark gaps, standing on a dark skirting board. One texture spans the full
 * wall height (repeating across the wall every block), so low walls between
 * rooms show the same slats and skirting.
 */
export function interiorWallTexture(): CanvasTexture {
  const height = Math.round(VOXEL_WALL_HEIGHT * SIZE);
  const cedar = channels(VOXEL_CEDAR_COLOR);
  const skirting = channels(VOXEL_SKIRTING_COLOR);
  const band = Math.round(VOXEL_SKIRTING_HEIGHT * SIZE);
  const rand = random(11);
  const slatShade: number[] = Array.from({ length: 4 }, () => 0.86 + rand() * 0.2);
  const grain: number[] = Array.from({ length: SIZE * height }, () => 0.94 + rand() * 0.1);
  return draw(SIZE, height, (x, y) => {
    const fromFloor = height - 1 - y;
    const n = grain[y * SIZE + x];
    if (fromFloor < band) return scale(skirting, n * (fromFloor === band - 1 ? 1.35 : 1));
    const slat = Math.floor(x / 4);
    if (x % 4 === 3) return scale(cedar, 0.55 * n); // gap between slats
    // Each slat lighter on its left edge, with a long grain streak.
    const edge = x % 4 === 0 ? 1.1 : 1;
    const streak = (y * 7 + slat * 13) % 23 < 2 ? 0.9 : 1;
    return scale(cedar, slatShade[slat] * n * edge * streak);
  });
}

/** Short-grass block top: mixed greens with a few lighter and darker blades. */
export function grassTexture(): CanvasTexture {
  const grass = channels(VOXEL_GRASS_COLOR);
  const rand = random(3);
  return draw(SIZE, SIZE, () => {
    const r = rand();
    const f = r < 0.1 ? 0.78 : r > 0.92 ? 1.18 : 0.9 + rand() * 0.14;
    return scale(grass, f);
  });
}

/** Wooden planks (light, for tinting): four boards per block, staggered ends, grain. */
export function plankTexture(): CanvasTexture {
  const rand = random(21);
  const boardShade: number[] = Array.from({ length: 8 }, () => 0.86 + rand() * 0.14);
  const grain: number[] = Array.from({ length: SIZE * SIZE }, () => 0.94 + rand() * 0.08);
  return draw(SIZE, SIZE, (x, y) => {
    const board = Math.floor(y / 4);
    if (y % 4 === 3) return [178, 178, 178]; // gap between boards
    const end = board % 2 === 0 ? 11 : 4;
    if (x === end) return [192, 192, 192]; // board end
    const half = x > end ? 1 : 0;
    const v = 235 * boardShade[(board * 2 + half) % boardShade.length] * grain[y * SIZE + x];
    // A darker grain streak along each board.
    const streak = (x + board * 5) % 7 === 0 && y % 4 === 1 ? 0.88 : 1;
    return [v * streak, v * streak, v * streak];
  });
}

/** Woven fabric (light, for tinting), for carpets and rugs. */
export function fabricTexture(): CanvasTexture {
  const rand = random(5);
  return draw(SIZE, SIZE, (x, y) => {
    const weave = (x + y) % 2 === 0 ? 1 : 0.94;
    const v = 225 * weave * (0.95 + rand() * 0.07);
    return [v, v, v];
  });
}

/** A smooth floor tile (light, for tinting) with a thin grout edge. */
export function tileTexture(): CanvasTexture {
  const rand = random(9);
  return draw(SIZE, SIZE, (x, y) => {
    if (x === 0 || y === 0) return [175, 175, 175];
    const v = 240 * (0.97 + rand() * 0.04);
    return [v, v, v];
  });
}

/** A soft round glow, white in the middle and fading out, for pools of light. */
export function glowTexture(): CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const glow = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    glow.addColorStop(0, 'white');
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);
  }
  return new CanvasTexture(canvas);
}
