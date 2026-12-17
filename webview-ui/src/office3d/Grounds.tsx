import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { type InstancedMesh, type Material, MeshBasicMaterial, MeshStandardMaterial } from 'three';

import {
  VOXEL_CAR_COLORS,
  VOXEL_CAR_TRIM_COLOR,
  VOXEL_FLOWER_COLORS,
  VOXEL_HEDGE_COLOR,
  VOXEL_KERB_COLOR,
  VOXEL_LEAF_COLORS,
  VOXEL_MANHOLE_COLOR,
  VOXEL_PATH_COLORS,
  VOXEL_ROAD_CENTER_COLOR,
  VOXEL_ROAD_COLOR,
  VOXEL_ROAD_EDGE_COLOR,
  VOXEL_ROAD_PATCH_COLOR,
  VOXEL_SIDEWALK_COLOR,
  VOXEL_STREET_LAMP_COLOR,
  VOXEL_STREET_LIGHT_COLOR,
  VOXEL_STREET_POOL_RADIUS,
  VOXEL_TREE_COUNT,
  VOXEL_TREE_SPACING,
  VOXEL_TRUNK_COLOR,
  VOXEL_WOOD_DARK_COLOR,
} from '../constants.js';
import type { OfficeLayout } from '../office/types.js';
import { TileType } from '../office/types.js';
import { carParts, placeCar } from './cars.js';
import type { ModelBox } from './furnitureModels.js';
import type { LightPool } from './furniturePlacement.js';
import { liveLight, tintOutdoors } from './liveLight.js';
import { isBlocky } from './officeStyleSetting.js';
import { finishedMeshes } from './realMaterials.js';
import { blockPosition } from './roomBlocks.js';
import { type Street, Traffic } from './Traffic.js';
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
  /** Where cars drive: the street's ends and its two lanes (null: no building yet). */
  street: Street | null;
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
  const grounds = useMemo(() => buildGrounds(layout), [layout]);
  const objects = useMemo(() => buildObjects(grounds), [grounds]);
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
      <Traffic street={grounds.street} />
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
  // Tara HQ2: real shapes and materials outdoors too; each follows the sky's tint.
  // The blocky style draws every part as a plain block, as the original did.
  if (isBlocky()) {
    const solidMaterial = new MeshStandardMaterial({ roughness: 0.9 });
    untint.push(tintOutdoors(solidMaterial));
    const solid = boxMesh(scene.solid, solidMaterial);
    solid.castShadow = true;
    solid.receiveShadow = true;
    meshes.push(solid);
  } else {
    for (const mesh of finishedMeshes(scene.solid)) {
      untint.push(tintOutdoors(mesh.material as MeshStandardMaterial));
      meshes.push(mesh);
    }
  }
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
  if (maxCol < 0) return { solid, glow, pools, street: null };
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
    solid.push({
      x: cx,
      z: cz,
      y: top - 0.02,
      w,
      h: 0.02,
      d,
      color,
      finish: 'concrete',
      shape: 'box',
    });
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
  slab(streetMid, roadZ + ROAD / 2, streetW, ROAD, VOXEL_ROAD_COLOR, -0.014);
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
      finish: 'concrete',
    });
  }
  // Lanes: a parking strip by the near kerb, then one lane each way.
  const parkZ = roadZ + 1.3;
  const eastZ = roadZ + 3.6;
  const westZ = roadZ + 5.85;
  const centerZ = roadZ + 4.75;
  // Asphalt repairs and manholes, so the road isn't one flat colour.
  for (let i = 0; i < 26; i++) {
    const x = streetX0 + rand() * streetW;
    slab(
      x,
      roadZ + 0.6 + rand() * (ROAD - 1.2),
      0.8 + rand() * 2.4,
      0.5 + rand() * 1.2,
      VOXEL_ROAD_PATCH_COLOR,
      -0.012,
    );
  }
  for (let x = streetX0 + 7; x < streetX1; x += 17) {
    slab(x, eastZ + 0.4, 0.62, 0.62, VOXEL_MANHOLE_COLOR, -0.0115);
  }
  // Dashed yellow centre line, solid white edge line by the parking strip.
  for (let x = streetX0 + 1; x < streetX1; x += 3) {
    slab(x, centerZ, 1.5, 0.12, VOXEL_ROAD_CENTER_COLOR, -0.01);
  }
  slab(streetMid, roadZ + 2.55, streetW, 0.08, VOXEL_ROAD_EDGE_COLOR, -0.01);
  slab(streetMid, farZ - 0.3, streetW, 0.08, VOXEL_ROAD_EDGE_COLOR, -0.01);
  // Parking bays.
  for (let x = Math.ceil(streetX0); x < streetX1; x += 5) {
    slab(x, roadZ + 1.3, 0.08, 2.4, VOXEL_ROAD_EDGE_COLOR, -0.01);
  }
  const street: Street = {
    x0: streetX0,
    x1: streetX1,
    lanes: [
      { z: eastZ, turned: false },
      { z: westZ, turned: true },
    ],
  };
  // Sidewalk paving lines.
  for (let x = Math.ceil(streetX0); x < streetX1; x += 2) {
    slab(x, sidewalkZ + SIDEWALK / 2, 0.05, SIDEWALK, VOXEL_KERB_COLOR, -0.005);
    slab(x, farZ + SIDEWALK / 2, 0.05, SIDEWALK, VOXEL_KERB_COLOR, -0.005);
  }

  // Front walk from the door to the sidewalk, flanked by flower beds and benches.
  let crossingX = Number.NaN;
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
        finish: 'wood',
      });
      for (let i = 0; i < 10; i++) {
        solid.push({
          x: bedX + (rand() - 0.5) * 1.3,
          z: z1 + 1.6 + (rand() - 0.5) * 2.1,
          y: 0.18,
          w: 0.2,
          h: 0.18 + rand() * 0.12,
          d: 0.2,
          color: rand() < 0.4 ? VOXEL_HEDGE_COLOR : pick(VOXEL_FLOWER_COLORS),
          finish: 'leaf',
          shape: 'ball',
        });
      }
      (isBlocky() ? blockyBench : bench)(solid, walkX + side * (width / 2 + 3.6), sidewalkZ - 0.7);
    }
    // A zebra crossing from the front walk over the road.
    crossingX = walkX;
    for (let z = roadZ + 0.45; z < farZ - 0.3; z += 0.9) {
      slab(walkX, z, 3.2, 0.45, VOXEL_ROAD_EDGE_COLOR, -0.009);
    }
  }

  // Hedges along the side walls and the back, with gaps every so often.
  for (let z = Math.floor(z0) + 2; z < z1 - 2; z += 4) {
    for (const x of [x0 - 0.25, x1 + 0.25]) {
      solid.push({
        x,
        z: z + 1.5,
        y: -0.02,
        w: 0.6,
        h: 0.6,
        d: 3,
        color: VOXEL_HEDGE_COLOR,
        finish: 'leaf',
      });
    }
  }
  for (let x = Math.floor(x0) + 2; x < x1 - 2; x += 5) {
    solid.push({
      x: x + 2,
      z: z0 - 0.25,
      y: -0.02,
      w: 4,
      h: 0.6,
      d: 0.6,
      color: VOXEL_HEDGE_COLOR,
      finish: 'leaf',
    });
  }

  // Street lamps along the near sidewalk.
  for (let x = streetX0 + 4; x < streetX1; x += 9) {
    const z = roadZ - 0.35;
    solid.push({
      x,
      z,
      y: 0,
      w: 0.12,
      h: 3.2,
      d: 0.12,
      color: VOXEL_STREET_LAMP_COLOR,
      finish: 'metal',
      shape: 'cyl',
    });
    solid.push({
      x,
      z: z + 0.35,
      y: 3.1,
      w: 0.08,
      h: 0.07,
      d: 0.8,
      color: VOXEL_STREET_LAMP_COLOR,
      finish: 'metal',
    });
    solid.push({
      x,
      z: z + 0.7,
      y: 2.95,
      w: 0.45,
      h: 0.18,
      d: 0.45,
      color: VOXEL_STREET_LAMP_COLOR,
      finish: 'metal',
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
  // Parked cars in the bays along the near kerb (never on the crossing).
  const parked = [
    streetX0 + 7.5,
    streetX0 + 22.5,
    mid(x0, x1) - 12.5,
    mid(x0, x1) + 2.5,
    x1 + 12.5,
  ];
  parked
    .filter((x) => !(Math.abs(x - crossingX) < 4))
    .forEach((x, i) => {
      const parts = carParts(VOXEL_CAR_COLORS[i % VOXEL_CAR_COLORS.length], VOXEL_CAR_TRIM_COLOR);
      solid.push(...placeCar(parts.solid, x, parkZ, i % 2 === 1));
      glow.push(...placeCar(parts.glow, x, parkZ, i % 2 === 1));
    });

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
  for (const [x, z] of trees) (isBlocky() ? blockyTree : tree)(solid, x, z, rand, pick);

  return { solid, glow, pools, street };
}

const mid = (a: number, b: number): number => (a + b) / 2;

/**
 * Tara HQ2: a real-looking tree: a tapering round trunk with a couple of
 * branches, and a full crown of overlapping leaf spheres in a few greens.
 */
function tree(
  solid: ModelBox[],
  x: number,
  z: number,
  rand: () => number,
  pick: <T>(list: readonly T[]) => T,
): void {
  const size = 0.8 + rand() * 0.5;
  const trunk = 1.5 * size;
  // Mostly green; now and then an autumn tree for a little warmth.
  const leaves =
    rand() < 0.14 ? pick(VOXEL_LEAF_COLORS.slice(4)) : pick(VOXEL_LEAF_COLORS.slice(0, 4));
  const bark = { color: VOXEL_TRUNK_COLOR, finish: 'wood' as const, shape: 'cyl' as const };
  solid.push({ x, z, y: -0.02, w: 0.3 * size, h: trunk + 0.6, d: 0.3 * size, ...bark });
  solid.push({ x, z, y: -0.02, w: 0.42 * size, h: 0.25, d: 0.42 * size, ...bark });
  // Crown: a big central mass and a ring of smaller clumps around and above it.
  const crownY = trunk + 0.1;
  const r = 1.15 * size;
  solid.push({
    x,
    z,
    y: crownY - r * 0.2,
    w: r * 2,
    h: r * 1.7,
    d: r * 2,
    color: shadeHex(leaves, 0.92),
    finish: 'leaf',
    shape: 'ball',
  });
  const clumps = 7;
  for (let i = 0; i < clumps; i++) {
    const a = (i / clumps) * Math.PI * 2 + rand() * 0.6;
    const k = 0.55 + rand() * 0.35;
    const cr = r * (0.55 + rand() * 0.3);
    solid.push({
      x: x + Math.cos(a) * r * k,
      z: z + Math.sin(a) * r * k,
      y: crownY + rand() * r * 0.6,
      w: cr * 2,
      h: cr * 1.8,
      d: cr * 2,
      color: shadeHex(leaves, 0.9 + rand() * 0.25),
      finish: 'leaf',
      shape: 'ball',
    });
  }
  solid.push({
    x: x + (rand() - 0.5) * 0.3,
    z: z + (rand() - 0.5) * 0.3,
    y: crownY + r * 0.7,
    w: r * 1.3,
    h: r * 1.1,
    d: r * 1.3,
    color: shadeHex(leaves, 1.12),
    finish: 'leaf',
    shape: 'ball',
  });
}

function bench(solid: ModelBox[], x: number, z: number): void {
  // Slatted timber bench on cast-iron ends.
  for (const dz of [-0.16, -0.05, 0.06, 0.17]) {
    solid.push({
      x,
      z: z + dz,
      y: 0.36,
      w: 1.6,
      h: 0.04,
      d: 0.09,
      color: VOXEL_WOOD_DARK_COLOR,
      finish: 'wood',
    });
  }
  for (const dy of [0.48, 0.6, 0.72]) {
    solid.push({
      x,
      z: z - 0.24,
      y: dy,
      w: 1.6,
      h: 0.08,
      d: 0.035,
      color: VOXEL_WOOD_DARK_COLOR,
      finish: 'wood',
    });
  }
  for (const dx of [-0.65, 0.65]) {
    solid.push({
      x: x + dx,
      z,
      y: 0,
      w: 0.05,
      h: 0.36,
      d: 0.45,
      color: VOXEL_STREET_LAMP_COLOR,
      finish: 'metal',
    });
    solid.push({
      x: x + dx,
      z: z - 0.24,
      y: 0.36,
      w: 0.05,
      h: 0.44,
      d: 0.04,
      color: VOXEL_STREET_LAMP_COLOR,
      finish: 'metal',
    });
  }
}

/** Blocky style: a voxel tree: a trunk and a few stacked blocks of leaves, slightly off-centre. */
function blockyTree(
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

function blockyBench(solid: ModelBox[], x: number, z: number): void {
  solid.push({ x, z, y: 0.32, w: 1.6, h: 0.08, d: 0.5, color: VOXEL_WOOD_DARK_COLOR });
  solid.push({ x, z: z - 0.24, y: 0.4, w: 1.6, h: 0.4, d: 0.06, color: VOXEL_WOOD_DARK_COLOR });
  for (const dx of [-0.65, 0.65]) {
    solid.push({ x: x + dx, z, y: 0, w: 0.08, h: 0.32, d: 0.45, color: VOXEL_STREET_LAMP_COLOR });
  }
}

function shadeHex(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) =>
    Math.max(0, Math.min(255, Math.round(v * factor))),
  );
  return `#${((1 << 24) | (c[0] << 16) | (c[1] << 8) | c[2]).toString(16).slice(1)}`;
}
