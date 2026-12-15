#!/usr/bin/env node
/**
 * Torovia: generates the bundled office layout, so the office can be reshaped by
 * editing this file instead of hand-placing 150+ items.
 *
 *   node scripts/torovia-office-layout.mjs
 *
 * The classic (pre-campus) office, kept for reference. Writes
 * webview-ui/public/assets/layouts/classic-office.json, which the app does not
 * load on its own. Earlier note: the app loads the
 * highest-numbered default-layout-N.json; bumping layoutRevision makes installs
 * that still use an older default office switch to this one.
 *
 * Map (44 x 30 squares; outer walls on rows 2 and 28, columns 0 and 43):
 *   rows 3-16   Studio (desks, server racks, TV lounge, kitchen) | Growth room (desks, library)
 *   row 17      wall between rooms, with doorways
 *   rows 18-27  Meeting room | Lounge | Reception
 * Only furniture that exists in webview-ui/public/assets/furniture is used, so
 * the 2D office draws it too. The new pieces (server rack, sticky-note board, TV,
 * kitchen counter, fridge, desk lamp, office chair) come from
 * scripts/torovia-furniture-sprites.mjs.
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const COLS = 44;
const ROWS = 30;
const WALL = 0;
const VOID = 255;

// Floor patterns (tile values) and their colour settings.
const OAK = { tile: 7, color: { h: 30, s: 50, b: -2, c: -20 } }; // honey planks
const WALNUT = { tile: 7, color: { h: 24, s: 44, b: -20, c: -20 } }; // darker planks
const CHECKER = { tile: 9, color: { h: 355, s: 16, b: 38, c: -62 } }; // pink and cream tiles
const WALL_COLOR = { h: 214, s: 30, b: -100, c: -55 };

// Rug colours (carpets): main colour, and the border and fleck colour.
const flat = (h, s, b) => ({ h, s, b, c: 0, colorize: true });
const NAVY_RUG = { variant: 0, color: flat(226, 48, -42), accentColor: flat(205, 55, 18) };
const RED_RUG = { variant: 0, color: flat(355, 58, -24), accentColor: flat(30, 45, 30) };
const PURPLE_RUG = { variant: 0, color: flat(268, 40, -38), accentColor: flat(275, 45, 4) };
const GREEN_RUG = { variant: 0, color: flat(140, 30, -40), accentColor: flat(90, 45, 10) };
const GREY_RUG = { variant: 0, color: flat(215, 14, -30), accentColor: flat(210, 10, 20) };

// Furniture colour settings (hue shifts of the purple office chair; white desks).
const adjust = (h, s, b) => ({ h, s, b, c: 0 });
const CHAIR = {
  purple: adjust(0, 0, 0),
  red: adjust(94, 0, 0),
  orange: adjust(124, 5, 4),
  pink: adjust(54, 0, 10),
  green: adjust(-146, -10, -4),
  teal: adjust(-86, 0, 0),
  blue: adjust(-50, 0, 0),
};
const WHITE_DESK = adjust(0, -100, 75);

const tiles = new Array(COLS * ROWS).fill(VOID);
const tileColors = new Array(COLS * ROWS).fill(null);
const carpetTiles = new Array(COLS * ROWS).fill(null);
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
let uid = 0;
const put = (type, col, row, color) =>
  furniture.push({
    uid: `t-${String(++uid).padStart(3, '0')}`,
    type,
    col,
    row,
    ...(color ? { color } : {}),
  });

/**
 * A long white desk (DESK_FRONT pieces side by side) with a row of office chairs
 * in front of it, facing the desk. Each seat gets a monitor in front of it; some
 * get a second monitor, a desk lamp or a mug. Seats sit at offsets 1, 4, 7...
 * from the desk's left end; extras use the other offsets.
 */
const deskRow = (col, row, pieces, chairColors, extras) => {
  for (let i = 0; i < pieces; i++) put('DESK_FRONT', col + i * 3, row, WHITE_DESK);
  chairColors.forEach((color, i) => {
    const seat = col + 1 + i * 3;
    put('PC_FRONT_OFF', seat, row); // stands on the desk's front half, facing the chair
    put('OFFICE_CHAIR_BACK', seat, row + 2, CHAIR[color]);
  });
  for (const [type, offset] of extras) put(type, col + offset, row);
};

