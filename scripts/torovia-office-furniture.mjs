#!/usr/bin/env node
/**
 * Torovia Office: a furniture pack for real-looking modern offices.
 *
 *   node scripts/torovia-office-furniture.mjs
 *
 * Draws every piece as original pixel art in the stock office's style (seen a
 * little from above, flat colours, a dark outline) and writes its folder (PNGs +
 * manifest.json) into webview-ui/public/assets/furniture/TO_<NAME>/. Chairs and
 * sofas come with front, back and side views (the side is mirrored for left),
 * so agents can sit in them facing any way. Colours come from
 * webview-ui/src/office3d/realOffice/officePalette.json, which the 3D models
 * (officeModels.ts) read too.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { canvas, mix, shade, writeItem } from './lib/torovia-pixels.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'webview-ui/public/assets/furniture');
const P = JSON.parse(
  readFileSync(join(ROOT, 'webview-ui/src/office3d/realOffice/officePalette.json'), 'utf8'),
);

/** Single-sprite pieces. */
const ITEMS = [];
/** Pieces with front / back / side views. */
const GROUPS = [];
const item = (id, name, category, w, h, opts, draw) =>
  ITEMS.push({ id: `TO_${id}`, name, category, w, h, ...opts, draw });
const group = (id, name, category, views) => GROUPS.push({ id: `TO_${id}`, name, category, views });

// ── Shared drawing ─────────────────────────────────────────────────

/** A table top seen from above: surface, a lighter front lip, a shadow line. */
function top(c, x, y, w, h, col, lip = 2) {
  c.rect(x, y, w, h, col);
  c.h(x, y, w, shade(col, 1.08));
  c.rect(x, y + h, w, lip, shade(col, 0.82));
}
/** Straight legs under a table edge. */
function legsDown(c, xs, y, h, col, w = 2) {
  for (const x of xs) {
    c.rect(x, y, w, h, col);
    c.v(x + w - 1, y, h, shade(col, 0.75));
  }
}
/** A monitor seen from the front, standing on its foot. */
function monitor(c, x, y, w, h, on = false) {
  c.rect(x, y, w, h, P.black);
  c.rect(x + 1, y + 1, w - 2, h - 2, on ? P.screenOn : P.screen);
  if (on) {
    c.h(x + 2, y + 2, w - 6, P.screenLight);
    c.h(x + 2, y + 4, w - 8, P.screenLight);
  } else c.set(x + 2, y + 2, mix(P.screen, P.screenLight, 0.4));
  c.rect(x + Math.floor(w / 2) - 1, y + h, 2, 2, P.darkGrey);
  c.h(x + Math.floor(w / 2) - 3, y + h + 2, 6, P.charcoal);
}
/** A pot with a rim, bottom at y. */
function pot(c, cx, y, w, h, col) {
  const x = Math.round(cx - w / 2);
  c.rect(x + 1, y - h, w - 2, h, col);
  c.h(x, y - h, w, shade(col, 1.12));
  c.v(x + w - 2, y - h + 1, h - 1, shade(col, 0.8));
  c.h(x + 1, y - 1, w - 2, shade(col, 0.75));
}
/** Leaves: overlapping ovals, dark under light. */
function leaves(c, blobs) {
  for (const [x, y, rx, ry] of blobs) c.oval(x, y + 1, rx, ry, P.leafDark);
  for (const [x, y, rx, ry] of blobs) c.oval(x, y, rx - 0.6, ry - 0.8, P.leaf);
  for (const [x, y, rx, ry] of blobs)
    c.oval(x - rx / 3, y - ry / 3, rx / 2.6, ry / 2.8, P.leafLight);
}
/** A cushion: rounded body, light top edge, dark bottom edge. */
function cushion(c, x, y, w, h, col) {
  c.soft(x, y, w, h, col);
  c.h(x + 1, y, w - 2, shade(col, 1.15));
  c.h(x + 1, y + h - 1, w - 2, shade(col, 0.78));
}

// ── Desks & tables ─────────────────────────────────────────────────

// Desks are 3 x 2 like the stock desk: the top row is see-through (the wall
// behind shows), the surface sits on the bottom row. A screen and a chair go
// in the same spots as on the stock desk.
item(
  'STANDING_DESK',
  'Standing Desk',
  'desks',
  48,
  32,
  { fw: 3, fh: 2, bg: 1, desk: true },
  (c) => {
    top(c, 1, 9, 46, 10, P.white);
    c.h(3, 11, 42, P.offWhite);
    // Black steel frame: two columns, feet and a crossbar.
    legsDown(c, [6, 40], 21, 8, P.black, 2);
    c.h(6, 25, 36, P.charcoal);
    c.h(3, 29, 8, P.black);
    c.h(37, 29, 8, P.black);
    // Height buttons on the front edge.
    c.rect(38, 19, 4, 1, P.darkGrey);
    c.set(39, 19, P.ledGreen);
    c.outline(P.ink);
  },
);

item('OAK_DESK', 'Oak Desk', 'desks', 48, 32, { fw: 3, fh: 2, bg: 1, desk: true }, (c) => {
  top(c, 1, 9, 46, 10, P.oak);
  for (let x = 4; x < 46; x += 9) c.v(x, 10, 9, P.oakLight);
  c.h(2, 12, 44, P.oakLight);
  // Hairpin legs in black.
  for (const x of [4, 42]) {
    c.line(x, 21, x + 1, 29, P.black);
    c.line(x + 2, 21, x + 1, 29, P.black);
  }
  // A cable tray under the top.
  c.rect(14, 21, 20, 2, P.charcoal);
  c.outline(P.ink);
});

