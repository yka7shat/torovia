import type { ModelBox } from '../furnitureModels.js';
import P from './wonderPalette.json';

/**
 * Torovia Wonders: 3D models for the TW_ furniture pack
 * (scripts/torovia-wonders-furniture.mjs draws the 2D sprites).
 *
 * Same rules as furnitureModels.ts: built facing front (+z), centred on the
 * footprint, standing on y = 0, one unit = one tile. `width` and `depth` are the
 * footprint the piece stands on (background rows excluded). Colours come from
 * wonderPalette.json, the file the sprites are drawn from, so both views match.
 */

type Recipe = (width: number, depth: number) => ModelBox[];

/** A box from its centre (x, z), bottom (y) and size. */
const b = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
  extra: Partial<ModelBox> = {},
): ModelBox => ({ x, y, z, w, h, d, color, ...extra });

/** A glowing box that also lights the floor around it. */
const light = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
  radius: number,
  strength: number,
): ModelBox => b(x, y, z, w, h, d, color, { glow: true, pool: { radius, strength, color } });

/** A rough flame: three stacked glowing blocks, narrowing upward. */
function fire(x: number, y: number, z: number, size: number, radius = 2.2): ModelBox[] {
  return [
    light(x, y, z, size, size * 0.5, size, P.fireDeep, radius, 0.55),
    b(x, y + size * 0.4, z, size * 0.7, size * 0.5, size * 0.7, P.fire, { glow: true }),
    b(x, y + size * 0.8, z, size * 0.35, size * 0.4, size * 0.35, P.fireLight, { glow: true }),
  ];
}

/** A cluster of leaf blocks around (x, y, z). */
function foliage(x: number, y: number, z: number, r: number): ModelBox[] {
  return [
    b(x, y, z, r * 2, r * 1.2, r * 2, P.leafDark),
    b(x - r * 0.3, y + r * 0.6, z + r * 0.2, r * 1.4, r, r * 1.4, P.leaf),
    b(x + r * 0.25, y + r * 1.1, z - r * 0.2, r, r * 0.7, r, P.leafLight),
  ];
}

