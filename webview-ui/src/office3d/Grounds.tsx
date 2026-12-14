import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { type InstancedMesh, type Material, MeshBasicMaterial, MeshStandardMaterial } from 'three';

import {
  VOXEL_CAR_COLORS,
  VOXEL_CAR_GLASS_COLOR,
  VOXEL_FLOWER_COLORS,
  VOXEL_HEADLIGHT_COLOR,
  VOXEL_HEDGE_COLOR,
  VOXEL_KERB_COLOR,
  VOXEL_LEAF_COLORS,
  VOXEL_PATH_COLORS,
  VOXEL_ROAD_COLOR,
  VOXEL_ROAD_LINE_COLOR,
  VOXEL_SIDEWALK_COLOR,
  VOXEL_STREET_LAMP_COLOR,
  VOXEL_STREET_LIGHT_COLOR,
  VOXEL_STREET_POOL_RADIUS,
  VOXEL_TAILLIGHT_COLOR,
  VOXEL_TREE_COUNT,
  VOXEL_TREE_SPACING,
  VOXEL_TRUNK_COLOR,
  VOXEL_TYRE_COLOR,
  VOXEL_WOOD_DARK_COLOR,
} from '../constants.js';
import type { OfficeLayout } from '../office/types.js';
import { TileType } from '../office/types.js';
import type { ModelBox } from './furnitureModels.js';
import type { LightPool } from './furniturePlacement.js';
import { liveLight, tintOutdoors } from './liveLight.js';
import { blockPosition } from './roomBlocks.js';
import { boxMesh, poolMesh } from './voxelMeshes.js';

/** Widths (in blocks) of the bands in front of the building, from its wall outward. */
const PATH_WIDTH = 1.5;
const LAWN_STRIP = 2;
const SIDEWALK = 2;
const ROAD = 7;

interface GroundsScene {
  solid: ModelBox[];
  glow: ModelBox[];
  pools: LightPool[];
}

/**
 * Torovia: the grounds around the office, so it sits in a place. A stone path
 * all round the building, a front walk from the door out to a street with
 * parked cars, street lamps that light up at night, hedges along the walls,
 * flower beds by the door, benches, and trees scattered over the lawn.
 *
 * Everything outdoors takes the sky's tint (darker and bluer at night); the
 * street lamps and car lights glow once it gets dark. All of it is made of
 * plain boxes in two instanced meshes, so it costs almost nothing to draw.
 */
