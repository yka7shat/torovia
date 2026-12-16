/**
 * Torovia: a small toolkit for writing office layouts in code.
 *
 * An office is a grid of tiles (VOID outside, WALL, or one of nine floor
 * patterns), named rooms (areas), carpets, and placed furniture. Every
 * `put` is checked with the layout editor's own rules (no furniture on walls or
 * outside, no overlaps except background rows and things standing on desks,
 * wall pieces hung on a wall), so a script that runs has produced an office the
 * editor would accept. Rooms are carved out of a solid wall block, so walls
 * between rooms come for free; `door` opens a gap.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { buildFurnitureCatalog } from '../../core/src/assets/build.js';

export const ROOT = join(import.meta.dirname, '../..');
const ASSETS = join(ROOT, 'webview-ui/public/assets');

export const WALL = 0;
export const VOID = 255;

/** An HSBC colour, as the office stores it (h: -180..180, s/b/c: -100..100). */
export interface Hsbc {
  h: number;
  s: number;
  b: number;
  c: number;
  colorize?: boolean;
}
/** A floor: one of the nine patterns (1-9) and its colour. */
export interface FloorKind {
  tile: number;
  color: Hsbc;
}
export interface Rug {
  variant: 0 | 1 | 2;
  color: Hsbc;
  accentColor: Hsbc;
}
export interface Rect {
  c0: number;
  r0: number;
  c1: number;
  r1: number;
}

/** A floor colour in Colorize mode (how the office paints floors). */
export const tint = (h: number, s: number, b: number, c = 0): Hsbc => ({
  h,
  s,
  b,
  c,
  colorize: true,
});
/** A furniture colour shift (Adjust mode: keeps the sprite's shading). */
export const shift = (h: number, s = 0, b = 0, c = 0): Hsbc => ({ h, s, b, c });
export const floorOf = (tile: number, color: Hsbc): FloorKind => ({ tile, color });
export const rugOf = (variant: 0 | 1 | 2, color: Hsbc, accentColor: Hsbc): Rug => ({
  variant,
  color,
  accentColor,
});

interface CatalogInfo {
  w: number;
  h: number;
  bg: number;
  isDesk: boolean;
  wall: boolean;
  surface: boolean;
  category: string;
}

let catalog: Map<string, CatalogInfo> | null = null;
function catalogInfo(type: string): CatalogInfo {
  if (!catalog) {
    catalog = new Map();
    for (const e of buildFurnitureCatalog(ASSETS)) {
      catalog.set(e.id, {
        w: e.footprintW,
        h: e.footprintH,
        bg: e.backgroundTiles ?? 0,
        isDesk: !!e.isDesk,
        wall: !!e.canPlaceOnWalls,
        surface: !!e.canPlaceOnSurfaces,
        category: e.category,
      });
    }
  }
  const info = catalog.get(type.replace(/:left$/, ''));
  if (!info) throw new Error(`Unknown furniture type ${type}`);
  return info;
}

export interface Placed {
  uid: string;
  type: string;
  col: number;
  row: number;
  color?: Hsbc;
}

export class Office {
  readonly tiles: number[];
  readonly tileColors: Array<Hsbc | null>;
  readonly carpetTiles: Array<Rug | null>;
  readonly areaTiles: Array<string | null>;
  readonly areas: Array<{ label: string; color: string }> = [];
  readonly furniture: Placed[] = [];
  private uid = 0;

  constructor(
    readonly name: string,
    readonly cols: number,
    readonly rows: number,
    private readonly wallColor: Hsbc,
  ) {
    const n = cols * rows;
    this.tiles = new Array(n).fill(VOID);
    this.tileColors = new Array(n).fill(null);
    this.carpetTiles = new Array(n).fill(null);
    this.areaTiles = new Array(n).fill(null);
  }

