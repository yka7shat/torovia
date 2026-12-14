import { useEffect, useMemo } from 'react';
import {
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

import type { OfficeLayout } from '../office/types.js';
import type { ModelBox } from './furnitureModels.js';
import { buildFurnitureScene } from './furniturePlacement.js';
import { spriteTexture } from './spriteTexture.js';

/**
 * Torovia: the office furniture as voxel models. All blocks share one mesh
 * (one draw for the whole room), glowing parts like screens share another,
 * and wall pictures are flat crisp images of their sprites.
 */
export function FurnitureVoxels({ layout }: { layout: OfficeLayout }) {
  const objects = useMemo(() => buildObjects(layout), [layout]);
  useEffect(() => () => disposeObjects(objects), [objects]);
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
  if (glowing.length > 0) objects.push(boxMesh(glowing, new MeshBasicMaterial()));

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

function boxMesh(boxes: ModelBox[], material: MeshStandardMaterial | MeshBasicMaterial) {
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), material, boxes.length);
  const placer = new Object3D();
  const color = new Color();
  boxes.forEach((box, i) => {
    placer.position.set(box.x, box.y + box.h / 2, box.z);
    placer.scale.set(box.w, box.h, box.d);
    placer.updateMatrix();
    mesh.setMatrixAt(i, placer.matrix);
    mesh.setColorAt(i, color.set(box.color));
  });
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
