import type { ModelBox } from '../furnitureModels.js';
import P from './officePalette.json';

/**
 * Torovia Office: 3D models for the TO_ furniture pack
 * (scripts/torovia-office-furniture.mjs draws the 2D sprites).
 *
 * Same rules as furnitureModels.ts: built facing front (+z), centred on the
 * footprint, standing on y = 0, one unit = one tile. `width` and `depth` are the
 * footprint the piece stands on (desks keep their whole footprint, everything
 * else loses its background rows). Colours come from officePalette.json, the
 * file the sprites are drawn from, so the 2D and 3D views match.
 *
 * Seats are not modelled here: they use the office's own chair, sofa and stool
 * models (see realOfficeKind), so agents sit in them at the usual height.
 */

type Recipe = (width: number, depth: number) => ModelBox[];

/** What a TO_ type is drawn as in 3D. */
export type RealOfficeKind =
  'realDesk' | 'realOffice' | 'wallPicture' | 'officeChair' | 'cushionedChair' | 'sofa' | 'stool';

/** Desk and table tops sit at the office's usual desk height. */
const TOP = 0.75;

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

/** A screen face that glows a little. */
const screen = (x: number, y: number, z: number, w: number, h: number): ModelBox =>
  b(x, y, z, w, h, 0.02, P.screenOn, { glow: true });

/** Four square legs under a top of size w x d. */
function legs(w: number, d: number, h: number, size: number, color: string): ModelBox[] {
  const x = w / 2 - size / 2 - 0.04;
  const z = d / 2 - size / 2 - 0.04;
  return [-1, 1].flatMap((sx) => [-1, 1].map((sz) => b(sx * x, 0, sz * z, size, h, size, color)));
}

/** A plant pot with leaf blocks above it. */
function pottedPlant(
  potW: number,
  potH: number,
  potColor: string,
  leafY: number,
  r: number,
): ModelBox[] {
  return [
    b(0, 0, 0, potW, potH, potW, potColor),
    b(0, potH, 0, potW * 0.8, 0.02, potW * 0.8, P.coffee),
    b(0, leafY, 0, r * 2, r * 1.2, r * 2, P.leafDark),
    b(-r * 0.3, leafY + r * 0.6, r * 0.2, r * 1.5, r, r * 1.5, P.leaf),
    b(r * 0.3, leafY + r * 1.2, -r * 0.2, r, r * 0.7, r, P.leafLight),
  ];
}

