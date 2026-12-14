#!/usr/bin/env node
/**
 * Torovia: generates the bundled office layout, so the office can be reshaped by
 * editing this file instead of hand-placing 300+ items.
 *
 *   node scripts/torovia-office-layout.mjs
 *
 * Writes webview-ui/public/assets/default-layout-2.json. The app loads the
 * highest-numbered default-layout-N.json; bumping layoutRevision makes installs
 * that still use an older default office switch to this one.
 *
 * The campus (62 x 52 squares; outer walls on rows 2 and 51, columns 0 and 61):
 * a big open office hall in the middle, with twelve rooms around it, each with
 * its own job and its own door onto the hall.
 *
 *            cols 1-14       16-30        32-45        47-60
 *   rows 3-12  Content Studio | Theater    | War Room   | Café
 *   rows 14-25 Podcast  |                                | Ops
 *              (1-11)   |        Open office hall        | (50-60)
 *   rows 27-39 Meeting  |        (cols 13-48)            | Nap Room
 *   rows 41-50 Gym          | Game Lab   | Lounge     | Lobby (front door)
 *
 * Each room is a named Area, so agents fill the hall's desks first, and a
 * project can later be given a room of its own. Only furniture that exists in
 * webview-ui/public/assets/furniture is used, so the 2D office draws it too; the
 * newer pieces come from scripts/torovia-furniture-sprites.mjs.
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const COLS = 62;
const ROWS = 52;
const WALL = 0;
const VOID = 255;

// Floor patterns (tile values) and their colour settings.
const OAK = { tile: 7, color: { h: 33, s: 40, b: 4, c: -22 } }; // light oak planks
const CEDAR = { tile: 7, color: { h: 18, s: 50, b: -10, c: -20 } }; // red cedar planks
const WALNUT = { tile: 7, color: { h: 24, s: 40, b: -26, c: -20 } }; // dark walnut planks
const CHECKER = { tile: 9, color: { h: 355, s: 16, b: 38, c: -62 } }; // pink and cream tiles
const carpet = (h, s, b) => ({ tile: 1, color: { h, s, b, c: 0, colorize: true } });
const THEATER_CARPET = carpet(228, 32, -52); // dark blue, so the red seats stand out
const STUDIO_CARPET = carpet(220, 30, -45);
const GYM_RUBBER = carpet(220, 8, -55);
const GAME_CARPET = carpet(262, 35, -40);
const NAP_CARPET = carpet(150, 18, -22);
const OPS_CARPET = carpet(205, 22, -48);
const WALL_COLOR = { h: 214, s: 30, b: -100, c: -55 };

// Rug colours (carpets): main colour, and the border and fleck colour.
const flat = (h, s, b) => ({ h, s, b, c: 0, colorize: true });
const rugOf = (main, accent) => ({ variant: 0, color: main, accentColor: accent });
const NAVY_RUG = rugOf(flat(226, 48, -42), flat(205, 55, 18));
const RED_RUG = rugOf(flat(355, 58, -24), flat(30, 45, 30));
const PURPLE_RUG = rugOf(flat(268, 40, -38), flat(275, 45, 4));
const GREEN_RUG = rugOf(flat(140, 30, -40), flat(90, 45, 10));
const RUST_RUG = rugOf(flat(18, 55, -20), flat(40, 50, 25));
const CREAM_RUG = rugOf(flat(38, 30, 10), flat(25, 45, -20));
const SAGE_RUG = rugOf(flat(110, 20, -15), flat(60, 30, 20));

// Furniture colour settings (hue shifts of the purple office chair and others).
const adjust = (h, s, b) => ({ h, s, b, c: 0 });
const CHAIR = {
  purple: adjust(0, 0, 0),
  red: adjust(94, 0, 0),
  orange: adjust(124, 5, 4),
  pink: adjust(54, 0, 10),
  green: adjust(-146, -10, -4),
  teal: adjust(-86, 0, 0),
  blue: adjust(-50, 0, 0),
  tan: adjust(150, -45, 8),
  olive: adjust(-170, -35, -6),
};
// Desks in a light, natural oak.
const OAK_DESK = adjust(4, -12, 14);
// Arcade cabinets, beds and bean bags in a few colours (hue shifts of their blue).
const HUE = (h) => adjust(h, 0, 0);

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
/** A room: its floor, and its name as an Area (muted colour, shown in the area editor). */
const room = (label, color, c0, r0, c1, r1, kind) => {
  floor(c0, r0, c1, r1, kind);
  areas.push({ label, color });
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) areaTiles[r * COLS + c] = label;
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
 * A long oak desk (DESK_FRONT pieces side by side) with a row of office chairs
 * in front of it, facing the desk. Each seat gets a monitor in front of it; some
 * get a second monitor, a desk lamp or a mug. Seats sit at offsets 1, 4, 7...
 * from the desk's left end; extras use the other offsets.
 */
