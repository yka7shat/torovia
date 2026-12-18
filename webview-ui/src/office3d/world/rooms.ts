import type { OfficeLayout } from '../../office/types.js';
import { blockPosition, roomBounds } from './roomBlocks.js';

/** A part of the office to frame (a room): its centre and size, in world blocks. */
export interface FocusRegion {
  x: number;
  z: number;
  width: number;
  depth: number;
}

/** A named room (an Area of the layout) and where it is in the 3D world. */
export interface OfficeRoom extends FocusRegion {
  label: string;
  color: string;
  /** The world position of the middle of the room's top (back) edge. */
  topZ: number;
}

/**
 * Torovia: the office's named rooms (its Areas), with their place in the 3D
 * world: centred like the 3D office itself (the whole office's middle at 0).
 * Used to label the rooms and to fly the camera to one.
 */
export function officeRooms(layout: OfficeLayout): OfficeRoom[] {
  const { cols, rows, areas, areaTiles } = layout;
  if (!areas?.length || !areaTiles?.length) return [];
  const bounds = roomBounds(layout);
  const boxes = new Map<string, { c0: number; r0: number; c1: number; r1: number }>();
  areaTiles.forEach((label, i) => {
    if (!label) return;
    const col = i % cols;
    const row = Math.floor(i / cols);
    const box = boxes.get(label);
    if (!box) boxes.set(label, { c0: col, r0: row, c1: col, r1: row });
    else {
      box.c0 = Math.min(box.c0, col);
      box.r0 = Math.min(box.r0, row);
      box.c1 = Math.max(box.c1, col);
      box.r1 = Math.max(box.r1, row);
    }
  });
  const rooms: OfficeRoom[] = [];
  for (const area of areas) {
    const box = boxes.get(area.label);
    if (!box) continue;
    const a = blockPosition(box.c0, box.r0, cols, rows);
    const b = blockPosition(box.c1, box.r1, cols, rows);
    rooms.push({
      label: area.label,
      color: area.color,
      x: (a.x + b.x) / 2 - bounds.centerX,
      z: (a.z + b.z) / 2 - bounds.centerZ,
      width: box.c1 - box.c0 + 1,
      depth: box.r1 - box.r0 + 1,
      topZ: a.z - 0.5 - bounds.centerZ,
    });
  }
  return rooms;
}
