import {
  VOXEL_DESK_HEIGHT,
  VOXEL_FURNITURE_FALLBACK_COLOR,
  VOXEL_LOW_TABLE_HEIGHT,
  VOXEL_SCREEN_OFF_COLOR,
  VOXEL_SCREEN_ON_COLOR,
  VOXEL_SEAT_HEIGHT,
} from '../constants.js';
import type { SpriteData } from '../office/types.js';

/**
 * Torovia: block models for the office furniture.
 *
 * Each kind of furniture (desk, chair, sofa, plant...) has a small recipe that
 * builds it from boxes, like a voxel model. The colours come from the item's own
 * pixel-art sprite, so a recoloured sofa in the 2D editor is recoloured in 3D too.
 *
 * Models are built facing "front" (toward the camera, +z), centred on their
 * footprint, standing on y = 0. The numbers inside the recipes are the model's
 * shape, the same way the 2D sprites' pixels are their shape.
 */

/** One block of a model. x/z: centre; y: bottom; w/h/d: size (x, y, z). */
export interface ModelBox {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: string;
  /** Glows (drawn unlit), like a switched-on screen. */
  glow?: boolean;
}

/** What a piece of furniture is, as far as the 3D view cares. */
export type FurnitureKind =
  | 'desk'
  | 'lowTable'
  | 'chair'
  | 'cushionedChair'
  | 'stool'
  | 'sofa'
  | 'shelf'
  | 'plant'
  | 'largePlant'
  | 'cactus'
  | 'pot'
  | 'hangingPlant'
  | 'computer'
  | 'mug'
  | 'bin'
  | 'wallPicture'
  | 'unknown';

/** Match the furniture's asset id to a kind. Unknown items are shown as a flat picture. */
const KIND_RULES: Array<[RegExp, FurnitureKind]> = [
  [/PAINTING|CLOCK|WHITEBOARD/, 'wallPicture'],
  [/HANGING_PLANT/, 'hangingPlant'],
  [/LARGE_PLANT/, 'largePlant'],
  [/CACTUS/, 'cactus'],
  [/PLANT/, 'plant'],
  [/^POT/, 'pot'],
  [/BOOKSHELF/, 'shelf'],
  [/COFFEE_TABLE/, 'lowTable'],
  [/DESK|TABLE/, 'desk'],
  [/SOFA/, 'sofa'],
  [/CUSHIONED_CHAIR/, 'cushionedChair'],
  [/CHAIR/, 'chair'],
  [/BENCH/, 'stool'],
  [/^PC/, 'computer'],
  [/^COFFEE/, 'mug'],
  [/^BIN/, 'bin'],
];

export function furnitureKind(type: string): FurnitureKind {
  for (const [pattern, kind] of KIND_RULES) if (pattern.test(type)) return kind;
  return 'unknown';
}

/** Height of the top of a desk-like kind, or null if things can't sit on it. */
export function surfaceHeight(kind: FurnitureKind): number | null {
  if (kind === 'desk') return VOXEL_DESK_HEIGHT;
  if (kind === 'lowTable') return VOXEL_LOW_TABLE_HEIGHT;
  return null;
}

// ── Colours from the sprite ──────────────────────────────────────

/** A sprite's colours, picked for the parts of a model. */
export interface Palette {
  /** The most-used colour (the body of most furniture). */
  main: string;
  /** The darkest common colour (legs, frames, shadows). */
  dark: string;
  /** The lightest common colour (cushions, highlights). */
  light: string;
  /** The most-used green, for leaves (falls back to main). */
  leaf: string;
  /** The most-used colour that isn't green, for plant pots. */
  pot: string;
  /** Common colours, most-used first (for books and other variety). */
  all: string[];
}

export function spritePalette(sprite: SpriteData): Palette {
  const counts = new Map<string, number>();
  let total = 0;
  for (const row of sprite) {
    for (const value of row) {
      if (!value) continue;
      const hex = value.slice(0, 7).toLowerCase();
      counts.set(hex, (counts.get(hex) ?? 0) + 1);
      total++;
    }
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([hex]) => hex);
  if (sorted.length === 0) {
    const c = VOXEL_FURNITURE_FALLBACK_COLOR;
    return { main: c, dark: c, light: c, leaf: c, pot: c, all: [c] };
  }
  // "Common" = at least 4% of the pixels; tiny details don't decide a part's colour.
  // Pixel art is outlined in near-black; that outline isn't the item's colour.
  const colored = sorted.filter((hex) => lightness(hex) >= OUTLINE_LIGHTNESS);
  const source = colored.length > 0 ? colored : sorted;
  const common = source.filter((hex) => (counts.get(hex) ?? 0) >= total * 0.04);
  const pool = common.length > 0 ? common : source.slice(0, 1);
  const byLight = [...pool].sort((a, b) => lightness(a) - lightness(b));
  // Leaves: the most-used green that isn't too dark, brightened a little.
  const green = source.find((hex) => isGreen(hex) && lightness(hex) >= LEAF_MIN_LIGHTNESS);
  const leaf = green ? shade(green, LEAF_BRIGHTEN) : shade(source.find(isGreen) ?? pool[0], 1.6);
  const pot = pool.find((hex) => !isGreen(hex)) ?? byLight[0];
  return {
    main: pool[0],
    dark: byLight[0],
    light: byLight[byLight.length - 1],
    leaf,
    pot,
    all: pool,
  };
}