const deskRow = (col, row, pieces, chairColors, extras) => {
  for (let i = 0; i < pieces; i++) put('DESK_FRONT', col + i * 3, row, OAK_DESK);
  chairColors.forEach((color, i) => {
    const seat = col + 1 + i * 3;
    put('PC_FRONT_OFF', seat, row); // stands on the desk's front half, facing the chair
    put('OFFICE_CHAIR_BACK', seat, row + 2, CHAIR[color]);
  });
  for (const [type, offset] of extras) put(type, col + offset, row);
};

/** A meeting table (TABLE_FRONT pieces, 3 x 4 each) with chairs all round. */
const meetingTable = (col, row, pieces, colors) => {
  for (let i = 0; i < pieces; i++) put('TABLE_FRONT', col + i * 3, row, OAK_DESK);
  const right = col + pieces * 3;
  let n = 0;
  const next = () => CHAIR[colors[n++ % colors.length]];
  for (const r of [row + 1, row + 2]) {
    put('OFFICE_CHAIR_SIDE', col - 1, r, next());
    put('OFFICE_CHAIR_SIDE:left', right, r, next());
  }
  for (let i = 0; i < pieces; i++) {
    put('OFFICE_CHAIR_FRONT', col + 1 + i * 3, row - 1, next());
    put('OFFICE_CHAIR_BACK', col + 1 + i * 3, row + 4, next());
  }
};

// ── Shell: outer walls, the hall, the rooms, the walls between ─────────
wallRect(0, 2, COLS - 1, ROWS - 1);
floor(13, 14, 48, 39, OAK); // the open office hall (no Area: agents sit here first)

// Top row of rooms.
room('Content Studio', '#c0705a', 1, 3, 14, 12, WALNUT);
room('Theater', '#a04060', 16, 3, 30, 12, THEATER_CARPET);
room('War Room', '#c08a3a', 32, 3, 45, 12, CEDAR);
room('Café', '#d0a080', 47, 3, 60, 12, CHECKER);
// Left and right wings.
room('Podcast', '#6070b0', 1, 14, 11, 25, STUDIO_CARPET);
room('Meeting Room', '#7a9a6a', 1, 27, 11, 39, OAK);
room('Ops', '#4a7a9a', 50, 14, 60, 25, OPS_CARPET);
room('Nap Room', '#8aa08a', 50, 27, 60, 39, NAP_CARPET);
// Bottom row of rooms.
room('Gym', '#707a8a', 1, 41, 14, 50, GYM_RUBBER);
room('Game Lab', '#8060b0', 16, 41, 30, 50, GAME_CARPET);
room('Lounge', '#b07a50', 32, 41, 45, 50, WALNUT);
room('Lobby', '#c0a070', 47, 41, 60, 50, CEDAR);

// Doors: every room opens onto the hall; the lobby also has the front door.
const door = (c0, r0, c1, r1) => floor(c0, r0, c1, r1, OAK);
door(13, 13, 14, 13); // Content Studio
door(22, 13, 23, 13); // Theater
door(38, 13, 39, 13); // War Room
door(47, 13, 48, 13); // Café
door(12, 19, 12, 20); // Podcast
door(12, 32, 12, 33); // Meeting Room
door(49, 19, 49, 20); // Ops
door(49, 32, 49, 33); // Nap Room
door(13, 40, 14, 40); // Gym
door(22, 40, 23, 40); // Game Lab
door(38, 40, 39, 40); // Lounge
door(47, 40, 48, 40); // Lobby
floor(53, 51, 54, 51, CEDAR); // front door, out to the street

