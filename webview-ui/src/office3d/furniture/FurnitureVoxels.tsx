import { type ThreeEvent, useFrame } from '@react-three/fiber';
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

import {
  VOXEL_BULB_DAY,
  VOXEL_GLOW_BOOST,
  VOXEL_LAMP_BULB_COLOR,
  VOXEL_POOL_DAY,
  VOXEL_POOL_NIGHT_BOOST,
  VOXEL_STATUS_WORKING_COLOR,
} from '../../constants.js';
import type { OfficeState } from '../../office/engine/officeState.js';
import type { OfficeLayout } from '../../office/types.js';
import { liveLight } from '../lighting/liveLight.js';
import { getStyleTheme } from '../styles/styleTheme.js';
import { finishedMeshes } from '../world/realMaterials.js';
import { spriteTexture } from '../world/spriteTexture.js';
import { boxMesh, POOL_MESH_NAME, poolMesh } from '../world/voxelMeshes.js';
import {
  buildFurnitureScene,
  type ComputerScreen,
  type FurnitureSelection,
} from './furniturePlacement.js';
import { buildFurnitureShadows } from './furnitureShadows.js';

const BULB_MESH_NAME = 'torovia-lamp-bulbs';

/**
 * Torovia: the office furniture as voxel models. All blocks share one mesh
 * (one draw for the whole room), glowing parts like screens share another,
 * and wall pictures are flat crisp images of their sprites. Lamp and screen
 * light pools are faint by day and glow warmly at night.
 */
export function FurnitureVoxels({
  layout,
  officeState,
  onPick,
  selection,
}: {
  layout: OfficeLayout;
  onPick?: (selection: FurnitureSelection, rightOfCenter: boolean) => void;
  selection?: FurnitureSelection;
  /** The live office: which monitors an agent is working at right now. */
  officeState?: OfficeState;
}) {
  const objects = useMemo(() => {
    const built = buildObjects(layout);
    for (const [mesh, selections] of built.pickIds) mesh.userData.toroviaFurniture = selections;
    return built;
  }, [layout]);
  useEffect(() => () => disposeObjects(objects.meshes), [objects]);
  const pools = useMemo(
    () =>
      objects.meshes.find((object) => object.name === POOL_MESH_NAME)?.material as
        MeshBasicMaterial | undefined,
    [objects],
  );
  const bulbs = useMemo(
    () =>
      objects.meshes.find((object) => object.name === BULB_MESH_NAME)?.material as
        MeshBasicMaterial | undefined,
    [objects],
  );
  // Monitors switch to their "in use" screen while an agent types at them.
  const shownFor = useRef<{ screens: ScreenSet; lit: ReadonlySet<string> } | null>(null);
  useFrame(() => {
    // The pools are a faint hint of lamplight; the real room lights do the
    // lighting at night, so the pools fade rather than flare into discs.
    pools?.color.setScalar(VOXEL_POOL_DAY + VOXEL_POOL_NIGHT_BOOST * liveLight.night);
    bulbs?.color.setScalar(VOXEL_BULB_DAY + (VOXEL_GLOW_BOOST - VOXEL_BULB_DAY) * liveLight.night);
    const lit = officeState?.litComputers;
    if (
      objects.screens &&
      lit &&
      (lit !== shownFor.current?.lit || objects.screens !== shownFor.current.screens)
    ) {
      shownFor.current = { screens: objects.screens, lit };
      showScreens(objects.screens, lit);
    }
  });
  const selectedPart =
    selection &&
    objects.boxes.find((box) => box.uid === selection.uid && box.part === (selection.part ?? 0));
  return (
    <>
      {selectedPart && (
        <mesh position={[selectedPart.x, selectedPart.y + selectedPart.h / 2, selectedPart.z]}>
          <boxGeometry
            args={[selectedPart.w + 0.05, selectedPart.h + 0.05, selectedPart.d + 0.05]}
          />
          <meshBasicMaterial color={VOXEL_STATUS_WORKING_COLOR} wireframe toneMapped={false} />
        </mesh>
      )}
      {objects.meshes.map((object) => (
        <primitive
          key={object.uuid}
          object={object}
          onClick={
            onPick && objects.pickIds.has(object)
              ? (event: ThreeEvent<MouseEvent>) => {
                  const selection = objects.pickIds.get(object)?.[event.instanceId ?? 0];
                  if (selection && event.delta < 6) {
                    event.stopPropagation();
                    onPick(selection, event.pointer.x > 0);
                  }
                }
              : undefined
          }
        />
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
  pickIds: Map<Mesh, Array<FurnitureSelection | undefined>>;
  boxes: ReturnType<typeof buildFurnitureScene>['boxes'];
} {
  const scene = buildFurnitureScene(layout);
  const objects: Array<InstancedMesh | Mesh> = [];
  const pickIds = new Map<Mesh, Array<FurnitureSelection | undefined>>();
  const screens = screenSet(scene.screens);
  if (screens) {
    objects.push(screens.mesh);
    pickIds.set(
      screens.mesh,
      scene.screens.flatMap((screen) => screen.boxes.map(() => ({ uid: screen.uid }))),
    );
  }

  const solid = scene.boxes.filter((box) => !box.glow);
  // Lamp bulbs get their own mesh, lit only at night (by day they read as noise).
  const isBulb = (box: (typeof scene.boxes)[number]): boolean =>
    !!box.glow && box.color === VOXEL_LAMP_BULB_COLOR;
  const glowing = scene.boxes.filter((box) => box.glow && !isBulb(box));
  const bulbs = scene.boxes.filter(isBulb);
  // Tara HQ2: real materials and shapes, one instanced mesh per (shape, finish).
  // Each mesh keeps its parts in instance order, so a click still finds the item.
  if (solid.length > 0) {
    for (const mesh of finishedMeshes(solid)) {
      const parts = mesh.userData.boxes as typeof solid;
      pickIds.set(
        mesh,
        parts.map((box) => (box.uid ? { uid: box.uid, part: box.part } : undefined)),
      );
      objects.push(mesh);
    }
  }
  // Glowing parts are brighter than white, so the bloom shader picks out only them.
  if (glowing.length > 0) {
    const mesh = boxMesh(glowing, new MeshBasicMaterial(), VOXEL_GLOW_BOOST);
    pickIds.set(
      mesh,
      glowing.map((box) => (box.uid ? { uid: box.uid, part: box.part } : undefined)),
    );
    objects.push(mesh);
  }
  if (bulbs.length > 0) {
    const mesh = boxMesh(bulbs, new MeshBasicMaterial(), 1);
    mesh.name = BULB_MESH_NAME;
    pickIds.set(
      mesh,
      bulbs.map((box) => (box.uid ? { uid: box.uid, part: box.part } : undefined)),
    );
    objects.push(mesh);
  }

  // Soft contact shadows under everything that stands on the floor.
  const shadows = buildFurnitureShadows(scene.boxes);
  if (shadows) objects.push(shadows);

  // Pools of lamp light on the floor (Minimal leaves them out: a calmer floor).
  if (scene.pools.length > 0 && getStyleTheme().lightPools) objects.push(poolMesh(scene.pools));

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
    mesh.rotation.z = picture.rotationZ ?? 0;
    if (picture.mirrored) mesh.scale.x = -1;
    mesh.receiveShadow = true;
    pickIds.set(mesh, [{ uid: picture.key }]);
    objects.push(mesh);
  }
  return { meshes: objects, screens, pickIds, boxes: scene.boxes };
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
