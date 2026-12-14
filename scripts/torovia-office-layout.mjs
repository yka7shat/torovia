#!/usr/bin/env node
/**
 * Torovia: generates the bundled office layout (the "guild hall"), so the big
 * office can be reshaped by editing this file instead of hand-placing 100+ items.
 *
 *   node scripts/torovia-office-layout.mjs
 *
 * Writes webview-ui/public/assets/default-layout-2.json. The app loads the
 * highest-numbered default-layout-N.json, and layoutRevision 2 makes installs
 * that still use the old default office switch to this one.
 *
 * Map (44 x 30 squares):
 *   rows 3-14   Open workspace (6 desk pods, 12 seats, 2 team tables) | Library + lead's desk
 *   row 15      inner wall with doorways
 *   rows 16-27  Meeting room | Kitchen | Lounge | Reception
 * Only furniture that exists in webview-ui/public/assets/furniture is used,
 * so the 2D office draws it too.
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const COLS = 44;
const ROWS = 30;
const WALL = 0;
const VOID = 255;

// Floor patterns (tile values) and their colour settings, matching the old office's look.
const WOOD = { tile: 7, color: { h: 25, s: 48, b: -43, c: -88 } };
const DARK_WOOD = { tile: 7, color: { h: 20, s: 40, b: -60, c: -80 } };
const BLUE_CARPET = { tile: 1, color: { h: 209, s: 39, b: -25, c: -80 } };
const GREEN_CARPET = { tile: 1, color: { h: 100, s: 14, b: -48, c: -80 } };
const RED_CARPET = { tile: 1, color: { h: 355, s: 40, b: -35, c: -80 } };
const CHECKER = { tile: 9, color: { h: 209, s: 0, b: -16, c: -8 } };
const WALL_COLOR = { h: 214, s: 30, b: -100, c: -55 };

const tiles = new Array(COLS * ROWS).fill(VOID);
const tileColors = new Array(COLS * ROWS).fill(null);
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
let uid = 0;
const put = (type, col, row) =>
  furniture.push({ uid: `g-${String(++uid).padStart(3, '0')}`, type, col, row });

// ── Shell ────────────────────────────────────────────────────────
wallRect(0, 2, COLS - 1, 28);
floor(1, 3, 28, 14, WOOD); // Open workspace
floor(30, 3, 42, 14, GREEN_CARPET); // Library
floor(1, 16, 12, 27, BLUE_CARPET); // Meeting room
floor(14, 16, 19, 27, CHECKER); // Kitchen
floor(20, 16, 27, 27, RED_CARPET); // Lounge
floor(29, 16, 42, 27, DARK_WOOD); // Reception
// Doorways.
floor(29, 9, 29, 10, WOOD); // workspace ↔ library
floor(6, 15, 7, 15, WOOD); // workspace ↔ meeting room
floor(20, 15, 21, 15, WOOD); // workspace ↔ lounge
floor(35, 15, 36, 15, GREEN_CARPET); // library ↔ reception
floor(13, 21, 13, 22, CHECKER); // meeting room ↔ kitchen
floor(28, 21, 28, 22, DARK_WOOD); // lounge ↔ reception
// (wall col 19/20 between kitchen and lounge is left open: one room, two floors)

// ── Open workspace ───────────────────────────────────────────────
// Back wall (row 2): shelves, paintings and a clock; gaps left for windows.
put('DOUBLE_BOOKSHELF', 1, 1);
put('LARGE_PAINTING', 8, 1);
put('CLOCK', 13, 1);
put('WHITEBOARD', 17, 1);
put('SMALL_PAINTING', 22, 1);
put('HANGING_PLANT', 26, 1);
put('DOUBLE_BOOKSHELF', 27, 1);
// Desk pods: two desks back to back, one seat on each side, PCs facing their seat.
for (const c of [2, 6, 10, 14, 18, 22]) {
  put('CUSHIONED_CHAIR_FRONT', c + 1, 5); // faces down, at the top desk
  put('DESK_FRONT', c, 6);
  put('PC_BACK', c + 1, 6);
  put('DESK_FRONT', c, 8);
  put('PC_FRONT_OFF', c + 1, 8);
  put('CUSHIONED_CHAIR_BACK', c + 1, 10); // faces up, at the bottom desk
}
// Plants and bins between pods and along the back wall.
put('PLANT', 1, 4);
put('PLANT_2', 25, 3);
put('LARGE_PLANT', 25, 8);
put('BIN', 5, 10);
put('BIN', 17, 10);
put('POT', 9, 4);
put('CACTUS', 21, 3);
// Two team tables near the bottom with chairs on both sides.
for (const c of [10, 15]) {
  put('TABLE_FRONT', c, 11);
  put('WOODEN_CHAIR_SIDE', c - 1, 11);
  put('WOODEN_CHAIR_SIDE', c - 1, 13);
  put('WOODEN_CHAIR_SIDE:left', c + 3, 11);
  put('WOODEN_CHAIR_SIDE:left', c + 3, 13);
  put('PC_SIDE', c, 11);
  put('PC_SIDE:left', c + 2, 13);
  put('COFFEE', c + 1, 13);
}
put('PLANT_2', 1, 13);
put('PLANT', 26, 13);
put('LARGE_PLANT', 23, 11);

// ── Library + lead's desk ────────────────────────────────────────
put('DOUBLE_BOOKSHELF', 30, 1);
put('DOUBLE_BOOKSHELF', 33, 1);
put('SMALL_PAINTING_2', 37, 1);
put('DOUBLE_BOOKSHELF', 39, 1);
put('HANGING_PLANT', 42, 1);
put('LARGE_PLANT', 41, 4);
// Reading corner.
put('SOFA_FRONT', 31, 5);
put('COFFEE_TABLE', 31, 6);
put('SOFA_BACK', 31, 8);
put('SOFA_SIDE', 30, 6);
put('COFFEE', 32, 7);
put('CACTUS', 33, 4);
// Lead's desk, facing the room.
put('DESK_FRONT', 36, 9);
put('PC_FRONT_OFF', 37, 9);
put('CUSHIONED_CHAIR_BACK', 37, 11);
put('PLANT_2', 39, 9);
put('PLANT', 41, 13);
put('BIN', 35, 11);
put('CUSHIONED_BENCH', 31, 12);
put('CUSHIONED_BENCH', 33, 13);
put('SMALL_TABLE_FRONT', 31, 13);

// ── Meeting room ─────────────────────────────────────────────────
for (const r of [17, 21]) put('TABLE_FRONT', 5, r);
for (const r of [17, 19, 21, 23]) {
  put('WOODEN_CHAIR_SIDE', 4, r);
  put('WOODEN_CHAIR_SIDE:left', 8, r);
}
put('COFFEE', 6, 19);
put('COFFEE', 6, 23);
put('LARGE_PLANT', 1, 16);
put('PLANT', 11, 16);
put('PLANT_2', 11, 25);
put('POT', 1, 26);

// ── Kitchen ──────────────────────────────────────────────────────
put('SMALL_TABLE_FRONT', 15, 17);
put('WOODEN_BENCH', 14, 18);
put('WOODEN_BENCH', 17, 18);
put('COFFEE', 15, 18);
put('COFFEE', 16, 18);
put('SMALL_TABLE_FRONT', 15, 23);
put('WOODEN_BENCH', 14, 24);
put('WOODEN_BENCH', 17, 24);
put('COFFEE', 16, 24);
put('BIN', 18, 26);
put('PLANT', 14, 26);

// ── Lounge ───────────────────────────────────────────────────────
put('SOFA_FRONT', 22, 18);
put('COFFEE_TABLE', 22, 19);
put('SOFA_BACK', 22, 21);
put('SOFA_SIDE', 21, 19);
put('SOFA_SIDE:left', 24, 19);
put('COFFEE', 23, 20);
put('LARGE_PLANT', 26, 16);
put('CACTUS', 20, 25);
put('POT', 27, 26);
put('SOFA_FRONT', 23, 24);
put('PLANT_2', 25, 24);

// ── Reception ────────────────────────────────────────────────────
put('DESK_FRONT', 34, 19);
put('PC_BACK', 35, 19);
put('CUSHIONED_CHAIR_FRONT', 35, 18);
put('SOFA_FRONT', 30, 25);
put('SOFA_FRONT', 39, 25);
put('SMALL_TABLE_FRONT', 33, 25);
put('COFFEE', 34, 26);
put('LARGE_PLANT', 41, 16);
put('PLANT', 29, 16);
put('PLANT_2', 42, 22);
put('BIN', 37, 20);

const layout = {
  version: 1,
  cols: COLS,
  rows: ROWS,
  layoutRevision: 2,
  tiles,
  tileColors,
  furniture,
};
const out = join(
  dirname(fileURLToPath(import.meta.url)),
  '../webview-ui/public/assets/default-layout-2.json',
);
writeFileSync(out, `${JSON.stringify(layout)}\n`);
console.log(`Wrote ${out}: ${COLS}x${ROWS}, ${furniture.length} items`);