// ── The hall: desks for the team, the live revenue screen, a garden ────
// Revenue screen against the hall's back wall, where the whole team can see it.
put('REVENUE_SCREEN', 29, 14);
put('GONG', 34, 14);
put('LARGE_PLANT', 26, 14);
// Four rows of desks on each side, three seats per row (24 seats).
const rowColors = [
  ['purple', 'green', 'orange'],
  ['red', 'teal', 'tan'],
  ['blue', 'pink', 'olive'],
  ['orange', 'purple', 'teal'],
];
const extrasFor = (i) =>
  [
    [
      ['DESK_LAMP', 0],
      ['PC_FRONT_OFF', 2],
      ['COFFEE', 6],
      ['DESK_LAMP', 8],
    ],
    [
      ['COFFEE', 0],
      ['DESK_LAMP', 3],
      ['PC_FRONT_OFF', 5],
      ['DESK_LAMP', 8],
    ],
  ][i % 2];
[16, 21, 28, 33].forEach((row, i) => {
  deskRow(15, row, 3, rowColors[i], extrasFor(i));
  deskRow(38, row, 3, rowColors[(i + 2) % 4], extrasFor(i + 1));
});
// Floor lamps and plants between the desk rows (they glow at night).
for (const row of [19, 31]) {
  put('FLOOR_LAMP', 14, row);
  put('FLOOR_LAMP', 47, row);
}
put('PLANT', 13, 26);
put('PLANT_2', 48, 26);
put('BIN', 24, 19);
put('BIN', 37, 31);
// The big table in the middle, for standups and lunch.
meetingTable(28, 18, 2, ['tan', 'olive', 'orange', 'teal', 'red', 'blue', 'pink', 'green']);
put('COFFEE', 29, 19);
put('COFFEE', 32, 20);
put('DESK_LAMP', 30, 20);
// A small garden in the very middle, under the skylight.
rug(26, 25, 35, 30, GREEN_RUG);
put('LARGE_PLANT', 27, 25);
put('LARGE_PLANT', 33, 25);
put('PLANT', 30, 26);
put('PLANT_2', 31, 26);
put('WOODEN_BENCH', 29, 28);
put('WOODEN_BENCH', 32, 28);
put('WOODEN_BENCH', 27, 29);
put('WOODEN_BENCH', 34, 29);
put('CACTUS', 30, 29);
// Table tennis and bean bags in the south of the hall.
put('PING_PONG_TABLE', 29, 33);
put('BEAN_BAG', 27, 36, HUE(0));
put('BEAN_BAG', 28, 37, HUE(140));
put('BEAN_BAG', 33, 36, HUE(-120));
put('BEAN_BAG', 34, 37, HUE(60));
put('FLOOR_LAMP', 26, 36);
put('FLOOR_LAMP', 35, 36);
put('LARGE_PLANT', 13, 36);
put('LARGE_PLANT', 47, 36);

// ── Content Studio: a filming set, cameras and an edit desk ───────────
put('NEON_SIGN', 4, 2);
put('ACOUSTIC_PANEL', 1, 1);
put('ACOUSTIC_PANEL', 7, 1);
put('SMALL_PAINTING', 10, 1);
rug(2, 3, 8, 6, RED_RUG);
put('SOFA_FRONT', 3, 4);
put('SOFA_FRONT', 5, 4);
put('PLANT', 2, 3);
put('FLOOR_LAMP', 8, 2);
put('CAMERA_RIG', 4, 8);
put('RING_LIGHT', 2, 8);
put('RING_LIGHT', 7, 8);
put('DESK_FRONT', 9, 9, OAK_DESK);
put('PC_FRONT_OFF', 10, 9);
put('PC_FRONT_OFF', 11, 9);
put('DESK_LAMP', 9, 9);
put('OFFICE_CHAIR_BACK', 10, 11, CHAIR.red);
put('DOUBLE_BOOKSHELF', 11, 1);
put('LARGE_PLANT', 1, 10);

// ── Theater: a cinema screen and three rows of sofas ──────────────────
put('CINEMA_SCREEN', 20, 2);
put('NEON_SIGN', 16, 2);
put('NEON_SIGN', 28, 2);
for (const [row, cols] of [
  [6, [18, 20, 24, 26]],
  [8, [18, 20, 24, 26]],
  [10, [19, 25]],
]) {
  for (const col of cols) put('SOFA_BACK', col, row);
}
put('FLOOR_LAMP', 16, 10);
put('FLOOR_LAMP', 30, 10);
put('PLANT', 16, 4);
put('PLANT', 30, 4);
put('COFFEE_TABLE', 22, 6);
put('COFFEE', 22, 6);

