#!/usr/bin/env node
/**
 * Torovia Wonders: a furniture pack for the themed offices.
 *
 *   node scripts/torovia-wonders-furniture.mjs
 *
 * Draws every piece as original pixel art and writes its folder (PNG +
 * manifest.json) into webview-ui/public/assets/furniture/TW_<NAME>/. All ids
 * start with TW_ so they never clash with the stock furniture. Colours come
 * from webview-ui/src/office3d/wonders/wonderPalette.json, which the 3D models
 * (wonderModels.ts) read too, so a piece looks the same in both views.
 *
 * Sprites follow the office's rules: 16 px per tile, the bottom footprint row is
 * where the piece stands, and `backgroundTiles` rows above it are see-through
 * for walking (tall lamps, plants, machines).
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { canvas, mix, shade, writeItem } from './lib/torovia-pixels.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'webview-ui/public/assets/furniture');
const P = JSON.parse(
  readFileSync(join(ROOT, 'webview-ui/src/office3d/wonders/wonderPalette.json'), 'utf8'),
);

/** Every piece: its sprite size in pixels, footprint in tiles, and how to draw it. */
const ITEMS = [];
const item = (id, name, category, w, h, opts, draw) =>
  ITEMS.push({ id: `TW_${id}`, name, category, w, h, ...opts, draw });

// ── Shared bits ────────────────────────────────────────────────────

/** A clay or ceramic pot, bottom at y, centred on cx. */
function pot(c, cx, y, w, h, col) {
  const x = Math.round(cx - w / 2);
  c.rect(x, y - h, w, h, col);
  c.h(x - 1, y - h, w + 2, shade(col, 1.15));
  c.h(x - 1, y - h + 1, w + 2, col);
  c.v(x + w - 1, y - h + 2, h - 2, shade(col, 0.78));
  c.h(x + 1, y - h + 2, 2, shade(col, 1.25));
}

/** A blob of leaves: a few overlapping ovals with lighter tops. */
function leaves(c, blobs, dark = P.leafDark, mid = P.leaf, light = P.leafLight) {
  for (const [x, y, rx, ry] of blobs) c.oval(x, y + 1, rx, ry, dark);
  for (const [x, y, rx, ry] of blobs) c.oval(x, y, rx - 0.5, ry - 0.8, mid);
  for (const [x, y, rx, ry] of blobs) c.oval(x - rx / 3, y - ry / 3, rx / 2.4, ry / 2.6, light);
}

/** A flame: deep red base, orange body, yellow heart. */
function flame(c, cx, bottom, height, width) {
  for (let i = 0; i < height; i++) {
    const t = i / height;
    const half = Math.max(0, Math.round((width / 2) * (1 - t * t)));
    const wob = Math.round(Math.sin(i * 1.7) * (t > 0.3 ? 1 : 0));
    c.h(cx - half + wob, bottom - i, half * 2 + 1, t < 0.25 ? P.fireDeep : P.fire);
    if (half > 1 && t < 0.7) c.h(cx - half + 1 + wob, bottom - i, half * 2 - 1, P.fireLight);
  }
  c.set(cx, bottom - height, P.fireLight);
}

/** Four splayed tripod legs from (cx, top) down to the floor. */
function tripod(c, cx, top, bottom, spread, col) {
  c.line(cx, top, cx - spread, bottom, col);
  c.line(cx, top, cx + spread, bottom, col);
  c.line(cx, top, cx, bottom, shade(col, 0.8));
}

// ── Cozy & homely ──────────────────────────────────────────────────

item('AQUARIUM', 'Aquarium', 'decor', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  // Stand.
  c.rect(2, 22, 28, 9, P.walnut);
  c.h(2, 22, 28, P.walnutLight);
  c.rect(4, 24, 11, 6, P.oakDark);
  c.rect(17, 24, 11, 6, P.oakDark);
  c.set(13, 27, P.brass);
  c.set(18, 27, P.brass);
  // Tank: lid, glass, water, sand.
  c.rect(2, 4, 28, 2, P.steelDark);
  c.h(3, 4, 26, P.steel);
  c.rect(3, 6, 26, 16, P.glass);
  c.rect(4, 8, 24, 13, P.water);
  for (let y = 8; y < 21; y++) c.h(4, y, 24, mix(P.waterLight, P.waterDeep, (y - 8) / 13));
  c.rect(4, 19, 24, 2, P.sand);
  c.dots(4, 19, 24, 1, P.sandDark, 3);
  // Plants and a little castle.
  c.v(7, 13, 6, P.leaf);
  c.v(8, 11, 8, P.leafLight);
  c.v(9, 14, 5, P.leafDark);
  c.rect(22, 15, 5, 4, P.stoneLight);
  c.rect(22, 14, 1, 1, P.stoneLight);
  c.rect(24, 14, 1, 1, P.stoneLight);
  c.rect(26, 14, 1, 1, P.stoneLight);
  c.rect(24, 17, 1, 2, P.stoneDark);
  // Fish.
  c.rect(13, 11, 3, 2, P.fire);
  c.set(12, 11, P.fireDeep);
  c.set(12, 12, P.fireDeep);
  c.set(16, 11, P.fireLight);
  c.rect(17, 15, 3, 2, P.cyan);
  c.set(20, 15, P.cyanLight);
  c.set(20, 16, P.cyanLight);
  c.set(16, 16, P.cream);
  // Bubbles and glass shine.
  for (const [x, y] of [
    [19, 9],
    [20, 7],
    [10, 9],
  ])
    c.set(x, y, P.cyanLight);
  c.v(5, 8, 5, P.cyanLight);
  c.h(3, 21, 26, P.steelDark);
  c.outline(P.ink);
});

