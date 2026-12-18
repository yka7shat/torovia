import { furnitureAt } from '../../office/editor/editorActions.js';
import { getCatalogEntry } from '../../office/layout/furnitureCatalog.js';
import { MAX_COLS, MAX_ROWS, type OfficeLayout, TileType } from '../../office/types.js';

/** Shift the office as a unit, expanding evenly when needed to keep the world's centre fixed. */
export function shiftOffice(layout: OfficeLayout, dx: number, dy: number): OfficeLayout | null {
  if (!Number.isInteger(dx) || !Number.isInteger(dy)) return null;
  const { cols, rows } = layout;
  let minX = cols,
    minY = rows,
    maxX = -1,
    maxY = -1;
  const include = (x: number, y: number) => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  };
  for (let i = 0; i < cols * rows; i++) {
    if (
      layout.tiles[i] !== TileType.VOID ||
      layout.carpetTiles?.[i] ||
      layout.areaTiles?.[i] ||
      layout.tileColors?.[i]
    )
      include(i % cols, Math.floor(i / cols));
  }
  for (const item of layout.furniture) {
    const entry = getCatalogEntry(item.type);
    include(item.col, item.row);
    include(item.col + (entry?.footprintW ?? 1) - 1, item.row + (entry?.footprintH ?? 1) - 1);
  }
  if (maxX < 0) return null;
  const padX = Math.max(0, -(minX + dx), maxX + dx - cols + 1);
  const padY = Math.max(0, -(minY + dy), maxY + dy - rows + 1);
  const newCols = cols + 2 * padX,
    newRows = rows + 2 * padY;
  if (newCols > MAX_COLS || newRows > MAX_ROWS) return null;
  function shift<T>(source: T[] | undefined, empty: T): T[] | undefined {
    if (!source) return undefined;
    const dest = Array<T>(newCols * newRows).fill(empty);
    source.forEach((value, i) => {
      const x = (i % cols) + padX + dx;
      const y = Math.floor(i / cols) + padY + dy;
      if (x >= 0 && x < newCols && y >= 0 && y < newRows) dest[y * newCols + x] = value;
    });
    return dest;
  }
  return {
    ...layout,
    cols: newCols,
    rows: newRows,
    tiles: shift(layout.tiles, TileType.VOID)!,
    tileColors: shift(layout.tileColors, null),
    carpetTiles: shift(layout.carpetTiles, null),
    areaTiles: shift(layout.areaTiles, null),
    furniture: layout.furniture.map((item) => ({
      ...item,
      col: item.col + padX + dx,
      row: item.row + padY + dy,
    })),
  };
}

/** Move an empty floor or wall tile and its associated visual layers to an empty tile. */
export function moveOfficeTile(
  layout: OfficeLayout,
  from: number,
  to: number,
): OfficeLayout | null {
  const { cols, rows } = layout;
  if (
    from < 0 ||
    to < 0 ||
    from >= cols * rows ||
    to >= cols * rows ||
    layout.tiles[from] === TileType.VOID ||
    layout.tiles[to] !== TileType.VOID ||
    furnitureAt(layout, from % cols, Math.floor(from / cols)) ||
    furnitureAt(layout, to % cols, Math.floor(to / cols))
  )
    return null;
  function move<T>(source: T[] | undefined, empty: T): T[] | undefined {
    if (!source) return undefined;
    const copy = [...source];
    copy[to] = copy[from];
    copy[from] = empty;
    return copy;
  }
  return {
    ...layout,
    tiles: move(layout.tiles, TileType.VOID)!,
    tileColors: move(layout.tileColors, null),
    carpetTiles: move(layout.carpetTiles, null),
    areaTiles: move(layout.areaTiles, null),
  };
}
