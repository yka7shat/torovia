import { BufferGeometry, Float32BufferAttribute } from 'three';

import {
  VOXEL_FLOOR_THICKNESS,
  VOXEL_FRONT_WALL_HEIGHT,
  VOXEL_INTERIOR_WALL_HEIGHT,
  VOXEL_WALL_HEIGHT,
  VOXEL_WINDOW_SILL,
  VOXEL_WINDOW_TOP,
} from '../constants.js';
import { TileType } from '../office/types.js';
import { isBlocky } from './officeStyleSetting.js';
import { blockPosition, type RoomBlocks, type WallBlock } from './roomBlocks.js';

/**
 * Torovia: every wall of the office as one piece of geometry, built face by
 * face so each face can wear the right material:
 *
 * - WALL_BRICK: faces that look outside (onto the lawn) and the tops of outer walls;
 * - WALL_INSIDE: faces that look into a room (plaster over a dark wainscot band);
 * - WALL_TRIM: window sills and lintels, and the tops of the low walls between rooms.
 *
 * Faces pressed against a neighbouring wall of the same height are left out, so
 * the walls are one clean mass. UVs are in world units: textures repeat once per
 * block and line up from block to block.
 */
export const WALL_BRICK = 0;
export const WALL_INSIDE = 1;
export const WALL_TRIM = 2;
/** Tara HQ2: the flat tops of walls: a light coping / painted cap. */
export const WALL_CAP = 3;

interface Piece {
  wall: WallBlock;
  bottom: number;
  top: number;
}

/** Which way each side face points: +x, -x, +z, -z. */
const SIDES = [
  { dc: 1, dr: 0, nx: 1, nz: 0 },
  { dc: -1, dr: 0, nx: -1, nz: 0 },
  { dc: 0, dr: 1, nx: 0, nz: 1 },
  { dc: 0, dr: -1, nx: 0, nz: -1 },
] as const;

function wallTop(wall: WallBlock): number {
  if (wall.front) return VOXEL_FRONT_WALL_HEIGHT;
  if (wall.interior) return VOXEL_INTERIOR_WALL_HEIGHT;
  return VOXEL_WALL_HEIGHT;
}