const DESKS: Record<string, Recipe> = {
  STANDING_DESK: (w, d) => [
    b(0, TOP - 0.05, 0, w - 0.1, 0.05, d - 0.2, P.white),
    b(-(w / 2 - 0.35), 0, 0, 0.1, TOP - 0.05, 0.12, P.black),
    b(w / 2 - 0.35, 0, 0, 0.1, TOP - 0.05, 0.12, P.black),
    b(-(w / 2 - 0.35), 0, 0, 0.12, 0.04, d - 0.4, P.black),
    b(w / 2 - 0.35, 0, 0, 0.12, 0.04, d - 0.4, P.black),
    b(0, 0.35, 0, w - 0.8, 0.06, 0.06, P.charcoal),
    b(w / 2 - 0.6, TOP - 0.08, d / 2 - 0.12, 0.14, 0.03, 0.04, P.darkGrey),
    b(w / 2 - 0.6, TOP - 0.06, d / 2 - 0.095, 0.03, 0.01, 0.01, P.ledGreen, { glow: true }),
  ],
  OAK_DESK: (w, d) => [
    b(0, TOP - 0.06, 0, w - 0.1, 0.06, d - 0.2, P.oak),
    b(0, TOP - 0.01, 0, w - 0.14, 0.01, d - 0.24, P.oakLight),
    ...legs(w - 0.2, d - 0.3, TOP - 0.06, 0.05, P.black),
    b(0, TOP - 0.16, -0.2, w - 1.2, 0.06, 0.24, P.charcoal),
  ],
  EXEC_DESK: (w, d) => [
    b(0, TOP - 0.07, 0, w - 0.06, 0.07, d - 0.14, P.walnut),
    b(0, TOP - 0.005, 0.1, 1, 0.01, 0.5, P.charcoal),
    // Two pedestals of drawers and a modesty panel.
    ...[-1, 1].flatMap((s) => [
      b(s * (w / 2 - 0.45), 0, 0, 0.8, TOP - 0.07, d - 0.3, P.walnutDark),
      b(s * (w / 2 - 0.45), 0.22, (d - 0.3) / 2 + 0.005, 0.7, 0.01, 0.01, P.walnutLight),
      b(s * (w / 2 - 0.45), 0.46, (d - 0.3) / 2 + 0.005, 0.7, 0.01, 0.01, P.walnutLight),
      b(s * (w / 2 - 0.45), 0.34, (d - 0.3) / 2 + 0.01, 0.16, 0.02, 0.02, P.brass),
      b(s * (w / 2 - 0.45), 0.58, (d - 0.3) / 2 + 0.01, 0.16, 0.02, 0.02, P.brass),
    ]),
    b(0, 0.2, -(d - 0.3) / 2 + 0.05, w - 1.7, TOP - 0.27, 0.04, P.walnutDark),
  ],
  DRAFT_TABLE: (w, d) => [
    ...legs(w - 0.3, d - 0.4, TOP - 0.05, 0.05, P.chrome),
    b(0, 0.3, 0, w - 0.4, 0.04, 0.04, P.grey),
    // A tilted board: three steps rising toward the back.
    b(0, TOP - 0.05, 0.3, w - 0.2, 0.05, 0.5, P.white),
    b(0, TOP, -0.15, w - 0.2, 0.06, 0.45, P.white),
    b(0, TOP + 0.06, -0.55, w - 0.2, 0.06, 0.4, P.white),
    b(-0.1, TOP + 0.01, 0.0, 0.9, 0.01, 0.6, P.paper),
    b(-0.1, TOP + 0.02, 0.05, 0.7, 0.01, 0.02, P.blue),
    b(w / 2 - 0.25, TOP, 0.35, 0.08, 0.12, 0.08, P.yellow),
  ],
  CONF_TABLE: (w, d) => [
    b(0, TOP - 0.06, 0, w - 0.4, 0.06, d - 0.3, P.oak),
    b(-(w / 2 - 0.25), TOP - 0.06, 0, 0.3, 0.06, d - 0.6, P.oak),
    b(w / 2 - 0.25, TOP - 0.06, 0, 0.3, 0.06, d - 0.6, P.oak),
    b(0, TOP, 0, w - 0.5, 0.005, d - 0.4, P.oakLight),
    b(-(w / 2 - 1), 0, 0, 0.3, TOP - 0.06, 0.5, P.black),
    b(w / 2 - 1, 0, 0, 0.3, TOP - 0.06, 0.5, P.black),
    b(0, TOP, 0, 0.5, 0.05, 0.3, P.black),
    b(0, TOP + 0.05, 0, 0.04, 0.01, 0.04, P.ledGreen, { glow: true }),
  ],
  ROUND_TABLE: (w, d) => [
    b(0, TOP - 0.04, 0, w - 0.4, 0.04, d - 0.6, P.marble),
    b(0, TOP - 0.04, 0, w - 0.6, 0.04, d - 0.4, P.marble),
    b(0, TOP - 0.035, 0, w - 0.3, 0.035, d - 0.8, P.marble),
    b(0, 0, 0, 0.12, TOP - 0.04, 0.12, P.black),
    b(0, 0, 0, 0.6, 0.04, 0.6, P.black),
    b(0.25, TOP, -0.1, 0.1, 0.1, 0.1, P.white),
    b(0.25, TOP + 0.08, -0.1, 0.07, 0.02, 0.07, P.coffee),
  ],
  KITCHEN_ISLAND: (w, d) => [
    b(0, 0, 0, w - 0.1, TOP - 0.06, d - 0.2, P.navy),
    b(0, TOP - 0.06, 0, w - 0.02, 0.06, d - 0.1, P.marble),
    ...[-1, 0, 1].map((i) => b(i * 0.9, TOP - 0.2, (d - 0.2) / 2 + 0.01, 0.2, 0.02, 0.02, P.brass)),
    b(-0.6, 0.06, (d - 0.2) / 2 + 0.005, w - 0.2, 0.01, 0.01, P.navyLight),
    b(-0.7, TOP, 0, 0.36, 0.08, 0.36, P.white),
    b(-0.75, TOP + 0.08, 0.02, 0.08, 0.08, 0.08, P.red),
    b(-0.62, TOP + 0.08, -0.04, 0.08, 0.08, 0.08, P.yellow),
    b(0.8, TOP, 0.1, 0.1, 0.12, 0.1, P.white),
  ],
};

