import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  DoubleSide,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
} from 'three';

import {
  VOXEL_GLOW_BOOST,
  VOXEL_POOL_DAY,
  VOXEL_POOL_NIGHT_BOOST,
  VOXEL_RUG_HEIGHT,
} from '../constants.js';
import type { OfficeLayout } from '../office/types.js';
import type { ModelBox } from './furnitureModels.js';
import { buildFurnitureScene, type LightPool } from './furniturePlacement.js';
import { liveLight } from './liveLight.js';
import { spriteTexture } from './spriteTexture.js';
import { glowTexture } from './voxelTextures.js';

/**
 * Torovia: the office furniture as voxel models. All blocks share one mesh
 * (one draw for the whole room), glowing parts like screens share another,
 * and wall pictures are flat crisp images of their sprites. Lamp and screen
 * light pools are faint by day and glow warmly at night.
 */
export function FurnitureVoxels({ layout }: { layout: OfficeLayout }) {
  const objects = useMemo(() => buildObjects(layout), [layout]);
  useEffect(() => () => disposeObjects(objects), [objects]);
  const pools = useMemo(
    () =>
      objects.find((object) => object.name === POOLS)?.material as MeshBasicMaterial | undefined,
    [objects],
  );
  useFrame(() => {
    pools?.color.setScalar(VOXEL_POOL_DAY + VOXEL_POOL_NIGHT_BOOST * liveLight.night);
  });
  return (
    <>
      {objects.map((object) => (
        <primitive key={object.uuid} object={object} />
      ))}
    </>
  );
}

/** The name of the light-pool mesh, so the frame step can find it. */
const POOLS = 'light-pools';

function buildObjects(layout: OfficeLayout): Array<InstancedMesh | Mesh> {
  const scene = buildFurnitureScene(layout);
  const objects: Array<InstancedMesh | Mesh> = [];

  const solid = scene.boxes.filter((box) => !box.glow);
  const glowing = scene.boxes.filter((box) => box.glow);
  if (solid.length > 0) {
    const mesh = boxMesh(solid, new MeshStandardMaterial());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    objects.push(mesh);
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
  return objects;
}

function boxMesh(
  boxes: ModelBox[],
  material: MeshStandardMaterial | MeshBasicMaterial,
  brightness = 1,
) {
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), material, boxes.length);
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

/**
 * Baked pools of light (desk lamps on desks, screens on keyboards): soft round
 * glows laid flat on the surface, brightening it (additive), drawn as one mesh.
 */
function poolMesh(pools: LightPool[]): InstancedMesh {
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
  mesh.name = POOLS;
  return mesh;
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