item('FIREPLACE', 'Stone Fireplace', 'decor', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  // Chimney breast and mantel.
  c.rect(6, 1, 20, 8, P.stone);
  c.rect(2, 9, 28, 3, P.oak);
  c.h(2, 9, 28, P.oakLight);
  c.h(2, 11, 28, P.oakDark);
  // Hearth body: stones.
  c.rect(3, 12, 26, 18, P.stone);
  for (let y = 12; y < 30; y += 3)
    for (let x = 3 + ((y / 3) % 2) * 3; x < 29; x += 6) {
      c.h(x, y, 5, P.stoneLight);
      c.v(x + 5, y, 3, P.stoneDark);
    }
  for (let y = 1; y < 9; y += 3)
    for (let x = 6 + ((y / 3) % 2) * 3; x < 26; x += 6) {
      c.h(x, y, 5, P.stoneLight);
      c.v(x + 5, y, 3, P.stoneDark);
    }
  // Firebox opening with logs and flames.
  c.rect(8, 16, 16, 13, P.obsidian);
  c.rect(9, 17, 14, 11, mix(P.obsidian, P.fireDeep, 0.25));
  flame(c, 13, 26, 8, 6);
  flame(c, 18, 26, 7, 5);
  c.rect(10, 26, 12, 2, P.oakDark);
  c.h(10, 26, 12, P.trunk);
  c.set(11, 27, P.fireLight);
  c.set(20, 27, P.fireLight);
  c.rect(1, 29, 30, 2, P.stoneDark);
  c.h(1, 29, 30, P.stoneLight);
  // Things on the mantel.
  c.rect(5, 6, 2, 3, P.cream);
  c.set(5, 5, P.fireLight);
  c.rect(25, 6, 2, 3, P.cream);
  c.set(26, 5, P.fireLight);
  c.rect(14, 5, 4, 4, P.brass);
  c.rect(15, 6, 2, 2, P.cream);
  c.outline(P.ink);
});

item('PIANO', 'Upright Piano', 'decor', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  c.rect(2, 3, 28, 17, P.walnut);
  c.h(2, 3, 28, P.walnutLight);
  c.h(2, 4, 28, P.walnutLight);
  c.rect(5, 7, 22, 8, shade(P.walnut, 0.85));
  c.rect(6, 8, 20, 6, P.walnutLight);
  c.v(16, 8, 6, P.walnut);
  // Sheet music and candles.
  c.rect(11, 0, 10, 5, P.paper);
  c.h(12, 1, 8, P.inkSoft);
  c.h(12, 3, 6, P.inkSoft);
  c.rect(4, 0, 1, 3, P.cream);
  c.set(4, 0, P.fireLight);
  // Keyboard.
  c.rect(1, 18, 30, 5, P.cream);
  c.h(1, 18, 30, P.snow);
  for (let x = 2; x < 30; x += 2) c.v(x, 19, 4, shade(P.cream, 0.8));
  for (const x of [3, 5, 9, 11, 13, 17, 19, 23, 25, 27]) c.rect(x, 18, 1, 3, P.ink);
  c.rect(1, 23, 30, 2, P.walnut);
  // Legs and pedals.
  c.rect(3, 25, 3, 6, P.walnut);
  c.rect(26, 25, 3, 6, P.walnut);
  c.rect(7, 25, 18, 5, shade(P.walnut, 0.75));
  c.rect(13, 29, 2, 2, P.brass);
  c.rect(17, 29, 2, 2, P.brass);
  c.outline(P.ink);
});

item('GLOBE', 'Floor Globe', 'decor', 16, 32, { fw: 1, fh: 2, bg: 1 }, (c) => {
  c.oval(8, 11, 5, 5, P.water);
  c.oval(7, 10, 4, 4, P.waterLight);
  for (const [x, y, w] of [
    [5, 8, 3],
    [9, 9, 2],
    [6, 12, 4],
    [10, 13, 2],
  ])
    c.h(x, y, w, P.leaf);
  c.set(6, 7, P.snow);
  // Brass meridian ring and stand.
  c.v(2, 8, 7, P.brass);
  c.v(14, 8, 7, P.brassDark);
  c.h(4, 4, 8, P.brass);
  c.h(4, 17, 8, P.brassDark);
  c.set(3, 5, P.brass);
  c.set(13, 5, P.brass);
  c.set(3, 16, P.brassDark);
  c.set(13, 16, P.brassDark);
  c.rect(7, 18, 2, 8, P.walnut);
  tripod(c, 8, 24, 30, 5, P.walnut);
  c.outline(P.ink);
});

item('TELESCOPE', 'Brass Telescope', 'decor', 16, 32, { fw: 1, fh: 2, bg: 1 }, (c) => {
  // Tube aimed up and to the left.
  for (let i = 0; i < 11; i++) {
    const x = 2 + i;
    const y = 4 + Math.round(i * 0.8);
    c.v(x, y, 3 + (i > 7 ? 1 : 0), i % 4 === 0 ? P.brassDark : P.brass);
    c.set(x, y, P.brassLight);
  }
  c.rect(1, 3, 2, 4, P.brassDark);
  c.set(1, 4, P.glass);
  c.rect(12, 13, 3, 3, P.steelDark);
  tripod(c, 9, 16, 30, 6, P.oakDark);
  c.set(9, 15, P.brass);
  c.outline(P.ink);
});

