import { BoxGeometry, Color, Group, Mesh, MeshStandardMaterial } from 'three';

import {
  VOXEL_BLUSH_COLOR,
  VOXEL_EYE_COLOR,
  VOXEL_OUTFITS,
  VOXEL_SHOE_COLOR,
} from '../constants.js';

/**
 * Torovia: a chibi fantasy character built from blocks: big head, small body,
 * stubby arms and legs, and headgear that says who they are (wizard hat, ranger
 * hood, elf ears, crown, cat ears, horns). Faces +z.
 *
 * The limbs hang from pivot groups (hips, shoulders) so they can swing when
 * walking and tap when typing. Sizes are the model's shape, like sprite pixels.
 */
export interface ChibiRig {
  root: Group;
  /** Everything but the label; raised and turned as one. */
  body: Group;
  leftLeg: Group;
  rightLeg: Group;
  leftArm: Group;
  rightArm: Group;
  head: Group;
}

/** Hip height when standing (legs below, body above). */
export const CHIBI_HIP = 0.24;

const box = new BoxGeometry(1, 1, 1);
const materials = new Map<string, MeshStandardMaterial>();

/** Materials are shared between all characters, one per colour. */
function material(color: string): MeshStandardMaterial {
  let m = materials.get(color);
  if (!m) {
    m = new MeshStandardMaterial({ color });
    materials.set(color, m);
  }
  return m;
}

