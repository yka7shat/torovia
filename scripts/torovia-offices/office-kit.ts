/**
 * Torovia: real-office furnishing helpers (the TO_ furniture pack) and the
 * floors and colours the offices share. Each helper furnishes one kind of
 * corner and says how much room it takes, in tiles, from its top-left (c, r).
 * Seats always keep a free tile beside them, so agents can walk to them.
 */
import { floorOf, type FloorKind, type Hsbc, type Office, rugOf, shift, tint } from './builder.js';

// ── Floors (pattern numbers: 1 flat, 2/3 big tiles, 4/5 small tiles,
//    6/7 planks, 8 small checker, 9 big checker) ──
export const FLOORS = {
  concrete: floorOf(1, tint(210, 6, -22, -10)),
  polished: floorOf(2, tint(30, 6, -6, -18)),
  carpetGrey: floorOf(1, tint(220, 12, -36, -30)),
  carpetNavy: floorOf(1, tint(222, 38, -52, -28)),
  carpetGreen: floorOf(1, tint(150, 22, -42, -30)),
  carpetRust: floorOf(1, tint(14, 34, -40, -26)),
  oak: floorOf(7, tint(30, 36, -16, -14)),
  ash: floorOf(7, tint(38, 18, 4, -20)),
  walnut: floorOf(7, tint(22, 38, -40, -14)),
  herringbone: floorOf(7, tint(28, 40, -24, -12)),
  whiteTile: floorOf(5, tint(200, 4, 14, -14)),
  slate: floorOf(4, tint(210, 10, -40, -14)),
  terrazzo: floorOf(2, tint(24, 10, 6, -24)),
  marble: floorOf(3, tint(40, 4, 10, -26)),
  checker: floorOf(8, tint(210, 8, -20, -10)),
  bigChecker: floorOf(9, tint(200, 6, -14, -16)),
  brick: floorOf(6, tint(10, 36, -30, -12)),
  grass: floorOf(1, tint(100, 40, -34, -18)),
} satisfies Record<string, FloorKind>;

export const WALLS = {
  charcoal: tint(215, 14, -70, -30),
  white: tint(40, 6, -10, -30),
  warm: tint(30, 22, -38, -30),
  brick: tint(12, 30, -66, -24),
  navy: tint(222, 36, -66, -26),
  sage: tint(130, 16, -54, -28),
  walnut: tint(22, 40, -72, -30),
  slate: tint(205, 12, -56, -26),
} satisfies Record<string, Hsbc>;

export const RUGS = {
  navy: rugOf(0, tint(222, 40, -40, 0), tint(40, 40, 20, 0)),
  rust: rugOf(0, tint(14, 50, -30, 0), tint(40, 30, 30, 0)),
  sage: rugOf(1, tint(130, 24, -30, 0), tint(40, 20, 30, 0)),
  grey: rugOf(2, tint(220, 8, -30, 0), tint(220, 8, 10, 0)),
  mustard: rugOf(1, tint(42, 50, -20, 0), tint(30, 20, 30, 0)),
  burgundy: rugOf(0, tint(350, 46, -40, 0), tint(40, 40, 20, 0)),
};

/** Furniture colour shifts that keep things looking like real materials. */
export const TINTS = {
  darkWood: shift(0, -10, -24),
  paleWood: shift(4, -30, 18),
  blueFabric: shift(190, -10, -6),
  greenFabric: shift(120, -30, -4),
  redFabric: shift(-30, 10, -6),
  greyFabric: shift(0, -60, -6),
};

export interface Station {
  desk?: string;
  screen?: string;
  chair?: string;
  deco?: string;
  wood?: Hsbc;
  fabric?: Hsbc;
}

/**
 * One desk facing up with its chair below: 3 wide, 3 tall. The screen stands on
 * the desk's front row; `deco` (a plant, a lamp, books) on its left end.
 */
export function station(o: Office, c: number, r: number, s: Station = {}): void {
  const desk = s.desk ?? 'TO_OAK_DESK';
  const screen = s.screen ?? 'TO_DUAL_MONITOR';
  o.put(desk, c, r, s.wood);
  o.put(screen, c + 1, r + 2 - o.size(screen).h);
  o.put(s.chair ?? 'TO_TASK_CHAIR_BACK', c + 1, r + 2, s.fabric);
  // A wide screen fills the desk's right end, so the deco goes on the left.
  if (s.deco) o.put(s.deco, o.size(screen).w >= 2 ? c : c + 2, r + 1);
}

/**
 * One desk facing down, its chair tucked in behind it: 3 wide, 2 tall. The chair
 * stands on the desk's see-through back row (agents can walk there), so the
 * person sits behind the desk facing out, like across a table.
 */
export function stationDown(o: Office, c: number, r: number, s: Station = {}): void {
  o.put(s.desk ?? 'TO_OAK_DESK', c, r, s.wood);
  o.put(s.chair ?? 'TO_TASK_CHAIR_FRONT', c + 1, r, s.fabric);
  o.put(s.screen ?? 'TO_LAPTOP', c + 1, r + 1);
  if (s.deco) o.put(s.deco, c, r + 1);
}

