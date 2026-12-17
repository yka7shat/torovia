import { useEffect, useMemo } from 'react';
import {
  BoxGeometry,
  Color,
  Float32BufferAttribute,
  InstancedMesh,
  type Material,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
} from 'three';

import {
  BLOCKY_TRIM_COLOR,
  HQ2_WALL_CAP_COLOR,
  VOXEL_FLOOR_FALLBACK_COLOR,
  VOXEL_FLOOR_SIDE_SHADE,
  VOXEL_FLOOR_THICKNESS,
  VOXEL_FLOOR_TINT_BOOST,
  VOXEL_GRASS_MARGIN,
  VOXEL_LAWN_VARIATION,
  VOXEL_TRIM_COLOR,
} from '../constants.js';
import type { OfficeState } from '../office/engine/officeState.js';
import { getColorizedFloorSprite } from '../office/floorTiles.js';
import type { OfficeLayout, SpriteData } from '../office/types.js';
import * as blockyTex from './blocky/blockyTextures.js';
import type { Vec3 } from './cameraFit.js';
import { FloorOcclusion } from './FloorOcclusion.js';
import { FurnitureVoxels } from './FurnitureVoxels.js';
import { GlassPartitions } from './GlassPartitions.js';
import { Grounds } from './Grounds.js';
import { tintOutdoors } from './liveLight.js';
import { isBlocky } from './officeStyleSetting.js';
import { blockPosition, buildRoomBlocks, type FloorBlock, type RoomBlocks } from './roomBlocks.js';
import { RoomLights } from './RoomLights.js';
import { Rugs } from './Rugs.js';
import { spriteTexture } from './spriteTexture.js';
import {
  concreteTexture,
  fabricTexture,
  FLOOR_TEXTURE_METRES,
  grassTexture,
  interiorWallTexture,
  plankTexture,
  sidingTexture,
  tileTexture,
} from './voxelTextures.js';
import { buildWallGeometry } from './wallGeometry.js';
import { mapByWorldPosition } from './worldUv.js';

/**
 * Torovia: the office's floors and walls as voxel blocks, built from the same
 * layout the 2D office draws, in a Minecraft-style look: floors wear crisp
 * 16-pixel block textures (planks, carpet, big tiles) tinted by the floor's 2D
 * colour; walls are cedar siding outside and cedar slats inside, cut
 * low on the camera side so you can see in, with windows in the side walls for
 * the low sun. The building stands on a lawn.
 *
 * Repeated blocks are drawn as one InstancedMesh per look (one per floor
 * pattern + colour, one for all walls), so a big office stays smooth.
 */