item('WATER_COOLER', 'Water Cooler', 'misc', 16, 32, { fw: 1, fh: 2, bg: 1 }, (c) => {
  // Bottle.
  c.rect(4, 3, 8, 10, P.glass);
  c.rect(5, 5, 6, 8, P.water);
  c.h(5, 5, 6, P.waterLight);
  c.v(5, 6, 6, P.waterLight);
  c.rect(6, 1, 4, 2, P.glass);
  c.rect(6, 13, 4, 1, P.steelDark);
  // Body.
  c.rect(3, 14, 10, 16, P.snow);
  c.v(12, 14, 16, shade(P.snow, 0.85));
  c.h(3, 14, 10, P.steelLight);
  c.rect(4, 17, 8, 4, P.steelDark);
  c.set(6, 19, P.red);
  c.set(9, 19, P.cyan);
  c.rect(4, 22, 8, 1, P.steel);
  c.rect(5, 26, 6, 1, P.steel);
  c.rect(10, 23, 1, 2, P.cream);
  c.outline(P.ink);
});

item('VENDING', 'Snack Machine', 'electronics', 16, 32, { fw: 1, fh: 2, bg: 1 }, (c) => {
  c.rect(1, 1, 14, 30, P.red);
  c.h(1, 1, 14, P.redLight);
  c.v(14, 2, 29, shade(P.red, 0.75));
  c.rect(2, 4, 9, 20, P.night);
  for (let row = 0; row < 4; row++) {
    const y = 6 + row * 5;
    c.h(2, y + 3, 9, P.steelDark);
    const goods = [P.gold, P.cyan, P.pink, P.mint, P.coral, P.violetLight];
    for (let i = 0; i < 3; i++) c.rect(3 + i * 3, y, 2, 3, goods[(row * 3 + i) % goods.length]);
  }
  c.v(3, 4, 20, P.nightLight);
  // Keypad and slot.
  c.rect(11, 6, 3, 6, P.steelDark);
  c.dots(11, 7, 3, 4, P.cyanLight, 2);
  c.rect(11, 14, 3, 2, P.ink);
  c.rect(3, 26, 9, 3, P.ink);
  c.h(3, 25, 9, P.steelLight);
  c.rect(2, 1, 12, 2, P.gold);
  c.h(4, 2, 8, P.fireLight);
  c.outline(P.ink);
});

item('BOOK_PILE', 'Book Pile', 'decor', 16, 16, { fw: 1, fh: 1, bg: 0, surface: true }, (c) => {
  const books = [
    [2, 12, 12, P.red],
    [3, 9, 10, P.fabricTeal],
    [2, 6, 11, P.brass],
    [4, 3, 8, P.plum],
  ];
  for (const [x, y, w, col] of books) {
    c.rect(x, y, w, 3, col);
    c.h(x, y, w, shade(col, 1.25));
    c.h(x + 1, y + 1, w - 2, P.paper);
    c.v(x, y, 3, shade(col, 0.7));
  }
  c.rect(10, 1, 1, 3, P.cream);
  c.set(10, 0, P.fireLight);
  c.outline(P.ink);
});

item('ESPRESSO', 'Espresso Bar', 'misc', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  // Counter.
  c.rect(1, 16, 30, 15, P.walnut);
  c.rect(1, 15, 30, 3, P.stoneLight);
  c.h(1, 15, 30, P.snow);
  for (let x = 3; x < 30; x += 4) c.v(x, 19, 11, P.walnutLight);
  // Machine.
  c.rect(4, 4, 14, 11, P.steel);
  c.h(4, 4, 14, P.steelLight);
  c.v(17, 4, 11, P.steelDark);
  c.rect(6, 6, 4, 3, P.night);
  c.set(7, 7, P.mint);
  c.rect(12, 6, 4, 2, P.brass);
  c.rect(7, 10, 2, 3, P.steelDark);
  c.rect(12, 10, 2, 3, P.steelDark);
  c.rect(7, 13, 2, 2, P.cream);
  c.rect(12, 13, 2, 2, P.cream);
  // Steam.
  c.set(8, 2, P.cloudShade);
  c.set(9, 1, P.cloudShade);
  c.set(13, 2, P.cloudShade);
  // Cups and a cake stand.
  c.rect(21, 12, 3, 3, P.cream);
  c.rect(25, 12, 3, 3, P.cream);
  c.set(24, 13, P.cream);
  c.rect(20, 7, 9, 1, P.glass);
  c.rect(22, 5, 5, 2, P.coralLight);
  c.h(22, 5, 5, P.cream);
  c.outline(P.ink);
});

// ── Nature ─────────────────────────────────────────────────────────

item('BONSAI', 'Bonsai', 'decor', 16, 16, { fw: 1, fh: 1, bg: 0, surface: true }, (c) => {
  c.rect(3, 12, 10, 3, P.obsidian);
  c.h(2, 11, 12, P.stoneDark);
  c.line(8, 11, 7, 8, P.trunk);
  c.line(7, 8, 9, 5, P.trunk);
  c.line(7, 9, 4, 7, P.trunk);
  leaves(c, [
    [4, 5, 3, 2],
    [10, 4, 3.5, 2.5],
    [7, 2, 2.5, 1.5],
  ]);
  c.outline(P.ink);
});

