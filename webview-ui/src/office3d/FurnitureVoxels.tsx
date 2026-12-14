import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  DoubleSide,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
} from 'three';

import { VOXEL_GLOW_BOOST, VOXEL_POOL_DAY, VOXEL_POOL_NIGHT_BOOST } from '../constants.js';
import type { OfficeLayout } from '../office/types.js';
import { buildFurnitureScene } from './furniturePlacement.js';
import { liveLight } from './liveLight.js';
import { spriteTexture } from './spriteTexture.js';
import { boxMesh, POOL_MESH_NAME, poolMesh } from './voxelMeshes.js';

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
      objects.find((object) => object.name === POOL_MESH_NAME)?.material as
        MeshBasicMaterial | undefined,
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

function disposeObjects(objects: Array<InstancedMesh | Mesh>): void {
  for (const object of objects) {
    object.geometry.dispose();
    const material = object.material as MeshStandardMaterial | MeshBasicMaterial;
    material.map?.dispose();
    material.dispose();
    if (object instanceof InstancedMesh) object.dispose();
  }
}