item('EXEC_DESK', 'Executive Desk', 'desks', 48, 32, { fw: 3, fh: 2, bg: 1, desk: true }, (c) => {
  top(c, 1, 8, 46, 11, P.walnut);
  c.rect(4, 10, 40, 7, P.walnutLight);
  c.rect(14, 11, 20, 5, mix(P.charcoal, P.walnut, 0.3)); // leather blotter
  c.h(14, 11, 20, P.charcoal);
  // Pedestals with drawers.
  for (const x of [2, 33]) {
    c.rect(x, 21, 13, 9, P.walnut);
    c.h(x, 21, 13, P.walnutLight);
    for (const y of [23, 26]) {
      c.h(x + 1, y + 2, 11, P.walnutDark);
      c.h(x + 5, y, 3, P.brass);
    }
  }
  c.rect(15, 21, 18, 3, P.walnutDark);
  c.outline(P.ink);
});

item('DRAFT_TABLE', 'Drafting Table', 'desks', 32, 32, { fw: 2, fh: 2, bg: 1, desk: true }, (c) => {
  // A tilted board with a sheet and rulers.
  c.rect(2, 6, 28, 14, P.white);
  c.h(2, 6, 28, P.offWhite);
  c.rect(4, 8, 22, 10, P.paper);
  for (let x = 6; x < 24; x += 4) c.v(x, 9, 8, mix(P.paper, P.blue, 0.25));
  c.h(5, 12, 19, mix(P.paper, P.blue, 0.4));
  c.line(6, 16, 22, 9, P.blue);
  c.rect(2, 19, 28, 2, P.chrome);
  c.rect(26, 9, 2, 8, P.yellow); // pencil holder
  // Chrome legs.
  legsDown(c, [5, 25], 21, 9, P.chrome, 2);
  c.h(5, 26, 22, P.grey);
  c.outline(P.ink);
});

item(
  'CONF_TABLE',
  'Conference Table',
  'desks',
  64,
  32,
  { fw: 4, fh: 2, bg: 0, desk: true },
  (c) => {
    // A long oval-ended oak table, seen from above.
    c.oval(10, 16, 8, 10, P.oakDark);
    c.oval(53, 16, 8, 10, P.oakDark);
    c.rect(10, 6, 43, 21, P.oakDark);
    c.oval(10, 14, 8, 10, P.oak);
    c.oval(53, 14, 8, 10, P.oak);
    c.rect(10, 4, 43, 21, P.oak);
    c.h(10, 4, 43, P.oakLight);
    for (let x = 12; x < 52; x += 10) c.v(x, 6, 17, P.oakLight);
    c.rect(26, 11, 12, 6, P.charcoal); // a cable hub with a speakerphone
    c.rect(28, 12, 8, 4, P.black);
    c.set(31, 13, P.ledGreen);
    c.rect(20, 27, 3, 4, P.black);
    c.rect(42, 27, 3, 4, P.black);
    c.outline(P.ink);
  },
);

item(
  'ROUND_TABLE',
  'Round Café Table',
  'desks',
  32,
  32,
  { fw: 2, fh: 2, bg: 0, desk: true },
  (c) => {
    c.oval(16, 13, 13, 8, P.lightGrey);
    c.oval(16, 12, 13, 8, P.marble);
    c.line(9, 9, 14, 14, P.marbleVein);
    c.line(18, 7, 24, 12, P.marbleVein);
    c.rect(15, 21, 3, 7, P.black);
    c.oval(16, 29, 6, 1.5, P.black);
    c.rect(19, 8, 3, 3, P.white); // a cup
    c.set(20, 9, P.coffee);
    c.outline(P.ink);
  },
);

item(
  'KITCHEN_ISLAND',
  'Kitchen Island',
  'desks',
  48,
  32,
  { fw: 3, fh: 2, bg: 0, desk: true },
  (c) => {
    c.rect(1, 3, 46, 12, P.marble);
    c.h(1, 3, 46, P.white);
    c.line(4, 6, 16, 12, P.marbleVein);
    c.line(28, 4, 40, 10, P.marbleVein);
    c.rect(1, 15, 46, 15, P.navy);
    c.h(1, 15, 46, P.navyLight);
    for (const x of [12, 24, 36]) c.v(x, 16, 14, shade(P.navy, 0.8));
    for (const x of [6, 18, 30, 42]) c.h(x - 2, 18, 4, P.brass);
    // Fruit bowl and a cup on top.
    c.oval(12, 8, 4, 2, P.white);
    c.set(11, 7, P.red);
    c.set(13, 7, P.yellow);
    c.set(12, 6, P.green);
    c.rect(34, 7, 3, 3, P.white);
    c.outline(P.ink);
  },
);

// ── Seats (front / back / side) ─────────────────────────────────────