// ── Shell ────────────────────────────────────────────────────────
wallRect(0, 2, COLS - 1, 28);
floor(1, 3, 25, 16, OAK); // Studio
floor(18, 3, 25, 8, CHECKER); // Studio kitchen corner
floor(27, 3, 42, 16, OAK); // Growth room
floor(1, 18, 13, 27, WALNUT); // Meeting room
floor(15, 18, 28, 27, OAK); // Lounge
floor(30, 18, 42, 27, WALNUT); // Reception
// Doorways.
floor(26, 11, 26, 12, OAK); // studio ↔ growth room
floor(11, 17, 12, 17, OAK); // studio ↔ meeting room
floor(20, 17, 21, 17, OAK); // studio ↔ lounge
floor(35, 17, 36, 17, OAK); // growth room ↔ reception
floor(14, 22, 14, 23, WALNUT); // meeting room ↔ lounge
floor(29, 22, 29, 23, OAK); // lounge ↔ reception

// ── Studio ───────────────────────────────────────────────────────
// Back wall: server racks in the corner, the sticky-note board, a painting.
put('SERVER_RACK', 1, 2);
put('SERVER_RACK', 2, 2);
put('KANBAN_BOARD', 4, 1);
put('LARGE_PAINTING', 8, 1);
put('CLOCK', 11, 1);
// Two long desks, three seats each.
deskRow(
  2,
  5,
  3,
  ['purple', 'green', 'orange'],
  [
    ['DESK_LAMP', 0],
    ['PC_FRONT_OFF', 2], // a second monitor for the first seat
    ['COFFEE', 3],
    ['DESK_LAMP', 6],
    ['PC_FRONT_OFF', 8],
  ],
);
deskRow(
  2,
  10,
  3,
  ['red', 'pink', 'teal'],
  [
    ['DESK_LAMP', 0],
    ['COFFEE', 3],
    ['PC_FRONT_OFF', 5],
    ['DESK_LAMP', 8],
  ],
);
// TV corner: a TV on its console against the back wall, a sofa facing it, on a navy rug.
put('TV_CONSOLE', 13, 2);
rug(12, 5, 17, 9, NAVY_RUG);
put('COFFEE_TABLE', 14, 5);
put('COFFEE', 14, 5);
put('SOFA_BACK', 13, 8);
put('SOFA_BACK', 15, 8);
put('PLANT', 16, 2);
put('POT', 12, 4);
// Kitchen corner (checker floor): counters and fridge on the back wall, a small table.
put('KITCHEN_COUNTER', 18, 2);
put('KITCHEN_COUNTER', 20, 2);
put('FRIDGE', 22, 2);
put('PLANT_2', 25, 2);
put('SMALL_TABLE_FRONT', 21, 5);
put('OFFICE_CHAIR_SIDE', 20, 6, CHAIR.orange);
put('OFFICE_CHAIR_SIDE:left', 23, 6, CHAIR.orange);
put('COFFEE', 21, 6);
put('COFFEE', 22, 6);
put('BIN', 24, 8);
// Reading nook on a purple rug, with a lamp on the low table.
rug(18, 11, 24, 15, PURPLE_RUG);
put('COFFEE_TABLE', 20, 12);
put('DESK_LAMP', 20, 12);
put('CUSHIONED_BENCH', 19, 12);
put('CUSHIONED_BENCH', 19, 13);
put('CUSHIONED_BENCH', 22, 12);
put('CUSHIONED_BENCH', 22, 13);
put('LARGE_PLANT', 24, 13);
// Open floor at the front on a red rug, plants in the corners.
rug(2, 14, 9, 16, RED_RUG);
put('PLANT_2', 1, 14);
put('LARGE_PLANT', 14, 12);
put('BIN', 12, 13);
put('POT', 10, 15);