export function buildWallGeometry(room: RoomBlocks, tiles: readonly number[]): BufferGeometry {
  const { cols, rows } = room;
  const at = (col: number, row: number): number | undefined =>
    col < 0 || row < 0 || col >= cols || row >= rows ? undefined : tiles[row * cols + col];
  const isFloor = (tile: number | undefined): boolean =>
    tile !== undefined && tile !== TileType.WALL && tile !== TileType.VOID;

  const wallAt = new Map<number, WallBlock>();
  for (const wall of room.walls) wallAt.set(wall.row * cols + wall.col, wall);

  // Positions, normals and UVs per material group.
  const groups = [0, 1, 2, 3].map(() => ({
    position: [] as number[],
    normal: [] as number[],
    uv: [] as number[],
  }));
  const quad = (
    group: number,
    corners: Array<[number, number, number]>,
    normal: [number, number, number],
    uvs: Array<[number, number]>,
  ): void => {
    const g = groups[group];
    // Two triangles: 0-1-2 and 0-2-3 (corners counter-clockwise seen from outside).
    for (const i of [0, 1, 2, 0, 2, 3]) {
      g.position.push(...corners[i]);
      g.normal.push(...normal);
      g.uv.push(...uvs[i]);
    }
  };

  const bottom = -VOXEL_FLOOR_THICKNESS;
  for (const wall of room.walls) {
    const top = wallTop(wall);
    const pieces: Piece[] = wall.window
      ? [
          { wall, bottom, top: VOXEL_WINDOW_SILL },
          { wall, bottom: VOXEL_WINDOW_TOP, top },
        ]
      : [{ wall, bottom, top }];
    const { x, z } = blockPosition(wall.col, wall.row, cols, rows);
    const outerWall = !wall.interior && !wall.front;

    for (const piece of pieces) {
      const y0 = piece.bottom;
      const y1 = piece.top;

      // Top face.
      const isSillOrLintel = wall.window;
      // Blocky keeps the original tops (brick outside, trim on low walls).
      const topGroup = isBlocky()
        ? isSillOrLintel || wall.interior
          ? WALL_TRIM
          : WALL_BRICK
        : isSillOrLintel
          ? WALL_TRIM
          : WALL_CAP;
      quad(
        topGroup,
        [
          [x - 0.5, y1, z + 0.5],
          [x + 0.5, y1, z + 0.5],
          [x + 0.5, y1, z - 0.5],
          [x - 0.5, y1, z - 0.5],
        ],
        [0, 1, 0],
        [
          [x - 0.5, z + 0.5],
          [x + 0.5, z + 0.5],
          [x + 0.5, z - 0.5],
          [x - 0.5, z - 0.5],
        ],
      );
      // Underside of a window lintel (the top of the window opening).
      if (wall.window && y0 > 0) {
        quad(
          WALL_TRIM,
          [
            [x - 0.5, y0, z - 0.5],
            [x + 0.5, y0, z - 0.5],
            [x + 0.5, y0, z + 0.5],
            [x - 0.5, y0, z + 0.5],
          ],
          [0, -1, 0],
          [
            [x - 0.5, z - 0.5],
            [x + 0.5, z - 0.5],
            [x + 0.5, z + 0.5],
            [x - 0.5, z + 0.5],
          ],
        );
      }

      for (const side of SIDES) {
        const neighbourCol = wall.col + side.dc;
        const neighbourRow = wall.row + side.dr;
        const neighbourTile = at(neighbourCol, neighbourRow);
        const neighbour = wallAt.get(neighbourRow * cols + neighbourCol);
        let group: number;
        if (neighbourTile === TileType.WALL && neighbour) {
          // Against another wall: hidden unless the neighbour is lower (or has
          // a window gap), in which case the exposed part shows.
          const neighbourTop = wallTop(neighbour);
          const covered = !neighbour.window && neighbourTop >= y1;
          if (covered) continue;
          group = neighbour.interior || neighbour.front ? WALL_INSIDE : WALL_BRICK;
          if (outerWall && neighbour.window) group = WALL_TRIM; // window reveal
        } else if (isFloor(neighbourTile)) {
          group = WALL_INSIDE;
        } else {
          group = WALL_BRICK;
        }

        // Corner points of the face, and "along" coordinate for the texture.
        const fx = x + side.nx * 0.5;
        const fz = z + side.nz * 0.5;
        // The face's horizontal edge runs perpendicular to its normal.
        const ax = side.nz * 0.5;
        const az = -side.nx * 0.5;
        const along = (px: number, pz: number): number =>
          side.nx !== 0 ? pz * -side.nx : px * side.nz;
        const a: [number, number, number] = [fx - ax, y0, fz - az];
        const b: [number, number, number] = [fx + ax, y0, fz + az];
        const c: [number, number, number] = [fx + ax, y1, fz + az];
        const d: [number, number, number] = [fx - ax, y1, fz - az];
        // Inside faces map height to the whole wall texture (plaster over wainscot);
        // brick and trim repeat every block.
        const v = (y: number): number => (group === WALL_INSIDE ? y / VOXEL_WALL_HEIGHT : y);
        quad(
          group,
          [a, b, c, d],
          [side.nx, 0, side.nz],
          [
            [along(a[0], a[2]), v(y0)],
            [along(b[0], b[2]), v(y0)],
            [along(c[0], c[2]), v(y1)],
            [along(d[0], d[2]), v(y1)],
          ],
        );
      }
    }
  }

  const geometry = new BufferGeometry();
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  groups.forEach((g, index) => {
    const start = position.length / 3;
    position.push(...g.position);
    normal.push(...g.normal);
    uv.push(...g.uv);
    geometry.addGroup(start, g.position.length / 3, index);
  });
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return geometry;
}