/** A mesh task chair. */
function taskChair(view) {
  const c = canvas(16, 16);
  const mesh = P.black;
  const meshL = P.charcoal;
  if (view === 'front') {
    c.rect(4, 1, 8, 7, mesh);
    c.dots(5, 2, 6, 5, meshL, 2);
    c.rect(3, 8, 10, 3, P.charcoal);
    c.h(3, 8, 10, P.darkGrey);
    c.v(2, 7, 3, P.darkGrey);
    c.v(13, 7, 3, P.darkGrey);
  } else if (view === 'back') {
    c.rect(4, 1, 8, 8, mesh);
    c.dots(5, 2, 6, 6, meshL, 2);
    c.h(4, 1, 8, P.darkGrey);
    c.rect(3, 9, 10, 2, P.charcoal);
  } else {
    c.rect(3, 1, 3, 8, mesh);
    c.v(4, 2, 6, meshL);
    c.rect(5, 8, 8, 3, P.charcoal);
    c.h(5, 8, 8, P.darkGrey);
    c.h(7, 6, 5, P.darkGrey);
  }
  c.v(7, 11, 2, P.chrome);
  c.h(3, 13, 10, P.darkGrey);
  c.set(3, 14, P.black);
  c.set(12, 14, P.black);
  c.set(7, 14, P.black);
  c.outline(P.ink);
  return c;
}
group('TASK_CHAIR', 'Task Chair', 'chairs', {
  front: { w: 16, h: 16, fw: 1, fh: 1, draw: () => taskChair('front') },
  back: { w: 16, h: 16, fw: 1, fh: 1, draw: () => taskChair('back') },
  side: { w: 16, h: 16, fw: 1, fh: 1, draw: () => taskChair('side') },
});

/** A soft lounge armchair. */
function armchair(view, col) {
  const c = canvas(16, 16);
  const light = shade(col, 1.15);
  if (view === 'front') {
    cushion(c, 2, 1, 12, 7, col);
    c.rect(1, 6, 3, 7, shade(col, 0.88));
    c.rect(12, 6, 3, 7, shade(col, 0.88));
    cushion(c, 4, 7, 8, 5, light);
  } else if (view === 'back') {
    cushion(c, 2, 2, 12, 10, col);
    c.h(3, 4, 10, shade(col, 0.9));
  } else {
    cushion(c, 2, 1, 4, 11, col);
    cushion(c, 5, 6, 9, 6, light);
    c.rect(6, 5, 7, 2, shade(col, 0.88));
  }
  for (const x of [3, 12]) c.rect(x, 13, 1, 2, P.walnutDark);
  c.outline(P.ink);
  return c;
}
group('ARMCHAIR', 'Lounge Armchair', 'chairs', {
  front: { w: 16, h: 16, fw: 1, fh: 1, draw: () => armchair('front', P.mustard) },
  back: { w: 16, h: 16, fw: 1, fh: 1, draw: () => armchair('back', P.mustard) },
  side: { w: 16, h: 16, fw: 1, fh: 1, draw: () => armchair('side', P.mustard) },
});

/** A modular sofa in soft grey fabric (2 wide; the side view is 2 tall). */
function modSofa(view) {
  const col = P.fabricGrey;
  const light = P.fabricGreyLight;
  if (view === 'side') {
    const c = canvas(16, 32);
    cushion(c, 2, 2, 4, 27, col);
    cushion(c, 5, 3, 9, 12, light);
    cushion(c, 5, 15, 9, 12, light);
    c.rect(6, 1, 8, 2, col);
    c.rect(6, 28, 8, 2, col);
    c.outline(P.ink);
    return c;
  }
  const c = canvas(32, 16);
  if (view === 'front') {
    cushion(c, 1, 1, 30, 6, col);
    cushion(c, 3, 6, 13, 6, light);
    cushion(c, 16, 6, 13, 6, light);
    c.rect(1, 5, 3, 8, col);
    c.rect(28, 5, 3, 8, col);
    c.rect(10, 2, 5, 4, P.terracotta); // a throw pillow
    c.h(10, 2, 5, P.terracottaLight);
  } else {
    cushion(c, 1, 2, 30, 10, col);
    c.h(2, 4, 28, shade(col, 0.9));
    c.v(16, 3, 8, shade(col, 0.85));
  }
  c.set(3, 13, P.black);
  c.set(28, 13, P.black);
  c.outline(P.ink);
  return c;
}
group('MOD_SOFA', 'Modular Sofa', 'chairs', {
  front: { w: 32, h: 16, fw: 2, fh: 1, draw: () => modSofa('front') },
  back: { w: 32, h: 16, fw: 2, fh: 1, draw: () => modSofa('back') },
  side: { w: 16, h: 32, fw: 1, fh: 2, draw: () => modSofa('side') },
});

/** A leather visitor chair for meeting rooms. */
function meetChair(view) {
  const c = canvas(16, 16);
  const col = P.cognac;
  if (view === 'front') {
    cushion(c, 4, 1, 8, 7, col);
    cushion(c, 3, 7, 10, 4, P.cognacLight);
  } else if (view === 'back') {
    cushion(c, 4, 1, 8, 9, col);
    c.h(4, 3, 8, shade(col, 0.9));
  } else {
    cushion(c, 4, 1, 3, 9, col);
    cushion(c, 5, 7, 8, 4, P.cognacLight);
  }
  c.v(5, 11, 3, P.chrome);
  c.v(10, 11, 3, P.chrome);
  c.h(4, 14, 8, P.chrome);
  c.outline(P.ink);
  return c;
}
group('MEETING_CHAIR', 'Meeting Chair', 'chairs', {
  front: { w: 16, h: 16, fw: 1, fh: 1, draw: () => meetChair('front') },
  back: { w: 16, h: 16, fw: 1, fh: 1, draw: () => meetChair('back') },
  side: { w: 16, h: 16, fw: 1, fh: 1, draw: () => meetChair('side') },
});

