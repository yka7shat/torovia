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
 * a big open office hall in the middle with rooms around it, each with its own
 * job and its own door onto the hall. One oak floor and cedar walls throughout.
 *
 *            cols 1-14       16-45                     47-60
 *   rows 3-12  Content Studio |  Hall: the revenue wall | Ops & Files (files)
 *   rows 14-25 Podcast  |                                | Ops & Files (ops)
 *              (1-11)   |        Open office hall        | (50-60)
 *   rows 27-39 Meeting  |        (cols 13-48)            | Meeting
 *              West     |                                | East
 *   rows 41-50 Lobby (1-30, front door)  | Lounge (32-60)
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
const OAK = { tile: 7, color: { h: 24, s: 34, b: -46, c: -16 } }; // dark cedar planks, like the walls
const carpet = (h, s, b) => ({ tile: 1, color: { h, s, b, c: 0, colorize: true } });
const WALL_COLOR = { h: 20, s: 45, b: -100, c: -40 }; // dark cedar, like the 3D walls

// Rug colours (carpets): main colour, and the border and fleck colour.
const flat = (h, s, b) => ({ h, s, b, c: 0, colorize: true });
const rugOf = (main, accent) => ({ variant: 0, color: main, accentColor: accent });
const NAVY_RUG = rugOf(flat(226, 48, -42), flat(205, 55, 18));
const RED_RUG = rugOf(flat(355, 58, -24), flat(30, 45, 30));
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
  charcoal: adjust(0, -90, -30),
  sage: adjust(-146, -45, 0),
  navy: adjust(-50, -30, -20),
};
// Desks in a light, natural oak.
const OAK_DESK = adjust(4, -12, 14);
// Sofas in a warm tan leather (the sofa sprite is red).
const LEATHER = { h: 26, s: 48, b: -12, c: 0, colorize: true };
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

/**
 * A desk pod: two rows of oak desks back to back, `pieces` desks long, with a
 * seat and monitor on both sides of each desk (2 x pieces seats). The top row
 * faces down, the bottom row faces up. Takes rows row-1 to row+4.
 */
const pod = (col, row, pieces, colors) => {
  let n = 0;
  const next = () => CHAIR[colors[n++ % colors.length]];
  for (let i = 0; i < pieces; i++) {
    const left = col + i * 3;
    const seat = left + 1;
    put('DESK_FRONT', left, row, OAK_DESK);
    put('DESK_FRONT', left, row + 2, OAK_DESK);
    put('PC_BACK', seat, row);
    put('OFFICE_CHAIR_FRONT', seat, row - 1, next());
    put('PC_FRONT_OFF', seat, row + 2);
    put('OFFICE_CHAIR_BACK', seat, row + 4, next());
    put(i % 2 ? 'COFFEE' : 'DESK_LAMP', left, row);
    put(i % 2 ? 'DESK_LAMP' : 'COFFEE', left + 2, row + 3);
  }
};

/** Sofas round a low table on a rug: a cozy corner (cols c..c+7, rows r..r+5). */
const sofaCorner = (c, r, rugKind) => {
  rug(c, r, c + 7, r + 5, rugKind);
  put('SOFA_FRONT', c + 2, r + 1, LEATHER);
  put('SOFA_FRONT', c + 4, r + 1, LEATHER);
  put('SOFA_SIDE', c + 1, r + 2, LEATHER);
  put('SOFA_SIDE:left', c + 6, r + 2, LEATHER);
  put('COFFEE_TABLE', c + 3, r + 2);
  put('COFFEE', c + 3, r + 2);
  put('SOFA_BACK', c + 2, r + 4, LEATHER);
  put('SOFA_BACK', c + 4, r + 4, LEATHER);
};

// ── Shell: outer walls, the hall, the rooms, the walls between ─────────
wallRect(0, 2, COLS - 1, ROWS - 1);
floor(13, 14, 48, 39, OAK); // the open office hall (no Area: agents sit here first)

// Top row of rooms.
room('Content Studio', '#c0705a', 1, 3, 14, 12, OAK);
// Left and right wings.
room('Podcast', '#6070b0', 1, 14, 11, 25, OAK);
room('Meeting West', '#7a9a6a', 1, 27, 11, 39, OAK);
room('Meeting East', '#8aa08a', 50, 27, 60, 39, OAK);
// Ops & Files: the old café space (files) and the ops room below it, joined.
room('Ops & Files', '#4a7a9a', 47, 3, 60, 12, OAK);
floor(50, 14, 60, 25, OAK);
for (let r = 13; r <= 25; r++)
  for (let c = 47; c <= 60; c++)
    if (r > 13 || (c >= 55 && c <= 56)) {
      if (c >= 50 || r === 13) areaTiles[r * COLS + c] = 'Ops & Files';
    }