item('PINE_TREE', 'Potted Pine', 'decor', 16, 32, { fw: 1, fh: 2, bg: 1 }, (c) => {
  for (let tier = 0; tier < 4; tier++) {
    const top = 2 + tier * 5;
    const half = 2 + tier * 1.4;
    for (let i = 0; i < 7; i++) {
      const w = Math.round(1 + (half * i) / 6) * 2 + 1;
      c.h(8 - (w - 1) / 2, top + i, w, i < 2 ? P.pineLight : P.pine);
    }
  }
  c.set(8, 1, P.gold);
  for (const [x, y, col] of [
    [6, 9, P.red],
    [10, 14, P.gold],
    [5, 19, P.cyan],
    [11, 20, P.red],
  ])
    c.set(x, y, col);
  c.dots(4, 23, 9, 1, P.snow, 2);
  c.rect(7, 24, 2, 2, P.trunk);
  pot(c, 8, 30, 8, 4, P.red);
  c.outline(P.ink);
});

item('PALM', 'Palm Tree', 'decor', 32, 48, { fw: 2, fh: 3, bg: 2 }, (c) => {
  // Trunk curving up.
  for (let i = 0; i < 30; i++) {
    const x = 15 + Math.round(Math.sin(i / 9) * 3);
    const y = 41 - i;
    c.h(x, y, 3, i % 3 === 0 ? P.trunk : P.oak);
    c.set(x + 2, y, shade(P.oak, 0.75));
  }
  // Fronds.
  const top = [17, 11];
  for (const [dx, dy] of [
    [-13, 4],
    [-10, -6],
    [12, 5],
    [10, -6],
    [0, -9],
    [-6, 8],
    [7, 8],
  ]) {
    c.line(top[0], top[1], top[0] + dx, top[1] + dy, P.leafDark);
    c.line(top[0], top[1] - 1, top[0] + dx, top[1] + dy - 1, P.leaf);
    c.line(top[0] + 1, top[1] - 1, top[0] + dx + Math.sign(dx), top[1] + dy, P.leafLight);
  }
  c.oval(16, 13, 1.5, 1.5, P.walnut);
  c.oval(19, 13, 1.5, 1.5, P.walnut);
  pot(c, 17, 47, 12, 5, P.sandDark);
  c.outline(P.ink);
});

item('KOI_POND', 'Koi Pond', 'decor', 32, 32, { fw: 2, fh: 2, bg: 0 }, (c) => {
  c.oval(16, 16, 15, 13, P.stoneDark);
  c.oval(16, 15, 14, 12, P.stone);
  c.oval(16, 16, 12, 10, P.waterDeep);
  c.oval(15, 14, 10, 8, P.water);
  c.oval(12, 11, 4, 2, P.waterLight);
  for (const [x, y] of [
    [3, 10],
    [27, 9],
    [5, 23],
    [26, 22],
    [16, 2],
  ])
    c.oval(x, y, 2, 1.5, P.stoneLight);
  // Koi.
  c.rect(10, 17, 4, 2, P.fire);
  c.set(9, 17, P.cream);
  c.set(14, 18, P.fireDeep);
  c.rect(19, 12, 4, 2, P.cream);
  c.set(20, 12, P.red);
  c.set(23, 13, P.cream);
  // Lily pads.
  c.oval(22, 20, 2, 1.5, P.leaf);
  c.set(22, 19, P.pink);
  c.oval(9, 11, 1.5, 1, P.leafLight);
  c.outline(P.ink);
});

item('MUSHROOM_LAMP', 'Mushroom Lamp', 'decor', 16, 32, { fw: 1, fh: 2, bg: 1 }, (c) => {
  c.oval(8, 11, 7, 5, P.red);
  c.rect(1, 12, 15, 4, null);
  c.oval(8, 11, 7, 5, P.red);
  c.h(2, 14, 13, shade(P.red, 0.7));
  c.rect(1, 15, 15, 1, P.cream);
  for (const [x, y] of [
    [5, 9],
    [10, 8],
    [8, 12],
    [12, 11],
    [3, 12],
  ])
    c.rect(x, y, 2, 1, P.snow);
  c.rect(6, 16, 4, 12, P.cream);
  c.v(9, 16, 12, shade(P.cream, 0.82));
  c.h(6, 16, 4, P.fireLight);
  c.h(4, 28, 8, P.leafDark);
  c.h(3, 29, 10, P.leaf);
  c.set(4, 27, P.leafLight);
  c.set(11, 27, P.leafLight);
  c.outline(P.ink);
});

item('CORAL', 'Coral', 'decor', 16, 32, { fw: 1, fh: 2, bg: 1 }, (c) => {
  const branch = (x0, y0, x1, y1, col) => {
    c.line(x0, y0, x1, y1, col);
    c.line(x0 + 1, y0, x1 + 1, y1, shade(col, 0.82));
    c.oval(x1, y1, 1, 1, shade(col, 1.15));
  };
  branch(8, 27, 8, 8, P.coral);
  branch(8, 22, 3, 13, P.coral);
  branch(8, 18, 13, 9, P.coralLight);
  branch(8, 24, 12, 17, P.pink);
  branch(4, 18, 2, 21, P.coralLight);
  c.rect(3, 27, 10, 3, P.sand);
  c.h(3, 27, 10, shade(P.sand, 1.1));
  c.set(5, 29, P.snow);
  c.set(11, 28, P.cyan);
  c.outline(P.ink);
});