item('BAR_STOOL', 'Bar Stool', 'chairs', 16, 16, { fw: 1, fh: 1, bg: 0 }, (c) => {
  c.oval(8, 4, 5, 2.5, P.oak);
  c.h(4, 3, 8, P.oakLight);
  c.v(5, 6, 8, P.black);
  c.v(10, 6, 8, P.black);
  c.h(5, 10, 6, P.black);
  c.outline(P.ink);
});

// ── Screens & tech (stand on desks) ────────────────────────────────

item(
  'DUAL_MONITOR',
  'Dual Monitors',
  'electronics',
  32,
  32,
  { fw: 2, fh: 2, bg: 1, surface: true },
  (c) => {
    monitor(c, 1, 10, 15, 10, true);
    monitor(c, 16, 10, 15, 10, true);
    c.rect(6, 25, 20, 3, P.lightGrey); // keyboard
    c.dots(7, 26, 18, 1, P.grey, 2);
    c.rect(27, 25, 3, 3, P.lightGrey); // mouse
    c.outline(P.ink);
  },
);

item('LAPTOP', 'Laptop', 'electronics', 16, 16, { fw: 1, fh: 1, bg: 0, surface: true }, (c) => {
  c.rect(2, 3, 12, 8, P.chrome);
  c.rect(3, 4, 10, 6, P.screenOn);
  c.h(4, 5, 6, P.screenLight);
  c.rect(1, 11, 14, 3, P.lightGrey);
  c.dots(2, 12, 12, 1, P.grey, 2);
  c.outline(P.ink);
});

item(
  'ALL_IN_ONE',
  'All-in-One Computer',
  'electronics',
  16,
  32,
  { fw: 1, fh: 2, bg: 1, surface: true },
  (c) => {
    c.rect(1, 9, 14, 11, P.offWhite);
    c.rect(2, 10, 12, 8, P.screenOn);
    c.h(3, 11, 7, P.screenLight);
    c.h(3, 13, 5, P.screenLight);
    c.rect(7, 20, 2, 4, P.chrome);
    c.h(4, 24, 8, P.chrome);
    c.rect(3, 27, 10, 2, P.white);
    c.outline(P.ink);
  },
);

item('PRINTER', 'Office Printer', 'electronics', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  c.rect(2, 8, 28, 8, P.offWhite);
  c.h(2, 8, 28, P.white);
  c.rect(8, 6, 14, 3, P.paper); // paper out
  c.rect(4, 10, 6, 3, P.darkGrey); // control screen
  c.set(5, 11, P.ledGreen);
  c.rect(2, 16, 28, 13, P.lightGrey);
  for (const y of [19, 23]) c.h(4, y, 24, P.grey);
  c.h(12, 21, 8, P.darkGrey);
  c.h(12, 25, 8, P.darkGrey);
  c.outline(P.ink);
});

item('TV_STAND', 'TV on a Stand', 'electronics', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  c.rect(1, 2, 30, 17, P.black);
  c.rect(2, 3, 28, 15, P.screenOn);
  // A sales chart on the screen.
  c.line(4, 15, 10, 11, P.green);
  c.line(10, 11, 16, 13, P.green);
  c.line(16, 13, 26, 5, P.green);
  for (let x = 4; x < 28; x += 5) c.v(x, 16, 1, P.screenLight);
  c.rect(15, 19, 2, 7, P.charcoal);
  c.rect(6, 26, 20, 4, P.walnut);
  c.h(6, 26, 20, P.walnutLight);
  c.outline(P.ink);
});

// ── Storage & everyday kit ─────────────────────────────────────────

item('LOCKERS', 'Lockers', 'storage', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  c.rect(1, 2, 30, 28, P.sage);
  for (const x of [1, 11, 21]) {
    c.rect(x + 1, 3, 8, 26, P.sageLight);
    for (let y = 5; y < 10; y += 2) c.h(x + 3, y, 4, P.sage);
    c.rect(x + 7, 14, 1, 3, P.chrome);
  }
  c.set(13, 12, P.yellow); // a sticky note
  c.outline(P.ink);
});

item('TALL_BOOKCASE', 'Tall Bookcase', 'storage', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  c.rect(1, 1, 30, 29, P.oakDark);
  const books = [P.navy, P.terracotta, P.mustard, P.sage, P.offWhite, P.charcoal, P.cognac];
  for (const [i, y] of [3, 10, 17, 24].entries()) {
    c.rect(2, y, 28, 6, P.walnutDark);
    let x = 3;
    let k = i * 2;
    while (x < 28) {
      const w = 2 + ((k * 7) % 3);
      const h = 4 + ((k * 3) % 3);
      c.rect(x, y + 6 - h, w, h, books[k % books.length]);
      c.h(x, y + 6 - h, w, shade(books[k % books.length], 1.2));
      x += w + (k % 4 === 3 ? 3 : 0);
      k++;
    }
    c.h(1, y + 6, 30, P.oak);
  }
  c.outline(P.ink);
});

item('MAIL_SHELF', 'Mail Pigeonholes', 'storage', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  c.rect(1, 4, 30, 20, P.oak);
  for (let y = 0; y < 3; y++)
    for (let x = 0; x < 5; x++) {
      c.rect(2 + x * 6, 5 + y * 6, 5, 5, P.oakDark);
      if ((x + y) % 2 === 0) c.rect(3 + x * 6, 7 + y * 6, 3, 3, P.paper);
    }
  c.rect(1, 24, 30, 6, P.oakDark);
  c.h(1, 24, 30, P.oakLight);
  c.outline(P.ink);
});

