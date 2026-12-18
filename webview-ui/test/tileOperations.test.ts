import { describe, expect, it } from 'vitest';

import { type OfficeLayout, TileType } from '../src/office/types.js';
import { moveOfficeTile, shiftOffice } from '../src/office3d/editor/tileOperations.js';

function sample(): OfficeLayout {
  return {
    version: 1,
    cols: 2,
    rows: 2,
    tiles: [TileType.WALL, TileType.FLOOR_1, TileType.VOID, TileType.VOID],
    furniture: [{ uid: 'chair', type: 'unknown', col: 1, row: 0 }],
    areaTiles: ['Studio', null, null, null],
    carpetTiles: [null, { variant: 0 }, null, null],
  };
}
describe('moving an office', () => {
  it('expands around the world centre and preserves furniture, area and carpet', () => {
    const original = sample();
    const next = shiftOffice(original, 1, 0)!;
    expect(next.cols).toBe(4);
    expect(next.rows).toBe(2);
    expect(next.tiles[2]).toBe(TileType.WALL);
    expect(next.tiles[3]).toBe(TileType.FLOOR_1);
    expect(next.furniture[0].col).toBe(3);
    expect(next.areaTiles?.[2]).toBe('Studio');
    expect(next.carpetTiles?.[3]?.variant).toBe(0);
    expect(original.cols).toBe(2);
  });
  it('expands equally for negative movements', () => {
    const next = shiftOffice(sample(), -1, -1)!;
    expect(next.cols).toBe(4);
    expect(next.rows).toBe(4);
    expect(next.tiles[0]).toBe(TileType.WALL);
    expect(next.furniture[0].col).toBe(1);
  });
  it('rejects moves beyond the maximum without changing the original', () => {
    const layout = sample();
    expect(shiftOffice(layout, 200, 0)).toBeNull();
    expect(layout.cols).toBe(2);
  });
  it('does not move an office tile onto another tile', () => {
    expect(moveOfficeTile(sample(), 0, 1)).toBeNull();
  });
});
