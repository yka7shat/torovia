/**
 * Role seating: a Content Agent prefers its own Area.
 *
 * `findFreeSeat` tries, in order: the role's Area (e.g. "Content Studio"),
 * the Directory's mapped Areas, unzoned seats, any seat. A known role must
 * take its Area's desk whenever one is free; an unknown role, or none, keeps
 * the old behaviour (no role preference at all).
 *
 * Run with: npm test
 */

import assert from 'node:assert/strict';

import { beforeAll, describe, test } from 'vitest';

import { AREA_DEFAULT_COLORS } from '../src/constants.js';
import { OfficeState } from '../src/office/engine/officeState.js';
import type { LoadedAssetData } from '../src/office/layout/furnitureCatalog.js';
import { buildDynamicCatalog } from '../src/office/layout/furnitureCatalog.js';
import type { OfficeLayout, PlacedFurniture, SpriteData } from '../src/office/types.js';
import { TileType } from '../src/office/types.js';

type CatalogAsset = LoadedAssetData['catalog'][number];

function asset(
  id: string,
  category: string,
  footprintW: number,
  footprintH: number,
  extra: Partial<CatalogAsset> = {},
): CatalogAsset {
  return {
    id,
    label: id,
    category,
    width: footprintW * 16,
    height: footprintH * 16,
    footprintW,
    footprintH,
    isDesk: false,
    ...extra,
  };
}

const SPRITE: SpriteData = [['x']];

// Two facing chairs, one per Area: content at (2, 4), engineering at (8, 4).
const FURNITURE: PlacedFurniture[] = [
  { uid: 'content-chair', type: 'CUSHIONED_CHAIR_FRONT', col: 2, row: 4 },
  { uid: 'eng-chair', type: 'CUSHIONED_CHAIR_FRONT', col: 8, row: 4 },
];

const COLS = 11;
const ROWS = 8;

function layout(withAreas: boolean): OfficeLayout {
  const tiles = new Array<string | null>(COLS * ROWS).fill(null);
  if (withAreas) {
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        tiles[row * COLS + col] = col <= 5 ? 'Content Studio' : 'Engineering';
      }
    }
  }
  return {
    version: 1,
    cols: COLS,
    rows: ROWS,
    tiles: new Array(COLS * ROWS).fill(TileType.FLOOR_1),
    furniture: FURNITURE,
    areas: [
      { label: 'Content Studio', color: AREA_DEFAULT_COLORS[0] },
      { label: 'Engineering', color: AREA_DEFAULT_COLORS[1] },
    ] as OfficeLayout['areas'],
    areaTiles: tiles,
  };
}

/** addAgent's role is the 8th argument; the rest are the default look/seat. */
function seatOf(withAreas: boolean, role?: string): string {
  const office = new OfficeState(layout(withAreas));
  office.addAgent(1, 0, 0, undefined, true, undefined, undefined, role);
  return office.characters.get(1)!.seatId!;
}

beforeAll(() => {
  const catalog = [asset('CUSHIONED_CHAIR_FRONT', 'chairs', 1, 1)];
  const sprites = { CUSHIONED_CHAIR_FRONT: SPRITE };
  assert.ok(buildDynamicCatalog({ catalog, sprites }));
});

describe('a role prefers its Area', () => {
  test('the Content Agent sits in Content Studio while its desk is free', () => {
    for (let i = 0; i < 20; i++) {
      assert.equal(seatOf(true, 'content-agent'), 'content-chair');
    }
  });

  test('a second Content Agent falls back to another free desk, not a sofa', () => {
    const office = new OfficeState(layout(true));
    office.addAgent(1, 0, 0, undefined, true, undefined, undefined, 'content-agent');
    office.addAgent(2, 0, 0, undefined, true, undefined, undefined, 'content-agent');
    assert.equal(office.characters.get(1)!.seatId, 'content-chair');
    // Its Area is full: the next stages may pick anywhere free.
    assert.equal(office.characters.get(2)!.seatId, 'eng-chair');
  });

  test('an unknown role or none keeps the old behaviour', () => {
    // No role preference: either desk is possible, and nothing throws.
    for (const role of [undefined, 'not-a-role']) {
      for (let i = 0; i < 20; i++) {
        assert.ok(['content-chair', 'eng-chair'].includes(seatOf(true, role)));
      }
    }
  });

  test('a layout without Areas seats the role normally', () => {
    for (let i = 0; i < 20; i++) {
      assert.ok(['content-chair', 'eng-chair'].includes(seatOf(false, 'content-agent')));
    }
  });
});
