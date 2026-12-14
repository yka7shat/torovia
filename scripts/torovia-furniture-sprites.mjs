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
  D: '#141a2a', // big screen: dark panel
  V: '#58e08a', // chart green
  v: '#2f8a56', // chart green, dim
  H: '#ff5a8a', // neon pink
  h: '#7ff0ff', // neon cyan
  X: '#3a6ad6', // blue (bean bag, game)
  Z: '#2e6b44', // table-tennis green
  z: '#1f4a30', // table-tennis green, dark
  Q: '#c98a2e', // brass (gong)
  q: '#8a5a1e', // brass, dark
  I: '#6a5a8a', // acoustic foam
  i: '#4e4268', // acoustic foam, dark
  J: '#0b0b0d', // black screen
  j: '#1c1c20', // black screen, edge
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

// ── Revenue wall: a big screen on a stand, a green line chart going up ─
{
  const c = canvas(64, 32);
  c.box(1, 1, 62, 22, 'J', 'j');
  c.rect(3, 3, 14, 2, 'W'); // "$" figure
  c.rect(3, 6, 8, 1, 'g');
  for (let i = 0; i < 6; i++) c.rect(44 + i * 3, 18 - i * 2, 2, 3 + i * 2, i % 2 ? 'v' : 'V'); // bars
  // The line: rising left to right with a few dips.
  const line = [19, 18, 18, 17, 15, 16, 14, 13, 13, 11, 12, 10, 9, 8, 9, 7, 6, 5, 5, 4];
  line.forEach((y, i) => {
    c.rect(4 + i * 2, y, 2, 1, 'V');
    c.rect(4 + i * 2, y + 1, 2, 21 - y - 1, 'v');
  });
  c.rect(4, 21, 38, 1, 'G');
  c.rect(29, 23, 6, 5, 'K'); // stand
  c.rect(22, 28, 20, 2, 'K');
  c.rect(22, 30, 20, 1, 'O');
  single('REVENUE_SCREEN', 'Revenue Wall', 'electronics', c, 4, 2, { backgroundTiles: 1 });
}

// ── Cinema screen: a wide screen showing a game scene (sky, hills, hero) ──
{
  const c = canvas(96, 32);
  c.box(0, 0, 96, 26, 'K', 'O');
  const sky = ['U', 'U', 's', 's', 'S', 'S', 'N', 'Y'];
  sky.forEach((band, i) => c.rect(2, 2 + i * 2, 92, 2, band));
  for (let x = 2; x < 94; x++) {
    const hill = 18 + Math.round(2.5 * Math.sin(x / 9));
    c.rect(x, hill, 1, 24 - hill, x % 7 === 0 ? 'v' : 'Z');
  }
  c.rect(46, 15, 3, 4, 'R'); // the hero
  c.rect(46, 14, 3, 1, 'W');
  c.rect(70, 5, 4, 4, 'Y'); // sun
  c.rect(4, 27, 2, 4, 'K'); // legs
  c.rect(90, 27, 2, 4, 'K');
  c.rect(2, 31, 92, 1, 'O');
  single('CINEMA_SCREEN', 'Cinema Screen', 'electronics', c, 6, 2, { backgroundTiles: 1 });
}

// ── Treadmill (belt toward the front, console at the back) ─────────────
{
  const c = canvas(16, 32);
  c.rect(2, 2, 2, 12, 'G'); // handles
  c.rect(12, 2, 2, 12, 'G');
  c.box(3, 2, 10, 6, 'K');
  c.rect(5, 4, 6, 2, 'C'); // console screen
  c.box(2, 14, 12, 16, 'k');
  c.rect(4, 15, 8, 14, 'G'); // belt
  for (let y = 16; y < 29; y += 3) c.rect(4, y, 8, 1, 'K');
  c.rect(2, 30, 12, 1, 'O');
  single('TREADMILL', 'Treadmill', 'misc', c, 1, 2, { backgroundTiles: 0 });
}

