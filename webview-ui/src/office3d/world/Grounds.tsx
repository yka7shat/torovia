import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { type InstancedMesh, type Material, MeshBasicMaterial, MeshStandardMaterial } from 'three';

import {
  VOXEL_FLOWER_COLORS,
  VOXEL_GRASS_MARGIN,
  VOXEL_HEDGE_COLOR,
  VOXEL_LEAF_COLORS,
  VOXEL_PATH_COLORS,
  VOXEL_STREET_LAMP_COLOR,
  VOXEL_TERRAIN_COLORS,
  VOXEL_TREE_COUNT,
  VOXEL_TREE_SPACING,
  VOXEL_TRUNK_COLOR,
  VOXEL_WOOD_DARK_COLOR,
} from '../../constants.js';
import type { OfficeLayout } from '../../office/types.js';
import { TileType } from '../../office/types.js';
import { type Terrain, useWorldSettings } from '../editor/worldSettings.js';
import type { ModelBox } from '../furniture/furnitureModels.js';
import type { LightPool } from '../furniture/furniturePlacement.js';
import { liveLight, tintOutdoors } from '../lighting/liveLight.js';
import { finishedMeshes } from './realMaterials.js';
import { blockPosition } from './roomBlocks.js';
import { boxMesh, poolMesh } from './voxelMeshes.js';

/** Widths (in blocks): the stone path round the building, and the front walk's length. */
const PATH_WIDTH = 1.5;
const FRONT_WALK = 4;

interface GroundsScene {
  solid: ModelBox[];
  glow: ModelBox[];
  pools: LightPool[];
}

/**
 * Torovia: the grounds around the office. Round 11: a small green plot only:
 * a stone path round the building, a short front walk with flower beds and
 * benches, hedges along the walls, and trees and bushes on the lawn. No
 * street, no cars: the office is the centre of attention.
 *
 * Everything outdoors takes the sky's tint (darker and bluer at night). All of
 * it is made of plain boxes in a few instanced meshes, so it costs almost
 * nothing to draw.
 */
export function Grounds({ layout }: { layout: OfficeLayout }) {
  const { cols, rows, tiles } = layout;
  const { terrain } = useWorldSettings();
  const grounds = useMemo(
    () => buildGrounds({ cols, rows, tiles }, terrain),
    [cols, rows, tiles, terrain],
  );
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
  for (const mesh of finishedMeshes(scene.solid)) {
    untint.push(tintOutdoors(mesh.material as MeshStandardMaterial));
    meshes.push(mesh);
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
function buildGrounds(
  layout: Pick<OfficeLayout, 'cols' | 'rows' | 'tiles'>,
  terrain: Terrain,
): GroundsScene {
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

  // Front walk from the door a few steps out, flanked by flower beds and benches.
  const walkEnd = z1 + FRONT_WALK;
  if (doorCols.length > 0) {
    const left = blockPosition(Math.min(...doorCols), maxRow, cols, rows).x - 0.5;
    const right = blockPosition(Math.max(...doorCols), maxRow, cols, rows).x + 0.5;
    const walkX = (left + right) / 2;
    const width = right - left + 1;
    for (let z = z1; z < walkEnd; z += 1) {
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
      bench(solid, walkX + side * (width / 2 + 3.6), walkEnd - 0.7);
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

  // Round 11: trees and bushes on a small lawn around the building only:
  // never on the path, the front walk or each other, and inside the plot.
  const trees: Array<[number, number]> = [];
  const reach = VOXEL_GRASS_MARGIN - 1.5;
  const keepOut = (x: number, z: number): boolean =>
    x > x0 - PATH_WIDTH - 1.2 &&
    x < x1 + PATH_WIDTH + 1.2 &&
    z > z0 - PATH_WIDTH - 1.2 &&
    z < walkEnd + 1.2;
  for (let tries = 0; trees.length < VOXEL_TREE_COUNT && tries < VOXEL_TREE_COUNT * 60; tries++) {
    const x = x0 - reach + rand() * (x1 - x0 + reach * 2);
    const z = z0 - reach + rand() * (z1 - z0 + reach * 2);
    if (keepOut(x, z)) continue;
    if (trees.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < VOXEL_TREE_SPACING)) continue;
    trees.push([x, z]);
  }
  // Round 11: sand and stone grow only a few bushes; snow frosts the leaves.
  const bare = terrain === 'sand' || terrain === 'stone';
  for (const [x, z] of trees) {
    if (bare) {
      if (rand() < 0.3) bush(solid, x, z, rand, pick);
    } else if (rand() < 0.35) bush(solid, x, z, rand, pick);
    else tree(solid, x, z, rand, pick);
  }
  if (terrain === 'snow') {
    for (const box of solid) {
      if (box.finish === 'leaf') box.color = mixHex(box.color, VOXEL_TERRAIN_COLORS.snow, 0.6);
    }
  }

  return { solid, glow, pools };
}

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
  // Round 7: a wider spread of sizes, so the trees stop reading as clones.
  const size = 0.6 + rand() * 0.95;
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

/** A low round bush: three or four leaf balls in one green. */
function bush(
  solid: ModelBox[],
  x: number,
  z: number,
  rand: () => number,
  pick: <T>(list: readonly T[]) => T,
): void {
  const leaves = pick(VOXEL_LEAF_COLORS.slice(0, 4));
  const n = 3 + Math.floor(rand() * 2);
  for (let i = 0; i < n; i++) {
    const r = 0.35 + rand() * 0.3;
    solid.push({
      x: x + (rand() - 0.5) * 0.9,
      z: z + (rand() - 0.5) * 0.9,
      y: -0.05,
      w: r * 2,
      h: r * 1.6,
      d: r * 2,
      color: shadeHex(leaves, 0.85 + rand() * 0.3),
      finish: 'leaf',
      shape: 'ball',
    });
  }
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

/** A blend of two hex colours (t = 0: a, 1: b). */
function mixHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1, 7), 16);
  const pb = parseInt(b.slice(1, 7), 16);
  const c = [16, 8, 0].map((shift) =>
    Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t),
  );
  return `#${((1 << 24) | (c[0] << 16) | (c[1] << 8) | c[2]).toString(16).slice(1)}`;
}

function shadeHex(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) =>
    Math.max(0, Math.min(255, Math.round(v * factor))),
  );
  return `#${((1 << 24) | (c[0] << 16) | (c[1] << 8) | c[2]).toString(16).slice(1)}`;
}