item('STONE_LANTERN', 'Stone Lantern', 'decor', 16, 32, { fw: 1, fh: 2, bg: 1 }, (c) => {
  // Roof.
  c.h(1, 8, 14, P.stoneDark);
  c.rect(2, 6, 12, 2, P.stone);
  c.rect(4, 4, 8, 2, P.stoneLight);
  c.rect(7, 2, 2, 2, P.stone);
  // Light chamber.
  c.rect(3, 9, 10, 6, P.stone);
  c.rect(5, 10, 6, 4, P.fireLight);
  c.rect(6, 11, 4, 2, P.cream);
  c.v(8, 10, 4, P.stone);
  // Shaft and base.
  c.rect(4, 15, 8, 2, P.stoneLight);
  c.rect(6, 17, 4, 8, P.stone);
  c.v(9, 17, 8, P.stoneDark);
  c.rect(3, 25, 10, 2, P.stoneLight);
  c.rect(2, 27, 12, 3, P.stone);
  c.h(2, 29, 12, P.stoneDark);
  c.dots(6, 18, 3, 6, P.leafDark, 4, 1);
  c.outline(P.ink);
});

item('CAMPFIRE', 'Campfire', 'decor', 16, 16, { fw: 1, fh: 1, bg: 0 }, (c) => {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    c.oval(8 + Math.cos(a) * 6, 11 + Math.sin(a) * 3, 1.2, 1, i % 2 ? P.stone : P.stoneLight);
  }
  c.line(3, 13, 12, 9, P.trunk);
  c.line(4, 9, 13, 13, P.oakDark);
  flame(c, 8, 11, 9, 5);
  c.outline(P.ink);
});

item('ROCK', 'Mossy Boulder', 'decor', 16, 16, { fw: 1, fh: 1, bg: 0 }, (c) => {
  c.oval(8, 10, 7, 5, P.stoneDark);
  c.oval(7, 9, 6, 4, P.stone);
  c.oval(5, 7, 3, 2, P.stoneLight);
  c.h(3, 6, 6, P.leaf);
  c.h(4, 5, 4, P.leafLight);
  c.set(11, 8, P.stoneDark);
  c.set(12, 11, P.stoneLight);
  c.outline(P.ink);
});

item('SAND_URN', 'Desert Urn', 'decor', 16, 16, { fw: 1, fh: 1, bg: 0 }, (c) => {
  c.oval(8, 9, 5, 5, P.sandDark);
  c.oval(7, 8, 4, 4, P.sand);
  c.rect(5, 2, 6, 2, P.sandDark);
  c.h(4, 2, 8, P.sand);
  c.h(3, 8, 10, P.fireDeep);
  c.dots(4, 9, 8, 1, P.gold, 2);
  c.set(5, 6, P.cream);
  c.outline(P.ink);
});

// ── Tech & sci-fi ──────────────────────────────────────────────────

item('HOLO_TABLE', 'Hologram Table', 'electronics', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  // Hologram: a wireframe planet in a cone of light.
  for (let y = 4; y < 20; y++) {
    const half = Math.round(2 + (y - 4) * 0.55);
    c.dots(16 - half, y, half * 2 + 1, 1, mix(P.cyan, P.night, 0.4), 3, y);
  }
  c.oval(16, 9, 5, 5, P.cyan);
  c.oval(16, 9, 4, 4, mix(P.cyan, P.night, 0.6));
  c.h(11, 9, 11, P.cyanLight);
  c.v(16, 4, 11, P.cyanLight);
  c.oval(16, 9, 8, 1, null);
  c.h(8, 9, 3, P.cyanLight);
  c.h(22, 9, 3, P.cyanLight);
  c.set(13, 7, P.cyanLight);
  // Table: a disc projector on a pedestal.
  c.oval(16, 21, 14, 4, P.steelDark);
  c.oval(16, 20, 13, 3, P.steel);
  c.oval(16, 20, 8, 2, P.night);
  c.oval(16, 20, 5, 1, P.cyan);
  c.rect(12, 24, 8, 5, P.steelDark);
  c.v(13, 24, 5, P.steel);
  c.oval(16, 29, 7, 1.5, P.steelDark);
  c.dots(5, 21, 22, 1, P.cyanLight, 4);
  c.outline(P.ink);
});

item('CONSOLE', 'Command Console', 'electronics', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  // Three angled screens.
  const screens = [
    [2, 6, 8, P.screenGlow],
    [12, 3, 8, P.cyan],
    [22, 6, 8, P.violetLight],
  ];
  for (const [x, y, w, col] of screens) {
    c.rect(x, y, w, 9, P.steelDark);
    c.rect(x + 1, y + 1, w - 2, 7, P.screen);
    for (let i = 0; i < 3; i++) c.h(x + 2, y + 2 + i * 2, 2 + ((i * 3 + x) % (w - 4)), col);
    c.set(x + w - 3, y + 6, P.pink);
  }
  // Desk with buttons.
  c.rect(1, 16, 30, 4, P.steel);
  c.h(1, 16, 30, P.steelLight);
  for (let x = 3; x < 29; x += 3) c.set(x, 17, [P.red, P.gold, P.mint, P.cyan][x % 4]);
  c.rect(12, 18, 8, 1, P.screenGlow);
  c.rect(2, 20, 28, 10, P.steelDark);
  c.rect(4, 22, 24, 6, shade(P.steelDark, 0.85));
  c.h(4, 25, 24, P.steel);
  c.rect(14, 22, 4, 2, P.cyan);
  c.outline(P.ink);
});