export function Grounds({ layout }: { layout: OfficeLayout }) {
  const objects = useMemo(() => buildObjects(buildGrounds(layout)), [layout]);
  useEffect(
    () => () => {
      for (const undo of objects.untint) undo();
      for (const mesh of objects.meshes) {
        mesh.geometry.dispose();
        const material = mesh.material as Material & { map?: { dispose(): void } | null };
        material.map?.dispose();
        material.dispose();
        mesh.dispose();
      }
    },
    [objects],
  );

  useFrame(() => {
    const night = liveLight.night;
    // Lamps are dark glass by day and shine at night.
    objects.glow?.color.setScalar(0.18 + 1.8 * night);
    if (objects.pools) {
      objects.pools.color.setScalar(night);
      objects.pools.visible = night > 0.02;
    }
  });

  return (
    <>
      {objects.meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  );
}

function buildObjects(scene: GroundsScene): {
  meshes: InstancedMesh[];
  glow: MeshBasicMaterial | null;
  pools: MeshBasicMaterial | null;
  untint: Array<() => void>;
} {
  const meshes: InstancedMesh[] = [];
  const untint: Array<() => void> = [];
  const solidMaterial = new MeshStandardMaterial({ roughness: 0.9 });
  untint.push(tintOutdoors(solidMaterial));
  const solid = boxMesh(scene.solid, solidMaterial);
  solid.castShadow = true;
  solid.receiveShadow = true;
  meshes.push(solid);
  let glow: MeshBasicMaterial | null = null;
  if (scene.glow.length > 0) {
    glow = new MeshBasicMaterial();
    meshes.push(boxMesh(scene.glow, glow));
  }
  let pools: MeshBasicMaterial | null = null;
  if (scene.pools.length > 0) {
    const mesh = poolMesh(scene.pools);
    pools = mesh.material as MeshBasicMaterial;
    meshes.push(mesh);
  }
  return { meshes, glow, pools, untint };
}

/** A small fixed random generator, so the grounds look the same every time. */
function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** The grounds as boxes, worked out from where the building stands and where its front door is. */
function buildGrounds(layout: OfficeLayout): GroundsScene {
  const { cols, rows, tiles } = layout;
  const solid: ModelBox[] = [];
  const glow: ModelBox[] = [];
  const pools: LightPool[] = [];

  // The building's outline, and front-door squares (floor on its bottom edge).
  let minCol = cols;
  let maxCol = -1;
  let minRow = rows;
  let maxRow = -1;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (tiles[row * cols + col] === TileType.VOID) continue;
      minCol = Math.min(minCol, col);
      maxCol = Math.max(maxCol, col);
      minRow = Math.min(minRow, row);
      maxRow = Math.max(maxRow, row);
    }
  }
  if (maxCol < 0) return { solid, glow, pools };
  const doorCols: number[] = [];
  for (let col = minCol; col <= maxCol; col++) {
    const tile = tiles[maxRow * cols + col];
    if (tile !== TileType.WALL && tile !== TileType.VOID) doorCols.push(col);
  }
  const a = blockPosition(minCol, minRow, cols, rows);
  const b = blockPosition(maxCol, maxRow, cols, rows);
  const x0 = a.x - 0.5;
  const x1 = b.x + 0.5;
  const z0 = a.z - 0.5;
  const z1 = b.z + 0.5;
  const rand = random(42);
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rand() * list.length) % list.length];

  // Flat pieces sit just under the floor tops (y = 0), above the lawn.
  const slab = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    color: string,
    top = -0.006,
  ): void => {
    solid.push({ x: cx, z: cz, y: top - 0.02, w, h: 0.02, d, color });
  };

  // Stone path all round the building, one block of stone at a time.
  for (let x = Math.floor(x0 - PATH_WIDTH); x < x1 + PATH_WIDTH; x++) {
    for (const z of [z0 - PATH_WIDTH / 2, z1 + PATH_WIDTH / 2]) {
      slab(x + 0.5, z, 1, PATH_WIDTH, pick(VOXEL_PATH_COLORS));
    }
  }
  for (let z = Math.floor(z0); z < z1; z++) {
    for (const x of [x0 - PATH_WIDTH / 2, x1 + PATH_WIDTH / 2]) {
      slab(x, z + 0.5, PATH_WIDTH, 1, pick(VOXEL_PATH_COLORS));
    }
  }

  // The street along the front: sidewalk, kerb, road with a dashed line, far sidewalk.
  const streetX0 = x0 - 40;
  const streetX1 = x1 + 40;
  const sidewalkZ = z1 + PATH_WIDTH + LAWN_STRIP;
  const roadZ = sidewalkZ + SIDEWALK;
  const farZ = roadZ + ROAD;
  const streetW = streetX1 - streetX0;
  const streetMid = (streetX0 + streetX1) / 2;
  slab(streetMid, sidewalkZ + SIDEWALK / 2, streetW, SIDEWALK, VOXEL_SIDEWALK_COLOR);
  slab(streetMid, roadZ + ROAD / 2, streetW, ROAD, VOXEL_ROAD_COLOR, -0.03);
  slab(streetMid, farZ + SIDEWALK / 2, streetW, SIDEWALK, VOXEL_SIDEWALK_COLOR);
  for (const z of [roadZ, farZ]) {
    solid.push({
      x: streetMid,
      z,
      y: -0.03,
      w: streetW,
      h: 0.06,
      d: 0.18,
      color: VOXEL_KERB_COLOR,
    });
  }
  for (let x = streetX0 + 1; x < streetX1; x += 3) {
    slab(x, roadZ + ROAD / 2, 1.4, 0.14, VOXEL_ROAD_LINE_COLOR, -0.026);
  }
  // Sidewalk paving lines.
  for (let x = Math.ceil(streetX0); x < streetX1; x += 2) {
    slab(x, sidewalkZ + SIDEWALK / 2, 0.05, SIDEWALK, VOXEL_KERB_COLOR, -0.005);
    slab(x, farZ + SIDEWALK / 2, 0.05, SIDEWALK, VOXEL_KERB_COLOR, -0.005);
  }

  // Front walk from the door to the sidewalk, flanked by flower beds and benches.
  if (doorCols.length > 0) {
    const left = blockPosition(Math.min(...doorCols), maxRow, cols, rows).x - 0.5;
    const right = blockPosition(Math.max(...doorCols), maxRow, cols, rows).x + 0.5;
    const walkX = (left + right) / 2;
    const width = right - left + 1;
    for (let z = z1; z < sidewalkZ; z += 1) {
      slab(walkX, z + 0.5, width, 1, pick(VOXEL_PATH_COLORS), -0.004);
    }
    for (const side of [-1, 1]) {
      const bedX = walkX + side * (width / 2 + 1.4);
      solid.push({
        x: bedX,
        z: z1 + 1.6,
        y: -0.02,
        w: 1.6,
        h: 0.2,
        d: 2.4,
        color: VOXEL_WOOD_DARK_COLOR,
      });
      for (let i = 0; i < 10; i++) {
        solid.push({
          x: bedX + (rand() - 0.5) * 1.3,
          z: z1 + 1.6 + (rand() - 0.5) * 2.1,
          y: 0.18,
          w: 0.16,
          h: 0.18 + rand() * 0.12,
          d: 0.16,
          color: rand() < 0.4 ? VOXEL_HEDGE_COLOR : pick(VOXEL_FLOWER_COLORS),
        });
      }
      bench(solid, walkX + side * (width / 2 + 3.6), sidewalkZ - 0.7);
    }
  }

  // Hedges along the side walls and the back, with gaps every so often.
  for (let z = Math.floor(z0) + 2; z < z1 - 2; z += 4) {
    for (const x of [x0 - 0.25, x1 + 0.25]) {
      solid.push({ x, z: z + 1.5, y: -0.02, w: 0.5, h: 0.5, d: 3, color: VOXEL_HEDGE_COLOR });
    }
  }
  for (let x = Math.floor(x0) + 2; x < x1 - 2; x += 5) {
    solid.push({
      x: x + 2,
      z: z0 - 0.25,
      y: -0.02,
      w: 4,
      h: 0.55,
      d: 0.5,
      color: VOXEL_HEDGE_COLOR,
    });
  }

  // Street lamps along the near sidewalk.
  for (let x = streetX0 + 4; x < streetX1; x += 9) {
    const z = roadZ - 0.35;
    solid.push({ x, z, y: 0, w: 0.16, h: 3.2, d: 0.16, color: VOXEL_STREET_LAMP_COLOR });
    solid.push({ x, z: z + 0.35, y: 3.1, w: 0.12, h: 0.1, d: 0.8, color: VOXEL_STREET_LAMP_COLOR });
    solid.push({
      x,
      z: z + 0.7,
      y: 2.95,
      w: 0.45,
      h: 0.18,
      d: 0.45,
      color: VOXEL_STREET_LAMP_COLOR,
    });
    glow.push({
      x,
      z: z + 0.7,
      y: 2.9,
      w: 0.34,
      h: 0.06,
      d: 0.34,
      color: VOXEL_STREET_LIGHT_COLOR,
    });
    pools.push({
      x,
      y: -0.03,
      z: z + 0.7,
      radius: VOXEL_STREET_POOL_RADIUS,
      strength: 0.55,
      color: VOXEL_STREET_LIGHT_COLOR,
    });
  }

  // Parked cars along the near kerb.
  const parked = [streetX0 + 22, mid(x0, x1) - 12, mid(x0, x1) + 8, x1 + 14, streetX0 + 8];
  parked.forEach((x, i) =>
    car(solid, glow, x, roadZ + 1.3, VOXEL_CAR_COLORS[i % VOXEL_CAR_COLORS.length]),
  );
  // One driving the other way, further along.
  car(solid, glow, mid(x0, x1) - 2, farZ - 1.6, VOXEL_CAR_COLORS[3]);

  // Trees: scattered over the lawn, never on the path, the street or each other.
  const trees: Array<[number, number]> = [];
  const keepOut = (x: number, z: number): boolean =>
    (x > x0 - 4 && x < x1 + 4 && z > z0 - 4 && z < z1 + 3) || (z > z1 && z < farZ + SIDEWALK + 2);
  for (let tries = 0; trees.length < VOXEL_TREE_COUNT && tries < VOXEL_TREE_COUNT * 40; tries++) {
    const x = x0 - 26 + rand() * (x1 - x0 + 52);
    const z = z0 - 24 + rand() * (farZ - z0 + 40);
    if (keepOut(x, z)) continue;
    if (trees.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < VOXEL_TREE_SPACING)) continue;
    trees.push([x, z]);
  }
  // A row of street trees between the sidewalk and the lawn.
  for (let x = streetX0 + 8.5; x < streetX1; x += 9) {
    if (Math.abs(x - mid(x0, x1)) < 3) continue;
    trees.push([x, sidewalkZ - 0.9]);
  }
  for (const [x, z] of trees) tree(solid, x, z, rand, pick);

  return { solid, glow, pools };
}