// ── Dumbbell rack: two shelves of dumbbells ────────────────────────────
{
  const c = canvas(32, 16);
  c.rect(2, 4, 2, 12, 'K');
  c.rect(28, 4, 2, 12, 'K');
  c.rect(2, 7, 28, 1, 'G');
  c.rect(2, 12, 28, 1, 'G');
  const bells = ['R', 'X', 'E', 'Y', 'K'];
  bells.forEach((color, i) => {
    const x = 5 + i * 5;
    for (const y of [4, 9]) {
      c.rect(x, y, 1, 3, color);
      c.rect(x + 1, y + 1, 2, 1, 'M');
      c.rect(x + 3, y, 1, 3, color);
    }
  });
  single('DUMBBELL_RACK', 'Dumbbell Rack', 'misc', c, 2, 1, { backgroundTiles: 0 });
}

// ── Bench press: a padded bench with a barbell on its uprights ─────────
{
  const c = canvas(16, 32);
  c.rect(1, 3, 14, 1, 'M'); // bar
  for (const x of [0, 14]) c.rect(x, 1, 2, 5, 'k'); // plates
  c.rect(3, 4, 1, 8, 'K'); // uprights
  c.rect(12, 4, 1, 8, 'K');
  c.box(5, 8, 6, 20, 'R');
  c.rect(6, 9, 4, 18, 'P');
  c.rect(6, 28, 1, 3, 'K');
  c.rect(9, 28, 1, 3, 'K');
  single('WEIGHT_BENCH', 'Weight Bench', 'misc', c, 1, 2, { backgroundTiles: 0 });
}

// ── Punching bag on a stand ────────────────────────────────────────────
{
  const c = canvas(16, 32);
  c.rect(7, 0, 2, 4, 'M');
  c.box(4, 4, 8, 20, 'R');
  c.rect(5, 5, 2, 18, 'P');
  c.rect(4, 8, 8, 1, 'K');
  c.rect(4, 20, 8, 1, 'K');
  c.rect(3, 28, 10, 3, 'K');
  c.rect(7, 24, 2, 4, 'M');
  single('PUNCHING_BAG', 'Punching Bag', 'misc', c, 1, 2, { backgroundTiles: 1 });
}

// ── Arcade cabinet ─────────────────────────────────────────────────────
{
  const c = canvas(16, 32);
  c.box(1, 0, 14, 31, 'X');
  c.rect(2, 1, 12, 3, 'H'); // marquee
  c.rect(3, 5, 10, 9, 'D'); // screen
  c.rect(4, 6, 8, 2, 'h');
  c.rect(5, 10, 2, 2, 'Y');
  c.rect(9, 9, 2, 3, 'R');
  c.rect(2, 15, 12, 4, 'K'); // controls
  c.set(5, 16, 'R');
  c.set(9, 16, 'Y');
  c.set(11, 17, 'E');
  c.rect(4, 22, 8, 1, 'h');
  c.rect(1, 31, 14, 1, 'O');
  single('ARCADE_CABINET', 'Arcade Cabinet', 'electronics', c, 1, 2, { backgroundTiles: 1 });
}

// ── Table-tennis table ─────────────────────────────────────────────────
{
  const c = canvas(48, 32);
  c.box(1, 4, 46, 22, 'Z', 'O');
  c.rect(23, 4, 2, 22, 'W'); // net line
  c.rect(2, 14, 44, 1, 'W'); // centre line
  c.rect(2, 5, 44, 1, 'W');
  c.rect(2, 24, 44, 1, 'W');
  c.rect(23, 2, 2, 26, 'g'); // net
  for (const x of [4, 42]) c.rect(x, 26, 2, 5, 'K');
  c.set(12, 10, 'N'); // ball
  single('PING_PONG_TABLE', 'Table Tennis Table', 'misc', c, 3, 2, { backgroundTiles: 0 });
}

// ── Camera on a tripod ─────────────────────────────────────────────────
{
  const c = canvas(16, 32);
  c.box(3, 3, 9, 7, 'K');
  c.rect(11, 4, 4, 5, 'k'); // lens
  c.set(13, 6, 'B');
  c.set(4, 4, 'R'); // recording light
  c.rect(7, 10, 2, 8, 'G');
  c.rect(3, 18, 2, 12, 'G');
  c.rect(11, 18, 2, 12, 'G');
  c.rect(7, 18, 2, 13, 'M');
  single('CAMERA_RIG', 'Camera on Tripod', 'electronics', c, 1, 2, { backgroundTiles: 1 });
}

