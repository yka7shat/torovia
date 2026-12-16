#!/usr/bin/env node
/**
 * Torovia: builds the furniture showroom layout.
 *
 *   node scripts/torovia-showroom-layout.mjs
 *
 * Writes webview-ui/public/assets/layouts/showroom-furniture.json: a separate
 * building with one furnished room per furniture family (Nordic Studio,
 * Midnight Arcade, Wizard Guild) opening onto a shared hall. It is never loaded
 * unless the URL asks for it (?office=showroom-furniture), so the live office is
 * untouched.
 *
 * Each room holds the same ten categories from
 * scripts/torovia-showroom-furniture.mjs, placed the same way, so the styles can
 * be compared side by side: two desks with chairs and monitors, a meeting table
 * with chairs, a sofa corner, a coffee table, a shelf, a floor lamp, a plant and
 * the family's signature piece. A clear lane runs from each room's door to the
 * hall, and the sofa corner leaves a walking gap in front of it.
 *
 * Floor tiles: 7 = the oak plank floor used by the office; rugs are carpets.
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const COLS = 58;
const ROWS = 36;
const WALL = 0;
const VOID = 255;

// Room floors: one material per family, so each room reads at a glance.
const NORDIC_FLOOR = { tile: 7, color: { h: 30, s: 58, b: 72, c: -6 } };
const ARCADE_FLOOR = { tile: 7, color: { h: 230, s: 30, b: -42, c: -8 } };
const WIZARD_FLOOR = { tile: 7, color: { h: 22, s: 38, b: -38, c: -8 } };
const HALL_FLOOR = { tile: 7, color: { h: 26, s: 26, b: 0, c: -10 } };
const WALL_COLOR = { h: 20, s: 45, b: -100, c: -40 };

const flat = (h, s, b) => ({ h, s, b, c: 0, colorize: true });
const rugOf = (main, accent) => ({ variant: 0, color: main, accentColor: accent });
const NORDIC_RUG = rugOf(flat(38, 16, 24), flat(110, 20, 2));
const ARCADE_RUG = rugOf(flat(232, 28, -40), flat(190, 60, 6));
const WIZARD_RUG = rugOf(flat(18, 44, -22), flat(42, 50, -6));

const tiles = new Array(COLS * ROWS).fill(VOID);
const tileColors = new Array(COLS * ROWS).fill(null);
const carpetTiles = new Array(COLS * ROWS).fill(null);
const areaTiles = new Array(COLS * ROWS).fill(null);
const areas = [];
const furniture = [];

const set = (col, row, tile, color) => {
  tiles[row * COLS + col] = tile;
  tileColors[row * COLS + col] = color;
};
const floor = (c0, r0, c1, r1, kind) => {
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) set(c, r, kind.tile, kind.color);
};
const wallRect = (c0, r0, c1, r1) => {
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) set(c, r, WALL, WALL_COLOR);
};
const rug = (c0, r0, c1, r1, kind) => {
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) carpetTiles[r * COLS + c] = kind;
};
const room = (label, color, c0, r0, c1, r1, kind) => {
  floor(c0, r0, c1, r1, kind);
  areas.push({ label, color });
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) areaTiles[r * COLS + c] = label;
};

let uid = 0;
const put = (type, col, row, color) =>
  furniture.push({
    uid: `s-${String(++uid).padStart(3, '0')}`,
    type,
    col,
    row,
    ...(color ? { color } : {}),
  });

// ── Shell ─────────────────────────────────────────────────────────────
wallRect(0, 0, COLS - 1, ROWS - 1);

const ROOM_TOP = 2;
const ROOM_BOTTOM = 25;
const ROOM_W = 18;
const roomStarts = [1, 20, 39];

// The hall runs under all three rooms, with a door from each room.
room('Showroom Hall', '#7a7f8a', 1, 27, COLS - 2, 33, HALL_FLOOR);
for (const c0 of roomStarts) {
  floor(c0, ROOM_TOP, c0 + ROOM_W - 1, ROOM_BOTTOM, HALL_FLOOR);
  // Two-tile doorway in the wall between the room and the hall.
  floor(c0 + 8, 26, c0 + 9, 26, HALL_FLOOR);
}

// ── Rooms ─────────────────────────────────────────────────────────────
const FAMILIES = [
  {
    prefix: 'NORDIC',
    label: 'Nordic Studio',
    color: '#8aa08a',
    floor: NORDIC_FLOOR,
    rug: NORDIC_RUG,
  },
  {
    prefix: 'ARCADE',
    label: 'Midnight Arcade',
    color: '#6a5ac0',
    floor: ARCADE_FLOOR,
    rug: ARCADE_RUG,
  },
  {
    prefix: 'WIZARD',
    label: 'Wizard Guild',
    color: '#a07840',
    floor: WIZARD_FLOOR,
    rug: WIZARD_RUG,
  },
];

FAMILIES.forEach((family, index) => {
  const c0 = roomStarts[index];
  const { prefix, label, color, floor: floorKind, rug: rugKind } = family;
  room(label, color, c0, ROOM_TOP, c0 + ROOM_W - 1, ROOM_BOTTOM, floorKind);

  // A rug ties the workstations together, and another sits under the meeting
  // table, so each room reads as a designed set rather than loose furniture.
  rug(c0 + 1, 3, c0 + 9, 6, rugKind);
  rug(c0 + 9, 7, c0 + 14, 11, rugKind);

  // Two workstations at the top, each with a monitor on the desk and a chair
  // facing it from below.
  for (const offset of [2, 7]) {
    put(`${prefix}_DESK_FRONT`, c0 + offset, 4);
    put(`${prefix}_MONITOR_FRONT`, c0 + offset + 1, 4);
    put(`${prefix}_CHAIR_BACK`, c0 + offset + 1, 6);
  }

  // A meeting table with a chair on each side.
  put(`${prefix}_TABLE`, c0 + 11, 8);
  for (const x of [c0 + 11, c0 + 12]) {
    put(`${prefix}_CHAIR_FRONT`, x, 7);
    put(`${prefix}_CHAIR_BACK`, x, 11);
  }
  put(`${prefix}_CHAIR_SIDE`, c0 + 10, 9);
  put(`${prefix}_CHAIR_SIDE:left`, c0 + 13, 9);

  // Sofa corner on a rug: two seat pieces facing a coffee table, with the
  // matching back pieces and side arms. The rug is larger than the furniture,
  // so there is a walking gap all around it.
  rug(c0 + 1, 16, c0 + 8, 21, rugKind);
  put(`${prefix}_SOFA_FRONT`, c0 + 3, 17);
  put(`${prefix}_SOFA_FRONT`, c0 + 5, 17);
  put(`${prefix}_SOFA_SIDE`, c0 + 2, 18);
  put(`${prefix}_SOFA_SIDE:left`, c0 + 7, 18);
  put(`${prefix}_COFFEE`, c0 + 4, 18);
  put(`${prefix}_SOFA_BACK`, c0 + 3, 20);
  put(`${prefix}_SOFA_BACK`, c0 + 5, 20);

  // A runner in the hall in front of this room's door.
  rug(c0 + 5, 28, c0 + 12, 31, rugKind);

  // Storage against the bottom wall, the signature piece along the right wall,
  // and a lamp and plant filling the corners.
  put(`${prefix}_SHELF`, c0 + 14, 25);
  put(`${prefix}_LAMP`, c0 + 16, 11);

  // The signature piece is the room's centrepiece: a display rug, the piece
  // itself, and two chairs facing it like a small gallery.
  rug(c0 + 6, 12, c0 + 11, 16, rugKind);
  put(`${prefix}_SIGNATURE`, c0 + 8, 13);
  put(`${prefix}_CHAIR_BACK`, c0 + 7, 15);
  put(`${prefix}_CHAIR_BACK`, c0 + 9, 15);
  put(`${prefix}_PLANT`, c0 + 1, 8);
  put(`${prefix}_PLANT`, c0 + 16, 20);

  // Wall art above the workstations, in the family's own materials.
  if (prefix === 'NORDIC') {
    put('SMALL_PAINTING', c0 + 3, 1);
    put('SMALL_PAINTING_2', c0 + 8, 1);
    put('HANGING_PLANT', c0 + 16, 1);
  } else if (prefix === 'ARCADE') {
    put('NEON_SIGN', c0 + 4, 1);
    put('NEON_SIGN', c0 + 8, 1);
    put('CLOCK', c0 + 14, 1);
  } else {
    put('LARGE_PAINTING', c0 + 4, 1);
    put('SMALL_PAINTING', c0 + 8, 1);
    put('CLOCK', c0 + 14, 1);
  }
});

// ── Hall dressing: plants at the ends, a bench and lamps along the middle ──
put('PLANT', 2, 28);
put('PLANT', COLS - 3, 28);
put('LARGE_PLANT', 2, 31);
put('LARGE_PLANT', COLS - 3, 31);
put('CUSHIONED_BENCH', 28, 30);
put('CUSHIONED_BENCH', 29, 30);
put('FLOOR_LAMP', 26, 31);
put('FLOOR_LAMP', 31, 31);
put('PLANT_2', 19, 27);
put('PLANT_2', 38, 27);
put('CLOCK', 24, 26);
put('LARGE_PAINTING', 34, 26);
for (const col of [12, 45]) {
  put('POT', col, 32);
  put('POT', col + 1, 32);
}

const layout = {
  version: 1,
  cols: COLS,
  rows: ROWS,
  layoutRevision: 1,
  tiles,
  tileColors,
  furniture,
  carpetTiles,
  areas,
  areaTiles,
};
const out = join(
  dirname(fileURLToPath(import.meta.url)),
  '../webview-ui/public/assets/layouts/showroom-furniture.json',
);
writeFileSync(out, `${JSON.stringify(layout)}\n`);
console.log(`Wrote ${out}: ${COLS}x${ROWS}, ${furniture.length} items, ${areas.length} areas`);
