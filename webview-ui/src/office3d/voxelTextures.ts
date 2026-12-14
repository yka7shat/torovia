import { CanvasTexture, NearestFilter, RepeatWrapping, SRGBColorSpace } from 'three';

import {
  VOXEL_BRICK_COLOR,
  VOXEL_BRICK_MORTAR_COLOR,
  VOXEL_GRASS_COLOR,
  VOXEL_PLASTER_COLOR,
  VOXEL_WAINSCOT_COLOR,
  VOXEL_WAINSCOT_HEIGHT,
  VOXEL_WALL_HEIGHT,
} from '../constants.js';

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

/** Red-brown bricks in running bond with dark mortar; each brick a slightly different shade. */
export function brickTexture(): CanvasTexture {
  const brick = channels(VOXEL_BRICK_COLOR);
  const mortar = channels(VOXEL_BRICK_MORTAR_COLOR);
  const rand = random(7);
  const shades: number[] = Array.from({ length: 16 }, () => 0.82 + rand() * 0.3);
  const noise: number[] = Array.from({ length: SIZE * SIZE }, () => 0.92 + rand() * 0.16);
  return draw(SIZE, SIZE, (x, y) => {
    const course = Math.floor(y / 4);
    if (y % 4 === 3) return mortar;
    const shifted = x + (course % 2 === 0 ? 0 : 4);
    if (shifted % 8 === 7) return mortar;
    const id = course * 4 + Math.floor(shifted / 8);
    // Top row of each brick catches a little light.
    const lit = y % 4 === 0 ? 1.08 : 1;
    return scale(brick, shades[id % shades.length] * noise[y * SIZE + x] * lit);
  });
}

/**
 * The inside face of a wall, floor to ceiling: light plaster above a dark
 * wainscot band with a trim line. One texture spans the full wall height
 * (repeating across the wall every block), so cut-down walls show the same band.
 */
export function interiorWallTexture(): CanvasTexture {
  const height = Math.round(VOXEL_WALL_HEIGHT * SIZE);
  const plaster = channels(VOXEL_PLASTER_COLOR);
  const wainscot = channels(VOXEL_WAINSCOT_COLOR);
  const band = Math.round(VOXEL_WAINSCOT_HEIGHT * SIZE);
  const rand = random(11);
  const noise: number[] = Array.from({ length: SIZE * height }, () => 0.95 + rand() * 0.07);
  return draw(SIZE, height, (x, y) => {
    const fromFloor = height - 1 - y;
    const n = noise[y * SIZE + x];
    if (fromFloor < band) {
      // Panel lines every half block.
      const panelEdge = x % 8 === 0 ? 0.85 : 1;
      return scale(wainscot, n * panelEdge);
    }
    if (fromFloor === band) return scale(wainscot, 1.35); // trim
    return scale(plaster, n);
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
