import {
  type BufferGeometry,
  type CanvasTexture,
  Color,
  CylinderGeometry,
  InstancedMesh,
  MeshPhysicalMaterial,
  Object3D,
  SphereGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

import { HQ2_FABRIC_SHEEN_COLOR, HQ2_LEAF_SHEEN_COLOR } from '../../constants.js';
import type { ModelBox } from '../furniture/furnitureModels.js';
import { getStyleTheme } from '../styles/styleTheme.js';
import { withSway } from './ambientMotion.js';
import {
  brushedTexture,
  leafTexture,
  upholsteryTexture,
  woodGrainTexture,
} from './voxelTextures.js';

/**
 * Tara HQ2: what furniture is made of, and what shape each part is.
 *
 * Every part of a model (a ModelBox) can name a finish and a shape. Parts are
 * grouped by the pair, and each group is drawn as one instanced mesh with a
 * physically based material (so a whole office is still only a few dozen
 * draws). The part's own colour (from the 2D sprite) tints the material.
 */

export type Finish =
  | 'wood'
  | 'fabric'
  | 'leather'
  | 'metal'
  | 'chrome'
  | 'plastic'
  | 'glass'
  | 'stone'
  | 'leaf'
  | 'ceramic'
  | 'paper'
  | 'rubber'
  | 'concrete'
  | 'carPaint'
  | 'tinted'
  | 'paint';

/** round: a box with softened edges (the default); cyl: upright cylinder; ball: sphere. */
export type Shape = 'round' | 'box' | 'cyl' | 'ball';

const DEFAULT_SHAPE: Shape = 'round';
const DEFAULT_FINISH: Finish = 'paint';

function geometryFor(shape: Shape): BufferGeometry {
  switch (shape) {
    case 'cyl':
      return new CylinderGeometry(0.5, 0.5, 1, 24, 1);
    case 'ball':
      return new SphereGeometry(0.5, 24, 16);
    case 'box':
      return new RoundedBoxGeometry(1, 1, 1, 1, 0.01);
    default:
      // Unit box with a soft bevel: under the part's scale it reads as a small
      // radius on every edge, so edges catch a highlight like real furniture.
      return new RoundedBoxGeometry(1, 1, 1, 3, 0.07);
  }
}

/**
 * Detail textures are drawn once and shared: drawing them is the slow part,
 * and every furniture group, tree and car would otherwise draw its own copy.
 * (Disposing a material frees the GPU copy; three uploads it again if reused.)
 */
const textureCache = new Map<string, CanvasTexture>();
function shared(key: string, make: () => CanvasTexture): CanvasTexture {
  let texture = textureCache.get(key);
  if (!texture) {
    texture = make();
    textureCache.set(key, texture);
  }
  return texture;
}

/** One physically based material per finish. Colour comes from each instance. */
export function materialFor(finish: Finish): MeshPhysicalMaterial {
  switch (finish) {
    case 'wood':
      return new MeshPhysicalMaterial({
        map: shared('woodGrainTexture', woodGrainTexture),
        roughness: 0.48,
        clearcoat: 0.35,
        clearcoatRoughness: 0.35,
      });
    case 'fabric':
      return new MeshPhysicalMaterial({
        map: shared('upholsteryTexture', upholsteryTexture),
        roughness: 0.95,
        sheen: 0.6,
        sheenRoughness: 0.8,
        sheenColor: new Color(HQ2_FABRIC_SHEEN_COLOR),
      });
    case 'leather':
      return new MeshPhysicalMaterial({ roughness: 0.55, sheen: 0.3, clearcoat: 0.15 });
    case 'metal':
      return new MeshPhysicalMaterial({
        map: shared('brushedTexture', brushedTexture),
        roughness: 0.38,
        metalness: 0.85,
      });
    case 'chrome':
      return new MeshPhysicalMaterial({ roughness: 0.14, metalness: 1 });
    case 'plastic':
      return new MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.2 });
    case 'glass':
      return new MeshPhysicalMaterial({
        roughness: 0.05,
        transparent: true,
        opacity: 0.32,
        clearcoat: 1,
        depthWrite: false,
      });
    case 'stone':
      return new MeshPhysicalMaterial({ roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2 });
    case 'leaf':
      // Round 10: leaves sway a little (see ambientMotion.ts).
      return withSway(
        new MeshPhysicalMaterial({
          map: shared('leafTexture', leafTexture),
          roughness: 0.62,
          sheen: 0.4,
          sheenColor: new Color(HQ2_LEAF_SHEEN_COLOR),
        }),
      );
    case 'ceramic':
      return new MeshPhysicalMaterial({ roughness: 0.18, clearcoat: 0.8 });
    case 'paper':
      return new MeshPhysicalMaterial({ roughness: 0.95 });
    case 'rubber':
      return new MeshPhysicalMaterial({ roughness: 0.9 });
    case 'carPaint':
      return new MeshPhysicalMaterial({
        roughness: 0.35,
        metalness: 0.35,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
      });
    case 'tinted':
      return new MeshPhysicalMaterial({ roughness: 0.05, metalness: 0.2, clearcoat: 1 });
    case 'concrete':
      return new MeshPhysicalMaterial({ roughness: 0.94 });
    default:
      return new MeshPhysicalMaterial({ roughness: 0.6 });
  }
}

/**
 * Many parts as a few instanced meshes: one per (shape, finish) pair, each part
 * placed, scaled and coloured (times brightness). Cylinders and spheres are
 * scaled to fill the part's box, so a recipe can swap a box for a round part
 * without changing its numbers.
 */
export function finishedMeshes(
  boxes: ModelBox[],
  options: { castShadow?: boolean; brightness?: number } = {},
): InstancedMesh[] {
  const theme = getStyleTheme();
  const groups = new Map<string, ModelBox[]>();
  for (const box of boxes) {
    // The style may draw a part as another shape (Blocky: every part a box).
    const key = `${theme.shape(box.shape ?? DEFAULT_SHAPE)}|${box.finish ?? DEFAULT_FINISH}`;
    const group = groups.get(key);
    if (group) group.push(box);
    else groups.set(key, [box]);
  }
  const meshes: InstancedMesh[] = [];
  const placer = new Object3D();
  const color = new Color();
  const brightness = options.brightness ?? 1;
  for (const [key, group] of groups) {
    const [shape, finish] = key.split('|') as [Shape, Finish];
    const material = materialFor(finish);
    theme.surface(material); // The style's look; colours stay the part's own.
    const mesh = new InstancedMesh(geometryFor(shape), material, group.length);
    // The parts in instance order (furniture picking maps a click back to its item).
    mesh.userData.boxes = group;
    group.forEach((box, i) => {
      placer.position.set(box.x, box.y + box.h / 2, box.z);
      placer.rotation.set(0, box.rotY ?? 0, 0);
      placer.scale.set(box.w, box.h, box.d);
      placer.updateMatrix();
      mesh.setMatrixAt(i, placer.matrix);
      mesh.setColorAt(i, color.set(box.color).multiplyScalar(brightness));
    });
    mesh.castShadow = (options.castShadow ?? true) && finish !== 'glass';
    mesh.receiveShadow = true;
    if (finish === 'glass') mesh.renderOrder = 2;
    meshes.push(mesh);
  }
  return meshes;
}