// ── Growth room ──────────────────────────────────────────────────
put('DOUBLE_BOOKSHELF', 27, 1);
put('DOUBLE_BOOKSHELF', 29, 1);
put('WHITEBOARD', 32, 1);
put('SMALL_PAINTING_2', 35, 1);
put('HANGING_PLANT', 37, 1);
put('DOUBLE_BOOKSHELF', 39, 1);
put('SERVER_RACK', 41, 2);
put('SERVER_RACK', 42, 2);
deskRow(
  28,
  5,
  3,
  ['blue', 'orange', 'purple'],
  [
    ['DESK_LAMP', 0],
    ['PC_FRONT_OFF', 2],
    ['COFFEE', 6],
    ['DESK_LAMP', 8],
  ],
);
deskRow(
  28,
  10,
  3,
  ['green', 'red', 'pink'],
  [
    ['PC_FRONT_OFF', 2],
    ['DESK_LAMP', 5],
    ['COFFEE', 6],
    ['PC_FRONT_OFF', 8],
  ],
);
rug(38, 6, 42, 11, GREEN_RUG);
put('SOFA_SIDE:left', 41, 7);
put('SOFA_SIDE:left', 41, 9);
put('COFFEE_TABLE', 39, 8);
put('COFFEE', 39, 8);
put('LARGE_PLANT', 41, 13);
put('PLANT', 27, 14);
put('BIN', 37, 13);

// ── Meeting room ─────────────────────────────────────────────────
put('DOUBLE_BOOKSHELF', 1, 16); // against the wall between rooms
rug(3, 19, 10, 26, GREY_RUG);
put('TABLE_FRONT', 5, 19, WHITE_DESK);
put('TABLE_FRONT', 5, 23, WHITE_DESK);
const meetingColors = ['purple', 'red', 'orange', 'green', 'pink', 'teal', 'blue', 'orange'];
[20, 22, 24, 26].forEach((r, i) => {
  put('OFFICE_CHAIR_SIDE', 4, r, CHAIR[meetingColors[i]]);
  put('OFFICE_CHAIR_SIDE:left', 8, r, CHAIR[meetingColors[i + 4]]);
});
put('COFFEE', 6, 21);
put('COFFEE', 7, 25);
put('DESK_LAMP', 5, 24);
put('LARGE_PLANT', 11, 24);
put('PLANT', 1, 25);
put('PLANT_2', 1, 18);

// ── Lounge ───────────────────────────────────────────────────────
put('DOUBLE_BOOKSHELF', 15, 16);
put('DOUBLE_BOOKSHELF', 17, 16);
put('DOUBLE_BOOKSHELF', 24, 16);
put('DOUBLE_BOOKSHELF', 26, 16);
rug(17, 20, 24, 25, NAVY_RUG);
put('SOFA_FRONT', 19, 20);
put('SOFA_FRONT', 21, 20);
put('COFFEE_TABLE', 20, 22);
put('COFFEE', 20, 22);
put('DESK_LAMP', 21, 23);
put('SOFA_BACK', 19, 25);
put('SOFA_BACK', 21, 25);
put('SOFA_SIDE', 18, 22);
put('SOFA_SIDE:left', 23, 22);
put('LARGE_PLANT', 15, 25);
put('LARGE_PLANT', 26, 25);
put('CACTUS', 27, 19);

// ── Reception ────────────────────────────────────────────────────
put('DESK_FRONT', 34, 20, WHITE_DESK);
put('PC_BACK', 35, 20);
put('DESK_LAMP', 36, 21);
put('OFFICE_CHAIR_FRONT', 35, 19, CHAIR.teal);
rug(31, 23, 41, 26, RED_RUG);
put('SOFA_FRONT', 32, 24);
put('SOFA_FRONT', 39, 24);
put('COFFEE_TABLE', 35, 24);
put('COFFEE', 35, 24);
put('LARGE_PLANT', 41, 18);
put('PLANT', 30, 18);
put('PLANT_2', 42, 25);
put('BIN', 38, 21);

const layout = {
  version: 1,
  cols: COLS,
  rows: ROWS,
  layoutRevision: 3,
  tiles,
  tileColors,
  furniture,
  carpetTiles,
};
const out = join(
  dirname(fileURLToPath(import.meta.url)),
  '../webview-ui/public/assets/layouts/classic-office.json',
);
writeFileSync(out, `${JSON.stringify(layout)}\n`);
console.log(`Wrote ${out}: ${COLS}x${ROWS}, ${furniture.length} items`);
