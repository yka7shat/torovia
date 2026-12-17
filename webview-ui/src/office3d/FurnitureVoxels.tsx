import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  DoubleSide,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
} from 'three';

import { VOXEL_GLOW_BOOST, VOXEL_POOL_DAY, VOXEL_POOL_NIGHT_BOOST } from '../constants.js';
import type { OfficeState } from '../office/engine/officeState.js';
import type { OfficeLayout } from '../office/types.js';
import { buildFurnitureScene, type ComputerScreen } from './furniturePlacement.js';
import { liveLight } from './liveLight.js';
import { isBlocky } from './officeStyleSetting.js';
import { finishedMeshes } from './realMaterials.js';
import { spriteTexture } from './spriteTexture.js';
import { boxMesh, POOL_MESH_NAME, poolMesh } from './voxelMeshes.js';

/**
 * Torovia: the office furniture as voxel models. All blocks share one mesh
 * (one draw for the whole room), glowing parts like screens share another,
 * and wall pictures are flat crisp images of their sprites. Lamp and screen
 * light pools are faint by day and glow warmly at night.
 */
export function FurnitureVoxels({
  layout,
  officeState,
}: {
  layout: OfficeLayout;
  /** The live office: which monitors an agent is working at right now. */
  officeState?: OfficeState;
}) {
  const objects = useMemo(() => buildObjects(layout), [layout]);
  useEffect(() => () => disposeObjects(objects.meshes), [objects]);
  const pools = useMemo(
    () =>
      objects.meshes.find((object) => object.name === POOL_MESH_NAME)?.material as
        MeshBasicMaterial | undefined,
    [objects],
  );
  // Monitors switch to their "in use" screen while an agent types at them.
  const shownFor = useRef<ReadonlySet<string> | null>(null);
  useFrame(() => {
    pools?.color.setScalar(VOXEL_POOL_DAY + VOXEL_POOL_NIGHT_BOOST * liveLight.night);
    const lit = officeState?.litComputers;
    if (objects.screens && lit && lit !== shownFor.current) {
      shownFor.current = lit;
      showScreens(objects.screens, lit);
    }
  });
  return (
    <>
      {objects.meshes.map((object) => (
        <primitive key={object.uuid} object={object} />
      ))}
    </>
  );
}

/** The in-use screens: one mesh for all of them, and which instances belong to which monitor. */
interface ScreenSet {
  mesh: InstancedMesh;
  ranges: Array<{ uid: string; start: number; count: number }>;
  /** Each instance's matrix, so a screen can be shown again after hiding it. */
  matrices: Matrix4[];
}

function buildObjects(layout: OfficeLayout): {
  meshes: Array<InstancedMesh | Mesh>;
  screens: ScreenSet | null;
} {
  const scene = buildFurnitureScene(layout);
  const objects: Array<InstancedMesh | Mesh> = [];
  const screens = screenSet(scene.screens);
  if (screens) objects.push(screens.mesh);

  const solid = scene.boxes.filter((box) => !box.glow);
  const glowing = scene.boxes.filter((box) => box.glow);
  // Tara HQ2: real materials and shapes, one instanced mesh per (shape, finish).
  // The blocky style draws every part as a plain block, as the original did.
  if (solid.length > 0 && isBlocky()) {
    const mesh = boxMesh(solid, new MeshStandardMaterial());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    objects.push(mesh);
  } else if (solid.length > 0) {
    objects.push(...finishedMeshes(solid));
  }
  // Glowing parts are brighter than white, so the bloom shader picks out only them.
  if (glowing.length > 0) {
    objects.push(boxMesh(glowing, new MeshBasicMaterial(), VOXEL_GLOW_BOOST));
  }

  if (scene.pools.length > 0) objects.push(poolMesh(scene.pools));

  for (const picture of scene.pictures) {
    const material = new MeshStandardMaterial({
      map: spriteTexture(picture.sprite),
      transparent: true,
      alphaTest: 0.5,
      side: DoubleSide,
    });
    const mesh = new Mesh(new PlaneGeometry(picture.width, picture.height), material);
    mesh.position.set(picture.x, picture.y, picture.z);
    mesh.rotation.y = picture.rotationY;
    if (picture.mirrored) mesh.scale.x = -1;
    mesh.receiveShadow = true;
    objects.push(mesh);
  }
  return { meshes: objects, screens };
}

function screenSet(screens: ComputerScreen[]): ScreenSet | null {
  const boxes = screens.flatMap((screen) => screen.boxes);
  if (boxes.length === 0) return null;
  const mesh = boxMesh(boxes, new MeshBasicMaterial(), VOXEL_GLOW_BOOST);
  const matrices: Matrix4[] = [];
  for (let i = 0; i < boxes.length; i++) {
    const matrix = new Matrix4();
    mesh.getMatrixAt(i, matrix);
    matrices.push(matrix);
  }
  const ranges: ScreenSet['ranges'] = [];
  let start = 0;
  for (const screen of screens) {
    ranges.push({ uid: screen.uid, start, count: screen.boxes.length });
    start += screen.boxes.length;
  }
  const set = { mesh, ranges, matrices };
  showScreens(set, new Set());
  return set;
}

const HIDDEN = new Matrix4().makeScale(0, 0, 0);

/** Show the in-use screen of each lit monitor, and hide the rest. */
function showScreens(set: ScreenSet, lit: ReadonlySet<string>): void {
  for (const { uid, start, count } of set.ranges) {
    const on = lit.has(uid);
    for (let i = start; i < start + count; i++) {
      set.mesh.setMatrixAt(i, on ? set.matrices[i] : HIDDEN);
    }
  }
  set.mesh.instanceMatrix.needsUpdate = true;
}

function disposeObjects(objects: Array<InstancedMesh | Mesh>): void {
  for (const object of objects) {
    object.geometry.dispose();
    const material = object.material as MeshStandardMaterial | MeshBasicMaterial;
    material.map?.dispose();
    material.dispose();
    if (object instanceof InstancedMesh) object.dispose();
  }
}
