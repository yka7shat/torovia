/**
 * Torovia: camera maths for the 3D office. Pure functions, no drawing.
 *
 * A camera "view" is a direction (how high above the floor, how far round to
 * the side) plus a distance. fitDistance finds the distance at which every
 * corner of the room's box is inside the picture, for any window shape.
 */

export type Vec3 = [number, number, number];

/** Unit vector pointing from the room's centre toward the camera. */
export function viewDirection(elevationDeg: number, azimuthDeg: number): Vec3 {
  const el = (elevationDeg * Math.PI) / 180;
  const az = (azimuthDeg * Math.PI) / 180;
  return [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
}

const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

export interface FitInput {
  /** Room width (x) and depth (z), in blocks, centred on 0. */
  width: number;
  depth: number;
  /** Tallest thing in the room (the walls), in blocks. */
  height: number;
  /** Height the camera aims at. */
  targetY: number;
  /** Direction from target to camera (from viewDirection). */
  direction: Vec3;
  /** Vertical field of view, degrees. */
  fovDeg: number;
  /** Window width / height. */
  aspect: number;
  /** 1 = room touches the edges; above 1 leaves a border. */
  margin: number;
}

/** How far back the camera must sit so the whole room box is in view. */
export function fitDistance(input: FitInput): number {
  const { width, depth, height, targetY, direction, fovDeg, aspect, margin } = input;
  const tanV = Math.tan((fovDeg * Math.PI) / 360);
  const tanH = tanV * Math.max(aspect, 0.01);
  // Camera's own right and up directions (world up is +y).
  const forward: Vec3 = [-direction[0], -direction[1], -direction[2]];
  const right = normalize(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);

  let needed = 0;
  for (const x of [-width / 2, width / 2]) {
    for (const y of [0, height]) {
      for (const z of [-depth / 2, depth / 2]) {
        const corner: Vec3 = [x, y - targetY, z];
        const towardCamera = dot(corner, direction);
        const across = Math.abs(dot(corner, right)) / tanH;
        const upDown = Math.abs(dot(corner, up)) / tanV;
        needed = Math.max(needed, towardCamera + margin * Math.max(across, upDown));
      }
    }
  }
  return needed;
}

/**
 * Keep depth precision proportional to the viewed scene, including wheel zoom.
 * The lawn, road and floor overlays are only millimetres apart in world units;
 * a fixed near plane makes them share depth values in distant office views.
 */
export function cameraDepthRange(
  distance: number,
  minimumFar: number,
): { near: number; far: number } {
  return { near: Math.max(0.1, distance / 5), far: Math.max(minimumFar, distance * 6) };
}
