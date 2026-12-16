/**
 * Torovia: furnishing kits for the themed offices. Each kit is one furniture
 * family (the stock office pieces, or a showroom family) plus optional colour
 * shifts, and each helper furnishes one kind of corner the same way in every
 * office: a row of workstations, a meeting table, a sofa corner, a reception,
 * an ops wall. Sizes are in tiles; every helper says how much room it takes.
 */
import type { Hsbc, Office, Rect } from './builder.js';

export interface Kit {
  desk: string;
  monitor: string;
  workChair: string;
  chairFront: string;
  chairBack: string;
  chairSide: string;
  table: string;
  sofaFront: string;
  sofaBack: string;
  sofaSide: string;
  coffee: string;
  shelf?: string;
  lamp?: string;
  plant?: string;
  signature?: string;
  /** Colour shift for desks and tables. */
  wood?: Hsbc;
  /** Colour shift for chairs and sofas. */
  fabric?: Hsbc;
}

const family = (p: string, extra: Partial<Kit> = {}): Kit => ({
  desk: `${p}_DESK_FRONT`,
  monitor: `${p}_MONITOR_FRONT`,
  workChair: `${p}_CHAIR_BACK`,
  chairFront: `${p}_CHAIR_FRONT`,
  chairBack: `${p}_CHAIR_BACK`,
  chairSide: `${p}_CHAIR_SIDE`,
  table: `${p}_TABLE`,
  sofaFront: `${p}_SOFA_FRONT`,
  sofaBack: `${p}_SOFA_BACK`,
  sofaSide: `${p}_SOFA_SIDE`,
  coffee: `${p}_COFFEE`,
  shelf: `${p}_SHELF`,
  lamp: `${p}_LAMP`,
  plant: `${p}_PLANT`,
  signature: `${p}_SIGNATURE`,
  ...extra,
});

export const KITS = {
  nordic: (extra: Partial<Kit> = {}) => family('NORDIC', extra),
  arcade: (extra: Partial<Kit> = {}) => family('ARCADE', extra),
  wizard: (extra: Partial<Kit> = {}) => family('WIZARD', extra),
  /** The stock office pieces; the meeting table borrows Nordic's shape. */
  stock: (extra: Partial<Kit> = {}): Kit => ({
    desk: 'DESK_FRONT',
    monitor: 'PC_FRONT_OFF',
    workChair: 'OFFICE_CHAIR_BACK',
    chairFront: 'CUSHIONED_CHAIR_FRONT',
    chairBack: 'CUSHIONED_CHAIR_BACK',
    chairSide: 'CUSHIONED_CHAIR_SIDE',
    table: 'NORDIC_TABLE',
    sofaFront: 'SOFA_FRONT',
    sofaBack: 'SOFA_BACK',
    sofaSide: 'SOFA_SIDE',
    coffee: 'COFFEE_TABLE',
    shelf: 'BOOKSHELF',
    lamp: 'FLOOR_LAMP',
    plant: 'PLANT',
    ...extra,
  }),
};

/**
 * One workstation: desk, screen on it and a chair below, facing up at it.
 * Takes 3 x 3 tiles from (c, r). `deco` stands on the desk's left end.
 */
export function workstation(o: Office, kit: Kit, c: number, r: number, deco?: string): void {
  o.put(kit.desk, c, r, kit.wood);
  o.put(kit.monitor, c + 1, r);
  o.put(kit.workChair, c + 1, r + 2, kit.fabric);
  if (deco) o.put(deco, c, r + o.size(kit.desk).h - 1);
}

/** `n` workstations side by side with a one-tile gap: 4n - 1 wide, 3 tall. */
export function deskRow(
  o: Office,
  kit: Kit,
  c: number,
  r: number,
  n: number,
  decos: string[] = [],
): void {
  for (let i = 0; i < n; i++)
    workstation(o, kit, c + i * 4, r, decos[i % Math.max(1, decos.length)]);
}

/** A meeting table with six chairs around it: 4 wide, 5 tall from (c, r). */
export function meetingTable(o: Office, kit: Kit, c: number, r: number): void {
  o.put(kit.chairFront, c + 1, r, kit.fabric);
  o.put(kit.chairFront, c + 2, r, kit.fabric);
  o.put(kit.table, c + 1, r + 1, kit.wood);
  o.put(kit.chairSide, c, r + 2, kit.fabric);
  o.put(`${kit.chairSide}:left`, c + 3, r + 2, kit.fabric);
  o.put(kit.chairBack, c + 1, r + 4, kit.fabric);
  o.put(kit.chairBack, c + 2, r + 4, kit.fabric);
}

/** A sofa corner around a coffee table: 6 wide, 4 tall from (c, r). */
export function sofaCorner(o: Office, kit: Kit, c: number, r: number): void {
  o.put(kit.sofaFront, c + 1, r, kit.fabric);
  o.put(kit.sofaFront, c + 3, r, kit.fabric);
  o.put(kit.sofaSide, c, r + 1, kit.fabric);
  o.put(`${kit.sofaSide}:left`, c + 5, r + 1, kit.fabric);
  o.put(kit.coffee, c + 2, r + 1, kit.wood);
  o.put(kit.sofaBack, c + 1, r + 3, kit.fabric);
  o.put(kit.sofaBack, c + 3, r + 3, kit.fabric);
}

/** The reception desk with a greeter's chair behind it: 4 wide, 3 tall. */
export function reception(o: Office, c: number, r: number, wood?: Hsbc): void {
  o.put('OFFICE_CHAIR_FRONT', c + 1, r);
  o.put('RECEPTION_DESK', c, r + 1, wood);
}

/** A row of server racks and filing cabinets along a wall: `n` pieces, 1 wide each. */
export function opsWall(o: Office, c: number, r: number, n: number): void {
  for (let i = 0; i < n; i++) o.put(i % 3 === 2 ? 'FILING_CABINET' : 'SERVER_RACK', c + i, r);
}

/** The middle column of a rectangle, for a centred door. */
export const midCol = (r: Rect): number => Math.floor((r.c0 + r.c1) / 2);
export const midRow = (r: Rect): number => Math.floor((r.r0 + r.r1) / 2);
export const width = (r: Rect): number => r.c1 - r.c0 + 1;
export const height = (r: Rect): number => r.r1 - r.r0 + 1;