export function VoxelRoom({
  layout,
  sunDirection,
  officeState,
}: {
  layout: OfficeLayout;
  sunDirection: Vec3;
  /** The live office, so monitors light up while agents work at them. */
  officeState?: OfficeState;
}) {
  const room = useMemo(() => buildRoomBlocks(layout), [layout]);
  const { meshes, untint } = useMemo(() => buildMeshes(room, layout.tiles), [room, layout.tiles]);

  // Textures, materials and geometry are made by hand here, so free them by hand.
  useEffect(
    () => () => {
      for (const undo of untint) undo();
      disposeMeshes(meshes);
    },
    [meshes, untint],
  );

  return (
    <>
      {meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
      <RoomLights room={room} sunDirection={sunDirection} />
      {!isBlocky() && <GlassPartitions room={room} />}
      <Rugs layout={layout} />
      <FurnitureVoxels layout={layout} officeState={officeState} />
      <Grounds layout={layout} />
      <FloorOcclusion layout={layout} room={room} />
    </>
  );
}

/** Which block texture a floor pattern gets. The rest keep their own pixel pattern. */
function floorLook(pattern: number): 'planks' | 'fabric' | 'checker' | 'sprite' {
  if (pattern === 7) return 'planks';
  if (pattern === 1) return 'fabric';
  if (pattern === 9) return 'checker';
  return 'sprite';
}

/** Undo functions for materials that follow the outdoor tint (run on dispose). */
type Untint = Array<() => void>;

function buildMeshes(
  room: RoomBlocks,
  tiles: readonly number[],
): { meshes: Mesh[]; untint: Untint } {
  const meshes: Mesh[] = [];
  const untint: Untint = [];
  const placer = new Object3D();
  const blocky = isBlocky();
  const textures = blocky
    ? {
        planks: blockyTex.plankTexture(),
        fabric: blockyTex.fabricTexture(),
        tile: blockyTex.tileTexture(),
        concrete: null,
      }
    : {
        planks: plankTexture(),
        fabric: fabricTexture(),
        tile: tileTexture(),
        concrete: concreteTexture(),
      };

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
    const look = floorLook(group[0].pattern);
    const tint = averageColor(sprite).multiplyScalar(VOXEL_FLOOR_TINT_BOOST);
    // Tara HQ2: real floor surfaces, mapped by world position so they run on
    // across the room. Still tinted by the floor's 2D colour.
    let top: MeshStandardMaterial;
    let checker: [Color, Color] | null = null;
    if (blocky) {
      // The original look: crisp 16-pixel block textures, one per block.
      if (look === 'planks') {
        top = new MeshStandardMaterial({ map: textures.planks, color: tint, roughness: 0.72 });
      } else if (look === 'fabric') {
        top = new MeshStandardMaterial({ map: textures.fabric, color: tint, roughness: 1 });
      } else if (look === 'checker') {
        checker = lightAndDark(sprite);
        top = new MeshStandardMaterial({ map: textures.tile, roughness: 0.45 });
      } else {
        top = new MeshStandardMaterial({ map: spriteTexture(sprite, VOXEL_FLOOR_FALLBACK_COLOR) });
      }
    } else if (look === 'planks') {
      top = new MeshPhysicalMaterial({
        map: textures.planks,
        color: tint,
        roughness: 0.42,
        clearcoat: 0.3,
        clearcoatRoughness: 0.28,
      });
    } else if (look === 'fabric') {
      top = new MeshStandardMaterial({ map: textures.fabric, color: tint, roughness: 1 });
    } else if (look === 'checker') {
      const [light, dark] = lightAndDark(sprite);
      top = new MeshPhysicalMaterial({
        map: textures.tile,
        color: light.lerp(dark, 0.25),
        roughness: 0.22,
        clearcoat: 0.5,
        clearcoatRoughness: 0.15,
      });
    } else {
      top = new MeshPhysicalMaterial({
        map: textures.concrete ?? undefined,
        color: tint,
        roughness: 0.4,
        clearcoat: 0.25,
      });
    }
    if (!blocky) mapByWorldPosition(top, FLOOR_TEXTURE_METRES);
    const side = new MeshStandardMaterial({
      color: tint.clone().multiplyScalar(VOXEL_FLOOR_SIDE_SHADE),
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
      if (checker) mesh.setColorAt(i, checker[(floor.col + floor.row) % 2]);
    });
    mesh.receiveShadow = true;
    meshes.push(mesh);
  }

  // Walls: cedar siding outside, cedar slats inside, trim on sills and low walls.
  // The outside (and the lawn) take the sky's tint, so they darken at night
  // while the lamp-lit inside stays warm.
  const outside = new MeshStandardMaterial({
    map: blocky ? blockyTex.sidingTexture() : sidingTexture(),
    roughness: blocky ? 0.9 : 0.88,
  });
  untint.push(tintOutdoors(outside));
  const walls = new Mesh(
    buildWallGeometry(room, tiles),
    blocky
      ? [
          outside,
          new MeshStandardMaterial({ map: blockyTex.interiorWallTexture(), roughness: 0.9 }),
          new MeshStandardMaterial({ color: BLOCKY_TRIM_COLOR, roughness: 0.8 }),
          new MeshStandardMaterial({ color: BLOCKY_TRIM_COLOR, roughness: 0.8 }),
        ]
      : [
          outside,
          new MeshStandardMaterial({ map: interiorWallTexture(), roughness: 0.82 }),
          new MeshPhysicalMaterial({ color: VOXEL_TRIM_COLOR, roughness: 0.4, metalness: 0.4 }),
          new MeshStandardMaterial({ color: HQ2_WALL_CAP_COLOR, roughness: 0.7 }),
        ],
  );
  walls.castShadow = true;
  walls.receiveShadow = true;
  meshes.push(walls);

  // The lawn the office stands on, just under the floor tops.
  const lawnWidth = room.cols + VOXEL_GRASS_MARGIN * 2;
  const lawnDepth = room.rows + VOXEL_GRASS_MARGIN * 2;
  const grass = blocky ? blockyTex.grassTexture() : grassTexture();
  if (blocky) grass.repeat.set(lawnWidth, lawnDepth);
  else grass.repeat.set(lawnWidth / 4, lawnDepth / 4);
  const lawnMaterial = new MeshStandardMaterial({ map: grass, roughness: 1, vertexColors: true });
  untint.push(tintOutdoors(lawnMaterial));
  const lawn = new Mesh(lawnGeometry(lawnWidth, lawnDepth), lawnMaterial);
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = -0.02;
  lawn.receiveShadow = true;
  meshes.push(lawn);
  return { meshes, untint };
}