function block(
  parent: Group,
  color: string,
  [w, h, d]: [number, number, number],
  [x, y, z]: [number, number, number],
  rotationZ = 0,
): Mesh {
  const mesh = new Mesh(box, material(color));
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  mesh.rotation.z = rotationZ;
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function shadeHex(hex: string, factor: number): string {
  return `#${new Color(hex).multiplyScalar(factor).getHexString()}`;
}

/**
 * @param palette which of the six looks (0-5)
 * @param repeat  0 for the first character with this look; later copies get
 *                darker robes so two agents never look identical
 */
export function buildChibi(palette: number, repeat: number): ChibiRig {
  const outfit =
    VOXEL_OUTFITS[((palette % VOXEL_OUTFITS.length) + VOXEL_OUTFITS.length) % VOXEL_OUTFITS.length];
  const robe = repeat > 0 ? shadeHex(outfit.robe, Math.max(0.5, 1 - repeat * 0.2)) : outfit.robe;
  const { accent, hair, skin } = outfit;

  const root = new Group();
  const body = new Group();
  root.add(body);

  // Legs (pivot at the hip) with shoes.
  const leg = (side: number): Group => {
    const pivot = new Group();
    pivot.position.set(side * 0.07, CHIBI_HIP, 0);
    block(pivot, shadeHex(robe, 0.7), [0.11, 0.2, 0.12], [0, -0.1, 0]);
    block(pivot, VOXEL_SHOE_COLOR, [0.12, 0.06, 0.16], [0, -0.21, 0.02]);
    body.add(pivot);
    return pivot;
  };
  const leftLeg = leg(-1);
  const rightLeg = leg(1);

  // Torso: robe, belt, and a collar in the accent colour.
  block(body, robe, [0.3, 0.3, 0.21], [0, CHIBI_HIP + 0.15, 0]);
  block(body, accent, [0.31, 0.04, 0.22], [0, CHIBI_HIP + 0.06, 0]);
  block(body, accent, [0.16, 0.05, 0.05], [0, CHIBI_HIP + 0.28, 0.1]);

  // Arms (pivot at the shoulder) with hands.
  const arm = (side: number): Group => {
    const pivot = new Group();
    pivot.position.set(side * 0.2, CHIBI_HIP + 0.27, 0);
    block(pivot, robe, [0.09, 0.22, 0.1], [0, -0.1, 0]);
    block(pivot, skin, [0.08, 0.06, 0.08], [0, -0.23, 0]);
    body.add(pivot);
    return pivot;
  };
  const leftArm = arm(-1);
  const rightArm = arm(1);

  // Head: big and square, with hair, eyes and blush.
  const head = new Group();
  head.position.set(0, CHIBI_HIP + 0.3, 0);
  body.add(head);
  block(head, skin, [0.42, 0.38, 0.38], [0, 0.19, 0]);
  block(head, hair, [0.44, 0.1, 0.4], [0, 0.39, -0.005]);
  block(head, hair, [0.44, 0.28, 0.06], [0, 0.24, -0.2]);
  block(head, hair, [0.06, 0.2, 0.3], [-0.21, 0.28, -0.04]);
  block(head, hair, [0.06, 0.2, 0.3], [0.21, 0.28, -0.04]);
  block(head, hair, [0.3, 0.06, 0.04], [-0.05, 0.33, 0.19]); // fringe
  block(head, VOXEL_EYE_COLOR, [0.06, 0.09, 0.02], [-0.09, 0.18, 0.19]);
  block(head, VOXEL_EYE_COLOR, [0.06, 0.09, 0.02], [0.09, 0.18, 0.19]);
  block(head, VOXEL_BLUSH_COLOR, [0.06, 0.03, 0.02], [-0.15, 0.11, 0.19]);
  block(head, VOXEL_BLUSH_COLOR, [0.06, 0.03, 0.02], [0.15, 0.11, 0.19]);
  addHeadgear(head, outfit.hat, robe, accent, hair, skin);

  return { root, body, leftLeg, rightLeg, leftArm, rightArm, head };
}

function addHeadgear(
  head: Group,
  hat: (typeof VOXEL_OUTFITS)[number]['hat'],
  robe: string,
  accent: string,
  hair: string,
  skin: string,
): void {
  switch (hat) {
    case 'wizard': {
      // Wide brim and a stepped cone that leans back.
      block(head, robe, [0.56, 0.05, 0.54], [0, 0.44, 0]);
      block(head, robe, [0.34, 0.14, 0.32], [0, 0.53, -0.01]);
      block(head, accent, [0.35, 0.04, 0.33], [0, 0.48, -0.01]);
      block(head, robe, [0.24, 0.14, 0.22], [0, 0.66, -0.04]);
      block(head, robe, [0.14, 0.14, 0.13], [0, 0.78, -0.08]);
      block(head, accent, [0.07, 0.07, 0.07], [0, 0.88, -0.12]);
      break;
    }
    case 'hood': {
      // Hood over the top, sides and back; the face stays open.
      block(head, robe, [0.5, 0.1, 0.46], [0, 0.43, -0.02]);
      block(head, robe, [0.05, 0.36, 0.44], [-0.235, 0.24, -0.02]);
      block(head, robe, [0.05, 0.36, 0.44], [0.235, 0.24, -0.02]);
      block(head, robe, [0.5, 0.42, 0.06], [0, 0.22, -0.23]);
      block(head, shadeHex(robe, 0.8), [0.16, 0.16, 0.1], [0, 0.42, -0.27]); // hood tip
      break;
    }
    case 'elf': {
      // Long pointed ears and a circlet.
      for (const side of [-1, 1]) {
        block(head, skin, [0.06, 0.1, 0.06], [side * 0.24, 0.2, -0.02]);
        block(head, skin, [0.06, 0.08, 0.05], [side * 0.29, 0.27, -0.03]);
        block(head, skin, [0.05, 0.06, 0.04], [side * 0.33, 0.33, -0.04]);
      }
      block(head, accent, [0.45, 0.04, 0.41], [0, 0.35, 0]);
      break;
    }
    case 'crown': {
      block(head, accent, [0.36, 0.08, 0.34], [0, 0.47, 0]);
      for (const [x, z] of [
        [-0.14, 0.13],
        [0, 0.13],
        [0.14, 0.13],
        [-0.14, -0.13],
        [0.14, -0.13],
      ]) {
        block(head, accent, [0.06, 0.08, 0.06], [x, 0.55, z]);
      }
      block(head, robe, [0.05, 0.05, 0.02], [0, 0.48, 0.18]); // gem
      break;
    }
    case 'cat': {
      for (const side of [-1, 1]) {
        block(head, hair, [0.12, 0.12, 0.08], [side * 0.13, 0.48, -0.03]);
        block(head, accent, [0.06, 0.07, 0.02], [side * 0.13, 0.47, 0.01]);
        block(head, hair, [0.06, 0.06, 0.06], [side * 0.13, 0.57, -0.03]);
      }
      break;
    }
    case 'horns': {
      for (const side of [-1, 1]) {
        block(head, accent, [0.07, 0.1, 0.07], [side * 0.15, 0.47, 0]);
        block(head, accent, [0.06, 0.08, 0.06], [side * 0.19, 0.55, -0.02]);
        block(head, shadeHex(accent, 1.2), [0.05, 0.06, 0.05], [side * 0.22, 0.61, -0.05]);
      }
      block(head, hair, [0.46, 0.04, 0.42], [0, 0.44, 0]);
      break;
    }
  }
}
