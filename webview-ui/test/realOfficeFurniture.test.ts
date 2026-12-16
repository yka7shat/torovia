import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, test } from 'vitest';

import { furnitureKind, surfaceHeight } from '../src/office3d/furnitureModels.js';
import {
  REAL_OFFICE_NAMES,
  realOfficeKind,
  realOfficeModel,
} from '../src/office3d/realOffice/officeModels.js';

// The Torovia Office pack (scripts/torovia-office-furniture.mjs): every piece it
// drew must come out right in 3D — a model of its own, a seat model, or a picture
// on the wall — and its manifest must say what the 2D office needs.
const FURNITURE = join(__dirname, '../public/assets/furniture');
const ids = readdirSync(FURNITURE).filter((d) => d.startsWith('TO_'));

interface Manifest {
  id: string;
  category: string;
  type: string;
  canPlaceOnWalls: boolean;
  members?: Array<{ id: string; footprintW: number; footprintH: number }>;
  footprintW?: number;
  footprintH?: number;
}
const manifest = (id: string): Manifest =>
  JSON.parse(readFileSync(join(FURNITURE, id, 'manifest.json'), 'utf8')) as Manifest;

describe('Torovia Office furniture pack', () => {
  test('the pack is there', () => {
    assert.ok(ids.length >= 40, `expected 40+ TO_ pieces, found ${ids.length}`);
  });

  test('every piece has a 3D kind', () => {
    for (const id of ids) {
      const m = manifest(id);
      const types = m.members ? m.members.map((x) => x.id) : [id];
      for (const type of types) {
        const kind = realOfficeKind(type);
        assert.ok(kind, `${type} has no 3D kind`);
        assert.equal(furnitureKind(type), kind, `${type} is routed elsewhere`);
        if (m.canPlaceOnWalls) assert.equal(kind, 'wallPicture', `${type} should hang on the wall`);
      }
    }
  });

  test('desks hold things at desk height and are desks in 2D', () => {
    for (const id of ids) {
      const m = manifest(id);
      const isDesk = realOfficeKind(id) === 'realDesk';
      assert.equal(m.category === 'desks', isDesk, `${id}: 2D desk and 3D desk disagree`);
      if (isDesk) assert.ok(surfaceHeight(furnitureKind(id)), `${id} has no surface`);
    }
  });

  test('every 3D recipe builds solid, sane boxes', () => {
    for (const name of REAL_OFFICE_NAMES) {
      const boxes = realOfficeModel(`TO_${name}`, 3, 2);
      assert.ok(boxes.length > 0, `${name} built nothing`);
      for (const box of boxes) {
        for (const v of [box.x, box.y, box.z, box.w, box.h, box.d])
          assert.ok(Number.isFinite(v), `${name}: a box has a bad number`);
        assert.ok(box.w > 0 && box.h > 0 && box.d > 0, `${name}: a box has no size`);
        assert.ok(box.y >= 0, `${name}: a box is under the floor`);
        assert.match(box.color, /^#[0-9a-f]{6}$/i, `${name}: a box has no colour`);
      }
    }
  });

  test('seat sets come with front, back and side', () => {
    for (const id of ids) {
      const m = manifest(id);
      if (!m.members) continue;
      const views = m.members.map((x) => x.id.slice(id.length + 1)).sort();
      assert.deepEqual(views, ['BACK', 'FRONT', 'SIDE'], `${id} is missing a view`);
    }
  });
});
