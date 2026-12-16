import assert from 'node:assert/strict';

import { PerspectiveCamera, Vector3 } from 'three';
import { describe, test } from 'vitest';

import { cameraDepthRange } from '../src/office3d/cameraFit.js';

// Measure separability in a conventional 24-bit depth buffer, rather than
// testing constants. Thin overlays must not collapse into the floor's depth.
function depthSeparation(
  distance: number,
  near: number,
  far: number,
  gap = 0.004,
  elevation = 90,
): number {
  const camera = new PerspectiveCamera(35, 1, near, far);
  const angle = (elevation * Math.PI) / 180;
  camera.position.set(0, distance * Math.sin(angle), distance * Math.cos(angle));
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const a = new Vector3(0, 0, 0).project(camera).z;
  const b = new Vector3(0, -gap, 0).project(camera).z;
  return (Math.abs(a - b) / 2) * (2 ** 24 - 1);
}

describe('voxel office depth precision', () => {
  test('thin floor overlays remain distinguishable at distant office zoom levels', () => {
    for (const distance of [80, 200, 500]) {
      const { near, far } = cameraDepthRange(distance, 1200);
      assert.ok(depthSeparation(distance, near, far) > 2, `overlay loses precision at ${distance}`);
      assert.ok(near < distance / 2, 'the focused subject must remain in front of the near plane');
    }
    assert.ok(depthSeparation(500, 0.1, 3000) < 1, 'fixture must reproduce the old precision loss');
  });

  test('thin street markings remain separable at the shallow side-view angle', () => {
    const { near, far } = cameraDepthRange(500, 1200);
    assert.ok(depthSeparation(500, near, far, 0.001, 12) > 1);
  });

  test('wheel zoom-out extends the far plane, while close room views stay visible', () => {
    const wide = cameraDepthRange(500, 100);
    assert.ok(wide.far > 500, 'zooming out must not move the focused scene beyond the far plane');
    const close = cameraDepthRange(1, 100);
    assert.ok(close.near > 0 && close.near < 1);
    assert.ok(close.far >= 100);
  });
});