// ── War Room: live revenue, the sticky-note board, the big table ──────
put('REVENUE_SCREEN', 32, 2);
put('KANBAN_BOARD', 37, 1);
put('WHITEBOARD', 41, 1);
put('CLOCK', 44, 1);
meetingTable(36, 6, 2, ['purple', 'orange', 'teal', 'red', 'green', 'pink', 'blue', 'tan']);
put('DESK_LAMP', 37, 8);
put('COFFEE', 40, 7);
put('PODCAST_MIC', 38, 9);
put('GONG', 44, 3);
put('LARGE_PLANT', 32, 10);
put('FLOOR_LAMP', 45, 8);

// ── Café: counters and fridges, a coffee bar, small tables ───────────
put('KITCHEN_COUNTER', 49, 2);
put('KITCHEN_COUNTER', 51, 2);
put('KITCHEN_COUNTER', 53, 2);
put('FRIDGE', 55, 2);
put('FRIDGE', 56, 2);
put('CLOCK', 58, 1);
put('PLANT_2', 60, 2);
put('PLANT', 47, 3);
// Coffee bar with stools.
put('DESK_FRONT', 49, 6, OAK_DESK);
put('DESK_FRONT', 52, 6, OAK_DESK);
for (const col of [49, 50, 51, 52, 53, 54]) put('CUSHIONED_BENCH', col, 8);
put('COFFEE', 50, 6);
put('COFFEE', 53, 7);
// Small tables.
for (const [col, row] of [
  [56, 6],
  [56, 10],
  [50, 10],
]) {
  put('SMALL_TABLE_FRONT', col, row, OAK_DESK);
  put('WOODEN_CHAIR_SIDE', col - 1, row);
  put('WOODEN_CHAIR_SIDE:left', col + 2, row);
  put('COFFEE', col, row + 1);
}
put('BIN', 60, 12);

// ── Podcast: a round table of mics, a camera, soft light ──────────────
put('BOOKSHELF', 2, 13);
put('BOOKSHELF', 8, 13);
rug(2, 16, 9, 23, NAVY_RUG);
put('TABLE_FRONT', 4, 17, OAK_DESK);
put('PODCAST_MIC', 4, 18);
put('PODCAST_MIC', 6, 18);
put('PODCAST_MIC', 4, 20);
put('PODCAST_MIC', 6, 20);
put('OFFICE_CHAIR_SIDE', 3, 18, CHAIR.tan);
put('OFFICE_CHAIR_SIDE', 3, 20, CHAIR.olive);
put('OFFICE_CHAIR_SIDE:left', 7, 18, CHAIR.orange);
put('OFFICE_CHAIR_SIDE:left', 7, 20, CHAIR.teal);
put('CAMERA_RIG', 5, 23);
put('RING_LIGHT', 9, 15);
put('FLOOR_LAMP', 1, 14);
put('LARGE_PLANT', 9, 22);
put('PLANT', 1, 24);

// ── Meeting Room: a TV and a long table ───────────────────────────────
put('TV_CONSOLE', 4, 26);
rug(2, 29, 9, 36, CREAM_RUG);
meetingTable(3, 31, 2, ['blue', 'tan', 'olive', 'pink', 'teal', 'orange', 'red', 'green']);
put('COFFEE', 4, 32);
put('DESK_LAMP', 6, 33);
put('PLANT', 1, 27);
put('LARGE_PLANT', 9, 37);
put('FLOOR_LAMP', 1, 37);

// ── Ops: rows of server racks and the on-call desk ────────────────────
for (let col = 51; col <= 58; col++) put('SERVER_RACK', col, 13);
for (let col = 52; col <= 57; col++) put('SERVER_RACK', col, 17);
deskRow(
  52,
  21,
  2,
  ['teal', 'blue'],
  [
    ['PC_FRONT_OFF', 0],
    ['PC_FRONT_OFF', 3],
    ['DESK_LAMP', 5],
  ],
);
put('PLANT', 60, 24);
put('BIN', 50, 24);