item('ROBOT_DOCK', 'Robot Charging Dock', 'electronics', 16, 32, { fw: 1, fh: 2, bg: 1 }, (c) => {
  // Arch with a glowing ring.
  c.rect(1, 3, 3, 26, P.steel);
  c.rect(12, 3, 3, 26, P.steel);
  c.rect(1, 2, 14, 3, P.steelLight);
  c.v(3, 5, 24, P.steelDark);
  c.v(14, 5, 24, P.steelDark);
  c.oval(8, 14, 5, 7, P.mint);
  c.oval(8, 14, 4, 6, P.night);
  c.oval(8, 14, 3, 5, mix(P.night, P.mint, 0.25));
  c.dots(5, 9, 7, 11, P.mint, 4);
  c.rect(6, 3, 4, 1, P.gold);
  // Base plate with a light strip.
  c.rect(0, 28, 16, 3, P.steelDark);
  c.h(2, 28, 12, P.mint);
  c.outline(P.ink);
});

item('BUBBLE_TUBE', 'Bubble Tube', 'decor', 16, 32, { fw: 1, fh: 2, bg: 1 }, (c) => {
  c.rect(4, 1, 8, 3, P.steelDark);
  c.h(4, 1, 8, P.steel);
  c.rect(5, 4, 6, 22, P.violet);
  for (let y = 4; y < 26; y++) c.h(5, y, 6, mix(P.cyan, P.violet, (y - 4) / 22));
  c.v(6, 4, 22, P.cyanLight);
  for (const [x, y] of [
    [8, 7],
    [9, 11],
    [7, 15],
    [9, 19],
    [8, 23],
  ]) {
    c.set(x, y, P.snow);
    c.set(x + 1, y, P.cyanLight);
  }
  c.rect(3, 26, 10, 4, P.steelDark);
  c.h(3, 26, 10, P.steel);
  c.set(5, 28, P.pink);
  c.outline(P.ink);
});

item('LAVA_LAMP', 'Lava Lamp', 'decor', 16, 16, { fw: 1, fh: 1, bg: 0, surface: true }, (c) => {
  c.rect(6, 0, 4, 2, P.steel);
  c.rect(5, 2, 6, 9, P.pink);
  c.oval(8, 4, 1.5, 1, P.gold);
  c.oval(7, 8, 1.5, 1.5, P.fire);
  c.v(6, 2, 9, shade(P.pink, 1.2));
  c.rect(4, 11, 8, 4, P.steelDark);
  c.h(4, 11, 8, P.steel);
  c.outline(P.ink);
});

// ── Fantasy & craft ────────────────────────────────────────────────

item('CRYSTAL', 'Glow Crystal', 'decor', 16, 32, { fw: 1, fh: 2, bg: 1 }, (c) => {
  const shard = (x, top, w, h, col) => {
    for (let i = 0; i < h; i++) {
      const half = Math.min(Math.floor(w / 2), Math.floor(i / 1.4));
      c.h(x - half, top + i, half * 2 + 1, col);
      if (half > 0) c.set(x - half, top + i, shade(col, 1.25));
      if (half > 0) c.set(x + half, top + i, shade(col, 0.75));
    }
  };
  shard(8, 4, 7, 24, P.violet);
  shard(4, 14, 5, 14, P.violetLight);
  shard(12, 12, 5, 16, mix(P.violet, P.cyan, 0.5));
  c.v(8, 7, 14, P.violetLight);
  c.set(7, 9, P.snow);
  c.rect(2, 27, 12, 3, P.stoneDark);
  c.h(2, 27, 12, P.stone);
  c.outline(P.ink);
});

item('LANTERN_POST', 'Lantern Post', 'decor', 16, 32, { fw: 1, fh: 2, bg: 1 }, (c) => {
  c.rect(7, 10, 2, 19, P.obsidian);
  c.v(7, 10, 19, P.inkSoft);
  c.rect(5, 28, 6, 2, P.obsidian);
  c.h(9, 4, 4, P.obsidian);
  c.v(12, 4, 3, P.obsidian);
  // Lantern hanging from the arm.
  c.rect(3, 2, 6, 2, P.obsidian);
  c.rect(3, 4, 6, 6, P.fireLight);
  c.rect(4, 5, 4, 4, P.cream);
  c.v(6, 4, 6, P.brassDark);
  c.rect(3, 10, 6, 1, P.obsidian);
  c.set(5, 1, P.obsidian);
  c.outline(P.ink);
});

item('TORCH_STAND', 'Torch Stand', 'decor', 16, 32, { fw: 1, fh: 2, bg: 1 }, (c) => {
  flame(c, 8, 9, 9, 5);
  c.rect(5, 9, 6, 3, P.brassDark);
  c.h(4, 9, 8, P.brass);
  c.rect(7, 12, 2, 15, P.walnut);
  c.v(7, 12, 15, P.walnutLight);
  c.rect(4, 27, 8, 3, P.stoneDark);
  c.h(4, 27, 8, P.stone);
  c.outline(P.ink);
});

