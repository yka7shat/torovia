import { useEffect, useMemo } from 'react';
import type { InstancedMesh } from 'three';

import {
  HQ2_GLASS_TINT_COLOR,
  HQ2_PARTITION_TOP,
  VOXEL_INTERIOR_WALL_HEIGHT,
  VOXEL_TRIM_COLOR,
} from '../../constants.js';
import type { ModelBox } from '../furniture/furnitureModels.js';
import { finishedMeshes } from './realMaterials.js';
import { blockPosition, type RoomBlocks } from './roomBlocks.js';

/** Glass and frame sizes, in metres. */
const PANE = 0.012;
const POST = 0.04;
const RAIL = 0.05;

/**
 * Tara HQ2: the walls between rooms become glass office partitions: the low
 * wall stays as a solid base, and above it a clear glass pane runs to door
 * height in a slim dark-aluminium frame (a rail on top, a post where the wall
 * ends or turns). The pane follows the wall's run: along x, along z, or both
 * at a corner. Glass is see-through, so the dollhouse view still looks in.
 */
export function GlassPartitions({ room }: { room: RoomBlocks }) {
  const meshes = useMemo(() => buildPartitions(room), [room]);
  useEffect(
    () => () => {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        const material = mesh.material as { map?: { dispose(): void } | null; dispose(): void };
        material.map?.dispose();
        material.dispose();
        mesh.dispose();
      }
    },
    [meshes],
  );
  return (
    <>
      {meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  );
}

function buildPartitions(room: RoomBlocks): InstancedMesh[] {
  const interior = new Set<string>();
  for (const wall of room.walls) if (wall.interior) interior.add(`${wall.col},${wall.row}`);
  const wallAt = new Set(room.walls.map((wall) => `${wall.col},${wall.row}`));
  const isInterior = (c: number, r: number): boolean => interior.has(`${c},${r}`);
  const isWall = (c: number, r: number): boolean => wallAt.has(`${c},${r}`);

  const bottom = VOXEL_INTERIOR_WALL_HEIGHT;
  const height = HQ2_PARTITION_TOP - bottom;
  const boxes: ModelBox[] = [];
  const frame = { color: VOXEL_TRIM_COLOR, finish: 'metal' as const, shape: 'box' as const };
  const glass = { color: HQ2_GLASS_TINT_COLOR, finish: 'glass' as const, shape: 'box' as const };

  for (const wall of room.walls) {
    if (!wall.interior) continue;
    const { col, row } = wall;
    const { x, z } = blockPosition(col, row, room.cols, room.rows);
    const west = isInterior(col - 1, row);
    const east = isInterior(col + 1, row);
    const north = isInterior(col, row - 1);
    const south = isInterior(col, row + 1);
    let alongX = west || east;
    const alongZ = north || south;
    if (!alongX && !alongZ) alongX = true; // A lone block: a short pane across it.

    if (alongX) {
      // Pane from the block's west edge (or its middle, at a run's end) to its east edge.
      const x0 = west ? x - 0.5 : x;
      const x1 = east ? x + 0.5 : x;
      const w = Math.max(x1 - x0, 0.5);
      const cx = west || east ? (x0 + x1) / 2 : x;
      boxes.push({ x: cx, z, y: bottom, w, h: height - RAIL, d: PANE, ...glass });
      boxes.push({ x: cx, z, y: HQ2_PARTITION_TOP - RAIL, w, h: RAIL, d: RAIL, ...frame });
      boxes.push({ x: cx, z, y: bottom - 0.01, w, h: 0.03, d: RAIL, ...frame });
      // A post at an open end of the run (a doorway or the end of the wall).
      if (!west && !isWall(col - 1, row)) addPost(boxes, x, z, frame);
      if (!east && !isWall(col + 1, row)) addPost(boxes, x, z, frame);
    }
    if (alongZ) {
      const z0 = north ? z - 0.5 : z;
      const z1 = south ? z + 0.5 : z;
      const d = Math.max(z1 - z0, 0.5);
      const cz = (z0 + z1) / 2;
      boxes.push({ x, z: cz, y: bottom, w: PANE, h: height - RAIL, d, ...glass });
      boxes.push({ x, z: cz, y: HQ2_PARTITION_TOP - RAIL, w: RAIL, h: RAIL, d, ...frame });
      boxes.push({ x, z: cz, y: bottom - 0.01, w: RAIL, h: 0.03, d, ...frame });
      if (!north && !isWall(col, row - 1)) addPost(boxes, x, z, frame);
      if (!south && !isWall(col, row + 1)) addPost(boxes, x, z, frame);
    }
    // A mullion every block along the run, where panes meet.
    // (every other block, so panes are 2 m wide like real partition glass)
    if (alongX && east && col % 2 === 0) addPost(boxes, x + 0.5, z, frame);
    if (alongZ && south && row % 2 === 0) addPost(boxes, x, z + 0.5, frame);
    if (alongX && alongZ) addPost(boxes, x, z, frame);
  }
  return boxes.length > 0 ? finishedMeshes(boxes) : [];
}

function addPost(
  boxes: ModelBox[],
  x: number,
  z: number,
  frame: Pick<ModelBox, 'color' | 'finish' | 'shape'>,
): void {
  boxes.push({
    x,
    z,
    y: VOXEL_INTERIOR_WALL_HEIGHT,
    w: POST,
    h: HQ2_PARTITION_TOP - VOXEL_INTERIOR_WALL_HEIGHT,
    d: POST,
    ...frame,
  });
}
