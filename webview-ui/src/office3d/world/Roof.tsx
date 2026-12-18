import { useMemo } from 'react';

import { VOXEL_ROOF_THICKNESS, VOXEL_WALL_HEIGHT } from '../../constants.js';
import type { OfficeLayout } from '../../office/types.js';
import { TileType } from '../../office/types.js';
import { blockPosition } from './roomBlocks.js';

/** How much of the hall's width and depth the skylight opens (the middle part). */
const SKYLIGHT_SHARE = 0.34;
/** Glazing bars across the skylight: thickness, and how far apart. */
const BAR = 0.14;
const BAR_SPACING = 2;

interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/**
 * Torovia: the roof. Never drawn (so the dollhouse stays open to the camera),
 * but it blocks the sun, so light only gets in through the windows and the
 * skylight over the middle of the open-office hall. The skylight's glazing bars
 * are invisible too; only their shadows show, as a grid in the patch of sun on
 * the hall floor that moves through the day.
 *
 * The hall is the floor that belongs to no named room (Area). A layout without
 * rooms gets a plain roof.
 */
export function Roof({ layout }: { layout: OfficeLayout }) {
  const pieces = useMemo(() => roofPieces(layout), [layout]);
  const y = VOXEL_WALL_HEIGHT + VOXEL_ROOF_THICKNESS / 2;
  return (
    <>
      {pieces.map((piece, i) => (
        <mesh
          key={i}
          castShadow
          position={[(piece.x0 + piece.x1) / 2, y, (piece.z0 + piece.z1) / 2]}
        >
          <boxGeometry args={[piece.x1 - piece.x0, VOXEL_ROOF_THICKNESS, piece.z1 - piece.z0]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
      ))}
    </>
  );
}

/** The roof as boxes: four slabs around the skylight hole, plus its glazing bars. */
function roofPieces(layout: OfficeLayout): Rect[] {
  const { cols, rows, tiles, areaTiles } = layout;
  const edge = (col: number, row: number) => blockPosition(col, row, cols, rows);
  let all: Rect | null = null;
  let hall: Rect | null = null;
  const grow = (rect: Rect | null, col: number, row: number): Rect => {
    const { x, z } = edge(col, row);
    if (!rect) return { x0: x - 0.5, z0: z - 0.5, x1: x + 0.5, z1: z + 0.5 };
    return {
      x0: Math.min(rect.x0, x - 0.5),
      z0: Math.min(rect.z0, z - 0.5),
      x1: Math.max(rect.x1, x + 0.5),
      z1: Math.max(rect.z1, z + 0.5),
    };
  };
  const hasRooms = Boolean(areaTiles?.some((label) => label));
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const tile = tiles[row * cols + col];
      if (tile === TileType.VOID) continue;
      all = grow(all, col, row);
      if (hasRooms && tile !== TileType.WALL && !areaTiles?.[row * cols + col]) {
        hall = grow(hall, col, row);
      }
    }
  }
  if (!all) return [];
  if (!hall) return [all];

  const w = hall.x1 - hall.x0;
  const d = hall.z1 - hall.z0;
  const hole: Rect = {
    x0: Math.round(hall.x0 + (w * (1 - SKYLIGHT_SHARE)) / 2),
    x1: Math.round(hall.x1 - (w * (1 - SKYLIGHT_SHARE)) / 2),
    z0: Math.round(hall.z0 + (d * (1 - SKYLIGHT_SHARE)) / 2),
    z1: Math.round(hall.z1 - (d * (1 - SKYLIGHT_SHARE)) / 2),
  };
  const pieces: Rect[] = [
    { x0: all.x0, x1: all.x1, z0: all.z0, z1: hole.z0 },
    { x0: all.x0, x1: all.x1, z0: hole.z1, z1: all.z1 },
    { x0: all.x0, x1: hole.x0, z0: hole.z0, z1: hole.z1 },
    { x0: hole.x1, x1: all.x1, z0: hole.z0, z1: hole.z1 },
  ];
  for (let x = hole.x0 + BAR_SPACING; x < hole.x1 - 0.01; x += BAR_SPACING) {
    pieces.push({ x0: x - BAR / 2, x1: x + BAR / 2, z0: hole.z0, z1: hole.z1 });
  }
  for (let z = hole.z0 + BAR_SPACING * 1.5; z < hole.z1 - 0.01; z += BAR_SPACING * 1.5) {
    pieces.push({ x0: hole.x0, x1: hole.x1, z0: z - BAR / 2, z1: z + BAR / 2 });
  }
  return pieces;
}