floor(55, 13, 56, 13, OAK); // inside door between files and ops
// Bottom row: the lobby (where the gym and game lab were) and a long lounge.
room('Lobby', '#c0a070', 1, 41, 30, 50, OAK);
room('Lounge', '#b07a50', 32, 41, 60, 50, OAK);
// The hall reaches up where the theater and war room were.
floor(16, 3, 45, 13, OAK);

// Doors: every room opens onto the hall; the lobby also has the front door.
const door = (c0, r0, c1, r1) => floor(c0, r0, c1, r1, OAK);
door(13, 13, 14, 13); // Content Studio
door(15, 8, 15, 9); // Content Studio, into the top of the hall
door(12, 19, 12, 20); // Podcast
door(12, 32, 12, 33); // Meeting West
door(46, 8, 46, 9); // Ops & Files (files side)
door(49, 19, 49, 20); // Ops & Files (ops side)
door(49, 32, 49, 33); // Meeting East
door(20, 40, 25, 40); // Lobby: a wide opening into the hall
door(38, 40, 39, 40); // Lounge
floor(15, 51, 16, 51, OAK); // front door, out to the street

// ── Content Studio: a filming set, cameras and an edit desk ───────────
put('NEON_SIGN', 4, 2);
put('ACOUSTIC_PANEL', 1, 1);
put('ACOUSTIC_PANEL', 7, 1);
put('SMALL_PAINTING', 10, 1);
rug(2, 3, 8, 6, RED_RUG);
put('SOFA_FRONT', 3, 4, LEATHER);
put('SOFA_FRONT', 5, 4, LEATHER);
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

// ── The hall, top: the black revenue wall and the all-hands table ─────
put('REVENUE_SCREEN', 29, 2);
put('GONG', 35, 2);
put('KANBAN_BOARD', 20, 1);
put('WHITEBOARD', 24, 1);
put('CLOCK', 34, 1);
put('LARGE_PAINTING', 38, 1);
put('SMALL_PAINTING', 42, 1);
meetingTable(26, 6, 3, [
  'charcoal',
  'tan',
  'olive',
  'teal',
  'sage',
  'navy',
  'orange',
  'tan',
  'charcoal',
  'olive',
]);
put('DESK_LAMP', 27, 7);
put('COFFEE', 30, 8);
put('COFFEE', 33, 7);
put('LARGE_PLANT', 16, 3);
put('LARGE_PLANT', 44, 3);
for (const [c, r] of [
  [19, 6],
  [42, 6],
  [19, 11],
  [42, 11],
]) {
  put('FLOOR_LAMP', c, r);
}

// ── The hall, main floor: six desk pods, games in the middle, a soft corner
const podColors = ['charcoal', 'tan', 'olive', 'navy', 'sage', 'teal'];
for (const row of [17, 25, 33]) {
  pod(15, row, 3, podColors);
  pod(38, row, 3, [...podColors].reverse());
}
meetingTable(28, 17, 2, ['tan', 'charcoal', 'sage', 'olive', 'navy', 'teal', 'tan', 'olive']);
put('DESK_LAMP', 29, 18);
put('PING_PONG_TABLE', 26, 26);
put('FOOSBALL_TABLE', 33, 26);
sofaCorner(27, 32, CREAM_RUG);
for (const [c, r] of [
  [24, 22],
  [37, 22],
  [24, 30],
  [37, 30],
]) {
  put('FLOOR_LAMP', c, r);
}
put('PLANT', 13, 15);
put('PLANT_2', 48, 15);
put('PLANT', 13, 37);
put('PLANT_2', 48, 37);
put('BIN', 14, 38);
put('BIN', 47, 38);

// ── Podcast: two chairs face to face across a small table, mics, soft light
put('BOOKSHELF', 2, 13);
put('BOOKSHELF', 8, 13);
rug(3, 16, 9, 22, NAVY_RUG);
put('SMALL_TABLE_FRONT', 5, 18, OAK_DESK);
put('PODCAST_MIC', 5, 18);
put('PODCAST_MIC', 6, 19);
put('CUSHIONED_CHAIR_SIDE', 4, 18);
put('CUSHIONED_CHAIR_SIDE:left', 7, 18);
put('CAMERA_RIG', 5, 22);
put('RING_LIGHT', 3, 21);
put('RING_LIGHT', 8, 21);
put('FLOOR_LAMP', 1, 14);
put('FLOOR_LAMP', 10, 14);
put('LARGE_PLANT', 9, 23);
put('PLANT', 1, 24);

