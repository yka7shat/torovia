#!/usr/bin/env node
/**
 * Torovia: draws the extra office furniture as pixel-art sprites and writes each
 * one's folder (PNG files + manifest.json) into webview-ui/public/assets/furniture/.
 * The 2D office shows these sprites; the 3D view builds a block model for each
 * (see webview-ui/src/office3d/furnitureModels.ts) coloured from the same sprite.
 *
 * All art here is original, drawn in code: small sprites as character grids
 * (one letter = one pixel), bigger ones with rectangles.
 *
 * Run: node scripts/torovia-furniture-sprites.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import pngjs from 'pngjs';

const { PNG } = pngjs;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'webview-ui/public/assets/furniture');

/** The palette every sprite draws from (letter -> colour). '.' is transparent. */
const COLORS = {
  O: '#2b2430', // outline
  K: '#3b3d47', // dark body
  k: '#24252c', // darker
  G: '#6b6f78', // mid grey
  g: '#a9adb5', // light grey
  W: '#f2f3f4', // white
  w: '#d4d7dc', // off-white
  M: '#8d939c', // metal
  L: '#5fe07a', // led green
  B: '#5fb8ff', // led blue
  C: '#6ff0e0', // led cyan
  Y: '#f2d45c', // yellow note / bulb
  N: '#f0a050', // orange note
  E: '#8fd16a', // green note
  P: '#f29ac0', // pink note
  R: '#e06a5a', // red
  T: '#c79a62', // wood
  t: '#8a5e40', // wood, dark
  A: '#8a5cc8', // chair cushion
  a: '#a982e0', // chair cushion, light
  F: '#e9edf0', // fridge white
  f: '#c3c9cf', // fridge shade
  S: '#f6a15a', // screen: sunset
  s: '#c86fa0', // screen: dusk
  U: '#3b2f5c', // screen: night
  u: '#221a38', // screen: city
};

function canvas(width, height) {
  const px = Array.from({ length: height }, () => Array(width).fill(null));
  const api = {
    width,
    height,
    px,
    set(x, y, c) {
      if (x >= 0 && y >= 0 && x < width && y < height) px[y][x] = COLORS[c] ?? c;
    },
    rect(x, y, w, h, c) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) api.set(x + i, y + j, c);
    },
    /** Rectangle with a 1-pixel outline. */
    box(x, y, w, h, fill, line = 'O') {
      api.rect(x, y, w, h, line);
      api.rect(x + 1, y + 1, w - 2, h - 2, fill);
    },
    grid(rows) {
      rows.forEach((row, y) => {
        if (row.length !== width) throw new Error(`row ${y} is ${row.length} wide, not ${width}`);
        [...row].forEach((c, x) => c !== '.' && api.set(x, y, c));
      });
    },
  };
  return api;
}