// ── Ring light on a stand ──────────────────────────────────────────────
{
  const c = canvas(16, 32);
  c.box(2, 1, 12, 12, 'W', 'O');
  c.rect(5, 4, 6, 6, 'K');
  c.rect(6, 5, 4, 4, 'D'); // phone in the middle
  c.rect(7, 13, 2, 15, 'G');
  c.rect(3, 28, 10, 2, 'K');
  c.rect(3, 30, 10, 1, 'O');
  single('RING_LIGHT', 'Ring Light', 'electronics', c, 1, 2, { backgroundTiles: 1 });
}

// ── Podcast mic on a boom arm (sits on desks and tables) ───────────────
{
  const c = canvas(16, 16);
  c.grid([
    '................',
    '..OOO...........',
    '.OKKKO..........',
    '.OKgKO..........',
    '.OKKKO..........',
    '..OKO...........',
    '...OGO..........',
    '....OGO.........',
    '.....OGO........',
    '......OGO.......',
    '.......OGO......',
    '........OGO.....',
    '.........OGO....',
    '..........OGO...',
    '.........OKKKO..',
    '.........OOOOO..',
  ]);
  single('PODCAST_MIC', 'Podcast Mic', 'electronics', c, 1, 1, { canPlaceOnSurfaces: true });
}

// ── Bed (pillow at the back, blanket you can recolour) ─────────────────
{
  const c = canvas(16, 32);
  c.box(1, 0, 14, 6, 't'); // headboard
  c.rect(2, 1, 12, 4, 'T');
  c.box(1, 6, 14, 24, 'W');
  c.box(3, 7, 10, 5, 'w'); // pillow
  c.box(1, 13, 14, 17, 'X'); // blanket
  c.rect(2, 14, 12, 2, 'B');
  c.rect(1, 30, 2, 2, 't');
  c.rect(13, 30, 2, 2, 't');
  single('BED', 'Bed', 'misc', c, 1, 2, { backgroundTiles: 0 });
}

// ── Floor lamp: a tall lamp with a warm shade ──────────────────────────
{
  const c = canvas(16, 32);
  c.box(3, 2, 10, 8, 'Y', 'O');
  c.rect(4, 3, 8, 2, 'W');
  c.rect(7, 10, 2, 18, 'K');
  c.rect(4, 28, 8, 2, 'K');
  c.rect(4, 30, 8, 1, 'O');
  single('FLOOR_LAMP', 'Floor Lamp', 'decor', c, 1, 2, { backgroundTiles: 1 });
}

// ── Neon sign for the wall: a glowing pink and cyan squiggle ───────────
{
  const c = canvas(32, 16);
  c.rect(1, 2, 30, 12, 'k');
  for (let x = 3; x < 29; x++) {
    const y = 7 + Math.round(2.5 * Math.sin(x / 2.2));
    c.set(x, y, x < 16 ? 'H' : 'h');
  }
  c.rect(4, 4, 6, 1, 'H');
  c.rect(22, 11, 6, 1, 'h');
  writeItem(
    'NEON_SIGN',
    {
      name: 'Neon Sign',
      category: 'wall',
      type: 'asset',
      canPlaceOnWalls: true,
      canPlaceOnSurfaces: false,
      backgroundTiles: 0,
      width: 32,
      height: 16,
      footprintW: 2,
      footprintH: 1,
    },
    { NEON_SIGN: c },
  );
}

// ── Acoustic foam panel for the wall (studios) ─────────────────────────
{
  const c = canvas(32, 32);
  c.box(1, 3, 30, 26, 'i', 'O');
  for (let y = 4; y < 28; y += 4) {
    for (let x = 2; x < 30; x += 4) {
      const flip = ((x + y) / 4) % 2;
      c.rect(x, y, 3, 3, flip ? 'I' : 'i');
      c.set(x, y, 'g');
    }
  }
  writeItem(
    'ACOUSTIC_PANEL',
    {
      name: 'Acoustic Panel',
      category: 'wall',
      type: 'asset',
      canPlaceOnWalls: true,
      canPlaceOnSurfaces: false,
      backgroundTiles: 0,
      width: 32,
      height: 32,
      footprintW: 2,
      footprintH: 2,
    },
    { ACOUSTIC_PANEL: c },
  );
}