/** Colours darker than this count as outline. */
const OUTLINE_LIGHTNESS = 40;
/** Greens darker than this are leaf shadows, not the leaf colour. */
const LEAF_MIN_LIGHTNESS = 70;
const LEAF_BRIGHTEN = 1.15;

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lightness(hex: string): number {
  const [r, g, b] = channels(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function isGreen(hex: string): boolean {
  const [r, g, b] = channels(hex);
  return g > r + 10 && g > b;
}

/** A colour made darker or lighter (factor < 1 darkens, > 1 lightens). */
function shade(hex: string, factor: number): string {
  const [r, g, b] = channels(hex).map((v) => Math.max(0, Math.min(255, Math.round(v * factor))));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

// ── Recipes ──────────────────────────────────────────────────────

export interface ModelInput {
  kind: FurnitureKind;
  type: string;
  /** Footprint in the model's own front-facing frame (x across, z depth). */
  width: number;
  depth: number;
  /** Sprite height in blocks (used for shelf height). */
  spriteHeight: number;
  palette: Palette;
}

export function buildModel(input: ModelInput): ModelBox[] {
  switch (input.kind) {
    case 'desk':
      return table(input, VOXEL_DESK_HEIGHT);
    case 'lowTable':
      return table(input, VOXEL_LOW_TABLE_HEIGHT);
    case 'chair':
      return chair(input, false);
    case 'cushionedChair':
      return chair(input, true);
    case 'stool':
      return stool(input);
    case 'sofa':
      return sofa(input);
    case 'shelf':
      return shelf(input);
    case 'plant':
      return plant(input, 1);
    case 'largePlant':
      return plant(input, 1.7);
    case 'cactus':
      return cactus(input);
    case 'pot':
      return potOnly(input);
    case 'hangingPlant':
      return hangingPlant(input);
    case 'computer':
      return computer(input);
    case 'mug':
      return mug(input);
    case 'bin':
      return bin(input);
    default:
      return [];
  }
}

/** Four legs inset from the corners of a w x d area. */
function legs(w: number, d: number, height: number, size: number, color: string): ModelBox[] {
  const lx = w / 2 - size / 2;
  const lz = d / 2 - size / 2;
  return [
    [-lx, -lz],
    [lx, -lz],
    [-lx, lz],
    [lx, lz],
  ].map(([x, z]) => ({ x, z, y: 0, w: size, h: height, d: size, color }));
}

function table({ width, depth, palette }: ModelInput, height: number): ModelBox[] {
  const w = width - 0.1;
  const d = depth - 0.1;
  const top = 0.1;
  return [
    { x: 0, z: 0, y: height - top, w, h: top, d, color: palette.main },
    // A darker trim under the top's edge gives it a chunky, carved look.
    { x: 0, z: 0, y: height - top - 0.06, w: w - 0.1, h: 0.06, d: d - 0.1, color: palette.dark },
    ...legs(w - 0.2, d - 0.2, height - top, 0.12, palette.dark),
  ];
}

function chair({ width, depth, palette }: ModelInput, cushioned: boolean): ModelBox[] {
  const size = Math.min(width, depth) * 0.62;
  const seat = cushioned ? 0.14 : 0.08;
  const seatY = VOXEL_SEAT_HEIGHT - seat;
  return [
    ...legs(size - 0.04, size - 0.04, seatY, 0.08, palette.dark),
    {
      x: 0,
      z: 0,
      y: seatY,
      w: size,
      h: seat,
      d: size,
      color: cushioned ? palette.light : palette.main,
    },
    // Backrest at the back (-z); the sitter faces front (+z).
    {
      x: 0,
      z: -size / 2 + 0.05,
      y: VOXEL_SEAT_HEIGHT,
      w: size,
      h: 0.5,
      d: 0.1,
      color: palette.main,
    },
    {
      x: 0,
      z: -size / 2 + 0.05,
      y: VOXEL_SEAT_HEIGHT + 0.5,
      w: size + 0.04,
      h: 0.08,
      d: 0.14,
      color: palette.dark,
    },
  ];
}

function stool({ width, depth, palette }: ModelInput): ModelBox[] {
  const size = Math.min(width, depth) * 0.6;
  const seatY = VOXEL_SEAT_HEIGHT - 0.12;
  return [
    ...legs(size - 0.06, size - 0.06, seatY, 0.08, palette.dark),
    { x: 0, z: 0, y: seatY, w: size, h: 0.12, d: size, color: palette.light },
  ];
}

function sofa({ width, depth, palette }: ModelInput): ModelBox[] {
  const w = width - 0.12;
  const d = Math.min(depth, 1) - 0.12;
  const arm = 0.2;
  const back = 0.25;
  const body = palette.main;
  const cushion = palette.light;
  return [
    // Base, seat cushions, backrest and arms.
    { x: 0, z: 0, y: 0.08, w, h: VOXEL_SEAT_HEIGHT - 0.2, d, color: body },
    {
      x: 0,
      z: back / 2,
      y: VOXEL_SEAT_HEIGHT - 0.12,
      w: w - arm * 2,
      h: 0.12,
      d: d - back,
      color: cushion,
    },
    { x: 0, z: -d / 2 + back / 2, y: 0.08, w, h: 0.85, d: back, color: body },
    { x: -w / 2 + arm / 2, z: 0, y: 0.08, w: arm, h: 0.6, d, color: body },
    { x: w / 2 - arm / 2, z: 0, y: 0.08, w: arm, h: 0.6, d, color: body },
    ...legs(w - 0.1, d - 0.1, 0.08, 0.1, palette.dark),
  ];
}

function shelf({ width, depth, spriteHeight, palette }: ModelInput): ModelBox[] {
  const w = width - 0.06;
  const d = Math.min(depth, 0.5);
  const z = -depth / 2 + d / 2; // Pushed against the wall behind it.
  const height = Math.max(1, Math.round(spriteHeight));
  const board = 0.06;
  const frame = palette.dark;
  const boxes: ModelBox[] = [
    { x: -w / 2 + board / 2, z, y: 0, w: board, h: height, d, color: frame },
    { x: w / 2 - board / 2, z, y: 0, w: board, h: height, d, color: frame },
    { x: 0, z: z - d / 2 + 0.02, y: 0, w, h: height, d: 0.04, color: shade(frame, 0.8) },
    { x: 0, z, y: height - board, w, h: board, d, color: frame },
  ];
  // A shelf every half block, each with a row of books in the sprite's colours.
  const bookColors = palette.all.filter((c) => c !== frame);
  const colors = bookColors.length > 0 ? bookColors : [palette.light];
  const shelves = Math.round(height / 0.5);
  let book = 0;
  for (let s = 0; s < shelves; s++) {
    const y = s * 0.5;
    boxes.push({ x: 0, z, y, w, h: board, d, color: frame });
    let x = -w / 2 + board + 0.02;
    while (x < w / 2 - board - 0.12) {
      // Fixed pattern (not random), so the shelf looks the same every time.
      const bw = 0.07 + ((book * 37) % 5) * 0.012;
      const bh = 0.26 + ((book * 53) % 7) * 0.022;
      if ((book * 29) % 11 !== 0) {
        boxes.push({
          x: x + bw / 2,
          z: z + 0.03,
          y: y + board,
          w: bw,
          h: bh,
          d: d - 0.12,
          color: colors[book % colors.length],
        });
      }
      x += bw + 0.01;
      book++;
    }
  }
  return boxes;
}

/** A leafy voxel bush: a wide layer, a smaller layer on top, and a tip. */
function foliage(baseY: number, scale: number, palette: Palette): ModelBox[] {
  const leaf = palette.leaf;
  const dark = shade(leaf, 0.75);
  const light = shade(leaf, 1.2);
  const c = 0.2 * scale;
  const boxes: ModelBox[] = [];
  for (const [x, z] of [
    [-1, -1],
    [0, -1],
    [1, -1],
    [-1, 0],
    [0, 0],
    [1, 0],
    [-1, 1],
    [0, 1],
    [1, 1],
  ]) {
    // Corners sit a little lower and darker, so the bush looks round.
    const corner = x !== 0 && z !== 0;
    boxes.push({
      x: x * c,
      z: z * c,
      y: baseY - (corner ? c * 0.4 : 0),
      w: c,
      h: c,
      d: c,
      color: corner ? dark : leaf,
    });
  }
  for (const [x, z] of [
    [-0.5, -0.5],
    [0.5, -0.5],
    [-0.5, 0.5],
    [0.5, 0.5],
  ]) {
    boxes.push({ x: x * c, z: z * c, y: baseY + c, w: c, h: c, d: c, color: leaf });
  }
  boxes.push({ x: 0, z: 0, y: baseY + c * 2, w: c, h: c, d: c, color: light });
  return boxes;
}

function pot(scale: number, palette: Palette): ModelBox[] {
  const w = 0.36 * scale;
  const h = 0.3 * scale;
  return [
    { x: 0, z: 0, y: 0, w: w * 0.85, h: h * 0.8, d: w * 0.85, color: palette.pot },
    { x: 0, z: 0, y: h * 0.8, w, h: h * 0.2, d: w, color: shade(palette.pot, 1.15) },
  ];
}

function plant({ palette }: ModelInput, scale: number): ModelBox[] {
  const potHeight = 0.3 * scale;
  const stem = 0.15 * scale;
  return [
    ...pot(scale, palette),
    { x: 0, z: 0, y: potHeight, w: 0.06, h: stem, d: 0.06, color: shade(palette.leaf, 0.6) },
    ...foliage(potHeight + stem, scale, palette),
  ];
}

function cactus({ palette }: ModelInput): ModelBox[] {
  const green = palette.leaf;
  return [
    ...pot(1, palette),
    { x: 0, z: 0, y: 0.3, w: 0.18, h: 0.7, d: 0.18, color: green },
    { x: -0.15, z: 0, y: 0.5, w: 0.12, h: 0.08, d: 0.1, color: green },
    { x: -0.2, z: 0, y: 0.5, w: 0.08, h: 0.25, d: 0.08, color: green },
    { x: 0.14, z: 0, y: 0.62, w: 0.1, h: 0.08, d: 0.1, color: shade(green, 0.85) },
    { x: 0.19, z: 0, y: 0.62, w: 0.08, h: 0.2, d: 0.08, color: shade(green, 0.85) },
  ];
}

function potOnly({ palette }: ModelInput): ModelBox[] {
  return [...pot(1, palette), { x: 0, z: 0, y: 0.3, w: 0.1, h: 0.1, d: 0.1, color: palette.leaf }];
}

function hangingPlant({ depth, palette }: ModelInput): ModelBox[] {
  const z = -depth / 2 + 0.25; // Close to the wall behind it.
  const y = 1.7;
  const leaf = palette.leaf;
  const dark = shade(leaf, 0.75);
  const boxes: ModelBox[] = [
    { x: 0, z: -depth / 2 + 0.05, y: y + 0.35, w: 0.05, h: 0.05, d: 0.1, color: palette.dark },
    { x: 0, z, y, w: 0.3, h: 0.24, d: 0.3, color: palette.pot },
    { x: 0, z, y: y + 0.24, w: 0.34, h: 0.1, d: 0.34, color: leaf },
  ];
  // Vines trailing down from the pot.
  const vines: Array<[number, number, number]> = [
    [-0.16, -0.12, 3],
    [0.16, -0.1, 4],
    [-0.05, 0.16, 2],
    [0.12, 0.14, 3],
  ];
  vines.forEach(([x, dz, length], v) => {
    for (let i = 0; i < length; i++) {
      boxes.push({
        x,
        z: z + dz,
        y: y + 0.12 - i * 0.12,
        w: 0.1,
        h: 0.12,
        d: 0.1,
        color: (i + v) % 2 === 0 ? leaf : dark,
      });
    }
  });
  return boxes;
}

function computer({ type, palette }: ModelInput): ModelBox[] {
  const on = /_ON/.test(type);
  const body = palette.dark;
  return [
    { x: 0, z: -0.05, y: 0, w: 0.3, h: 0.04, d: 0.2, color: body },
    { x: 0, z: -0.08, y: 0.04, w: 0.08, h: 0.12, d: 0.06, color: body },
    { x: 0, z: -0.06, y: 0.14, w: 0.56, h: 0.38, d: 0.07, color: body },
    {
      x: 0,
      z: -0.02,
      y: 0.17,
      w: 0.48,
      h: 0.31,
      d: 0.01,
      color: on ? VOXEL_SCREEN_ON_COLOR : VOXEL_SCREEN_OFF_COLOR,
      glow: on,
    },
    // Keyboard in front of the screen.
    { x: 0, z: 0.2, y: 0, w: 0.4, h: 0.03, d: 0.13, color: shade(body, 1.3) },
  ];
}

function mug({ palette }: ModelInput): ModelBox[] {
  return [
    { x: 0, z: 0, y: 0, w: 0.12, h: 0.13, d: 0.12, color: palette.light },
    { x: 0.08, z: 0, y: 0.03, w: 0.04, h: 0.07, d: 0.03, color: palette.light },
    { x: 0, z: 0, y: 0.11, w: 0.08, h: 0.025, d: 0.08, color: palette.dark },
  ];
}

function bin({ palette }: ModelInput): ModelBox[] {
  return [
    { x: 0, z: 0, y: 0, w: 0.32, h: 0.36, d: 0.32, color: palette.main },
    { x: 0, z: 0, y: 0.36, w: 0.36, h: 0.04, d: 0.36, color: palette.dark },
  ];
}