item('FILE_BOXES', 'Archive Boxes', 'storage', 16, 16, { fw: 1, fh: 1, bg: 0 }, (c) => {
  for (const [x, y] of [
    [1, 7],
    [8, 7],
    [4, 1],
  ]) {
    c.rect(x, y, 7, 6, P.paper);
    c.h(x, y, 7, P.white);
    c.rect(x + 2, y + 2, 3, 2, P.white);
    c.h(x, y + 5, 7, mix(P.paper, P.cognac, 0.4));
  }
  c.outline(P.ink);
});

item('COAT_RACK', 'Coat Rack', 'misc', 16, 32, { fw: 1, fh: 2, bg: 1 }, (c) => {
  c.v(7, 4, 25, P.walnut);
  c.v(8, 4, 25, P.walnutDark);
  c.h(5, 4, 6, P.walnut);
  c.rect(3, 6, 4, 9, P.navy); // a coat
  c.rect(9, 6, 4, 7, P.mustard); // a scarf
  c.v(10, 13, 4, P.mustard);
  c.h(4, 29, 8, P.walnutDark);
  c.outline(P.ink);
});

item('WHITEBOARD', 'Rolling Whiteboard', 'misc', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  c.rect(1, 2, 30, 18, P.chrome);
  c.rect(2, 3, 28, 16, P.white);
  // A flow chart: three boxes and arrows.
  c.box(4, 5, 7, 4, P.white, P.blue);
  c.box(19, 5, 8, 4, P.white, P.red);
  c.box(11, 13, 8, 4, P.white, P.green);
  c.h(11, 7, 8, P.blue);
  c.line(23, 9, 17, 13, P.red);
  c.rect(3, 19, 26, 1, P.grey); // tray
  c.set(5, 18, P.red);
  c.set(7, 18, P.blue);
  c.v(4, 20, 8, P.chrome);
  c.v(27, 20, 8, P.chrome);
  c.h(2, 28, 6, P.darkGrey);
  c.h(24, 28, 6, P.darkGrey);
  c.outline(P.ink);
});

item('WATER_COOLER', 'Water Cooler', 'misc', 16, 32, { fw: 1, fh: 2, bg: 1 }, (c) => {
  c.oval(8, 5, 4, 4, mix(P.glass, P.blue, 0.3));
  c.rect(4, 5, 8, 4, mix(P.glass, P.blue, 0.3));
  c.v(6, 3, 5, P.white);
  c.rect(3, 10, 10, 18, P.offWhite);
  c.h(3, 10, 10, P.white);
  c.rect(5, 14, 6, 4, P.darkGrey);
  c.set(6, 15, P.blue);
  c.set(9, 15, P.red);
  c.h(4, 28, 8, P.grey);
  c.outline(P.ink);
});

item('RECYCLE', 'Recycling Bins', 'misc', 16, 16, { fw: 1, fh: 1, bg: 0 }, (c) => {
  for (const [x, col] of [
    [1, P.blue],
    [6, P.green],
    [11, P.yellow],
  ]) {
    c.rect(x, 4, 4, 10, col);
    c.h(x, 4, 4, shade(col, 1.25));
    c.h(x + 1, 6, 2, P.charcoal);
  }
  c.outline(P.ink);
});

item('PHONE_BOOTH', 'Focus Phone Booth', 'misc', 32, 48, { fw: 2, fh: 3, bg: 2 }, (c) => {
  c.rect(1, 1, 30, 44, P.charcoal);
  c.rect(1, 1, 30, 3, P.darkGrey);
  c.set(15, 2, P.ledGreen); // free light
  // Glass door with a felt-lined inside.
  c.rect(4, 5, 24, 36, P.sage);
  c.rect(5, 6, 22, 34, mix(P.glass, P.sage, 0.55));
  c.line(7, 8, 13, 20, P.white);
  c.line(9, 8, 15, 20, mix(P.white, P.glass, 0.5));
  c.rect(8, 27, 16, 2, P.oak); // little shelf
  c.rect(10, 25, 5, 2, P.offWhite); // laptop on it
  c.v(24, 20, 6, P.chrome); // handle
  c.rect(1, 41, 30, 4, P.darkGrey);
  c.outline(P.ink);
});

item('BIKE_RACK', 'Bike Rack', 'misc', 32, 16, { fw: 2, fh: 1, bg: 0 }, (c) => {
  // A bike leaning on a steel hoop.
  c.oval(8, 10, 5, 4, P.charcoal);
  c.oval(8, 10, 3, 2, null);
  c.oval(23, 10, 5, 4, P.charcoal);
  c.oval(23, 10, 3, 2, null);
  c.line(8, 10, 15, 5, P.teal);
  c.line(15, 5, 23, 10, P.teal);
  c.line(15, 5, 15, 10, P.teal);
  c.h(12, 4, 6, P.black);
  c.line(8, 10, 15, 10, P.teal);
  c.v(4, 3, 11, P.chrome);
  c.v(27, 3, 11, P.chrome);
  c.h(4, 3, 24, P.chrome);
  c.outline(P.ink);
});

