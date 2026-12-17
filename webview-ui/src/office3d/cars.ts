import {
  VOXEL_CAR_GLASS_COLOR,
  VOXEL_HEADLIGHT_COLOR,
  VOXEL_RUBBER_COLOR,
  VOXEL_TAILLIGHT_COLOR,
  VOXEL_TYRE_COLOR,
  VOXEL_WHEEL_RIM_COLOR,
} from '../constants.js';
import type { ModelBox } from './furnitureModels.js';

/** A car's parts, centred on 0 and facing +x: lit parts kept apart so they can glow. */
export interface CarParts {
  solid: ModelBox[];
  glow: ModelBox[];
}

/** Car length and width, in blocks (for spacing them on the road). */
export const CAR_LENGTH = 3.9;
export const CAR_WIDTH = 1.7;

/**
 * Torovia: a small hatchback made of boxes, facing +x: a body stepped in at the
 * bumpers and roof so it reads rounded, a glass cabin with pillars, wheels with
 * rims in the arches, mirrors, door lines, head and tail lights.
 */
export function carParts(paint: string, trim: string): CarParts {
  const solid: ModelBox[] = [];
  const glow: ModelBox[] = [];
  const L = CAR_LENGTH;
  const W = CAR_WIDTH;
  // Body: a lower box, a slightly narrower upper box, bumpers stepped in.
  solid.push({ x: 0, z: 0, y: 0.28, w: L - 0.3, h: 0.36, d: W, color: paint, finish: 'carPaint' });
  solid.push({
    x: -0.05,
    z: 0,
    y: 0.64,
    w: L - 0.6,
    h: 0.16,
    d: W - 0.08,
    color: paint,
    finish: 'carPaint',
  });
  solid.push({
    x: L / 2 - 0.1,
    z: 0,
    y: 0.26,
    w: 0.2,
    h: 0.3,
    d: W - 0.16,
    color: trim,
    finish: 'plastic',
  });
  solid.push({
    x: -L / 2 + 0.1,
    z: 0,
    y: 0.26,
    w: 0.2,
    h: 0.32,
    d: W - 0.16,
    color: trim,
    finish: 'plastic',
  });
  // Bonnet slopes up to the windscreen (two steps).
  solid.push({
    x: 1.05,
    z: 0,
    y: 0.8,
    w: 0.9,
    h: 0.04,
    d: W - 0.16,
    color: paint,
    finish: 'carPaint',
  });
  // Cabin: glass all round, roof on top, pillars at the corners.
  const cabinX = -0.3;
  const cabinL = 2.0;
  solid.push({
    x: cabinX,
    z: 0,
    y: 0.8,
    w: cabinL,
    h: 0.46,
    d: W - 0.2,
    color: VOXEL_CAR_GLASS_COLOR,
    finish: 'tinted',
  });
  solid.push({
    x: cabinX - 0.05,
    z: 0,
    y: 1.26,
    w: cabinL - 0.2,
    h: 0.07,
    d: W - 0.24,
    color: paint,
    finish: 'carPaint',
  });
  for (const px of [cabinX - cabinL / 2 + 0.04, cabinX + 0.1, cabinX + cabinL / 2 - 0.06]) {
    for (const pz of [-(W - 0.2) / 2, (W - 0.2) / 2]) {
      solid.push({
        x: px,
        z: pz,
        y: 0.8,
        w: 0.07,
        h: 0.46,
        d: 0.03,
        color: paint,
        finish: 'carPaint',
      });
    }
  }
  // Door lines and handles on both sides.
  for (const side of [-1, 1]) {
    const z = side * (W / 2 + 0.004);
    solid.push({
      x: cabinX + 0.12,
      z,
      y: 0.3,
      w: 0.02,
      h: 0.48,
      d: 0.008,
      color: trim,
      finish: 'plastic',
    });
    solid.push({
      x: cabinX + 0.45,
      z,
      y: 0.62,
      w: 0.14,
      h: 0.03,
      d: 0.01,
      color: trim,
      finish: 'plastic',
    });
    solid.push({
      x: cabinX - 0.35,
      z,
      y: 0.62,
      w: 0.14,
      h: 0.03,
      d: 0.01,
      color: trim,
      finish: 'plastic',
    });
    // Mirrors.
    solid.push({
      x: cabinX + cabinL / 2 - 0.05,
      z: side * (W / 2 + 0.07),
      y: 0.86,
      w: 0.1,
      h: 0.09,
      d: 0.12,
      color: paint,
      finish: 'carPaint',
    });
    // Wheels: tyre, then a lighter rim showing on the outside.
    for (const wx of [-1.2, 1.2]) {
      solid.push({
        x: wx,
        z: side * (W / 2 - 0.12),
        y: 0,
        w: 0.66,
        h: 0.6,
        d: 0.26,
        color: VOXEL_TYRE_COLOR,
        finish: 'rubber',
      });
      solid.push({
        x: wx,
        z: side * (W / 2 + 0.012),
        y: 0.15,
        w: 0.32,
        h: 0.3,
        d: 0.02,
        color: VOXEL_WHEEL_RIM_COLOR,
        finish: 'chrome',
        shape: 'ball',
      });
      // Dark arch above each wheel.
      solid.push({
        x: wx,
        z: side * (W / 2 + 0.003),
        y: 0.6,
        w: 0.8,
        h: 0.06,
        d: 0.008,
        color: VOXEL_RUBBER_COLOR,
        finish: 'rubber',
      });
    }
  }
  // Grille, head and tail lights, number plates.
  solid.push({
    x: L / 2 + 0.002,
    z: 0,
    y: 0.34,
    w: 0.01,
    h: 0.12,
    d: 0.7,
    color: VOXEL_RUBBER_COLOR,
    finish: 'rubber',
  });
  for (const lz of [-0.58, 0.58]) {
    glow.push({
      x: L / 2 - 0.12,
      z: lz,
      y: 0.5,
      w: 0.26,
      h: 0.12,
      d: 0.34,
      color: VOXEL_HEADLIGHT_COLOR,
    });
    glow.push({
      x: -L / 2 + 0.1,
      z: lz,
      y: 0.52,
      w: 0.24,
      h: 0.1,
      d: 0.3,
      color: VOXEL_TAILLIGHT_COLOR,
    });
  }
  for (const px of [L / 2 + 0.004, -L / 2 - 0.004]) {
    solid.push({
      x: px,
      z: 0,
      y: 0.18,
      w: 0.01,
      h: 0.1,
      d: 0.42,
      color: VOXEL_WHEEL_RIM_COLOR,
      finish: 'plastic',
    });
  }
  return { solid, glow };
}

/** Move and turn a car's boxes into place (turned: facing -x instead of +x). */
export function placeCar(parts: ModelBox[], x: number, z: number, turned: boolean): ModelBox[] {
  return parts.map((box) => ({
    ...box,
    x: x + (turned ? -box.x : box.x),
    z: z + (turned ? -box.z : box.z),
  }));
}