const OTHERS: Record<string, Recipe> = {
  // ── Screens & tech ──
  DUAL_MONITOR: () => [
    ...[-0.44, 0.44].flatMap((x) => [
      b(x, 0, -0.1, 0.24, 0.02, 0.16, P.charcoal),
      b(x, 0.02, -0.12, 0.04, 0.2, 0.04, P.darkGrey),
      b(x, 0.16, -0.1, 0.84, 0.48, 0.04, P.black),
      screen(x, 0.19, -0.08, 0.78, 0.42),
    ]),
    b(0, 0, 0.22, 0.7, 0.02, 0.18, P.lightGrey),
    b(0.5, 0, 0.24, 0.08, 0.02, 0.12, P.lightGrey),
  ],
  LAPTOP: () => [
    b(0, 0, 0.05, 0.5, 0.025, 0.34, P.chrome),
    b(0, 0.025, 0.08, 0.44, 0.003, 0.22, P.grey),
    b(0, 0.025, -0.13, 0.5, 0.32, 0.02, P.chrome),
    screen(0, 0.05, -0.115, 0.44, 0.27),
  ],
  ALL_IN_ONE: () => [
    b(0, 0, -0.1, 0.3, 0.02, 0.22, P.chrome),
    b(0, 0.02, -0.15, 0.06, 0.18, 0.05, P.chrome),
    b(0, 0.16, -0.12, 0.86, 0.56, 0.04, P.offWhite),
    screen(0, 0.24, -0.095, 0.78, 0.44),
    b(0, 0, 0.25, 0.62, 0.02, 0.16, P.white),
  ],
  PRINTER: (w) => [
    b(0, 0, 0, w - 0.3, 0.6, 0.7, P.lightGrey),
    b(0, 0.6, -0.05, w - 0.3, 0.24, 0.6, P.offWhite),
    b(0, 0.84, -0.05, w - 0.36, 0.02, 0.56, P.white),
    b(0.1, 0.62, 0.3, 0.7, 0.04, 0.2, P.paper),
    b(-0.55, 0.84, 0.15, 0.3, 0.04, 0.16, P.darkGrey),
    b(-0.6, 0.88, 0.16, 0.04, 0.01, 0.04, P.ledGreen, { glow: true }),
    b(0, 0.18, 0.352, w - 0.5, 0.02, 0.01, P.grey),
    b(0, 0.4, 0.352, w - 0.5, 0.02, 0.01, P.grey),
  ],
  TV_STAND: (w) => [
    b(0, 0, 0, w - 0.4, 0.3, 0.5, P.walnut),
    b(0, 0.3, 0, w - 0.36, 0.03, 0.54, P.walnutLight),
    b(0, 0.33, -0.05, 0.1, 0.3, 0.08, P.charcoal),
    b(0, 0.6, -0.04, w - 0.1, 1.0, 0.07, P.black),
    screen(0, 0.64, 0.0, w - 0.2, 0.92),
    b(-0.4, 0.75, 0.015, 0.6, 0.03, 0.01, P.green, { glow: true }),
    b(0.3, 0.95, 0.015, 0.7, 0.03, 0.01, P.green, { glow: true }),
  ],

  // ── Storage & everyday kit ──
  LOCKERS: (w) => [
    b(0, 0, -0.05, w - 0.08, 1.9, 0.6, P.sage),
    ...[-1, 0, 1].flatMap((i) => [
      b(i * 0.63, 0.06, 0.255, 0.56, 1.78, 0.02, P.sageLight),
      b(i * 0.63 + 0.2, 0.9, 0.27, 0.03, 0.14, 0.02, P.chrome),
      ...[1.55, 1.62, 1.69].map((y) => b(i * 0.63, y, 0.268, 0.3, 0.02, 0.01, P.sage)),
    ]),
    b(-0.6, 1.2, 0.268, 0.1, 0.1, 0.01, P.yellow),
  ],
  TALL_BOOKCASE: (w) => {
    const books = [P.navy, P.terracotta, P.mustard, P.sage, P.offWhite, P.charcoal, P.cognac];
    const out: ModelBox[] = [b(0, 0, -0.1, w - 0.1, 2.0, 0.5, P.oakDark)];
    for (const [shelf, y] of [0.08, 0.55, 1.02, 1.49].entries()) {
      out.push(b(0, y, 0.14, w - 0.2, 0.04, 0.04, P.oak));
      let x = -(w - 0.3) / 2;
      let k = shelf * 2;
      while (x < (w - 0.3) / 2 - 0.1) {
        const bw = 0.08 + ((k * 7) % 3) * 0.03;
        const bh = 0.28 + ((k * 3) % 3) * 0.05;
        out.push(b(x + bw / 2, y + 0.04, 0.02, bw, bh, 0.3, books[k % books.length]));
        x += bw + (k % 4 === 3 ? 0.12 : 0.01);
        k++;
      }
    }
    return out;
  },
  MAIL_SHELF: (w) => {
    const out: ModelBox[] = [
      b(0, 0, -0.05, w - 0.1, 0.7, 0.5, P.oakDark),
      b(0, 0.7, -0.05, w - 0.1, 0.03, 0.52, P.oakLight),
      b(0, 0.73, -0.15, w - 0.1, 0.9, 0.3, P.oak),
    ];
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 5; c++) {
        const x = -0.72 + c * 0.36;
        const y = 0.78 + r * 0.28;
        out.push(b(x, y, 0.0, 0.3, 0.22, 0.02, P.oakDark));
        if ((r + c) % 2 === 0) out.push(b(x, y + 0.02, 0.02, 0.2, 0.12, 0.02, P.paper));
      }
    return out;
  },
  FILE_BOXES: () => [
    b(-0.2, 0, 0.05, 0.38, 0.3, 0.5, P.paper),
    b(0.2, 0, 0.05, 0.38, 0.3, 0.5, P.paper),
    b(0, 0.3, 0.0, 0.38, 0.3, 0.5, P.paper),
    ...[-0.2, 0.2].map((x) => b(x, 0.12, 0.305, 0.14, 0.08, 0.01, P.white)),
    b(0, 0.42, 0.255, 0.14, 0.08, 0.01, P.white),
  ],
  COAT_RACK: () => [
    b(0, 0, 0, 0.4, 0.04, 0.4, P.walnutDark),
    b(0, 0.04, 0, 0.06, 1.75, 0.06, P.walnut),
    b(0, 1.72, 0, 0.36, 0.04, 0.04, P.walnut),
    b(0, 1.72, 0, 0.04, 0.04, 0.36, P.walnut),
    b(-0.12, 0.9, 0.05, 0.24, 0.8, 0.18, P.navy),
    b(0.14, 1.1, -0.02, 0.12, 0.6, 0.12, P.mustard),
  ],
  WHITEBOARD: (w) => [
    ...[-1, 1].flatMap((s) => [
      b(s * (w / 2 - 0.2), 0, 0, 0.06, 1.75, 0.06, P.chrome),
      b(s * (w / 2 - 0.2), 0, 0, 0.1, 0.04, 0.5, P.darkGrey),
    ]),
    b(0, 0.7, 0, w - 0.2, 1.05, 0.05, P.chrome),
    b(0, 0.74, 0.03, w - 0.28, 0.97, 0.01, P.white),
    b(-0.45, 1.45, 0.04, 0.36, 0.2, 0.005, P.blue),
    b(0.45, 1.45, 0.04, 0.4, 0.2, 0.005, P.red),
    b(0, 1.02, 0.04, 0.4, 0.2, 0.005, P.green),
    b(0, 0.7, 0.06, w - 0.4, 0.03, 0.08, P.grey),
  ],
  WATER_COOLER: () => [
    b(0, 0, 0, 0.42, 1.0, 0.42, P.offWhite),
    b(0, 0.55, 0.215, 0.24, 0.16, 0.01, P.darkGrey),
    b(-0.06, 0.6, 0.22, 0.04, 0.04, 0.02, P.blue),
    b(0.06, 0.6, 0.22, 0.04, 0.04, 0.02, P.red),
    b(0, 1.0, 0, 0.34, 0.42, 0.34, P.glass, { glow: true }),
    b(0, 1.42, 0, 0.14, 0.06, 0.14, P.glass),
  ],
  RECYCLE: () =>
    [P.blue, P.green, P.yellow].flatMap((col, i) => [
      b((i - 1) * 0.3, 0, 0, 0.27, 0.55, 0.4, col),
      b((i - 1) * 0.3, 0.55, 0, 0.29, 0.03, 0.42, P.charcoal),
    ]),
  PHONE_BOOTH: (w) => [
    b(0, 0, -0.05, w - 0.1, 0.06, 0.9, P.darkGrey),
    b(-(w / 2 - 0.1), 0.06, -0.05, 0.1, 2.2, 0.9, P.charcoal),
    b(w / 2 - 0.1, 0.06, -0.05, 0.1, 2.2, 0.9, P.charcoal),
    b(0, 0.06, -0.46, w - 0.3, 2.2, 0.06, P.sage),
    b(0, 2.26, -0.05, w - 0.1, 0.1, 0.9, P.charcoal),
    b(0, 2.28, 0.41, 0.06, 0.04, 0.02, P.ledGreen, { glow: true }),
    b(0, 0.06, 0.38, w - 0.3, 2.18, 0.03, P.glass),
    b(0, 0.8, -0.3, w - 0.4, 0.04, 0.3, P.oak),
    b(-0.2, 0.84, -0.3, 0.36, 0.02, 0.24, P.offWhite),
    b(0, 0.06, -0.1, 0.7, 0.45, 0.5, P.sageLight),
    b(0.62, 0.9, 0.4, 0.03, 0.4, 0.03, P.chrome),
  ],
  BIKE_RACK: (w) => [
    b(-(w / 2 - 0.3), 0, 0, 0.05, 0.7, 0.05, P.chrome),
    b(w / 2 - 0.3, 0, 0, 0.05, 0.7, 0.05, P.chrome),
    b(0, 0.66, 0, w - 0.55, 0.05, 0.05, P.chrome),
    // A bike: two wheels (rings of blocks) and a teal frame.
    ...[-0.5, 0.5].flatMap((x) => [
      b(x, 0, 0.2, 0.56, 0.06, 0.04, P.charcoal),
      b(x, 0.5, 0.2, 0.56, 0.06, 0.04, P.charcoal),
      b(x - 0.26, 0.06, 0.2, 0.05, 0.44, 0.04, P.charcoal),
      b(x + 0.26, 0.06, 0.2, 0.05, 0.44, 0.04, P.charcoal),
    ]),
    b(0, 0.28, 0.2, 1.0, 0.05, 0.04, P.teal),
    b(0, 0.28, 0.2, 0.05, 0.4, 0.04, P.teal),
    b(0, 0.68, 0.2, 0.3, 0.05, 0.1, P.black),
  ],
  ARCH_MODEL: (w) => [
    b(0, 0, 0, w - 0.2, 0.7, 0.8, P.oak),
    b(0, 0.7, 0, w - 0.3, 0.03, 0.7, P.offWhite),
    b(-0.6, 0.73, 0.05, 0.25, 0.25, 0.25, P.white),
    b(-0.2, 0.73, -0.1, 0.3, 0.65, 0.3, P.white),
    b(0.2, 0.73, 0.1, 0.2, 0.4, 0.2, P.white),
    b(0.55, 0.73, -0.05, 0.3, 0.5, 0.3, P.white),
    b(0.75, 0.73, 0.25, 0.12, 0.12, 0.12, P.leaf),
    b(-0.8, 0.73, -0.25, 0.1, 0.1, 0.1, P.leaf),
  ],
  COFFEE_STATION: (w) => [
    b(0, 0, 0, w - 0.1, 0.86, 0.6, P.walnut),
    b(0, 0.86, 0, w - 0.06, 0.04, 0.64, P.marble),
    b(0, 0.4, 0.305, 0.02, 0.4, 0.01, P.walnutDark),
    b(-0.45, 0.9, -0.05, 0.6, 0.5, 0.45, P.chrome),
    b(-0.45, 1.25, 0.18, 0.5, 0.1, 0.01, P.lightGrey),
    b(-0.55, 1.28, 0.19, 0.04, 0.03, 0.01, P.ledRed, { glow: true }),
    b(-0.45, 1.28, 0.19, 0.04, 0.03, 0.01, P.ledGreen, { glow: true }),
    b(0.25, 0.9, -0.1, 0.18, 0.4, 0.18, P.black),
    b(0.25, 1.3, -0.1, 0.16, 0.14, 0.16, P.coffee),
    b(0.6, 0.9, 0.1, 0.1, 0.11, 0.1, P.white),
    b(0.75, 0.9, 0.1, 0.1, 0.11, 0.1, P.terracotta),
  ],

  // ── Desk clutter ──
  DESK_PLANT: () => [
    b(0, 0, 0, 0.16, 0.12, 0.16, P.terracotta),
    b(0, 0.12, 0, 0.2, 0.08, 0.2, P.leafDark),
    b(0, 0.18, 0, 0.12, 0.06, 0.12, P.leaf),
  ],
  PAPER_TRAY: () => [
    b(0, 0, 0, 0.36, 0.04, 0.28, P.charcoal),
    b(0, 0.04, 0, 0.32, 0.03, 0.24, P.paper),
    b(0, 0.1, -0.02, 0.36, 0.04, 0.28, P.charcoal),
    b(0, 0.14, -0.02, 0.32, 0.03, 0.24, P.paper),
  ],
  PEN_CUP: () => [
    b(-0.12, 0, 0, 0.1, 0.14, 0.1, P.charcoal),
    b(-0.14, 0.14, 0, 0.015, 0.08, 0.015, P.red),
    b(-0.1, 0.14, 0.01, 0.015, 0.1, 0.015, P.blue),
    b(0.12, 0, 0.02, 0.1, 0.11, 0.1, P.white),
    b(0.12, 0.105, 0.02, 0.08, 0.01, 0.08, P.coffee),
  ],
  PHOTO_FRAME: () => [
    b(0, 0, 0, 0.2, 0.24, 0.03, P.oak),
    b(0, 0.03, 0.016, 0.16, 0.18, 0.005, P.blue),
  ],

  // ── Plants ──
  FIDDLE_FIG: () => [
    ...pottedPlant(0.4, 0.36, P.potWhite, 0.9, 0.28),
    b(0, 0.36, 0, 0.05, 0.6, 0.05, P.walnutDark),
  ],
  SNAKE_PLANT: () => [
    b(0, 0, 0, 0.36, 0.3, 0.36, P.terracotta),
    ...[
      [-0.1, 0.5],
      [-0.03, 0.65],
      [0.04, 0.45],
      [0.11, 0.58],
      [0.0, 0.38],
    ].map(([x, h], i) =>
      b(x, 0.3, (i % 2) * 0.06 - 0.03, 0.06, h, 0.04, i % 2 ? P.leaf : P.leafDark),
    ),
  ],
  MONSTERA: () => [
    ...pottedPlant(0.5, 0.4, P.charcoal, 0.55, 0.4),
    b(-0.45, 0.7, 0.1, 0.35, 0.05, 0.3, P.leaf),
    b(0.45, 0.8, -0.1, 0.35, 0.05, 0.3, P.leaf),
  ],
  PLANTER_DIVIDER: (w) => [
    b(0, 0, 0, w - 0.1, 0.6, 0.5, P.oak),
    b(0, 0.6, 0, w - 0.06, 0.03, 0.54, P.oakLight),
    ...[-0.7, -0.2, 0.3, 0.75].flatMap((x, i) => [
      b(x, 0.63, 0, 0.5, 0.35 + (i % 2) * 0.15, 0.4, P.leafDark),
      b(x + 0.05, 0.85 + (i % 2) * 0.15, 0.02, 0.36, 0.2, 0.3, P.leaf),
    ]),
  ],
};

