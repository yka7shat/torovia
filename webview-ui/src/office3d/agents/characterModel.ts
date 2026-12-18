import {
  BackSide,
  BoxGeometry,
  type BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import {
  PROVIDER_LOOKS,
  PROVIDER_OTHER,
  VOXEL_CHARACTER_OUTLINE,
  VOXEL_EYE_COLOR,
  VOXEL_EYE_SHINE,
  VOXEL_MOUTH_COLOR,
  VOXEL_OUTFITS,
  VOXEL_SHOE_COLOR,
} from '../../constants.js';

/**
 * Tara HQ: an office worker built from blocks, chunky and about three heads
 * tall so it reads from the office camera (round 9: the old slim figure was a
 * 5 px stick). From above, the big shoulders and the hoodie carry the
 * identity: the hoodie is in the colour of the AI company that runs the agent
 * (Claude, OpenAI, Gemini, Grok...), with a trim colour on the hood and cuffs.
 * Hair, skin and trousers come from one of six looks; copies of a look get a
 * different hairstyle, so no two agents share a silhouette. Faces +z.
 *
 * Limbs hang from pivot groups (hips, knees, shoulders) so they can swing when
 * walking, bend at the knee when sitting, and reach the keyboard when typing.
 */
export interface ChibiRig {
  root: Group;
  /** Everything but the label; raised and turned as one. */
  body: Group;
  leftLeg: Group;
  rightLeg: Group;
  /** Lower legs, hinged at the knee. */
  leftShin: Group;
  rightShin: Group;
  leftArm: Group;
  rightArm: Group;
  head: Group;
}

/** Hip height when standing (legs below, body above). */
export const CHIBI_HIP = 0.36;

/** The company look for an agent: hoodie and trim colours, and a short name. */
export function providerLook(providerId: string | undefined): {
  label: string;
  hoodie: string;
  trim: string;
  tag: string;
} {
  return (providerId && PROVIDER_LOOKS[providerId.toLowerCase()]) || PROVIDER_OTHER;
}

const box = new BoxGeometry(1, 1, 1);
const materials = new Map<string, MeshStandardMaterial>();
const outline = new MeshBasicMaterial({ color: VOXEL_CHARACTER_OUTLINE, side: BackSide });
/** One material for every merged body part: the colours live in the vertices. */
const painted = new MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });

/** Materials are shared between all characters, one per colour. */
function material(color: string): MeshStandardMaterial {
  let m = materials.get(color);
  if (!m) {
    m = new MeshStandardMaterial({ color, roughness: 0.82 });
    materials.set(color, m);
  }
  return m;
}