item('FORGE', 'Forge', 'decor', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  // Hood and chimney.
  c.rect(11, 0, 10, 6, P.stoneDark);
  c.rect(5, 6, 22, 4, P.stoneDark);
  c.h(5, 6, 22, P.stone);
  // Brick body with glowing mouth.
  c.rect(3, 10, 26, 20, P.redLight);
  c.rect(3, 10, 26, 20, mix(P.red, P.stoneDark, 0.35));
  for (let y = 10; y < 30; y += 3)
    for (let x = 3 + (((y - 10) / 3) % 2) * 2; x < 29; x += 4) c.v(x, y, 3, shade(P.red, 0.55));
  for (let y = 12; y < 30; y += 3) c.h(3, y, 26, shade(P.red, 0.55));
  c.oval(16, 20, 8, 5, P.obsidian);
  c.oval(16, 21, 7, 4, P.lava);
  c.oval(16, 22, 5, 2, P.fireLight);
  flame(c, 13, 20, 4, 3);
  flame(c, 19, 20, 5, 3);
  c.rect(2, 29, 28, 2, P.stoneDark);
  // Tongs leaning against it.
  c.line(28, 12, 30, 28, P.steelDark);
  c.line(29, 12, 31, 28, P.steel);
  c.outline(P.ink);
});

item('ANVIL', 'Anvil', 'decor', 16, 16, { fw: 1, fh: 1, bg: 0 }, (c) => {
  c.rect(4, 4, 10, 3, P.steelDark);
  c.h(4, 4, 10, P.steel);
  c.rect(1, 4, 3, 2, P.steelDark);
  c.h(1, 4, 3, P.steel);
  c.rect(6, 7, 5, 3, P.steelDark);
  c.rect(4, 10, 9, 2, P.steelDark);
  c.rect(3, 12, 11, 3, P.walnut);
  c.h(3, 12, 11, P.walnutLight);
  c.set(10, 3, P.fireLight);
  c.set(12, 2, P.fire);
  c.outline(P.ink);
});

item('MAP_TABLE', 'Map Table', 'decor', 32, 32, { fw: 2, fh: 2, bg: 0 }, (c) => {
  c.rect(2, 8, 28, 13, P.walnut);
  c.rect(3, 6, 26, 13, P.oakLight);
  c.h(3, 6, 26, P.cream);
  // The map: coastline, a route and an X.
  c.rect(5, 8, 22, 9, P.paper);
  c.oval(11, 12, 5, 3, P.leafLight);
  c.oval(21, 11, 3, 2, P.sand);
  c.dots(5, 8, 22, 9, mix(P.paper, P.water, 0.3), 5);
  for (let x = 9; x < 22; x += 2) c.set(x, 14 - Math.round(Math.sin(x / 3) * 2), P.red);
  c.set(21, 10, P.red);
  c.set(22, 11, P.red);
  c.set(22, 10, P.red);
  c.set(21, 11, P.red);
  c.rect(24, 15, 2, 3, P.brass);
  c.set(4, 9, P.brassLight);
  // Legs.
  c.rect(3, 19, 3, 11, P.walnut);
  c.rect(26, 19, 3, 11, P.walnut);
  c.rect(6, 21, 20, 2, P.walnutLight);
  c.outline(P.ink);
});

item('SHOJI', 'Paper Screen', 'decor', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  for (let panel = 0; panel < 3; panel++) {
    const x = 1 + panel * 10;
    c.rect(x, 2, 10, 28, P.walnut);
    c.rect(x + 1, 3, 8, 26, P.cream);
    c.h(x + 1, 3, 8, P.snow);
    c.h(x + 1, 16, 8, P.walnutLight);
    c.v(x + 9, 3, 26, shade(P.walnut, 0.8));
  }
  // A painted cherry branch flowing across all three panels.
  for (const [x0, y0, x1, y1] of [
    [2, 8, 12, 11],
    [12, 11, 22, 10],
    [22, 10, 29, 13],
    [12, 11, 15, 6],
    [22, 10, 24, 20],
  ]) {
    c.line(x0, y0, x1, y1, P.trunk);
    c.line(x0, y0 + 1, x1, y1 + 1, shade(P.trunk, 0.7));
  }
  for (const [x, y] of [
    [6, 8],
    [11, 13],
    [15, 5],
    [19, 9],
    [26, 10],
    [24, 18],
    [28, 14],
  ]) {
    c.rect(x, y, 2, 2, P.pink);
    c.set(x, y, shade(P.pink, 1.2));
  }
  c.h(1, 29, 30, P.walnut);
  c.outline(P.ink);
});

item('CLOUD_SOFA', 'Cloud Couch', 'decor', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  const lilac = P.cloudShade;
  // Puffy back: a row of small round puffs.
  for (let i = 0; i < 6; i++) c.oval(4 + i * 4.8, 13 + (i % 2), 3.2, 3.2, lilac);
  for (let i = 0; i < 6; i++) c.oval(4 + i * 4.8, 12 + (i % 2), 2.4, 2.4, P.cloud);
  // Seat and arms.
  c.oval(3, 21, 3, 5, lilac);
  c.oval(29, 21, 3, 5, lilac);
  c.oval(3, 20, 2, 4, P.cloud);
  c.oval(29, 20, 2, 4, P.cloud);
  c.rect(5, 16, 22, 10, P.cloud);
  // Two plump seat cushions in lilac, with a highlight each.
  for (const x of [6, 16]) {
    c.soft(x, 17, 10, 6, P.violetLight);
    c.h(x + 1, 17, 8, shade(P.violetLight, 1.12));
    c.h(x + 1, 22, 8, shade(P.violetLight, 0.82));
    c.set(x + 2, 18, P.snow);
  }
  c.oval(9, 14, 2, 1.5, P.pink);
  c.rect(3, 25, 26, 3, lilac);
  c.h(5, 24, 22, P.cloud);
  // A soft rainbow glow underneath, as if it floats.
  c.h(6, 29, 20, P.violetLight);
  c.h(9, 30, 14, P.cyanLight);
  c.outline(P.inkSoft);
});