// ── Nap Room: beds, bean bags, soft lamps (the team lives here) ───────
for (const col of [51, 53, 55, 57, 59]) put('BED', col, 27, HUE(col * 23));
rug(51, 31, 59, 36, SAGE_RUG);
put('BEAN_BAG', 52, 33, HUE(30));
put('BEAN_BAG', 54, 34, HUE(-60));
put('BEAN_BAG', 57, 33, HUE(160));
put('COFFEE_TABLE', 55, 32);
put('FLOOR_LAMP', 50, 35);
put('FLOOR_LAMP', 60, 30);
put('LARGE_PLANT', 59, 37);
put('PLANT_2', 50, 38);

// ── Gym: treadmills, weights, a bag to hit ────────────────────────────
for (const col of [2, 4, 6]) put('TREADMILL', col, 41);
put('DUMBBELL_RACK', 9, 41);
put('DUMBBELL_RACK', 11, 41);
put('WEIGHT_BENCH', 3, 45);
put('WEIGHT_BENCH', 6, 45);
put('PUNCHING_BAG', 11, 45);
put('PLANT', 1, 49);
put('LARGE_PLANT', 13, 47);
put('FLOOR_LAMP', 8, 48);

// ── Game Lab: arcade cabinets, a couch in front of the TV, playtest desks ─
for (const [col, hue] of [
  [16, 0],
  [17, 150],
  [18, -80],
  [19, 60],
]) {
  put('ARCADE_CABINET', col, 40, HUE(hue));
}
put('TV_CONSOLE', 26, 40);
rug(24, 43, 30, 47, PURPLE_RUG);
put('BEAN_BAG', 25, 44, HUE(0));
put('BEAN_BAG', 27, 44, HUE(100));
put('BEAN_BAG', 29, 44, HUE(-100));
put('SOFA_BACK', 25, 46);
put('SOFA_BACK', 27, 46);
deskRow(
  16,
  46,
  2,
  ['pink', 'blue'],
  [
    ['DESK_LAMP', 0],
    ['PC_FRONT_OFF', 2],
    ['COFFEE', 5],
  ],
);
put('FLOOR_LAMP', 30, 49);
put('PLANT', 21, 41);

// ── Lounge: books, sofas round a low table, warm lamps ────────────────
put('BOOKSHELF', 32, 40);
put('BOOKSHELF', 34, 40);
put('BOOKSHELF', 41, 40);
put('BOOKSHELF', 43, 40);
rug(34, 43, 42, 49, RUST_RUG);
put('SOFA_FRONT', 36, 43);
put('SOFA_FRONT', 38, 43);
put('COFFEE_TABLE', 37, 45);
put('COFFEE', 37, 45);
put('DESK_LAMP', 38, 46);
put('SOFA_BACK', 36, 48);
put('SOFA_BACK', 38, 48);
put('SOFA_SIDE', 35, 45);
put('SOFA_SIDE:left', 40, 45);
put('FLOOR_LAMP', 33, 42);
put('FLOOR_LAMP', 44, 47);
put('LARGE_PLANT', 32, 48);
put('PLANT', 45, 42);
put('CUSHIONED_BENCH', 43, 49);

// ── Lobby: the front desk, somewhere to wait, the way out ─────────────
rug(49, 44, 58, 49, CREAM_RUG);
put('DESK_FRONT', 52, 45, OAK_DESK);
put('PC_BACK', 53, 45);
put('DESK_LAMP', 54, 46);
put('OFFICE_CHAIR_FRONT', 53, 44, CHAIR.tan);
put('SOFA_SIDE', 49, 46);
put('SOFA_SIDE:left', 58, 46);
put('COFFEE_TABLE', 50, 48);
put('LARGE_PLANT', 47, 47);
put('LARGE_PLANT', 59, 47);
put('PLANT', 51, 41);
put('PLANT_2', 58, 41);
put('FLOOR_LAMP', 55, 42);
put('BIN', 60, 41);

const layout = {
  version: 1,
  cols: COLS,
  rows: ROWS,
  layoutRevision: 4,
  tiles,
  tileColors,
  furniture,
  carpetTiles,
  areas,
  areaTiles,
};
const out = join(
  dirname(fileURLToPath(import.meta.url)),
  '../webview-ui/public/assets/default-layout-2.json',
);
writeFileSync(out, `${JSON.stringify(layout)}\n`);
console.log(`Wrote ${out}: ${COLS}x${ROWS}, ${furniture.length} items, ${areas.length} rooms`);