const mid = (a: number, b: number): number => (a + b) / 2;

/** A voxel tree: a trunk and a few stacked blocks of leaves, slightly off-centre. */
function tree(
  solid: ModelBox[],
  x: number,
  z: number,
  rand: () => number,
  pick: <T>(list: readonly T[]) => T,
): void {
  const size = 0.8 + rand() * 0.5;
  const trunk = 1.4 * size;
  // Mostly green; now and then an autumn tree for a little warmth.
  const leaves =
    rand() < 0.14 ? pick(VOXEL_LEAF_COLORS.slice(4)) : pick(VOXEL_LEAF_COLORS.slice(0, 4));
  solid.push({ x, z, y: -0.02, w: 0.36, h: trunk + 0.5, d: 0.36, color: VOXEL_TRUNK_COLOR });
  const layers: Array<[number, number]> = [
    [2.4, 0.9],
    [2.0, 0.8],
    [1.3, 0.6],
  ];
  let y = trunk;
  layers.forEach(([w, h], i) => {
    const ox = (rand() - 0.5) * 0.3;
    const oz = (rand() - 0.5) * 0.3;
    solid.push({
      x: x + ox,
      z: z + oz,
      y,
      w: w * size,
      h: h * size,
      d: w * size * (0.9 + rand() * 0.2),
      color: i === 1 ? shadeHex(leaves, 1.08) : leaves,
    });
    y += h * size * 0.85;
  });
}