item('HAMMOCK', 'Hammock', 'decor', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  for (const x of [2, 28]) {
    c.rect(x, 4, 2, 26, P.oakDark);
    c.v(x, 4, 26, P.oak);
  }
  for (let i = 0; i <= 24; i++) {
    const x = 4 + i;
    const sag = Math.round(Math.sin((i / 24) * Math.PI) * 9);
    c.v(x, 10 + sag, 4, i % 4 < 2 ? P.fabricTeal : P.cream);
    c.set(x, 10 + sag, P.rope);
  }
  c.line(4, 8, 8, 12, P.rope);
  c.line(28, 8, 24, 12, P.rope);
  c.oval(10, 15, 3, 1.5, P.fabricRose);
  c.outline(P.ink);
});

// ── Wall pieces ────────────────────────────────────────────────────

item('PORTHOLE', 'Porthole Window', 'wall', 16, 32, { fw: 1, fh: 2, bg: 0, wall: true }, (c) => {
  c.oval(8, 12, 7, 7, P.brassDark);
  c.oval(8, 12, 6, 6, P.brass);
  c.oval(8, 12, 4.5, 4.5, P.night);
  c.oval(9, 13, 3, 3, P.nightLight);
  for (const [x, y] of [
    [6, 9],
    [10, 11],
    [7, 14],
    [11, 15],
  ])
    c.set(x, y, P.star);
  c.oval(10, 10, 1, 1, P.coralLight);
  for (const a of [0, 1.57, 3.14, 4.71])
    c.set(8 + Math.round(Math.cos(a) * 6), 12 + Math.round(Math.sin(a) * 6), P.brassLight);
  c.outline(P.ink);
});

item('STAR_CHART', 'Star Chart', 'wall', 32, 16, { fw: 2, fh: 1, bg: 0, wall: true }, (c) => {
  c.rect(1, 1, 30, 14, P.brassDark);
  c.rect(2, 2, 28, 12, P.night);
  const stars = [
    [5, 5],
    [9, 8],
    [13, 4],
    [18, 9],
    [22, 5],
    [26, 10],
  ];
  for (let i = 1; i < stars.length; i++)
    c.line(stars[i - 1][0], stars[i - 1][1], stars[i][0], stars[i][1], P.nightLight);
  for (const [x, y] of stars) {
    c.set(x, y, P.star);
    c.set(x + 1, y, P.gold);
  }
  c.dots(2, 2, 28, 12, P.nightLight, 7, 3);
  c.oval(24, 4, 1.5, 1.5, P.cream);
  c.outline(P.ink);
});

item('BANNER', 'Guild Banner', 'wall', 16, 32, { fw: 1, fh: 2, bg: 0, wall: true }, (c) => {
  c.h(1, 2, 14, P.brass);
  c.set(0, 2, P.brassLight);
  c.set(15, 2, P.brassLight);
  c.rect(3, 3, 10, 22, P.plum);
  c.v(3, 3, 22, shade(P.plum, 1.2));
  c.v(12, 3, 22, shade(P.plum, 0.75));
  for (let i = 0; i < 4; i++) {
    c.set(3 + i, 25 + i, P.plum);
    c.set(12 - i, 25 + i, P.plum);
    c.h(4 + i, 25 + i, 8 - 2 * i, i === 3 ? null : P.plum);
  }
  // A gold star emblem.
  c.v(8, 8, 9, P.gold);
  c.h(4, 12, 9, P.gold);
  c.rect(6, 10, 5, 5, P.gold);
  c.set(8, 12, P.brassLight);
  c.h(3, 5, 10, P.gold);
  c.outline(P.ink);
});

item('NEON_ROBOT', 'Neon Robot Sign', 'wall', 32, 16, { fw: 2, fh: 1, bg: 0, wall: true }, (c) => {
  c.rect(1, 1, 30, 14, P.obsidian);
  // Robot face in neon tube.
  c.rect(4, 3, 9, 9, P.cyan);
  c.rect(5, 4, 7, 7, P.obsidian);
  c.set(6, 6, P.pink);
  c.set(10, 6, P.pink);
  c.h(6, 9, 5, P.cyan);
  c.v(8, 1, 2, P.cyan);
  // "AI" letters.
  c.v(16, 4, 8, P.pink);
  c.v(20, 4, 8, P.pink);
  c.h(17, 3, 3, P.pink);
  c.h(17, 8, 3, P.pink);
  c.v(24, 3, 9, P.mint);
  c.h(23, 3, 3, P.mint);
  c.h(23, 11, 3, P.mint);
  c.outline(P.ink);
});

// ── Write everything ───────────────────────────────────────────────

for (const it of ITEMS) {
  const c = canvas(it.w, it.h);
  it.draw(c);
  const file = `${it.id}.png`;
  writeItem(
    OUT,
    it.id,
    {
      name: it.name,
      category: it.category,
      type: 'asset',
      canPlaceOnWalls: !!it.wall,
      canPlaceOnSurfaces: !!it.surface,
      backgroundTiles: it.bg,
      width: it.w,
      height: it.h,
      footprintW: it.fw,
      footprintH: it.fh,
      file,
    },
    { [it.id]: c },
  );
}
console.log(`Wrote ${ITEMS.length} Torovia Wonders pieces to ${OUT}`);