/** Wall pieces hang as flat pictures on the wall behind them. */
const WALL_PIECES = new Set([
  'WALL_TV',
  'PROJECTOR_SCREEN',
  'WORLD_CLOCKS',
  'FRAMED_PRINT',
  'MOOD_BOARD',
  'BLUEPRINT',
  'TICKER',
  'NOTICE_BOARD',
  'FRAME_TRIO',
  'SLIM_TV',
  'EXIT_SIGN',
]);

/** Seats use the office's own seat models (sitting height must match). */
const SEATS: Record<string, RealOfficeKind> = {
  TASK_CHAIR: 'officeChair',
  MEETING_CHAIR: 'cushionedChair',
  ARMCHAIR: 'cushionedChair',
  MOD_SOFA: 'sofa',
  BAR_STOOL: 'stool',
};

/** TO_OAK_DESK, TO_TASK_CHAIR_BACK:left → OAK_DESK, TASK_CHAIR. */
function baseName(type: string): string | null {
  const m = /^TO_([A-Z_]+?)(?:_(?:FRONT|BACK|SIDE))?(?::left)?$/.exec(type);
  return m ? m[1] : null;
}

/** How a TO_ piece is drawn in 3D, or null when the type isn't one of ours. */
export function realOfficeKind(type: string): RealOfficeKind | null {
  const name = baseName(type);
  if (!name) return null;
  if (WALL_PIECES.has(name)) return 'wallPicture';
  if (SEATS[name]) return SEATS[name];
  if (DESKS[name]) return 'realDesk';
  if (OTHERS[name]) return 'realOffice';
  return null;
}

export function realOfficeModel(type: string, width: number, depth: number): ModelBox[] {
  const name = baseName(type) ?? '';
  const recipe = DESKS[name] ?? OTHERS[name];
  return recipe ? recipe(width, depth) : [];
}

/** Every TO_ name with a 3D recipe (tests check each one builds). */
export const REAL_OFFICE_NAMES = [...Object.keys(DESKS), ...Object.keys(OTHERS)];
