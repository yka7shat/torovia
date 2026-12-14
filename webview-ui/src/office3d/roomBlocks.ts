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
  color: ColorValue | null;
}

export interface RoomBlocks {
  cols: number;
  rows: number;
  floors: FloorBlock[];
  walls: WallBlock[];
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

  const floors: FloorBlock[] = [];
  const walls: WallBlock[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const tile = at(col, row);
      const color = tileColors?.[row * cols + col] ?? null;
      if (tile === TileType.WALL) {
        const front = lastFloorRow[col] >= 0 && row > lastFloorRow[col];
        walls.push({ col, row, front, color });
      } else if (isFloor(tile)) {
        floors.push({ col, row, pattern: tile as number, color: color ?? NO_COLOR });
      }
    }
  }
  return { cols, rows, floors, walls };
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