// ── Meeting rooms, west and east: a screen, a table for eight, a sofa ─
for (const [c0, tv, tableCol] of [
  [1, 4, 3],
  [50, 53, 52],
]) {
  put('TV_CONSOLE', tv, 26);
  meetingTable(tableCol, 30, 2, [
    'charcoal',
    'tan',
    'olive',
    'sage',
    'navy',
    'teal',
    'tan',
    'olive',
  ]);
  put('COFFEE', tableCol + 1, 31);
  put('DESK_LAMP', tableCol + 3, 32);
  put('COFFEE_TABLE', c0 + 4, 36);
  put('SOFA_BACK', c0 + 3, 38, LEATHER);
  put('SOFA_BACK', c0 + 5, 38, LEATHER);
  put('LARGE_PLANT', c0 + 8, 37);
  put('FLOOR_LAMP', c0, 36);
  put('PLANT', c0 === 1 ? 1 : 60, 27);
}

// ── Ops & Files: cabinets and a reading table up top, servers and on-call below
for (let col = 48; col <= 54; col++) put('FILING_CABINET', col, 2);
put('DOUBLE_BOOKSHELF', 56, 1);
put('BOOKSHELF', 58, 2);
for (let col = 49; col <= 54; col++) {
  put('FILING_CABINET', col, 6);
  put('FILING_CABINET', col, 9);
}
put('SMALL_TABLE_FRONT', 57, 7, OAK_DESK);
put('WOODEN_CHAIR_SIDE', 56, 7);
put('DESK_LAMP', 57, 7);
put('LARGE_PLANT', 47, 10);
put('PLANT', 60, 11);
for (const col of [50, 51, 52, 53, 58, 59, 60]) put('SERVER_RACK', col, 13);
for (let col = 52; col <= 57; col++) put('SERVER_RACK', col, 17);
put('DESK_FRONT', 52, 21, OAK_DESK);
put('DESK_FRONT', 55, 21, OAK_DESK);
put('PC_FRONT_OFF', 53, 21);
put('PC_FRONT_OFF', 56, 21);
put('DESK_LAMP', 52, 21);
put('OFFICE_CHAIR_BACK', 53, 23, CHAIR.navy);
put('OFFICE_CHAIR_BACK', 56, 23, CHAIR.charcoal);
put('PLANT', 60, 24);
put('BIN', 50, 24);

// ── Lobby: logo wall, reception, two waiting areas, plants by the door ─
put('LOGO_WALL', 13, 42);
put('RECEPTION_DESK', 14, 45);
put('OFFICE_CHAIR_FRONT', 15, 44, CHAIR.tan);
put('PC_BACK', 16, 45);
put('DESK_LAMP', 14, 45);
put('TV_CONSOLE', 5, 40);
put('TV_CONSOLE', 26, 40);
sofaCorner(2, 43, CREAM_RUG);
sofaCorner(21, 43, CREAM_RUG);
for (const [c, r] of [
  [1, 41],
  [11, 48],
  [19, 48],
  [29, 41],
  [29, 48],
]) {
  put('LARGE_PLANT', c, r);
}
put('FLOOR_LAMP', 11, 43);
put('FLOOR_LAMP', 19, 43);
put('FLOOR_LAMP', 1, 49);
put('PLANT', 10, 41);
put('PLANT_2', 19, 41);

// ── Lounge: books, two sofa corners, a couple of arcade cabinets ──────
for (const col of [33, 35, 41, 43]) put('BOOKSHELF', col, 40);
put('ARCADE_CABINET', 50, 40, HUE(0));
put('ARCADE_CABINET', 51, 40, HUE(150));
sofaCorner(34, 43, RUST_RUG);
sofaCorner(48, 43, SAGE_RUG);
put('BEAN_BAG', 57, 44, HUE(20));
put('BEAN_BAG', 58, 46, HUE(-120));
put('FLOOR_LAMP', 32, 42);
put('FLOOR_LAMP', 46, 49);
put('FLOOR_LAMP', 60, 42);
put('LARGE_PLANT', 32, 48);
put('LARGE_PLANT', 58, 48);
put('CUSHIONED_BENCH', 43, 49);
put('CUSHIONED_BENCH', 44, 49);

const layout = {
  version: 1,
  cols: COLS,
  rows: ROWS,
  layoutRevision: 5,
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