function writePng(file, c) {
  const png = new PNG({ width: c.width, height: c.height });
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      const i = (y * c.width + x) * 4;
      const hex = c.px[y][x];
      if (!hex) {
        png.data[i + 3] = 0;
        continue;
      }
      const n = parseInt(hex.slice(1), 16);
      png.data[i] = (n >> 16) & 255;
      png.data[i + 1] = (n >> 8) & 255;
      png.data[i + 2] = n & 255;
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

/** A single-sprite item. */
function single(id, name, category, c, footprintW, footprintH, flags) {
  writeItem(
    id,
    {
      name,
      category,
      type: 'asset',
      canPlaceOnWalls: false,
      canPlaceOnSurfaces: false,
      backgroundTiles: 0,
      ...flags,
      width: c.width,
      height: c.height,
      footprintW,
      footprintH,
    },
    { [id]: c },
  );
}

// ── Server rack: a tall dark cabinet full of blinking lights ──────────
{
  const c = canvas(16, 32);
  c.box(2, 2, 12, 29, 'K');
  c.rect(3, 3, 10, 1, 'G');
  const leds = ['LBLC', 'BLLB', 'LCBL', 'LLBC', 'BCLL', 'LBLB', 'CLBL', 'LBCL', 'BLLC'];
  let row = 0;
  for (const top of [4, 12, 20]) {
    for (let r = 0; r < 3; r++) {
      const y = top + r * 2 + 1;
      c.rect(3, y, 10, 1, 'k');
      [...leds[row++ % leds.length]].forEach((led, i) => c.set(4 + i * 2, y, led));
    }
    c.rect(3, top + 7, 10, 1, 'G');
  }
  c.rect(3, 29, 10, 1, 'k');
  c.rect(3, 31, 2, 1, 'O');
  c.rect(11, 31, 2, 1, 'O');
  single('SERVER_RACK', 'Server Rack', 'electronics', c, 1, 2, { backgroundTiles: 1 });
}

// ── Sticky-note board: three columns of notes on a whiteboard ─────────
{
  const c = canvas(48, 32);
  c.box(1, 3, 46, 25, 'W', 't');
  c.rect(2, 4, 44, 2, 'w');
  // Column headers and dividers.
  for (const [x, color] of [
    [3, 'Y'],
    [18, 'N'],
    [33, 'E'],
  ]) {
    c.rect(x, 5, 12, 1, color);
  }
  for (const x of [16, 31]) c.rect(x, 7, 1, 19, 'w');
  // Notes: a 3x3 grid per column, a few gaps, in each column's colour.
  const columns = [
    [3, 'Y', [1, 1, 1, 1, 1, 0, 1, 0, 0]],
    [18, 'N', [1, 1, 0, 1, 1, 1, 1, 0, 0]],
    [33, 'E', [1, 1, 1, 1, 1, 1, 1, 1, 1]],
  ];
  for (const [x0, color, filled] of columns) {
    filled.forEach((on, i) => {
      if (!on) return;
      const x = x0 + (i % 3) * 4;
      const y = 8 + Math.floor(i / 3) * 6;
      c.rect(x, y, 3, 4, color);
      c.rect(x, y + 3, 3, 1, i % 2 ? 'g' : 'G'); // a line of writing
    });
  }
  c.rect(4, 28, 40, 1, 'M'); // marker tray
  c.set(8, 27, 'R');
  c.set(10, 27, 'B');
  writeItem(
    'KANBAN_BOARD',
    {
      name: 'Sticky-Note Board',
      category: 'wall',
      type: 'asset',
      canPlaceOnWalls: true,
      canPlaceOnSurfaces: false,
      backgroundTiles: 0,
      width: 48,
      height: 32,
      footprintW: 3,
      footprintH: 2,
    },
    { KANBAN_BOARD: c },
  );
}

// ── TV on a low media console ─────────────────────────────────────────
{
  const c = canvas(48, 32);
  // Screen: a sunset over a city skyline.
  c.box(4, 1, 40, 18, 'S', 'O');
  const bands = ['S', 'S', 'S', 'N', 's', 's', 's', 'U', 'U', 'U', 'U', 'U'];
  bands.forEach((band, i) => c.rect(5, 2 + i, 38, 1, band));
  c.rect(5, 14, 38, 4, 'u');
  for (const [x, h] of [
    [6, 3],
    [9, 5],
    [13, 2],
    [16, 6],
    [21, 4],
    [25, 7],
    [30, 3],
    [33, 5],
    [38, 4],
  ]) {
    c.rect(x, 14 - h, 3, h, 'u');
    c.set(x + 1, 15 - h, 'Y');
  }
  c.rect(22, 19, 4, 2, 'K');
  // Console.
  c.box(2, 20, 44, 10, 't');
  c.rect(3, 21, 42, 2, 'T');
  for (const x of [16, 31]) c.rect(x, 23, 1, 6, 'O');
  for (const x of [9, 23, 38]) c.rect(x, 25, 2, 1, 'M');
  c.rect(4, 30, 2, 2, 'O');
  c.rect(42, 30, 2, 2, 'O');
  single('TV_CONSOLE', 'TV & Console', 'electronics', c, 3, 2, { backgroundTiles: 1 });
}

// ── Kitchen counter: upper cabinets, tiled splashback, sink and stove ──
{
  const c = canvas(32, 32);
  c.box(0, 0, 32, 7, 'T', 't');
  c.rect(15, 1, 1, 5, 't');
  c.set(13, 4, 'M');
  c.set(17, 4, 'M');
  c.rect(0, 7, 32, 9, 'w');
  for (let y = 7; y < 16; y += 3) c.rect(0, y, 32, 1, 'g');
  for (let x = 3; x < 32; x += 4) c.rect(x, 7, 1, 9, 'g');
  // Worktop with a sink (left) and two burners (right).
  c.box(0, 16, 32, 4, 'g');
  c.rect(3, 17, 10, 2, 'G');
  c.rect(7, 15, 2, 2, 'M'); // tap
  for (const x of [19, 25]) {
    c.rect(x, 17, 4, 2, 'k');
    c.rect(x + 1, 17, 2, 1, 'R');
  }
  // Cupboards below.
  c.box(0, 20, 32, 11, 'F');
  for (const x of [10, 21]) c.rect(x, 21, 1, 9, 'f');
  for (const x of [8, 12, 19, 23]) c.rect(x, 24, 1, 3, 'M');
  c.rect(1, 31, 30, 1, 'O');
  single('KITCHEN_COUNTER', 'Kitchen Counter', 'storage', c, 2, 2, { backgroundTiles: 1 });
}

// ── Fridge ────────────────────────────────────────────────────────────
{
  const c = canvas(16, 32);
  c.box(2, 1, 12, 30, 'F');
  c.rect(3, 2, 10, 1, 'W');
  c.rect(3, 11, 10, 1, 'f');
  c.rect(11, 4, 1, 5, 'M');
  c.rect(11, 14, 1, 8, 'M');
  c.rect(4, 5, 3, 1, 'k');
  c.set(5, 5, 'L');
  c.rect(3, 29, 10, 1, 'f');
  single('FRIDGE', 'Fridge', 'storage', c, 1, 2, { backgroundTiles: 1 });
}

// ── Desk lamp (sits on desks) ─────────────────────────────────────────
{
  const c = canvas(16, 16);
  c.grid([
    '................',
    '................',
    '.....OOOOO......',
    '....OKKKKKO.....',
    '...OKKKKKKKO....',
    '...OYYYYYYYO....',
    '....YYYYYY..O...',
    '...........OKO..',
    '..........OKO...',
    '.........OKO....',
    '........OKO.....',
    '.......OKO......',
    '......OKO.......',
    '.....OOKOO......',
    '....OKKKKKO.....',
    '....OOOOOOO.....',
  ]);
  single('DESK_LAMP', 'Desk Lamp', 'decor', c, 1, 1, { canPlaceOnSurfaces: true });
}

// ── Office chair (swivel, on wheels; recolour it in the editor) ───────
{
  const front = canvas(16, 16);
  front.grid([
    '................',
    '....OOOOOOOO....',
    '...OAAAAAAAAO...',
    '...OAaaaaaaAO...',
    '...OAaaaaaaAO...',
    '...OAaaaaaaAO...',
    '...OAAAAAAAAO...',
    '..OOOOOOOOOOOO..',
    '..OAAAAAAAAAAO..',
    '..OAaaaaaaaaAO..',
    '..OAAAAAAAAAAO..',
    '...OOOOOOOOOO...',
    '.......KK.......',
    '....KKKKKKKK....',
    '...KO..KK..OK...',
    '...O...OO...O...',
  ]);
  const back = canvas(16, 16);
  back.grid([
    '................',
    '....OOOOOOOO....',
    '...OAAAAAAAAO...',
    '...OAAAAAAAAO...',
    '...OAAAAAAAAO...',
    '...OAAAAAAAAO...',
    '...OAAAAAAAAO...',
    '...OAAAAAAAAO...',
    '...OOOOOOOOOO...',
    '..OAAAAAAAAAAO..',
    '..OOOOOOOOOOOO..',
    '.......KK.......',
    '.......KK.......',
    '....KKKKKKKK....',
    '...KO..KK..OK...',
    '...O...OO...O...',
  ]);
  const side = canvas(16, 16);
  side.grid([
    '................',
    '...OOO..........',
    '...OAAO.........',
    '...OAaO.........',
    '...OAaO.........',
    '...OAaO.........',
    '...OAAO.........',
    '...OAAOOOOOOO...',
    '...OAAAAAAAAAO..',
    '...OAaaaaaaaAO..',
    '...OOOOOOOOOOO..',
    '.......KK.......',
    '.......KK.......',
    '....KKKKKKKK....',
    '...O...KK...O...',
    '...O...OO...O...',
  ]);
  const member = (name, c, orientation, extra = {}) => ({
    type: 'asset',
    id: name,
    file: `${name}.png`,
    width: c.width,
    height: c.height,
    footprintW: 1,
    footprintH: 1,
    orientation,
    ...extra,
  });
  writeItem(
    'OFFICE_CHAIR',
    {
      name: 'Office Chair',
      category: 'chairs',
      type: 'group',
      groupType: 'rotation',
      rotationScheme: '3-way-mirror',
      canPlaceOnWalls: false,
      canPlaceOnSurfaces: false,
      backgroundTiles: 0,
      members: [
        member('OFFICE_CHAIR_FRONT', front, 'front'),
        member('OFFICE_CHAIR_BACK', back, 'back'),
        member('OFFICE_CHAIR_SIDE', side, 'side', { mirrorSide: true }),
      ],
    },
    { OFFICE_CHAIR_FRONT: front, OFFICE_CHAIR_BACK: back, OFFICE_CHAIR_SIDE: side },
  );
}

console.log('Wrote 7 furniture items to', OUT);