function bench(solid: ModelBox[], x: number, z: number): void {
  solid.push({ x, z, y: 0.32, w: 1.6, h: 0.08, d: 0.5, color: VOXEL_WOOD_DARK_COLOR });
  solid.push({ x, z: z - 0.24, y: 0.4, w: 1.6, h: 0.4, d: 0.06, color: VOXEL_WOOD_DARK_COLOR });
  for (const dx of [-0.65, 0.65]) {
    solid.push({ x: x + dx, z, y: 0, w: 0.08, h: 0.32, d: 0.45, color: VOXEL_STREET_LAMP_COLOR });
  }
}

/** A parked voxel car facing +x: body, cabin and windows, wheels, lights. */
function car(solid: ModelBox[], glow: ModelBox[], x: number, z: number, paint: string): void {
  solid.push({ x, z, y: 0.22, w: 3.8, h: 0.6, d: 1.7, color: paint });
  solid.push({ x: x - 0.25, z, y: 0.82, w: 2.1, h: 0.55, d: 1.5, color: paint });
  solid.push({ x: x - 0.25, z, y: 0.86, w: 2.14, h: 0.42, d: 1.36, color: VOXEL_CAR_GLASS_COLOR });
  solid.push({ x: x - 0.25, z, y: 0.86, w: 1.86, h: 0.42, d: 1.54, color: VOXEL_CAR_GLASS_COLOR });
  for (const wx of [-1.2, 1.2]) {
    for (const wz of [-0.8, 0.8]) {
      solid.push({ x: x + wx, z: z + wz, y: 0, w: 0.7, h: 0.6, d: 0.24, color: VOXEL_TYRE_COLOR });
    }
  }
  for (const lz of [-0.6, 0.6]) {
    glow.push({
      x: x + 1.91,
      z: z + lz,
      y: 0.55,
      w: 0.04,
      h: 0.14,
      d: 0.3,
      color: VOXEL_HEADLIGHT_COLOR,
    });
    glow.push({
      x: x - 1.91,
      z: z + lz,
      y: 0.6,
      w: 0.04,
      h: 0.12,
      d: 0.28,
      color: VOXEL_TAILLIGHT_COLOR,
    });
  }
}

function shadeHex(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) =>
    Math.max(0, Math.min(255, Math.round(v * factor))),
  );
  return `#${((1 << 24) | (c[0] << 16) | (c[1] << 8) | c[2]).toString(16).slice(1)}`;
}
