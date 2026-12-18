import { VOXEL_CEILING_LIGHT_SPACING, VOXEL_WINDOW_SPACING } from '../../constants.js';
import type { ColorValue, OfficeLayout } from '../../office/types.js';
import { TileType } from '../../office/types.js';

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
  /** True for a wall between rooms (no outside square around it): cut low like a dollhouse. */
  interior: boolean;
  /** True where a window is cut through this (back) wall block. */
  window: boolean;
  color: ColorValue | null;
}

/** A window in the left or right outer wall. `col`/`row` is the wall square next to the room. */
export interface WallFixture {
  col: number;
  row: number;
  /** Which outer wall: the window's glass faces +x (left wall) or -x (right wall) into the room. */
  side: 'left' | 'right';
}

export interface RoomBlocks {
  cols: number;
  rows: number;
  floors: FloorBlock[];
  walls: WallBlock[];
  windows: WallFixture[];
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

export function buildRoomBlocks(
  layout: Pick<OfficeLayout, 'cols' | 'rows' | 'tiles' | 'tileColors'>,
): RoomBlocks {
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

  const { windows, windowCells } = placeWindows(cols, rows, at);

  const floors: FloorBlock[] = [];
  const walls: WallBlock[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const tile = at(col, row);
      const color = tileColors?.[row * cols + col] ?? null;
      if (tile === TileType.WALL) {
        const front = lastFloorRow[col] >= 0 && row > lastFloorRow[col];
        const window = windowCells.has(row * cols + col);
        // A wall between rooms touches no outside (empty) square, even diagonally.
        let interior = true;
        for (let dr = -1; dr <= 1 && interior; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const near = at(col + dc, row + dr);
            if (near === undefined || near === TileType.VOID) interior = false;
          }
        }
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
  return { cols, rows, floors, walls, windows, ceilingLights };
}

/**
 * Windows go in the left and right OUTER walls, where the low sun comes in.
 *
 * For each row, a side wall is the run of wall squares between the row's
 * outermost floor square and the outside (empty space or the grid edge); a run
 * that ends against more floor is a wall between rooms, so it gets no window.
 * Only rows whose neighbours have the same wall (same start and thickness)
 * qualify, which skips corners. Along each stretch of qualifying rows, windows
 * go VOXEL_WINDOW_SPACING rows apart, centred in the stretch.
 */
function placeWindows(
  cols: number,
  rows: number,
  at: (col: number, row: number) => number | undefined,
): { windows: WallFixture[]; windowCells: Set<number> } {
  const windows: WallFixture[] = [];
  const windowCells = new Set<number>();

  for (const side of ['left', 'right'] as const) {
    const step = side === 'left' ? -1 : 1;
    // stacks[row] = wall columns from the room outward, or [] if no outer wall.
    const stacks: number[][] = [];
    for (let row = 0; row < rows; row++) {
      let edge = -1;
      if (side === 'left') {
        for (let col = 0; col < cols && edge < 0; col++) if (isFloor(at(col, row))) edge = col;
      } else {
        for (let col = cols - 1; col >= 0 && edge < 0; col--) if (isFloor(at(col, row))) edge = col;
      }
      const stack: number[] = [];
      let col = edge + step;
      while (edge >= 0 && at(col, row) === TileType.WALL) {
        stack.push(col);
        col += step;
      }
      const outside = at(col, row) === undefined || at(col, row) === TileType.VOID;
      stacks.push(stack.length > 0 && outside ? stack : []);
    }
    const same = (a: number[] | undefined, b: number[]): boolean =>
      !!a && a.length === b.length && a[0] === b[0];
    const qualifies = (row: number): boolean =>
      stacks[row].length > 0 &&
      same(stacks[row - 1], stacks[row]) &&
      same(stacks[row + 1], stacks[row]);

    let row = 0;
    while (row < rows) {
      if (!qualifies(row)) {
        row++;
        continue;
      }
      const start = row;
      while (row < rows && qualifies(row)) row++;
      const length = row - start;
      const count = Math.max(1, Math.floor((length - 1) / VOXEL_WINDOW_SPACING) + 1);
      const used = (count - 1) * VOXEL_WINDOW_SPACING;
      const first = start + Math.floor((length - 1 - used) / 2);
      for (let i = 0; i < count; i++) {
        const r = first + i * VOXEL_WINDOW_SPACING;
        windows.push({ col: stacks[r][0], row: r, side });
        for (const c of stacks[r]) windowCells.add(r * cols + c);
      }
    }
  }
  return { windows, windowCells };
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