// ── Bean bag (recolour it in the editor) ───────────────────────────────
{
  const c = canvas(16, 16);
  c.grid([
    '................',
    '................',
    '................',
    '.....OOOOO......',
    '...OOXXXXXOO....',
    '..OXXBBBXXXXO...',
    '..OXBBXXXXXXO...',
    '.OXXXXXXXXXXXO..',
    '.OXXXXXXXXXXXO..',
    '.OXXXXXXXXXXXXO.',
    '.OXXXXXXXXXXXXO.',
    '.OXXXXXXXXXXXXO.',
    '..OXXXXXXXXXXO..',
    '...OOOOOOOOOO...',
    '................',
    '................',
  ]);
  single('BEAN_BAG', 'Bean Bag', 'chairs', c, 1, 1, { backgroundTiles: 0 });
}

// ── Launch gong: ring it when something ships ──────────────────────────
{
  const c = canvas(16, 32);
  c.rect(1, 2, 2, 28, 't');
  c.rect(13, 2, 2, 28, 't');
  c.rect(1, 2, 14, 2, 't');
  c.box(3, 7, 10, 10, 'Q', 'q');
  c.rect(6, 10, 4, 4, 'Y');
  c.rect(7, 4, 1, 3, 'K');
  c.rect(0, 30, 16, 2, 'O');
  single('GONG', 'Launch Gong', 'decor', c, 1, 2, { backgroundTiles: 1 });
}

// ── Filing cabinet: four drawers with handles and label slots ──────────
{
  const c = canvas(16, 32);
  c.box(1, 4, 14, 27, 'G', 'O');
  for (let i = 0; i < 4; i++) {
    const y = 6 + i * 6;
    c.rect(2, y + 4, 12, 1, 'K');
    c.rect(6, y + 1, 4, 1, 'g'); // handle
    c.rect(5, y - 1, 6, 1, 'W'); // label
  }
  c.rect(2, 5, 12, 1, 'g');
  single('FILING_CABINET', 'Filing Cabinet', 'storage', c, 1, 2, { backgroundTiles: 1 });
}

// ── Foosball table: green pitch, rods and little players ───────────────
{
  const c = canvas(32, 32);
  c.box(1, 6, 30, 20, 't', 'O');
  c.rect(3, 8, 26, 16, 'Z');
  c.rect(15, 8, 1, 16, 'W');
  c.rect(3, 14, 1, 4, 'W');
  c.rect(28, 14, 1, 4, 'W');
  for (const [x, color] of [
    [7, 'R'],
    [12, 'X'],
    [19, 'R'],
    [24, 'X'],
  ]) {
    c.rect(x, 4, 1, 24, 'M'); // rod
    for (const y of [11, 15, 19]) c.rect(x - 1, y, 3, 2, color);
  }
  for (const x of [3, 27]) c.rect(x, 26, 2, 5, 'K');
  single('FOOSBALL_TABLE', 'Foosball Table', 'misc', c, 2, 2, { backgroundTiles: 0 });
}

// ── Reception desk: a long oak counter with a lighter top ─────────────
{
  const c = canvas(64, 32);
  c.box(1, 6, 62, 24, 'T', 'O');
  c.rect(2, 7, 60, 4, 'w'); // stone top
  for (let x = 4; x < 60; x += 4) c.rect(x, 13, 1, 15, 't'); // slats
  c.rect(1, 29, 62, 2, 'k');
  single('RECEPTION_DESK', 'Reception Desk', 'desks', c, 4, 2, { backgroundTiles: 0 });
}

// ── Logo wall: a dark oak slab with the brass Torovia mark ─────────────
{
  const c = canvas(96, 32);
  c.box(0, 0, 96, 30, 't', 'O');
  c.rect(2, 2, 92, 26, 'k');
  // A simple "T" mark and a line of brass letters.
  c.rect(14, 8, 12, 3, 'Q');
  c.rect(18, 11, 4, 12, 'Q');
  for (let i = 0; i < 7; i++) c.rect(34 + i * 7, 13, 5, 6, i % 2 ? 'q' : 'Q');
  c.rect(0, 30, 96, 2, 'O');
  single('LOGO_WALL', 'Logo Wall', 'decor', c, 6, 1, { backgroundTiles: 0 });
}

console.log('Wrote 28 furniture items to', OUT);
