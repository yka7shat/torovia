/**
 * The new Torovia offices (scripts/torovia-offices/): every office listed in
 * public/assets/layouts/torovia-offices.json must be one the office can really
 * use. Checked with the office's own code: its furniture catalog, its seats, its
 * walkability and its desk/screen pairing.
 *
 *  - every piece is a known type, inside the grid, not standing on a wall or
 *    outside (wall pieces: hung on a wall), and solid parts never overlap
 *    (things standing on desks aside);
 *  - all the floor is one connected place: no room is sealed off;
 *  - every seat can be walked to;
 *  - there are real workstations (a seat facing a screen on a desk);
 *  - rooms are named.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { beforeAll, describe, test } from 'vitest';

import { buildFurnitureCatalog } from '../../core/src/assets/build.js';
import type { LoadedAssetData } from '../src/office/layout/furnitureCatalog.js';
import { buildDynamicCatalog, getCatalogEntry } from '../src/office/layout/furnitureCatalog.js';
import {
  getBlockedTiles,
  layoutToSeats,
  layoutToTileMap,
} from '../src/office/layout/layoutSerializer.js';
import { isWalkable } from '../src/office/layout/tileMap.js';
import { pairWorkstations } from '../src/office/layout/workstations.js';
import type { OfficeLayout } from '../src/office/types.js';
import { TileType } from '../src/office/types.js';

const ASSETS = join(__dirname, '../public/assets');
interface Listed {
  name: string;
  title: string;
  minSeats: number;
}
const LIST = JSON.parse(readFileSync(join(ASSETS, 'layouts/torovia-offices.json'), 'utf8')) as {
  offices: Listed[];
};

const load = (name: string): OfficeLayout =>
  JSON.parse(readFileSync(join(ASSETS, 'layouts', `${name}.json`), 'utf8')) as OfficeLayout;

beforeAll(() => {
  const catalog = buildFurnitureCatalog(ASSETS) as unknown as LoadedAssetData['catalog'];
  const sprites: LoadedAssetData['sprites'] = {};
  for (const e of catalog) sprites[e.id] = [['#000000']];
  assert.ok(buildDynamicCatalog({ catalog, sprites }));
});

describe('Torovia offices', () => {
  test('the offices are all listed', () => {
    assert.ok(LIST.offices.length >= 4, `only ${LIST.offices.length} offices`);
    assert.equal(new Set(LIST.offices.map((o) => o.name)).size, LIST.offices.length);
  });

  for (const listed of LIST.offices) {
    describe(listed.title, () => {
      const layout = load(listed.name);
      const tileMap = (): TileType[][] => layoutToTileMap(layout);
      const tileAt = (c: number, r: number): number =>
        c < 0 || r < 0 || c >= layout.cols || r >= layout.rows
          ? TileType.VOID
          : layout.tiles[r * layout.cols + c];

      test('is big and well formed', () => {
        assert.ok(layout.cols >= 40 && layout.rows >= 36, `${layout.cols}x${layout.rows} is small`);
        assert.ok(layout.cols <= 64 && layout.rows <= 64);
        const n = layout.cols * layout.rows;
        assert.equal(layout.tiles.length, n);
        assert.equal(layout.tileColors?.length, n);
        assert.equal(new Set(layout.furniture.map((f) => f.uid)).size, layout.furniture.length);
        assert.ok((layout.areas?.length ?? 0) >= 5, 'fewer than five named rooms');
      });

      test('every piece is placed by the editor rules', () => {
        const solid = new Map<string, string>();
        const deskTiles = new Set<string>();
        for (const f of layout.furniture) {
          const e = getCatalogEntry(f.type);
          assert.ok(e, `unknown type ${f.type}`);
          if (e.isDesk)
            for (let dr = 0; dr < e.footprintH; dr++)
              for (let dc = 0; dc < e.footprintW; dc++)
                deskTiles.add(`${f.col + dc},${f.row + dr}`);
        }
        for (const f of layout.furniture) {
          const e = getCatalogEntry(f.type)!;
          const where = `${f.type} at (${f.col},${f.row})`;
          assert.ok(f.col >= 0 && f.col + e.footprintW <= layout.cols, `${where} is outside`);
          if (e.canPlaceOnWalls) {
            for (let dc = 0; dc < e.footprintW; dc++) {
              assert.equal(
                tileAt(f.col + dc, f.row + e.footprintH - 1),
                TileType.WALL,
                `${where} isn't on a wall`,
              );
              // Taller pieces may only rise into wall or open sky: on floor they
              // would stand in (and block) the room behind the wall.
              for (let dr = 0; dr < e.footprintH - 1; dr++) {
                const t = tileAt(f.col + dc, f.row + dr);
                assert.ok(
                  t === TileType.WALL || t === TileType.VOID,
                  `${where} rises into the room behind`,
                );
              }
            }
            continue;
          }
          assert.ok(f.row >= 0 && f.row + e.footprintH <= layout.rows, `${where} is outside`);
          const bg = e.backgroundTiles ?? 0;
          for (let dr = bg; dr < e.footprintH; dr++)
            for (let dc = 0; dc < e.footprintW; dc++) {
              const k = `${f.col + dc},${f.row + dr}`;
              const t = tileAt(f.col + dc, f.row + dr);
              assert.ok(t !== TileType.WALL && t !== TileType.VOID, `${where} stands on wall/void`);
              const other = solid.get(k);
              const onDesk = e.canPlaceOnSurfaces && deskTiles.has(k);
              assert.ok(
                !other ||
                  onDesk ||
                  (getCatalogEntry(other)?.canPlaceOnSurfaces && deskTiles.has(k)),
                `${where} overlaps ${other}`,
              );
              solid.set(k, f.type);
            }
        }
      });

      test('the floor is one connected place and every seat can be reached', () => {
        const map = tileMap();
        const blocked = getBlockedTiles(layout.furniture);
        const walkable: string[] = [];
        for (let r = 0; r < layout.rows; r++)
          for (let c = 0; c < layout.cols; c++)
            if (isWalkable(c, r, map, blocked)) walkable.push(`${c},${r}`);
        assert.ok(walkable.length > 300, 'hardly any floor to walk on');
        // Flood from the first walkable tile.
        const seen = new Set([walkable[0]]);
        const queue = [walkable[0]];
        while (queue.length) {
          const [c, r] = queue.shift()!.split(',').map(Number);
          for (const [dc, dr] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const k = `${c + dc},${r + dr}`;
            if (!seen.has(k) && isWalkable(c + dc, r + dr, map, blocked)) {
              seen.add(k);
              queue.push(k);
            }
          }
        }
        // A few tiles may be boxed in by furniture (a corner behind a plant);
        // whole rooms may not.
        const stranded = walkable.filter((k) => !seen.has(k));
        assert.ok(
          stranded.length <= 12,
          `${stranded.length} floor tiles cut off: ${stranded.slice(0, 8).join(' ')}`,
        );

        const seats = layoutToSeats(layout.furniture);
        assert.ok(
          seats.size >= listed.minSeats,
          `${seats.size} seats, expected ${listed.minSeats}+`,
        );
        for (const seat of seats.values()) {
          const reachable = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([dc, dr]) => seen.has(`${seat.seatCol + dc},${seat.seatRow + dr}`));
          assert.ok(
            reachable,
            `seat ${seat.uid} at (${seat.seatCol},${seat.seatRow}) can't be reached`,
          );
        }
      });

      test('has real workstations', () => {
        const pairs = pairWorkstations(
          layoutToSeats(layout.furniture),
          layout.furniture,
          getCatalogEntry,
        );
        assert.ok(pairs.size >= 8, `only ${pairs.size} workstations`);
      });
    });
  }
});
