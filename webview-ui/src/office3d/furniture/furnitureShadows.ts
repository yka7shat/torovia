import { CanvasTexture, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry } from 'three';

import { VOXEL_CHARACTER_SHADOW, VOXEL_FURNITURE_SHADOW_OPACITY } from '../../constants.js';
import type { ModelBox } from './furnitureModels.js';

/** Items smaller than this (m², from above) get no shadow: mugs, pens, papers. */
const MIN_AREA = 0.12;
/** How far the soft edge reaches past the item, as a share of its size. */
const SPREAD = 1.22;

/** A soft-edged rounded rectangle, white on transparent. */
function softRectTexture(): CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.filter = 'blur(9px)';
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.roundRect(22, 22, size - 44, size - 44, 18);
    ctx.fill();
  }
  return new CanvasTexture(canvas);
}

/**
 * Tara HQ round 9: a soft contact shadow under every piece of furniture that
 * stands on the floor, so desks, sofas and shelves sit on the floor instead
 * of floating on it. One instanced plane, drawn once.
 */
export function buildFurnitureShadows(
  boxes: ReadonlyArray<ModelBox & { uid?: string }>,
): InstancedMesh | null {
  const bounds = new Map<string, [number, number, number, number, number]>();
  for (const box of boxes) {
    if (!box.uid || box.glow) continue;
    const b = bounds.get(box.uid) ?? [Infinity, Infinity, -Infinity, -Infinity, Infinity];
    b[0] = Math.min(b[0], box.x - box.w / 2);
    b[1] = Math.min(b[1], box.z - box.d / 2);
    b[2] = Math.max(b[2], box.x + box.w / 2);
    b[3] = Math.max(b[3], box.z + box.d / 2);
    b[4] = Math.min(b[4], box.y);
    bounds.set(box.uid, b);
  }
  const items = [...bounds.values()].filter(
    ([x0, z0, x1, z1, y]) => y < 0.1 && (x1 - x0) * (z1 - z0) >= MIN_AREA,
  );
  if (items.length === 0) return null;
  const material = new MeshBasicMaterial({
    map: softRectTexture(),
    color: VOXEL_CHARACTER_SHADOW,
    transparent: true,
    opacity: VOXEL_FURNITURE_SHADOW_OPACITY,
    depthWrite: false,
  });
  const mesh = new InstancedMesh(
    new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    material,
    items.length,
  );
  const matrix = new Matrix4();
  items.forEach(([x0, z0, x1, z1], i) => {
    matrix.makeScale((x1 - x0) * SPREAD + 0.12, 1, (z1 - z0) * SPREAD + 0.12);
    matrix.setPosition((x0 + x1) / 2, 0.006, (z0 + z1) / 2);
    mesh.setMatrixAt(i, matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.renderOrder = 1;
  mesh.name = 'torovia-furniture-shadows';
  // Not clickable: a click goes to the furniture or the floor, never the shadow.
  mesh.raycast = () => {};
  return mesh;
}