const RECIPES: Record<string, Recipe> = {
  // ── Cozy & homely ──
  AQUARIUM: (w) => [
    b(0, 0, 0, w - 0.1, 0.7, 0.7, P.walnut),
    b(0, 0.7, 0, w - 0.1, 0.04, 0.72, P.walnutLight),
    b(0, 0.74, 0, w - 0.14, 0.82, 0.62, P.glass),
    light(0, 0.76, 0, w - 0.22, 0.72, 0.54, P.water, 1.8, 0.35),
    b(0, 0.76, 0, w - 0.22, 0.08, 0.54, P.sand),
    b(-0.45, 0.84, -0.05, 0.06, 0.42, 0.06, P.leaf),
    b(-0.38, 0.84, 0.08, 0.06, 0.3, 0.06, P.leafLight),
    b(0.45, 0.84, -0.1, 0.24, 0.22, 0.2, P.stoneLight),
    b(-0.1, 1.18, 0.1, 0.14, 0.08, 0.05, P.fire, { glow: true }),
    b(0.2, 1.0, -0.1, 0.14, 0.08, 0.05, P.cyan, { glow: true }),
    b(0, 1.56, 0, w - 0.1, 0.06, 0.68, P.steelDark),
  ],
  FIREPLACE: (w) => [
    b(0, 0, 0, w - 0.1, 0.08, 0.9, P.stoneDark),
    b(-0.62, 0.08, -0.1, 0.5, 1.1, 0.6, P.stone),
    b(0.62, 0.08, -0.1, 0.5, 1.1, 0.6, P.stone),
    b(0, 0.82, -0.1, 0.76, 0.36, 0.6, P.stone),
    b(0, 0.08, -0.32, 0.76, 0.74, 0.16, P.obsidian),
    b(0, 1.18, -0.05, w - 0.05, 0.1, 0.72, P.oak),
    b(0, 1.28, -0.25, 1.1, 1.2, 0.4, P.stoneLight),
    b(0, 0.08, -0.05, 0.6, 0.1, 0.3, P.oakDark),
    ...fire(0, 0.16, -0.08, 0.36, 3.2),
    light(-0.7, 1.28, 0.05, 0.08, 0.18, 0.08, P.fireLight, 0.8, 0.25),
    b(0.7, 1.28, 0.05, 0.08, 0.18, 0.08, P.fireLight, { glow: true }),
  ],
  PIANO: (w) => [
    b(0, 0, -0.18, w - 0.1, 1.3, 0.42, P.walnut),
    b(0, 1.3, -0.18, w - 0.06, 0.06, 0.46, P.walnutLight),
    b(0, 0.72, 0.1, w - 0.1, 0.06, 0.3, P.cream),
    b(0, 0.0, 0.18, w - 0.3, 0.72, 0.06, P.walnut),
    b(0, 1.0, 0.04, 0.5, 0.3, 0.02, P.paper),
    b(-0.8, 0.0, 0.18, 0.12, 0.72, 0.12, P.walnut),
    b(0.8, 0.0, 0.18, 0.12, 0.72, 0.12, P.walnut),
    b(0, 0, 0.36, 0.8, 0.46, 0.34, P.walnutLight),
    light(-0.82, 1.36, -0.18, 0.05, 0.16, 0.05, P.fireLight, 0.8, 0.22),
  ],
  GLOBE: () => [
    b(0, 0, 0, 0.5, 0.05, 0.5, P.walnut),
    b(0, 0.05, 0, 0.08, 0.6, 0.08, P.walnut),
    b(0, 0.6, 0, 0.52, 0.04, 0.12, P.brass),
    b(0, 0.66, 0, 0.44, 0.46, 0.44, P.water),
    b(0.05, 0.78, 0.0, 0.3, 0.2, 0.46, P.leaf),
    b(-0.24, 0.62, 0, 0.04, 0.56, 0.04, P.brass),
    b(0.24, 0.62, 0, 0.04, 0.56, 0.04, P.brass),
  ],
  TELESCOPE: () => [
    b(-0.2, 0, 0.12, 0.05, 0.8, 0.05, P.oakDark),
    b(0.2, 0, 0.12, 0.05, 0.8, 0.05, P.oakDark),
    b(0, 0, -0.2, 0.05, 0.8, 0.05, P.oakDark),
    b(0, 0.8, 0, 0.12, 0.12, 0.12, P.brassDark),
    b(-0.12, 0.92, 0.05, 0.16, 0.16, 0.6, P.brass),
    b(-0.12, 1.14, -0.28, 0.18, 0.18, 0.3, P.brass),
    b(-0.12, 1.24, -0.46, 0.2, 0.2, 0.1, P.brassDark),
  ],
  WATER_COOLER: () => [
    b(0, 0, 0, 0.42, 0.9, 0.42, P.snow),
    b(0, 0.55, 0.22, 0.3, 0.16, 0.02, P.steelDark),
    b(-0.07, 0.6, 0.24, 0.05, 0.05, 0.02, P.red, { glow: true }),
    b(0.07, 0.6, 0.24, 0.05, 0.05, 0.02, P.cyan, { glow: true }),
    b(0, 0.9, 0, 0.3, 0.42, 0.3, P.water, { glow: true }),
    b(0, 1.32, 0, 0.12, 0.08, 0.12, P.glass),
  ],
  VENDING: () => [
    b(0, 0, 0, 0.82, 1.9, 0.7, P.red),
    light(-0.08, 0.5, 0.36, 0.56, 1.2, 0.02, P.nightLight, 1.4, 0.3),
    ...[0.62, 0.9, 1.18, 1.46].flatMap((y, row) =>
      [-0.24, -0.08, 0.08].map((x, i) =>
        b(x, y, 0.36, 0.1, 0.14, 0.04, [P.gold, P.cyan, P.pink, P.mint, P.coral][(row + i) % 5]),
      ),
    ),
    b(0.3, 0.9, 0.36, 0.14, 0.36, 0.02, P.steelDark),
    b(0, 1.76, 0.36, 0.7, 0.1, 0.02, P.gold, { glow: true }),
    b(-0.08, 0.16, 0.36, 0.5, 0.16, 0.02, P.ink),
  ],
  BOOK_PILE: () => [
    b(0, 0, 0, 0.6, 0.12, 0.4, P.red),
    b(0.02, 0.12, 0, 0.52, 0.1, 0.36, P.fabricTeal),
    b(-0.02, 0.22, 0, 0.56, 0.1, 0.38, P.brass),
    b(0.04, 0.32, 0, 0.42, 0.1, 0.32, P.plum),
    light(0.16, 0.42, 0, 0.05, 0.12, 0.05, P.fireLight, 0.6, 0.2),
  ],
  ESPRESSO: (w) => [
    b(0, 0, 0, w - 0.1, 0.95, 0.8, P.walnut),
    b(0, 0.95, 0, w - 0.05, 0.06, 0.86, P.stoneLight),
    b(-0.4, 1.01, -0.1, 0.8, 0.6, 0.5, P.steel),
    b(-0.55, 1.35, 0.16, 0.2, 0.14, 0.02, P.night),
    b(-0.55, 1.4, 0.17, 0.06, 0.05, 0.02, P.mint, { glow: true }),
    b(-0.3, 1.01, 0.18, 0.1, 0.12, 0.1, P.cream),
    b(-0.5, 1.01, 0.18, 0.1, 0.12, 0.1, P.cream),
    b(0.5, 1.01, 0.1, 0.12, 0.12, 0.12, P.cream),
    b(0.7, 1.01, 0.1, 0.12, 0.12, 0.12, P.cream),
    b(0.6, 1.01, -0.2, 0.44, 0.04, 0.3, P.glass),
    b(0.6, 1.05, -0.2, 0.28, 0.12, 0.2, P.coralLight),
    light(0, 1.0, 0.44, w - 0.3, 0.03, 0.02, P.fireLight, 1.4, 0.25),
  ],
  // ── Nature ──
  BONSAI: () => [
    b(0, 0, 0, 0.5, 0.14, 0.34, P.obsidian),
    b(0, 0.14, 0, 0.06, 0.24, 0.06, P.trunk),
    b(-0.08, 0.3, 0, 0.18, 0.05, 0.05, P.trunk),
    ...foliage(-0.12, 0.36, 0, 0.12),
    ...foliage(0.12, 0.42, 0.02, 0.1),
  ],
  PINE_TREE: () => [
    b(0, 0, 0, 0.4, 0.3, 0.4, P.red),
    b(0, 0.3, 0, 0.1, 0.18, 0.1, P.trunk),
    b(0, 0.46, 0, 0.8, 0.36, 0.8, P.pine),
    b(0, 0.82, 0, 0.62, 0.34, 0.62, P.pineLight),
    b(0, 1.14, 0, 0.44, 0.32, 0.44, P.pine),
    b(0, 1.44, 0, 0.24, 0.3, 0.24, P.pineLight),
    light(0, 1.74, 0, 0.1, 0.1, 0.1, P.gold, 1.0, 0.3),
    b(0.3, 0.7, 0.3, 0.06, 0.06, 0.06, P.red, { glow: true }),
    b(-0.24, 1.0, 0.24, 0.06, 0.06, 0.06, P.gold, { glow: true }),
    b(0.18, 1.26, 0.18, 0.06, 0.06, 0.06, P.cyan, { glow: true }),
  ],
  PALM: () => [
    b(0, 0, 0, 0.7, 0.36, 0.7, P.sandDark),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) =>
      b(Math.sin(i / 3) * 0.12, 0.36 + i * 0.3, 0, 0.18, 0.3, 0.18, i % 2 ? P.oak : P.trunk),
    ),
    b(0.1, 2.4, 0, 0.3, 0.12, 0.3, P.leafDark),
    b(0.75, 2.3, 0, 1.1, 0.06, 0.3, P.leaf),
    b(-0.55, 2.3, 0, 1.1, 0.06, 0.3, P.leaf),
    b(0.1, 2.3, 0.65, 0.3, 0.06, 1.1, P.leafLight),
    b(0.1, 2.3, -0.65, 0.3, 0.06, 1.1, P.leafLight),
    b(0.1, 2.48, 0, 0.5, 0.08, 0.5, P.leaf),
    b(0.2, 2.26, 0.14, 0.12, 0.12, 0.12, P.walnut),
    b(0.0, 2.26, 0.14, 0.12, 0.12, 0.12, P.walnut),
  ],
  KOI_POND: (w, d) => [
    b(0, 0, 0, w - 0.1, 0.16, d - 0.1, P.stone),
    b(0, 0.02, 0, w - 0.4, 0.15, d - 0.4, P.waterDeep),
    light(0, 0.03, 0, w - 0.6, 0.15, d - 0.6, P.water, 1.6, 0.25),
    b(-0.3, 0.19, 0.2, 0.22, 0.03, 0.1, P.fire),
    b(0.35, 0.19, -0.25, 0.22, 0.03, 0.1, P.cream),
    b(0.45, 0.19, 0.4, 0.26, 0.02, 0.26, P.leaf),
    b(0.45, 0.21, 0.4, 0.06, 0.04, 0.06, P.pink),
    b(-0.85, 0.16, -0.6, 0.24, 0.16, 0.24, P.stoneLight),
    b(0.85, 0.16, 0.65, 0.2, 0.12, 0.2, P.stoneLight),
  ],
  MUSHROOM_LAMP: () => [
    b(0, 0, 0, 0.5, 0.04, 0.5, P.leaf),
    b(0, 0.04, 0, 0.2, 0.7, 0.2, P.cream),
    light(0, 0.72, 0, 0.8, 0.04, 0.8, P.fireLight, 1.8, 0.4),
    b(0, 0.76, 0, 0.84, 0.26, 0.84, P.red),
    b(0, 1.02, 0, 0.54, 0.12, 0.54, P.red),
    b(0.2, 1.02, 0.3, 0.12, 0.06, 0.12, P.snow),
    b(-0.28, 0.9, 0.2, 0.12, 0.06, 0.12, P.snow),
    b(0.1, 1.14, -0.1, 0.12, 0.04, 0.12, P.snow),
  ],
  CORAL: () => [
    b(0, 0, 0, 0.6, 0.12, 0.5, P.sand),
    b(0, 0.12, 0, 0.1, 1.1, 0.1, P.coral),
    b(-0.2, 0.4, 0, 0.1, 0.5, 0.1, P.coral),
    b(-0.13, 0.4, 0, 0.14, 0.08, 0.08, P.coral),
    b(0.2, 0.6, 0.05, 0.1, 0.6, 0.1, P.coralLight),
    b(0.13, 0.6, 0.05, 0.14, 0.08, 0.08, P.coralLight),
    b(0.16, 0.3, -0.12, 0.08, 0.36, 0.08, P.pink),
  ],
  STONE_LANTERN: () => [
    b(0, 0, 0, 0.6, 0.12, 0.6, P.stone),
    b(0, 0.12, 0, 0.24, 0.5, 0.24, P.stone),
    b(0, 0.62, 0, 0.44, 0.08, 0.44, P.stoneLight),
    b(0, 0.7, 0, 0.42, 0.3, 0.42, P.stone),
    light(0, 0.74, 0, 0.3, 0.22, 0.44, P.fireLight, 1.4, 0.4),
    b(0, 1.0, 0, 0.7, 0.1, 0.7, P.stoneDark),
    b(0, 1.1, 0, 0.44, 0.1, 0.44, P.stone),
    b(0, 1.2, 0, 0.14, 0.12, 0.14, P.stoneLight),
  ],
  CAMPFIRE: () => [
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
      b(
        Math.cos((i / 8) * Math.PI * 2) * 0.32,
        0,
        Math.sin((i / 8) * Math.PI * 2) * 0.32,
        0.14,
        0.1,
        0.14,
        i % 2 ? P.stone : P.stoneLight,
      ),
    ),
    b(0, 0.02, 0, 0.5, 0.08, 0.1, P.trunk),
    b(0, 0.06, 0, 0.1, 0.08, 0.5, P.oakDark),
    ...fire(0, 0.1, 0, 0.3, 3),
  ],
  ROCK: () => [
    b(0, 0, 0, 0.8, 0.36, 0.64, P.stoneDark),
    b(-0.05, 0.3, -0.02, 0.6, 0.18, 0.5, P.stone),
    b(-0.1, 0.46, -0.04, 0.34, 0.08, 0.3, P.leaf),
  ],
  SAND_URN: () => [
    b(0, 0, 0, 0.34, 0.08, 0.34, P.sandDark),
    b(0, 0.08, 0, 0.5, 0.34, 0.5, P.sand),
    b(0, 0.24, 0, 0.52, 0.05, 0.52, P.fireDeep),
    b(0, 0.42, 0, 0.3, 0.12, 0.3, P.sandDark),
    b(0, 0.54, 0, 0.4, 0.04, 0.4, P.sand),
  ],
  // ── Tech & sci-fi ──
  HOLO_TABLE: (w) => [
    b(0, 0, 0, 0.6, 0.08, 0.6, P.steelDark),
    b(0, 0.08, 0, 0.36, 0.56, 0.36, P.steel),
    b(0, 0.64, 0, w - 0.2, 0.1, 0.9, P.steelDark),
    light(0, 0.74, 0, 0.8, 0.02, 0.5, P.cyan, 2.4, 0.5),
    b(0, 1.0, 0, 0.5, 0.5, 0.5, P.cyan, { glow: true }),
    b(0, 1.24, 0, 0.9, 0.02, 0.9, P.cyanLight, { glow: true }),
    b(0, 0.8, 0, 0.04, 0.9, 0.04, P.cyanLight, { glow: true }),
  ],
  CONSOLE: (w) => [
    b(0, 0, 0.05, w - 0.1, 0.8, 0.7, P.steelDark),
    b(0, 0.8, 0.12, w - 0.05, 0.08, 0.6, P.steel),
    ...[-0.66, 0, 0.66].map((x, i) =>
      light(x, 0.9, -0.22, 0.56, 0.4, 0.04, [P.screenGlow, P.cyan, P.violetLight][i], 1.4, 0.32),
    ),
    ...[-0.6, -0.3, 0, 0.3, 0.6].map((x, i) =>
      b(x, 0.88, 0.25, 0.08, 0.03, 0.08, [P.red, P.gold, P.mint, P.cyan, P.pink][i], {
        glow: true,
      }),
    ),
  ],
  ROBOT_DOCK: () => [
    b(0, 0, 0, 0.9, 0.08, 0.7, P.steelDark),
    b(0, 0.08, 0.2, 0.6, 0.02, 0.1, P.mint, { glow: true }),
    b(-0.38, 0.08, -0.1, 0.14, 1.6, 0.3, P.steel),
    b(0.38, 0.08, -0.1, 0.14, 1.6, 0.3, P.steel),
    b(0, 1.68, -0.1, 0.9, 0.14, 0.34, P.steelLight),
    light(0, 0.3, -0.16, 0.56, 1.2, 0.04, P.mint, 1.8, 0.45),
    b(0, 0.3, -0.2, 0.42, 1.1, 0.02, P.night),
  ],
  BUBBLE_TUBE: () => [
    b(0, 0, 0, 0.5, 0.2, 0.5, P.steelDark),
    light(0, 0.2, 0, 0.32, 1.3, 0.32, P.violet, 1.6, 0.4),
    b(0, 0.6, 0, 0.34, 0.5, 0.34, P.cyan, { glow: true }),
    b(0, 1.5, 0, 0.44, 0.14, 0.44, P.steelDark),
  ],
  LAVA_LAMP: () => [
    b(0, 0, 0, 0.26, 0.12, 0.26, P.steelDark),
    light(0, 0.12, 0, 0.18, 0.34, 0.18, P.pink, 1.0, 0.35),
    b(0, 0.24, 0, 0.1, 0.08, 0.1, P.gold, { glow: true }),
    b(0, 0.46, 0, 0.12, 0.06, 0.12, P.steel),
  ],
  // ── Fantasy & craft ──
  CRYSTAL: () => [
    b(0, 0, 0, 0.6, 0.1, 0.5, P.stoneDark),
    light(0, 0.1, 0, 0.26, 1.3, 0.26, P.violet, 1.8, 0.5),
    b(0, 1.4, 0, 0.12, 0.2, 0.12, P.violetLight, { glow: true }),
    b(-0.2, 0.1, 0.05, 0.16, 0.7, 0.16, P.violetLight, { glow: true }),
    b(0.2, 0.1, -0.05, 0.18, 0.85, 0.18, P.cyan, { glow: true }),
  ],
  LANTERN_POST: () => [
    b(0, 0, 0, 0.3, 0.1, 0.3, P.obsidian),
    b(0, 0.1, 0, 0.1, 1.7, 0.1, P.obsidian),
    b(0.2, 1.74, 0, 0.4, 0.06, 0.06, P.obsidian),
    light(0.34, 1.3, 0, 0.24, 0.32, 0.24, P.fireLight, 2.4, 0.55),
    b(0.34, 1.62, 0, 0.3, 0.06, 0.3, P.obsidian),
  ],
  TORCH_STAND: () => [
    b(0, 0, 0, 0.42, 0.14, 0.42, P.stoneDark),
    b(0, 0.14, 0, 0.1, 1.1, 0.1, P.walnut),
    b(0, 1.24, 0, 0.26, 0.14, 0.26, P.brass),
    ...fire(0, 1.38, 0, 0.22, 2.6),
  ],
  FORGE: (w) => [
    b(0, 0, -0.05, w - 0.1, 1.0, 0.8, P.red),
    b(0, 0.0, -0.05, w - 0.06, 0.1, 0.84, P.stoneDark),
    b(0, 1.0, -0.15, w - 0.3, 0.3, 0.6, P.stoneDark),
    b(0, 1.3, -0.25, 0.5, 1.0, 0.4, P.stone),
    b(0, 0.32, 0.36, 0.9, 0.44, 0.04, P.obsidian),
    light(0, 0.34, 0.3, 0.76, 0.3, 0.1, P.lava, 3.2, 0.6),
    ...fire(0, 0.6, 0.2, 0.28, 2.4),
  ],
  ANVIL: () => [
    b(0, 0, 0, 0.56, 0.3, 0.4, P.walnut),
    b(0, 0.3, 0, 0.24, 0.16, 0.2, P.steelDark),
    b(0.04, 0.46, 0, 0.6, 0.14, 0.26, P.steelDark),
    b(-0.34, 0.5, 0, 0.16, 0.08, 0.14, P.steel),
  ],
  MAP_TABLE: (w, d) => [
    ...[
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].map(([sx, sz]) => b(sx * (w / 2 - 0.2), 0, sz * (d / 2 - 0.3), 0.14, 0.78, 0.14, P.walnut)),
    b(0, 0.78, 0, w - 0.2, 0.08, d - 0.5, P.oakLight),
    b(0, 0.86, 0, w - 0.5, 0.01, d - 0.8, P.paper),
    b(-0.3, 0.87, 0, 0.6, 0.01, 0.4, P.leafLight),
    b(0.4, 0.87, -0.1, 0.3, 0.01, 0.2, P.sand),
    b(0.42, 0.87, -0.08, 0.08, 0.01, 0.08, P.red),
    b(0.62, 0.86, 0.3, 0.06, 0.16, 0.06, P.brass),
  ],
  SHOJI: (w) => [
    ...[-0.6, 0, 0.6].map((x) => b(x, 0, 0, 0.58, 1.7, 0.06, P.cream)),
    ...[-0.9, -0.3, 0.3, 0.9].map((x) => b(x, 0, 0, 0.06, 1.74, 0.08, P.walnut)),
    b(0, 1.7, 0, w - 0.1, 0.06, 0.08, P.walnut),
    b(0, 0.86, 0, w - 0.1, 0.04, 0.08, P.walnutLight),
    b(-0.2, 1.2, 0.04, 0.9, 0.04, 0.01, P.trunk),
    b(-0.5, 1.26, 0.04, 0.06, 0.06, 0.01, P.pink),
    b(0.1, 1.16, 0.04, 0.06, 0.06, 0.01, P.pink),
    b(0.4, 1.24, 0.04, 0.06, 0.06, 0.01, P.pink),
  ],
  CLOUD_SOFA: (w) => [
    light(0, 0.02, 0, w - 0.4, 0.04, 0.6, P.violetLight, 1.4, 0.3),
    b(0, 0.12, 0, w - 0.1, 0.3, 0.8, P.cloud),
    b(0, 0.42, 0.06, w - 0.5, 0.12, 0.6, P.violetLight),
    b(0, 0.42, -0.32, w - 0.1, 0.5, 0.24, P.cloud),
    b(-0.86, 0.42, 0, 0.3, 0.24, 0.8, P.cloud),
    b(0.86, 0.42, 0, 0.3, 0.24, 0.8, P.cloud),
    b(-0.5, 0.86, -0.32, 0.36, 0.14, 0.26, P.cloudShade),
    b(0.4, 0.86, -0.32, 0.4, 0.16, 0.26, P.cloudShade),
  ],
  HAMMOCK: (w) => [
    b(-w / 2 + 0.12, 0, 0, 0.12, 1.5, 0.12, P.oakDark),
    b(w / 2 - 0.12, 0, 0, 0.12, 1.5, 0.12, P.oakDark),
    b(0, 0.5, 0, w - 0.9, 0.08, 0.6, P.fabricTeal),
    b(-0.62, 0.66, 0, 0.36, 0.08, 0.5, P.cream),
    b(0.62, 0.66, 0, 0.36, 0.08, 0.5, P.cream),
    b(-0.86, 0.9, 0, 0.12, 0.04, 0.04, P.rope),
    b(0.86, 0.9, 0, 0.12, 0.04, 0.04, P.rope),
    b(-0.2, 0.58, 0, 0.3, 0.1, 0.24, P.fabricRose),
  ],
};

/** The TW_ furniture that has a 3D model (wall pieces are drawn as wall pictures). */
export function isWonderModel(type: string): boolean {
  return RECIPES[wonderName(type)] !== undefined;
}

/** The TW_ wall pieces, shown as pictures hung on the wall. */
export function isWonderWallPiece(type: string): boolean {
  return /^TW_(PORTHOLE|STAR_CHART|BANNER|NEON_ROBOT)/.test(type);
}

function wonderName(type: string): string {
  return type.replace(/^TW_/, '').replace(/:left$/, '');
}

export function wonderModel(type: string, width: number, depth: number): ModelBox[] {
  const recipe = RECIPES[wonderName(type)];
  return recipe ? recipe(width, depth) : [];
}
