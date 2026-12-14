import { VOXEL_CEILING_LIGHT_SPACING, VOXEL_WINDOW_SPACING } from '../constants.js';
import { getCatalogEntry } from '../office/layout/furnitureCatalog.js';
import type { ColorValue, OfficeLayout } from '../office/types.js';
import { TileType } from '../office/types.js';

/**
 * Torovia: turn the office layout grid into 3D blocks. Pure data, no drawing,
 * so it is easy to test. One layout square = one block, 1 unit wide.
 */

/** A floor square: which pattern + colour it uses, and where it sits. */
export interface FloorBlock {
  col: number;
  row: number;
  /** Floor pattern (the tile value, 1-9), as the 2D renderer uses it. */
  pattern: number;
  color: ColorValue;
}

/** A wall square: where it sits, whether it faces the camera, and its colour. */
export interface WallBlock {
  col: number;
  row: number;
  /** True for walls on the camera side, which are cut low to see inside. */
  front: boolean;
  /** True for a wall between rooms (floor right above and below it): cut low like a dollhouse. */
  interior: boolean;
  /** True where a window is cut through this (back) wall block. */
  window: boolean;
  color: ColorValue | null;
}

/** A spot on the back wall (a window or a lantern), on the room side of the wall. */
export interface WallFixture {
  col: number;
  /** The back-wall row nearest the room; its room-side face is where the fixture sits. */
  row: number;
}

export interface RoomBlocks {
  cols: number;
  rows: number;
  floors: FloorBlock[];
  walls: WallBlock[];
  windows: WallFixture[];
  lanterns: WallFixture[];
  /** Floor squares that get a ceiling light above them. */
  ceilingLights: Array<{ col: number; row: number }>;
}

/** The part of the grid the office actually uses (empty squares around it ignored). */
export interface RoomBounds {
  /** Centre of the used area, in the same 3D units as blockPosition. */
  centerX: number;
  centerZ: number;
  /** Width (x) and depth (z) of the used area, in blocks. */
  width: number;
  depth: number;
}

const NO_COLOR: ColorValue = { h: 0, s: 0, b: 0, c: 0 };

function isFloor(tile: number | undefined): boolean {
  return tile !== undefined && tile !== TileType.WALL && tile !== TileType.VOID;
}

export function buildRoomBlocks(layout: OfficeLayout): RoomBlocks {
  const { cols, rows, tiles, tileColors } = layout;
  const at = (col: number, row: number): number | undefined =>
    col < 0 || row < 0 || col >= cols || row >= rows ? undefined : tiles[row * cols + col];

  // For each column, the lowest row that has floor: walls below it face the camera.
  const lastFloorRow: number[] = Array.from({ length: cols }, () => -1);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (isFloor(at(col, row))) lastFloorRow[col] = row;
    }
  }

  // Columns with something hung on the wall (paintings, shelves): no window there.
  const busyColumns = new Set<number>();
  for (const item of layout.furniture) {
    const entry = getCatalogEntry(item.type);
    if (!entry?.canPlaceOnWalls) continue;
    for (let c = 0; c < entry.footprintW; c++) busyColumns.add(item.col + c);
  }
  const { windows, lanterns, windowCells } = placeWallFixtures(cols, rows, at, busyColumns);

  const floors: FloorBlock[] = [];
  const walls: WallBlock[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const tile = at(col, row);
      const color = tileColors?.[row * cols + col] ?? null;
      if (tile === TileType.WALL) {
        const front = lastFloorRow[col] >= 0 && row > lastFloorRow[col];
        const window = windowCells.has(row * cols + col);
        const interior = isFloor(at(col, row - 1)) && isFloor(at(col, row + 1));
        walls.push({ col, row, front, interior, window, color });
      } else if (isFloor(tile)) {
        floors.push({ col, row, pattern: tile as number, color: color ?? NO_COLOR });
      }
    }
  }
  // Ceiling lights on an even grid over the floor, nudged to the nearest floor square.
  const ceilingLights: Array<{ col: number; row: number }> = [];
  const step = VOXEL_CEILING_LIGHT_SPACING;
  for (let row = Math.floor(step / 2); row < rows; row += step) {
    for (let col = Math.floor(step / 2); col < cols; col += step) {
      let found: { col: number; row: number } | null = null;
      for (let d = 0; d <= 2 && !found; d++) {
        for (const [dc, dr] of [
          [0, 0],
          [d, 0],
          [-d, 0],
          [0, d],
          [0, -d],
        ]) {
          if (isFloor(at(col + dc, row + dr))) {
            found = { col: col + dc, row: row + dr };
            break;
          }
        }
      }
      if (found) ceilingLights.push(found);
    }
  }
  return { cols, rows, floors, walls, windows, lanterns, ceilingLights };
}