function block(
  parent: Group,
  color: string,
  [w, h, d]: [number, number, number],
  [x, y, z]: [number, number, number],
): Mesh {
  const mesh = new Mesh(box, material(color));
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/** A dark shell just behind a block, so the shape has an outline from any side. */
function shell(
  parent: Group,
  [w, h, d]: [number, number, number],
  [x, y, z]: [number, number, number],
): void {
  const mesh = new Mesh(box, outline);
  const pad = 0.035;
  mesh.scale.set(w + pad, h + pad, d + pad);
  mesh.position.set(x, y, z);
  parent.add(mesh);
}

function shadeHex(hex: string, factor: number): string {
  return `#${new Color(hex).multiplyScalar(factor).getHexString()}`;
}

type HairStyle = (typeof VOXEL_OUTFITS)[number]['style'] | 'beanie' | 'headphones';
const HAIR_STYLES: readonly HairStyle[] = [
  'short',
  'long',
  'cap',
  'bun',
  'curly',
  'buzz',
  'beanie',
  'headphones',
];

/**
 * @param palette    which of the six looks (0-5)
 * @param repeat     0 for the first character with this look; later copies get
 *                   another hairstyle so two agents never look identical
 * @param providerId the AI company running the agent ('claude', 'codex', ...)
 */
export function buildChibi(palette: number, repeat: number, providerId?: string): ChibiRig {
  const outfit =
    VOXEL_OUTFITS[((palette % VOXEL_OUTFITS.length) + VOXEL_OUTFITS.length) % VOXEL_OUTFITS.length];
  const look = providerLook(providerId);
  const hoodie = look.hoodie;
  const trim = look.trim;
  const { pants, hair, skin } = outfit;
  const baseStyle = HAIR_STYLES.indexOf(outfit.style);
  const style = HAIR_STYLES[(baseStyle + repeat * 3) % HAIR_STYLES.length];
  const hip = CHIBI_HIP;

  const root = new Group();
  const body = new Group();
  root.add(body);

  // Legs: a thigh from the hip, a shin from the knee, a chunky shoe.
  const legs = (side: number): [Group, Group] => {
    const pivot = new Group();
    pivot.position.set(side * 0.085, hip, 0);
    block(pivot, pants, [0.15, 0.19, 0.17], [0, -0.09, 0]);
    const knee = new Group();
    knee.position.set(0, -0.18, 0);
    block(knee, shadeHex(pants, 0.92), [0.145, 0.13, 0.16], [0, -0.065, 0]);
    block(knee, VOXEL_SHOE_COLOR, [0.16, 0.06, 0.22], [0, -0.15, 0.025]);
    block(knee, shadeHex(VOXEL_SHOE_COLOR, 2.2), [0.162, 0.014, 0.222], [0, -0.177, 0.025]);
    pivot.add(knee);
    body.add(pivot);
    return [pivot, knee];
  };
  const [leftLeg, leftShin] = legs(-1);
  const [rightLeg, rightShin] = legs(1);

  // Body: trousers at the hips, then the hoodie with big shoulders (the shape
  // you see from above), a front pocket, drawstrings and a hood at the back.
  block(body, pants, [0.34, 0.08, 0.22], [0, hip + 0.02, 0]);
  shell(body, [0.36, 0.3, 0.22], [0, hip + 0.18, 0]);
  block(body, hoodie, [0.36, 0.26, 0.22], [0, hip + 0.18, 0]);
  block(body, hoodie, [0.42, 0.08, 0.25], [0, hip + 0.31, 0]);
  block(body, shadeHex(hoodie, 0.86), [0.22, 0.07, 0.01], [0, hip + 0.11, 0.112]);
  for (const side of [-1, 1]) {
    block(body, trim, [0.016, 0.08, 0.01], [side * 0.04, hip + 0.25, 0.114]);
  }
  block(body, shadeHex(hoodie, 0.82), [0.28, 0.09, 0.09], [0, hip + 0.36, -0.1]);
  block(body, trim, [0.282, 0.018, 0.092], [0, hip + 0.405, -0.1]);

  // Arms: sleeve, a cuff in the trim colour, and a hand.
  const arm = (side: number): Group => {
    const pivot = new Group();
    pivot.position.set(side * 0.245, hip + 0.31, 0);
    block(pivot, hoodie, [0.13, 0.2, 0.14], [0, -0.08, 0]);
    block(pivot, trim, [0.135, 0.03, 0.145], [0, -0.195, 0]);
    block(pivot, skin, [0.1, 0.08, 0.1], [0, -0.25, 0]);
    body.add(pivot);
    return pivot;
  };
  const leftArm = arm(-1);
  const rightArm = arm(1);

  // Neck, then a big head with a simple, readable face.
  block(body, skin, [0.12, 0.05, 0.12], [0, hip + 0.37, 0]);
  const head = new Group();
  head.position.set(0, hip + 0.38, 0);
  body.add(head);
  const size = 0.36;
  shell(head, [size, size, size * 0.95], [0, size / 2, 0]);
  block(head, skin, [size, size, size * 0.95], [0, size / 2, 0]);
  const face = (size * 0.95) / 2 + 0.004;
  for (const side of [-1, 1]) {
    block(head, VOXEL_EYE_COLOR, [0.06, 0.075, 0.01], [side * 0.08, 0.16, face]);
    block(head, VOXEL_EYE_SHINE, [0.02, 0.02, 0.01], [side * 0.08 + 0.012, 0.178, face + 0.003]);
  }
  block(head, VOXEL_MOUTH_COLOR, [0.06, 0.016, 0.01], [0, 0.08, face]);
  addHair(head, style, hair, trim, pants, size);

  // Round 11 (speed): each moving part's blocks become one mesh, so an agent
  // is about ten draws instead of forty (and as many fewer in the shadow pass).
  for (const part of [body, leftLeg, rightLeg, leftShin, rightShin, leftArm, rightArm, head]) {
    mergeBlocks(part);
  }

  return { root, body, leftLeg, rightLeg, leftShin, rightShin, leftArm, rightArm, head };
}

/** Bake a group's own block meshes into one coloured mesh (and its outlines into one more). */
function mergeBlocks(part: Group): void {
  const solid: BufferGeometry[] = [];
  const lines: BufferGeometry[] = [];
  for (const child of [...part.children]) {
    if (!(child instanceof Mesh)) continue;
    child.updateMatrix();
    const geometry = (child.geometry as BufferGeometry).clone().applyMatrix4(child.matrix);
    if (child.material === outline) {
      lines.push(geometry);
    } else {
      const { r, g, b } = (child.material as MeshStandardMaterial).color;
      const count = geometry.getAttribute('position').count;
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
      geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
      solid.push(geometry);
    }
    part.remove(child);
  }
  if (solid.length) {
    const mesh = new Mesh(mergeGeometries(solid), painted);
    mesh.castShadow = true;
    part.add(mesh);
  }
  if (lines.length) part.add(new Mesh(mergeGeometries(lines), outline));
  for (const geometry of [...solid, ...lines]) geometry.dispose();
}

function addHair(
  head: Group,
  style: HairStyle,
  hair: string,
  trim: string,
  pants: string,
  size: number,
): void {
  const top = size;
  const half = size / 2;
  const cap = (color: string, height: number): void => {
    block(head, color, [size + 0.03, height, size + 0.03], [0, top + height / 2 - 0.01, 0]);
  };
  if (style === 'beanie') {
    cap(trim, 0.12);
    block(head, shadeHex(trim, 0.82), [size + 0.04, 0.04, size + 0.04], [0, top - 0.01, 0]);
    block(head, trim, [0.08, 0.06, 0.08], [0, top + 0.13, 0]);
    return;
  }
  // Hair on top (with a lighter parting, so the top of the head has shape)
  // and down the back.
  cap(hair, 0.06);
  block(head, shadeHex(hair, 1.35), [0.03, 0.062, size * 0.7], [0.05, top + 0.021, 0]);
  block(head, hair, [size + 0.03, size * 0.7, 0.05], [0, top - size * 0.33, -half - 0.012]);
  switch (style) {
    case 'short':
      block(head, hair, [size + 0.03, 0.06, 0.05], [0, top - 0.04, half - 0.005]);
      for (const side of [-1, 1]) {
        block(head, hair, [0.04, 0.12, size], [side * (half + 0.008), top - 0.06, 0]);
      }
      break;
    case 'long':
      block(head, hair, [size + 0.03, 0.08, 0.05], [0, top - 0.05, half - 0.005]);
      for (const side of [-1, 1]) {
        block(
          head,
          hair,
          [0.055, size + 0.08, size * 0.8],
          [side * (half + 0.012), top - size / 2 - 0.03, -0.03],
        );
      }
      block(head, hair, [size + 0.03, 0.26, 0.07], [0, -0.05, -half - 0.025]);
      break;
    case 'cap': {
      // A baseball cap in its own colour (not the hoodie), peak to the front.
      const capColor = shadeHex(pants, 1.5);
      cap(capColor, 0.1);
      block(head, shadeHex(capColor, 0.85), [size, 0.03, 0.16], [0, top - 0.005, half + 0.08]);
      break;
    }
    case 'bun':
      block(head, hair, [size + 0.03, 0.06, 0.05], [0, top - 0.04, half - 0.005]);
      block(head, hair, [0.17, 0.15, 0.17], [0, top + 0.13, -0.06]);
      break;
    case 'curly':
      block(head, hair, [size + 0.1, 0.16, size + 0.1], [0, top + 0.05, -0.01]);
      for (const side of [-1, 1]) {
        block(head, hair, [0.07, 0.18, size + 0.05], [side * (half + 0.025), top - 0.09, -0.01]);
      }
      break;
    case 'headphones':
      block(head, hair, [size + 0.03, 0.06, 0.05], [0, top - 0.04, half - 0.005]);
      block(head, VOXEL_SHOE_COLOR, [size + 0.1, 0.04, 0.06], [0, top + 0.05, 0]);
      for (const side of [-1, 1]) {
        block(head, VOXEL_SHOE_COLOR, [0.06, 0.13, 0.13], [side * (half + 0.04), top - 0.13, 0]);
        block(head, trim, [0.065, 0.06, 0.06], [side * (half + 0.045), top - 0.13, 0]);
      }
      break;
    case 'buzz':
      break;
  }
}