/**
 * The lawn: a flat sheet with soft lighter and darker patches (colours on its
 * corners, blended across), so from far away it isn't one flat green.
 */
function lawnGeometry(width: number, depth: number): PlaneGeometry {
  const geometry = new PlaneGeometry(width, depth, Math.ceil(width / 2), Math.ceil(depth / 2));
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const wave =
      0.5 * Math.sin(x * 0.21 + y * 0.13) +
      0.3 * Math.sin(x * 0.57 - y * 0.41 + 1.3) +
      0.2 * Math.sin(x * 1.31 + y * 1.17);
    const v = 1 + VOXEL_LAWN_VARIATION * wave;
    colors[i * 3] = v * 0.97;
    colors[i * 3 + 1] = v;
    colors[i * 3 + 2] = v * 0.94;
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}

/** The lighter and darker halves of a tile's pixel colours (for checkerboards). */
function lightAndDark(sprite: SpriteData): [Color, Color] {
  const colors: Color[] = [];
  for (const row of sprite) {
    for (const value of row) if (value) colors.push(new Color(value.slice(0, 7)));
  }
  if (colors.length === 0) {
    const fallback = new Color(VOXEL_FLOOR_FALLBACK_COLOR);
    return [fallback, fallback.clone().multiplyScalar(0.7)];
  }
  const lum = (c: Color): number => c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
  colors.sort((a, b) => lum(b) - lum(a));
  const half = Math.max(1, Math.floor(colors.length / 2));
  const mean = (list: Color[]): Color =>
    list.reduce((sum, c) => sum.add(c), new Color(0, 0, 0)).multiplyScalar(1 / list.length);
  const light = mean(colors.slice(0, half)).multiplyScalar(VOXEL_FLOOR_TINT_BOOST);
  const dark = mean(colors.slice(half).length ? colors.slice(half) : colors).multiplyScalar(
    VOXEL_FLOOR_TINT_BOOST,
  );
  return [light, dark];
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

function disposeMeshes(meshes: Mesh[]): void {
  const geometries = new Set(meshes.map((m) => m.geometry));
  const materials = new Set<Material>();
  for (const mesh of meshes) {
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      materials.add(material);
    }
    if (mesh instanceof InstancedMesh) mesh.dispose();
  }
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) {
    if (material instanceof MeshStandardMaterial) material.map?.dispose();
    material.dispose();
  }
}