item('ARCH_MODEL', 'Architecture Model', 'decor', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  // A white card model of towers on a wooden base, under nothing.
  c.rect(1, 22, 30, 7, P.oak);
  c.h(1, 22, 30, P.oakLight);
  c.rect(1, 18, 30, 4, P.offWhite);
  for (const [x, w, h] of [
    [3, 5, 6],
    [9, 6, 14],
    [16, 4, 9],
    [21, 7, 11],
  ]) {
    c.rect(x, 18 - h, w, h, P.white);
    c.v(x + w - 1, 18 - h, h, P.lightGrey);
    for (let y = 18 - h + 2; y < 17; y += 2) c.h(x + 1, y, w - 2, P.offWhite);
  }
  c.oval(29, 17, 2, 2, P.leaf);
  c.oval(2, 19, 1.5, 1.5, P.leaf);
  c.outline(P.ink);
});

item('COFFEE_STATION', 'Coffee Station', 'misc', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  c.rect(1, 14, 30, 16, P.walnut);
  c.rect(1, 12, 30, 3, P.marble);
  c.h(1, 12, 30, P.white);
  // Espresso machine, grinder and cups.
  c.rect(3, 2, 13, 10, P.chrome);
  c.rect(4, 3, 11, 4, P.lightGrey);
  c.set(6, 4, P.ledRed);
  c.set(8, 4, P.ledGreen);
  c.rect(6, 8, 2, 3, P.black);
  c.rect(11, 8, 2, 3, P.black);
  c.rect(19, 4, 4, 8, P.black);
  c.rect(19, 2, 4, 3, mix(P.glass, P.coffee, 0.6));
  c.rect(25, 9, 3, 3, P.white);
  c.rect(28, 9, 2, 3, P.terracotta);
  for (const x of [8, 22]) c.h(x - 2, 20, 4, P.brass);
  c.v(16, 15, 15, P.walnutDark);
  c.outline(P.ink);
});

// ── Plants ─────────────────────────────────────────────────────────

item('FIDDLE_FIG', 'Fiddle-Leaf Fig', 'decor', 16, 32, { fw: 1, fh: 2, bg: 1 }, (c) => {
  c.v(8, 10, 14, P.walnutDark);
  leaves(c, [
    [5, 5, 3, 3],
    [11, 4, 3, 3],
    [8, 9, 3, 3],
    [4, 12, 3, 3],
    [12, 13, 3, 3],
    [8, 2, 3, 2],
  ]);
  pot(c, 8, 30, 10, 7, P.potWhite);
  c.outline(P.ink);
});

item('SNAKE_PLANT', 'Snake Plant', 'decor', 16, 16, { fw: 1, fh: 1, bg: 0 }, (c) => {
  for (const [x, top] of [
    [4, 2],
    [6, 0],
    [8, 3],
    [10, 1],
    [12, 4],
  ]) {
    c.rect(x, top, 2, 10 - top, P.leafDark);
    c.v(x, top + 1, 8 - top, P.leafLight);
    c.set(x + 1, top, P.mustardLight);
  }
  pot(c, 8, 16, 10, 5, P.terracotta);
  c.outline(P.ink);
});

item('MONSTERA', 'Monstera', 'decor', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  for (const [x, y] of [
    [16, 22],
    [10, 20],
    [22, 20],
  ])
    c.line(16, 26, x, y - 8, P.leafDark);
  leaves(c, [
    [9, 10, 6, 5],
    [22, 9, 6, 5],
    [16, 5, 6, 4],
    [12, 16, 5, 4],
    [21, 16, 5, 4],
  ]);
  // The leaf splits that make it a monstera.
  for (const [x, y] of [
    [7, 10],
    [24, 9],
    [16, 4],
    [10, 16],
    [23, 16],
  ])
    c.line(x, y, x + 2, y + 2, P.leafDark);
  pot(c, 16, 31, 14, 8, P.charcoal);
  c.outline(P.ink);
});

item('PLANTER_DIVIDER', 'Planter Divider', 'decor', 32, 32, { fw: 2, fh: 2, bg: 1 }, (c) => {
  leaves(c, [
    [5, 10, 4, 5],
    [12, 8, 4, 6],
    [20, 9, 4, 5],
    [27, 11, 4, 4],
    [9, 15, 4, 3],
    [24, 16, 4, 3],
  ]);
  c.rect(1, 19, 30, 10, P.oak);
  c.h(1, 19, 30, P.oakLight);
  for (let x = 4; x < 30; x += 5) c.v(x, 20, 9, P.oakDark);
  c.outline(P.ink);
});

// ── Wall pieces (the bottom row hangs on a wall tile) ──────────────

item('WALL_TV', 'Wall TV', 'wall', 32, 32, { fw: 2, fh: 2, bg: 0, wall: true }, (c) => {
  c.rect(1, 6, 30, 18, P.black);
  c.rect(2, 7, 28, 16, P.screen);
  // A video call: four faces.
  for (const [x, y, col] of [
    [3, 8, P.navyLight],
    [16, 8, P.sageLight],
    [3, 15, P.terracottaLight],
    [16, 15, P.mustardLight],
  ]) {
    c.rect(x, y, 12, 6, col);
    c.oval(x + 6, y + 3, 2, 2, mix(col, P.cognacLight, 0.7));
    c.rect(x + 3, y + 5, 6, 1, shade(col, 0.7));
  }
  c.outline(P.ink);
});

