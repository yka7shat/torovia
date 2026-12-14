import { BoxGeometry, Color, Group, Mesh, MeshStandardMaterial } from 'three';

import {
  VOXEL_EYE_COLOR,
  VOXEL_MOUTH_COLOR,
  VOXEL_OUTFITS,
  VOXEL_SHOE_COLOR,
} from '../constants.js';

/**
 * Torovia: an office worker built from blocks, with Minecraft-like proportions:
 * a square head, a straight body, and long block arms and legs. Each of the six
 * looks has its own shirt, trousers, skin and hair style. Faces +z.
 *
 * The limbs hang from pivot groups (hips, shoulders) so they can swing when
 * walking and reach the keyboard when typing. Sizes are the model's shape, like
 * sprite pixels.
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
export const CHIBI_HIP = 0.42;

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
 *                darker shirts so two agents never look identical
 */
export function buildChibi(palette: number, repeat: number): ChibiRig {
  const outfit =
    VOXEL_OUTFITS[((palette % VOXEL_OUTFITS.length) + VOXEL_OUTFITS.length) % VOXEL_OUTFITS.length];
  const shirt = repeat > 0 ? shadeHex(outfit.shirt, Math.max(0.5, 1 - repeat * 0.2)) : outfit.shirt;
  const { pants, hair, skin } = outfit;
  const hip = CHIBI_HIP;

  const root = new Group();
  const body = new Group();
  root.add(body);

  // Legs (pivot at the hip): trousers and shoes.
  const leg = (side: number): Group => {
    const pivot = new Group();
    pivot.position.set(side * 0.08, hip, 0);
    block(pivot, pants, [0.16, 0.36, 0.17], [0, -0.18, 0]);
    block(pivot, VOXEL_SHOE_COLOR, [0.165, 0.06, 0.19], [0, -0.39, 0.01]);
    body.add(pivot);
    return pivot;
  };
  const leftLeg = leg(-1);
  const rightLeg = leg(1);

  // Body: shirt, with a slightly darker hem.
  block(body, shirt, [0.33, 0.44, 0.18], [0, hip + 0.22, 0]);
  block(body, shadeHex(shirt, 0.82), [0.335, 0.05, 0.185], [0, hip + 0.02, 0]);

  // Arms (pivot at the shoulder): sleeve, then bare forearm and hand.
  const arm = (side: number): Group => {
    const pivot = new Group();
    pivot.position.set(side * 0.245, hip + 0.4, 0);
    block(pivot, shirt, [0.15, 0.2, 0.16], [0, -0.08, 0]);
    block(pivot, skin, [0.14, 0.22, 0.15], [0, -0.28, 0]);
    body.add(pivot);
    return pivot;
  };
  const leftArm = arm(-1);
  const rightArm = arm(1);

  // Head: a cube with eyes and a mouth; hair on top.
  const head = new Group();
  head.position.set(0, hip + 0.44, 0);
  body.add(head);
  const size = 0.34;
  block(head, skin, [size, size, size], [0, size / 2, 0]);
  const face = size / 2 + 0.005;
  block(head, VOXEL_EYE_COLOR, [0.05, 0.05, 0.01], [-0.075, 0.17, face]);
  block(head, VOXEL_EYE_COLOR, [0.05, 0.05, 0.01], [0.075, 0.17, face]);
  block(head, VOXEL_MOUTH_COLOR, [0.1, 0.025, 0.01], [0, 0.08, face]);
  addHair(head, outfit.style, hair, shirt, size);

  return { root, body, leftLeg, rightLeg, leftArm, rightArm, head };
}

function addHair(
  head: Group,
  style: (typeof VOXEL_OUTFITS)[number]['style'],
  hair: string,
  shirt: string,
  size: number,
): void {
  const top = size;
  const half = size / 2;
  // Every style has a cap of hair on top and down the back.
  block(head, hair, [size + 0.02, 0.07, size + 0.02], [0, top + 0.02, 0]);
  block(head, hair, [size + 0.02, size * 0.7, 0.05], [0, top - size * 0.33, -half - 0.01]);
  switch (style) {
    case 'short':
      block(head, hair, [size + 0.02, 0.06, 0.05], [0, top - 0.04, half - 0.01]); // fringe
      for (const side of [-1, 1]) {
        block(head, hair, [0.04, 0.12, size], [side * (half + 0.005), top - 0.06, 0]);
      }
      break;
    case 'long':
      block(head, hair, [size + 0.02, 0.08, 0.05], [0, top - 0.05, half - 0.01]);
      for (const side of [-1, 1]) {
        block(
          head,
          hair,
          [0.05, size + 0.06, size * 0.8],
          [side * (half + 0.01), top - size / 2 - 0.02, -0.03],
        );
      }
      block(head, hair, [size + 0.02, 0.22, 0.06], [0, -0.04, -half - 0.02]);
      break;
    case 'cap':
      // A cap in the shirt colour, peak to the front.
      block(head, shadeHex(shirt, 0.85), [size + 0.04, 0.1, size + 0.04], [0, top + 0.03, 0]);
      block(head, shadeHex(shirt, 0.85), [size, 0.03, 0.14], [0, top - 0.01, half + 0.07]);
      break;
    case 'bun':
      block(head, hair, [size + 0.02, 0.06, 0.05], [0, top - 0.04, half - 0.01]);
      block(head, hair, [0.14, 0.12, 0.14], [0, top + 0.11, -0.06]);
      break;
    case 'curly':
      block(head, hair, [size + 0.08, 0.14, size + 0.08], [0, top + 0.04, -0.01]);
      for (const side of [-1, 1]) {
        block(head, hair, [0.06, 0.16, size + 0.04], [side * (half + 0.02), top - 0.08, -0.01]);
      }
      break;
    case 'buzz':
      break;
  }
}
