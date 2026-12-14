import { useEffect, useMemo } from 'react';
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  InstancedMesh,
  type Material,
  MeshStandardMaterial,
  NearestFilter,
  Object3D,
  SRGBColorSpace,
} from 'three';

import {
  VOXEL_FLOOR_FALLBACK_COLOR,
  VOXEL_FLOOR_SIDE_SHADE,
  VOXEL_FLOOR_THICKNESS,
  VOXEL_FRONT_WALL_HEIGHT,
  VOXEL_WALL_HEIGHT,
  VOXEL_WALL_LIGHTEN,
  VOXEL_WALL_PLASTER_COLOR,
  WALL_COLOR,
} from '../constants.js';
import { getColorizedFloorSprite } from '../office/floorTiles.js';
import type { OfficeLayout, SpriteData } from '../office/types.js';
import { wallColorToHex } from '../office/wallTiles.js';
import { blockPosition, buildRoomBlocks, type FloorBlock } from './roomBlocks.js';

/**
 * Torovia: the office's floors and walls as voxel blocks, built from the same
 * layout the 2D office draws. Each floor block wears its square's real pixel
 * pattern on top (crisp, Minecraft-style); walls are stacked blocks in the
 * layout's wall colours, cut low on the camera side so you can see inside.
 *
 * Repeated blocks are drawn as one InstancedMesh per look (one per floor
 * pattern + colour, one for all walls), so a big office stays smooth.
 */
export function VoxelRoom({ layout }: { layout: OfficeLayout }) {
  const meshes = useMemo(() => buildMeshes(layout), [layout]);

  // Textures, materials and geometry are made by hand here, so free them by hand.
  useEffect(() => () => disposeMeshes(meshes), [meshes]);

  return (
    <>
      {meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  );
}

function buildMeshes(layout: OfficeLayout): InstancedMesh[] {
  const room = buildRoomBlocks(layout);
  const meshes: InstancedMesh[] = [];
  const placer = new Object3D();

  // Floors: group squares that look the same, so each look is one draw.
  const groups = new Map<string, FloorBlock[]>();
  for (const floor of room.floors) {
    const { h, s, b, c } = floor.color;
    const key = `${floor.pattern}-${h}-${s}-${b}-${c}`;
    const group = groups.get(key);
    if (group) group.push(floor);
    else groups.set(key, [floor]);
  }
  const floorGeometry = new BoxGeometry(1, VOXEL_FLOOR_THICKNESS, 1);
  for (const group of groups.values()) {
    const sprite = getColorizedFloorSprite(group[0].pattern, group[0].color);
    const top = new MeshStandardMaterial({ map: spriteTexture(sprite) });
    const side = new MeshStandardMaterial({
      color: averageColor(sprite).multiplyScalar(VOXEL_FLOOR_SIDE_SHADE),
    });
    // BoxGeometry faces: +x, -x, +y (top), -y, +z, -z.
    const mesh = new InstancedMesh(
      floorGeometry,
      [side, side, top, side, side, side],
      group.length,
    );
    group.forEach((floor, i) => {
      const { x, z } = blockPosition(floor.col, floor.row, room.cols, room.rows);
      placer.position.set(x, -VOXEL_FLOOR_THICKNESS / 2, z);
      placer.updateMatrix();
      mesh.setMatrixAt(i, placer.matrix);
    });
    mesh.receiveShadow = true;
    meshes.push(mesh);
  }

  // Walls: one mesh, each block coloured on its own. They start at the floor
  // blocks' underside so there's no gap where wall meets floor.
  if (room.walls.length > 0) {
    const wallGeometry = new BoxGeometry(1, 1, 1);
    const mesh = new InstancedMesh(wallGeometry, new MeshStandardMaterial(), room.walls.length);
    const tint = new Color();
    const plaster = new Color(VOXEL_WALL_PLASTER_COLOR);
    room.walls.forEach((wall, i) => {
      const { x, z } = blockPosition(wall.col, wall.row, room.cols, room.rows);
      const height =
        (wall.front ? VOXEL_FRONT_WALL_HEIGHT : VOXEL_WALL_HEIGHT) + VOXEL_FLOOR_THICKNESS;
      placer.position.set(x, height / 2 - VOXEL_FLOOR_THICKNESS, z);
      placer.scale.set(1, height, 1);
      placer.updateMatrix();
      mesh.setMatrixAt(i, placer.matrix);
      tint.set(wall.color ? wallColorToHex(wall.color) : WALL_COLOR);
      mesh.setColorAt(i, tint.lerp(plaster, VOXEL_WALL_LIGHTEN));
    });
    placer.scale.set(1, 1, 1);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    meshes.push(mesh);
  }
  return meshes;
}

/** A floor tile's pixels as a crisp texture (no blurring between pixels). */
function spriteTexture(sprite: SpriteData): CanvasTexture {
  const height = sprite.length;
  const width = height > 0 ? sprite[0].length : 0;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(width, 1);
  canvas.height = Math.max(height, 1);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        ctx.fillStyle = sprite[y][x] || VOXEL_FLOOR_FALLBACK_COLOR;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** The average of a tile's pixel colours, for the block's sides. */
function averageColor(sprite: SpriteData): Color {
  const sum = new Color(0, 0, 0);
  const pixel = new Color();
  let count = 0;
  for (const row of sprite) {
    for (const value of row) {
      if (!value) continue;
      // Pixels may carry alpha (#rrggbbaa); Color only reads #rrggbb.
      pixel.set(value.slice(0, 7));
      sum.add(pixel);
      count++;
    }
  }
  return count > 0 ? sum.multiplyScalar(1 / count) : new Color(VOXEL_FLOOR_FALLBACK_COLOR);
}

function disposeMeshes(meshes: InstancedMesh[]): void {
  const geometries = new Set(meshes.map((m) => m.geometry));
  const materials = new Set<Material>();
  for (const mesh of meshes) {
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      materials.add(material);
    }
    mesh.dispose();
  }
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) {
    if (material instanceof MeshStandardMaterial) material.map?.dispose();
    material.dispose();
  }
}