item(
  'PROJECTOR_SCREEN',
  'Projector Screen',
  'wall',
  48,
  32,
  { fw: 3, fh: 2, bg: 0, wall: true },
  (c) => {
    c.rect(1, 3, 46, 3, P.darkGrey);
    c.rect(3, 6, 42, 20, P.white);
    c.h(3, 6, 42, P.offWhite);
    // A slide: a title and a bar chart.
    c.h(7, 9, 16, P.navy);
    for (const [i, h] of [5, 8, 6, 11, 13].entries())
      c.rect(9 + i * 6, 23 - h, 4, h, i === 4 ? P.terracotta : P.navyLight);
    c.h(7, 23, 34, P.grey);
    c.outline(P.ink);
  },
);

item('WORLD_CLOCKS', 'World Clocks', 'wall', 48, 16, { fw: 3, fh: 1, bg: 0, wall: true }, (c) => {
  for (const [i, [hx, hy]] of [
    [0, -3],
    [3, 0],
    [-2, 2],
  ].entries()) {
    const cx = 8 + i * 16;
    c.oval(cx, 7, 5, 5, P.white);
    c.v(cx, 7, 1, P.black);
    c.line(cx, 7, cx + hx, 7 + hy, P.black);
    c.line(cx, 7, cx, 4, P.charcoal);
    c.h(cx - 3, 14, 6, P.darkGrey);
  }
  c.outline(P.ink);
});

item('FRAMED_PRINT', 'Framed Print', 'wall', 16, 32, { fw: 1, fh: 2, bg: 0, wall: true }, (c) => {
  c.rect(2, 4, 12, 22, P.black);
  c.rect(3, 5, 10, 20, P.offWhite);
  // Abstract shapes: a sun and two hills.
  c.oval(8, 11, 3, 3, P.terracotta);
  c.oval(5, 22, 5, 4, P.sage);
  c.oval(12, 23, 4, 3, P.navyLight);
  c.rect(3, 25, 10, 1, P.black);
  c.outline(P.ink);
});

item('MOOD_BOARD', 'Mood Board', 'wall', 32, 32, { fw: 2, fh: 2, bg: 0, wall: true }, (c) => {
  c.rect(1, 4, 30, 22, P.cognacLight);
  c.dots(2, 5, 28, 20, P.cognac, 3);
  for (const [x, y, w, h, col] of [
    [3, 6, 8, 6, P.navyLight],
    [13, 7, 6, 8, P.white],
    [21, 6, 8, 5, P.terracottaLight],
    [4, 15, 7, 8, P.sageLight],
    [20, 14, 9, 9, P.mustardLight],
    [13, 17, 5, 5, P.yellow],
  ]) {
    c.rect(x, y, w, h, col);
    c.set(x + Math.floor(w / 2), y, P.red);
  }
  c.rect(1, 4, 30, 1, P.oakDark);
  c.outline(P.ink);
});

item('BLUEPRINT', 'Framed Blueprint', 'wall', 32, 32, { fw: 2, fh: 2, bg: 0, wall: true }, (c) => {
  c.rect(1, 5, 30, 20, P.oakDark);
  c.rect(2, 6, 28, 18, mix(P.blue, P.navy, 0.5));
  c.dots(3, 7, 26, 16, mix(P.blue, P.navy, 0.3), 4);
  // A floor plan in white lines.
  c.rect(5, 9, 22, 1, P.white);
  c.rect(5, 21, 22, 1, P.white);
  c.rect(5, 9, 1, 13, P.white);
  c.rect(26, 9, 1, 13, P.white);
  c.v(15, 9, 7, P.white);
  c.h(15, 15, 6, P.white);
  c.line(6, 21, 9, 18, P.white);
  c.outline(P.ink);
});

item('TICKER', 'Stock Ticker', 'wall', 48, 16, { fw: 3, fh: 1, bg: 0, wall: true }, (c) => {
  c.rect(1, 4, 46, 9, P.black);
  c.rect(2, 5, 44, 7, mix(P.black, P.screen, 0.4));
  // Up and down arrows with little bars of "numbers".
  const marks = [P.ledGreen, P.ledRed, P.ledGreen, P.ledGreen, P.ledRed, P.ledAmber];
  for (const [i, col] of marks.entries()) {
    const x = 3 + i * 7;
    c.h(x, 8, 4, P.lightGrey);
    if (col === P.ledRed) c.line(x + 5, 6, x + 5, 10, col);
    else c.line(x + 5, 10, x + 5, 6, col);
    c.set(x + 4, col === P.ledRed ? 9 : 7, col);
    c.set(x + 6, col === P.ledRed ? 9 : 7, col);
  }
  c.outline(P.ink);
});

// One tile tall, for walls between rooms (a taller piece would stand in the
// room behind the wall).
item(
  'FRAME_TRIO',
  'Three Small Frames',
  'wall',
  48,
  16,
  { fw: 3, fh: 1, bg: 0, wall: true },
  (c) => {
    for (const [i, col] of [P.sageLight, P.terracottaLight, P.navyLight].entries()) {
      const x = 3 + i * 15;
      c.rect(x, 3, 12, 10, P.black);
      c.rect(x + 1, 4, 10, 8, P.offWhite);
      c.oval(x + 6, 8, 3, 2, col);
    }
    c.outline(P.ink);
  },
);

item('SLIM_TV', 'Slim Wall Screen', 'wall', 32, 16, { fw: 2, fh: 1, bg: 0, wall: true }, (c) => {
  c.rect(1, 2, 30, 12, P.black);
  c.rect(2, 3, 28, 10, P.screen);
  for (const [i, h] of [3, 5, 4, 7, 8].entries())
    c.rect(5 + i * 5, 11 - h, 3, h, i === 4 ? P.green : P.screenLight);
  c.outline(P.ink);
});