/**
 * Pick spots on the back walls for windows and lanterns.
 *
 * A column's "back wall" is the stack of wall squares straight above its
 * first floor square. Only columns whose neighbours have a back wall of the
 * same thickness qualify, which leaves out corners and the walls that divide
 * rooms, and columns with something hung on the wall are skipped. Along each
 * run of qualifying columns, windows go at least VOXEL_WINDOW_SPACING columns
 * apart, with a lantern as near as possible to halfway between them.
 */
function placeWallFixtures(
  cols: number,
  rows: number,
  at: (col: number, row: number) => number | undefined,
  busyColumns: Set<number>,
): { windows: WallFixture[]; lanterns: WallFixture[]; windowCells: Set<number> } {
  const stacks: number[][] = [];
  for (let col = 0; col < cols; col++) {
    let firstFloor = -1;
    for (let row = 0; row < rows && firstFloor < 0; row++) {
      if (isFloor(at(col, row))) firstFloor = row;
    }
    const stack: number[] = [];
    for (let row = firstFloor - 1; row >= 0 && at(col, row) === TileType.WALL; row--) {
      stack.push(row);
    }
    stacks.push(firstFloor > 0 ? stack : []);
  }
  const qualifies = (col: number): boolean => {
    const size = stacks[col]?.length ?? 0;
    return size > 0 && stacks[col - 1]?.length === size && stacks[col + 1]?.length === size;
  };

  const free = (col: number): boolean => qualifies(col) && !busyColumns.has(col);

  const windows: WallFixture[] = [];
  const lanterns: WallFixture[] = [];
  const windowCells = new Set<number>();
  const half = Math.floor(VOXEL_WINDOW_SPACING / 2);
  const addLantern = (from: number, to: number, aim: number): void => {
    // The free column between from and to (exclusive) nearest to aim.
    let best = -1;
    for (let c = from + 1; c < to; c++) {
      if (free(c) && (best < 0 || Math.abs(c - aim) < Math.abs(best - aim))) best = c;
    }
    if (best >= 0) lanterns.push({ col: best, row: stacks[best][0] });
  };

  let col = 0;
  while (col < cols) {
    if (!qualifies(col)) {
      col++;
      continue;
    }
    const start = col;
    while (col < cols && qualifies(col)) col++;
    const end = col - 1;
    const placed: number[] = [];
    for (let c = start; c <= end; c++) {
      if (!free(c)) continue;
      if (placed.length > 0 && c - placed[placed.length - 1] < VOXEL_WINDOW_SPACING) continue;
      placed.push(c);
      windows.push({ col: c, row: stacks[c][0] });
      for (const row of stacks[c]) windowCells.add(row * cols + c);
    }
    for (let i = 0; i < placed.length; i++) {
      const next = i + 1 < placed.length ? placed[i + 1] : end + 1;
      addLantern(
        placed[i],
        next,
        Math.round((placed[i] + Math.min(next, placed[i] + half * 2)) / 2),
      );
    }
  }
  return { windows, lanterns, windowCells };
}

export function roomBounds(layout: OfficeLayout): RoomBounds {
  const { cols, rows, tiles } = layout;
  let minCol = cols;
  let maxCol = -1;
  let minRow = rows;
  let maxRow = -1;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (tiles[row * cols + col] === TileType.VOID) continue;
      minCol = Math.min(minCol, col);
      maxCol = Math.max(maxCol, col);
      minRow = Math.min(minRow, row);
      maxRow = Math.max(maxRow, row);
    }
  }
  if (maxCol < 0) return { centerX: 0, centerZ: 0, width: 1, depth: 1 };
  const first = blockPosition(minCol, minRow, cols, rows);
  const last = blockPosition(maxCol, maxRow, cols, rows);
  return {
    centerX: (first.x + last.x) / 2,
    centerZ: (first.z + last.z) / 2,
    width: maxCol - minCol + 1,
    depth: maxRow - minRow + 1,
  };
}

/** Centre of a layout square in 3D: x across, z toward the camera, room centred on 0. */
export function blockPosition(
  col: number,
  row: number,
  cols: number,
  rows: number,
): { x: number; z: number } {
  return { x: col - cols / 2 + 0.5, z: row - rows / 2 + 0.5 };
}