/** Small things that stand on desks (all of them can go on a desk top). */
export const DESK_DECOS = [
  'TO_DESK_PLANT',
  'TO_PEN_CUP',
  'DESK_LAMP',
  'TO_PAPER_TRAY',
  'TO_PHOTO_FRAME',
  'COFFEE',
];

/** A row of `n` desks facing up, side by side (a bench): 3n wide, 3 tall. */
export function bench(
  o: Office,
  c: number,
  r: number,
  n: number,
  s: Station = {},
  decos: string[] = [],
): void {
  for (let i = 0; i < n; i++)
    station(o, c + i * 3, r, { ...s, deco: decos[i % Math.max(1, decos.length)] });
}

/**
 * A pod: a bench facing down over a bench facing up, desks back to back:
 * 3n wide, 5 tall. Chairs on its top and bottom edges.
 */
export function pod(
  o: Office,
  c: number,
  r: number,
  n: number,
  s: Station = {},
  decos: string[] = DESK_DECOS,
): void {
  for (let i = 0; i < n; i++) {
    stationDown(o, c + i * 3, r, {
      ...s,
      screen: 'TO_LAPTOP',
      chair: undefined,
      deco: decos[(i + 3) % decos.length],
    });
    station(o, c + i * 3, r + 2, { ...s, deco: decos[i % decos.length] });
  }
}

/** A conference table for ten: 6 wide, 4 tall. */
export function boardroom(o: Office, c: number, r: number, fabric?: Hsbc, wood?: Hsbc): void {
  for (let i = 0; i < 4; i++) o.put('TO_MEETING_CHAIR_FRONT', c + 1 + i, r, fabric);
  o.put('TO_CONF_TABLE', c + 1, r + 1, wood);
  o.put('TO_MEETING_CHAIR_SIDE', c, r + 1, fabric);
  o.put('TO_MEETING_CHAIR_SIDE:left', c + 5, r + 1, fabric);
  o.put('TO_MEETING_CHAIR_SIDE', c, r + 2, fabric);
  o.put('TO_MEETING_CHAIR_SIDE:left', c + 5, r + 2, fabric);
  for (let i = 0; i < 4; i++) o.put('TO_MEETING_CHAIR_BACK', c + 1 + i, r + 3, fabric);
}

/** A small round meeting table for four: 4 wide, 4 tall. */
export function huddle(o: Office, c: number, r: number, fabric?: Hsbc): void {
  o.put('TO_MEETING_CHAIR_FRONT', c + 1, r, fabric);
  o.put('TO_ROUND_TABLE', c + 1, r + 1);
  o.put('TO_MEETING_CHAIR_SIDE', c, r + 2, fabric);
  o.put('TO_MEETING_CHAIR_SIDE:left', c + 3, r + 2, fabric);
  o.put('TO_MEETING_CHAIR_BACK', c + 2, r + 3, fabric);
}

/** A sofa, two armchairs and a coffee table: 4 wide, 4 tall. */
export function lounge(
  o: Office,
  c: number,
  r: number,
  fabric?: Hsbc,
  rug?: Parameters<Office['rug']>[1],
): void {
  if (rug) o.rug({ c0: c, r0: r, c1: c + 3, r1: r + 3 }, rug);
  o.put('TO_MOD_SOFA_FRONT', c + 1, r, fabric);
  o.put('TO_ARMCHAIR_SIDE', c, r + 1);
  o.put('TO_ARMCHAIR_SIDE:left', c + 3, r + 1);
  o.put('COFFEE_TABLE', c + 1, r + 1);
  o.put('TO_MOD_SOFA_BACK', c + 1, r + 3, fabric);
}

/** A kitchen island with three stools below it: 3 wide, 3 tall. */
export function island(o: Office, c: number, r: number): void {
  o.put('TO_KITCHEN_ISLAND', c, r);
  for (let i = 0; i < 3; i++) o.put('TO_BAR_STOOL', c + i, r + 2);
}

/** A café table with two stools: 4 wide, 2 tall. */
export function cafeTable(o: Office, c: number, r: number): void {
  o.put('TO_BAR_STOOL', c, r + 1);
  o.put('TO_ROUND_TABLE', c + 1, r);
  o.put('TO_BAR_STOOL', c + 3, r + 1);
}

/**
 * A private office's furniture: an executive desk facing up with its owner's
 * chair below and a bookcase behind. 3 wide, 5 tall from (c, r): bookcase rows
 * r..r+1, desk r+2..r+3, chair r+4.
 */
export function execCorner(o: Office, c: number, r: number, fabric?: Hsbc): void {
  o.put('TO_TALL_BOOKCASE', c, r);
  o.put('TO_EXEC_DESK', c, r + 2);
  o.put('TO_ALL_IN_ONE', c + 1, r + 2);
  o.put('TO_TASK_CHAIR_BACK', c + 1, r + 4, fabric);
}

/** A row of `n` plants of alternating kinds along a row. */
export function plantRow(o: Office, c: number, r: number, n: number, step = 1): void {
  const kinds = ['TO_SNAKE_PLANT', 'PLANT', 'TO_SNAKE_PLANT', 'PLANT_2'];
  for (let i = 0; i < n; i++) o.put(kinds[i % kinds.length], c + i * step, r);
}