item('EXIT_SIGN', 'Exit Sign', 'wall', 16, 16, { fw: 1, fh: 1, bg: 0, wall: true }, (c) => {
  c.rect(1, 4, 14, 8, P.green);
  c.rect(2, 5, 12, 6, mix(P.green, P.white, 0.15));
  // A running figure and an arrow, in white.
  c.oval(5, 6, 1, 1, P.white);
  c.line(5, 7, 4, 9, P.white);
  c.line(4, 9, 3, 10, P.white);
  c.line(4, 9, 6, 10, P.white);
  c.line(4, 8, 7, 7, P.white);
  c.h(9, 8, 4, P.white);
  c.set(12, 7, P.white);
  c.set(12, 9, P.white);
  c.outline(P.ink);
});

item('NOTICE_BOARD', 'Notice Board', 'wall', 32, 32, { fw: 2, fh: 2, bg: 0, wall: true }, (c) => {
  c.rect(1, 6, 30, 20, P.oak);
  c.rect(2, 7, 28, 18, P.cognacLight);
  for (const [x, y, col] of [
    [4, 9, P.white],
    [12, 8, P.yellow],
    [20, 10, P.white],
    [6, 16, mix(P.blue, P.white, 0.6)],
    [15, 15, P.white],
    [23, 17, P.yellow],
  ]) {
    c.rect(x, y, 6, 7, col);
    c.h(x + 1, y + 3, 4, P.grey);
    c.h(x + 1, y + 5, 3, P.grey);
    c.set(x + 3, y, P.red);
  }
  c.outline(P.ink);
});

// ── Desk clutter (stands on desks) ─────────────────────────────────

item(
  'DESK_PLANT',
  'Desk Succulent',
  'decor',
  16,
  16,
  { fw: 1, fh: 1, bg: 0, surface: true },
  (c) => {
    c.oval(8, 7, 3, 2, P.leafDark);
    c.oval(6, 6, 1.5, 2, P.leaf);
    c.oval(10, 6, 1.5, 2, P.leaf);
    c.oval(8, 5, 1.5, 2, P.leafLight);
    pot(c, 8, 13, 6, 4, P.terracotta);
    c.outline(P.ink);
  },
);

item('PAPER_TRAY', 'Paper Tray', 'misc', 16, 16, { fw: 1, fh: 1, bg: 0, surface: true }, (c) => {
  for (const y of [5, 9]) {
    c.rect(2, y, 12, 3, P.charcoal);
    c.rect(3, y - 1, 10, 2, P.paper);
    c.h(3, y - 1, 10, P.white);
  }
  c.rect(11, 2, 3, 2, P.yellow);
  c.outline(P.ink);
});

item('PEN_CUP', 'Pens & Mug', 'misc', 16, 16, { fw: 1, fh: 1, bg: 0, surface: true }, (c) => {
  c.rect(3, 7, 4, 6, P.charcoal);
  c.v(4, 4, 3, P.red);
  c.v(5, 3, 4, P.blue);
  c.v(6, 5, 2, P.yellow);
  c.rect(9, 8, 4, 5, P.white);
  c.v(13, 9, 2, P.white);
  c.h(9, 8, 4, P.coffee);
  c.outline(P.ink);
});

item('PHOTO_FRAME', 'Photo Frame', 'decor', 16, 16, { fw: 1, fh: 1, bg: 0, surface: true }, (c) => {
  c.rect(4, 4, 8, 9, P.oak);
  c.rect(5, 5, 6, 7, mix(P.blue, P.white, 0.6));
  c.oval(8, 10, 3, 2, P.leaf);
  c.oval(8, 7, 1, 1, P.cognacLight);
  c.outline(P.ink);
});

// ── Write everything ───────────────────────────────────────────────

const base = (it) => ({
  name: it.name,
  category: it.category,
  canPlaceOnWalls: !!it.wall,
  canPlaceOnSurfaces: !!it.surface,
});

for (const it of ITEMS) {
  const c = canvas(it.w, it.h);
  it.draw(c);
  writeItem(
    OUT,
    it.id,
    {
      ...base(it),
      type: 'asset',
      backgroundTiles: it.bg,
      width: it.w,
      height: it.h,
      footprintW: it.fw,
      footprintH: it.fh,
      file: `${it.id}.png`,
    },
    { [it.id]: c },
  );
}

for (const g of GROUPS) {
  const sprites = {};
  const members = [];
  for (const [view, v] of Object.entries(g.views)) {
    const id = `${g.id}_${view.toUpperCase()}`;
    sprites[id] = v.draw();
    members.push({
      type: 'asset',
      id,
      file: `${id}.png`,
      width: v.w,
      height: v.h,
      footprintW: v.fw,
      footprintH: v.fh,
      orientation: view,
      ...(view === 'side' ? { mirrorSide: true } : {}),
    });
  }
  writeItem(
    OUT,
    g.id,
    {
      ...base(g),
      type: 'group',
      groupType: 'rotation',
      rotationScheme: '3-way-mirror',
      backgroundTiles: 0,
      members,
    },
    sprites,
  );
}
console.log(`Wrote ${ITEMS.length} pieces and ${GROUPS.length} seat sets to ${OUT}`);
