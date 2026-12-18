import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  InstancedMesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
} from 'three';

import { VOXEL_RUG_HEIGHT } from '../../constants.js';
import type { ModelBox } from '../furniture/furnitureModels.js';
import type { LightPool } from '../furniture/furniturePlacement.js';
import { glowTexture } from './voxelTextures.js';

/**
 * Torovia: shared builders for the 3D office's instanced meshes: many boxes in
 * one draw, and soft pools of light laid flat on floors and desks.
 */

/** The light-pool mesh's name, so a frame step can find it among other meshes. */
export const POOL_MESH_NAME = 'light-pools';

/** Many boxes as one instanced mesh, each with its own colour (times brightness). */
export function boxMesh(
  boxes: ModelBox[],
  material: MeshStandardMaterial | MeshBasicMaterial,
  brightness = 1,
  beveled = false,
) {
  const geometry = beveled ? beveledBox() : new BoxGeometry(1, 1, 1);
  const mesh = new InstancedMesh(geometry, material, boxes.length);
  const placer = new Object3D();
  const color = new Color();
  boxes.forEach((box, i) => {
    placer.position.set(box.x, box.y + box.h / 2, box.z);
    placer.scale.set(box.w, box.h, box.d);
    placer.updateMatrix();
    mesh.setMatrixAt(i, placer.matrix);
    mesh.setColorAt(i, color.set(box.color).multiplyScalar(brightness));
  });
  return mesh;
}

/** Shared small bevels catch the light along model edges without extra meshes. */
function beveledBox(): BoxGeometry {
  const geometry = new BoxGeometry(1, 1, 1, 3, 3, 3);
  const positions = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const inner = 0.46;
  const radius = 0.5 - inner;
  for (let i = 0; i < positions.count; i++) {
    const remap = (value: number) => Math.sign(value) * (Math.abs(value) > 0.4 ? 0.5 : inner);
    const x = remap(positions.getX(i));
    const y = remap(positions.getY(i));
    const z = remap(positions.getZ(i));
    const cx = Math.min(inner, Math.max(-inner, x));
    const cy = Math.min(inner, Math.max(-inner, y));
    const cz = Math.min(inner, Math.max(-inner, z));
    const length = Math.hypot(x - cx, y - cy, z - cz);
    const nx = (x - cx) / length;
    const ny = (y - cy) / length;
    const nz = (z - cz) / length;
    positions.setXYZ(i, cx + nx * radius, cy + ny * radius, cz + nz * radius);
    normals.setXYZ(i, nx, ny, nz);
  }
  return geometry;
}

/**
 * Baked pools of light (desk lamps on desks, screens on keyboards): soft round
 * glows laid flat on the surface, brightening it (additive), drawn as one mesh.
 */
export function poolMesh(pools: LightPool[]): InstancedMesh {
  const geometry = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const material = new MeshBasicMaterial({
    map: glowTexture(),
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new InstancedMesh(geometry, material, pools.length);
  const placer = new Object3D();
  const color = new Color();
  pools.forEach((pool, i) => {
    // Just above a rug, so a pool on the floor isn't hidden under one.
    placer.position.set(pool.x, pool.y + VOXEL_RUG_HEIGHT + 0.006, pool.z);
    placer.scale.set(pool.radius * 2, 1, pool.radius * 2);
    placer.updateMatrix();
    mesh.setMatrixAt(i, placer.matrix);
    mesh.setColorAt(i, color.set(pool.color).multiplyScalar(pool.strength));
  });
  mesh.renderOrder = 1;
  mesh.name = POOL_MESH_NAME;
  return mesh;
}