  private idx(col: number, row: number): number {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows)
      throw new Error(
        `${this.name}: (${col},${row}) is outside the ${this.cols}x${this.rows} grid`,
      );
    return row * this.cols + col;
  }

  /** The room a tile belongs to (its area label), if any. */
  areaAt(col: number, row: number): string | undefined {
    return this.areaTiles[this.idx(col, row)] ?? undefined;
  }

  tile(col: number, row: number): number {
    return this.tiles[this.idx(col, row)];
  }

  /** Fill a rectangle with floor. */
  floor(r: Rect, kind: FloorKind): void {
    for (let row = r.r0; row <= r.r1; row++)
      for (let col = r.c0; col <= r.c1; col++) {
        const i = this.idx(col, row);
        this.tiles[i] = kind.tile;
        this.tileColors[i] = kind.color;
      }
  }

  /** Fill a rectangle with wall. */
  wall(r: Rect, color: Hsbc = this.wallColor): void {
    for (let row = r.r0; row <= r.r1; row++)
      for (let col = r.c0; col <= r.c1; col++) {
        const i = this.idx(col, row);
        this.tiles[i] = WALL;
        this.tileColors[i] = color;
      }
  }

  /** Turn a rectangle back into empty outside space. */
  clear(r: Rect): void {
    for (let row = r.r0; row <= r.r1; row++)
      for (let col = r.c0; col <= r.c1; col++) {
        const i = this.idx(col, row);
        this.tiles[i] = VOID;
        this.tileColors[i] = null;
        this.areaTiles[i] = null;
      }
  }

  /** A named room: its floor, and its tiles tagged with the room's name. */
  room(label: string, color: string, r: Rect, kind: FloorKind): Rect {
    this.floor(r, kind);
    if (!this.areas.some((a) => a.label === label)) this.areas.push({ label, color });
    for (let row = r.r0; row <= r.r1; row++)
      for (let col = r.c0; col <= r.c1; col++) this.areaTiles[this.idx(col, row)] = label;
    return r;
  }

  /** Open a gap in a wall (any wall tiles in the rectangle become this floor). */
  door(r: Rect, kind: FloorKind, area?: string): void {
    for (let row = r.r0; row <= r.r1; row++)
      for (let col = r.c0; col <= r.c1; col++) {
        const i = this.idx(col, row);
        if (this.tiles[i] !== WALL)
          throw new Error(`${this.name}: door at (${col},${row}) is not in a wall`);
        this.tiles[i] = kind.tile;
        this.tileColors[i] = kind.color;
        if (area) this.areaTiles[i] = area;
      }
  }

  rug(r: Rect, rug: Rug): void {
    for (let row = r.r0; row <= r.r1; row++)
      for (let col = r.c0; col <= r.c1; col++) {
        const i = this.idx(col, row);
        if (this.tiles[i] === WALL || this.tiles[i] === VOID)
          throw new Error(`${this.name}: rug at (${col},${row}) is not on floor`);
        this.carpetTiles[i] = rug;
      }
  }

  /** The tiles an item blocks (its footprint minus background rows). */
  private solidTiles(type: string, col: number, row: number): string[] {
    const e = catalogInfo(type);
    const out: string[] = [];
    for (let dr = e.bg; dr < e.h; dr++)
      for (let dc = 0; dc < e.w; dc++) out.push(`${col + dc},${row + dr}`);
    return out;
  }

  /** Place furniture, checked by the layout editor's rules. Returns it. */
  put(type: string, col: number, row: number, color?: Hsbc): Placed {
    const e = catalogInfo(type);
    const where = `${this.name}: ${type} at (${col},${row})`;
    if (col < 0 || col + e.w > this.cols) throw new Error(`${where} sticks out of the grid`);
    if (e.wall) {
      const bottom = row + e.h - 1;
      for (let dc = 0; dc < e.w; dc++) {
        if (this.tile(col + dc, bottom) !== WALL)
          throw new Error(`${where}: a wall piece needs wall under its bottom row`);
        // Rows above may rise past the wall only into wall or open sky: on
        // floor they would stand in the room behind (and block it).
        for (let r = row; r < bottom; r++)
          if (r >= 0 && this.tile(col + dc, r) !== WALL && this.tile(col + dc, r) !== VOID)
            throw new Error(`${where} rises into the room behind the wall`);
      }
    } else {
      if (row < 0 || row + e.h > this.rows) throw new Error(`${where} sticks out of the grid`);
      for (let dr = e.bg; dr < e.h; dr++)
        for (let dc = 0; dc < e.w; dc++) {
          const t = this.tile(col + dc, row + dr);
          if (t === WALL || t === VOID) throw new Error(`${where} stands on wall or void`);
        }
      const desks = new Set<string>();
      if (e.surface)
        for (const f of this.furniture) {
          const fe = catalogInfo(f.type);
          if (!fe.isDesk) continue;
          for (let dr = 0; dr < fe.h; dr++)
            for (let dc = 0; dc < fe.w; dc++) desks.add(`${f.col + dc},${f.row + dr}`);
        }
      const taken = new Map<string, string>();
      for (const f of this.furniture) {
        if (catalogInfo(f.type).wall) continue;
        for (const k of this.solidTiles(f.type, f.col, f.row)) taken.set(k, f.type);
      }
      for (const k of this.solidTiles(type, col, row)) {
        const other = taken.get(k);
        if (!other || desks.has(k)) continue;
        // A desk may also go down under something already standing on its top.
        if (e.isDesk && catalogInfo(other).surface) continue;
        throw new Error(`${where} overlaps ${other} at ${k}`);
      }
    }
    const placed: Placed = {
      uid: `${this.name}-${String(++this.uid).padStart(3, '0')}`,
      type,
      col,
      row,
      ...(color ? { color } : {}),
    };
    this.furniture.push(placed);
    return placed;
  }

  /** Hang a wall piece on the wall row `wallRow` (its bottom row sits on it). */
  hang(type: string, col: number, wallRow: number, color?: Hsbc): Placed {
    return this.put(type, col, wallRow - catalogInfo(type).h + 1, color);
  }

  /** Size of a furniture type in tiles. */
  size(type: string): { w: number; h: number; bg: number } {
    const e = catalogInfo(type);
    return { w: e.w, h: e.h, bg: e.bg };
  }

  toJSON(): object {
    return {
      version: 1,
      cols: this.cols,
      rows: this.rows,
      layoutRevision: 1,
      tiles: this.tiles,
      tileColors: this.tileColors,
      furniture: this.furniture,
      carpetTiles: this.carpetTiles,
      areas: this.areas,
      areaTiles: this.areaTiles,
    };
  }

  save(): string {
    const file = join(ASSETS, 'layouts', `${this.name}.json`);
    writeFileSync(file, `${JSON.stringify(this.toJSON())}\n`);
    return file;
  }
}

/** Rectangle from a corner and a size. */
export const rect = (c0: number, r0: number, w: number, h: number): Rect => ({
  c0,
  r0,
  c1: c0 + w - 1,
  r1: r0 + h - 1,
});

/** Rectangle from two inclusive corners. */
export const R = (c0: number, r0: number, c1: number, r1: number): Rect => ({ c0, r0, c1, r1 });

/** What an office file exports: how to build it, and how it's listed. */
export interface OfficePlan {
  name: string;
  title: string;
  /** One or two plain sentences: what kind of office it is and what's in it. */
  blurb: string;
  /** The test fails if the office has fewer seats than this. */
  minSeats: number;
  build(): Office;
}
