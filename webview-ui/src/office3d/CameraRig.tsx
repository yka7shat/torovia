import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Vector3 } from 'three';

import {
  VOXEL_CAMERA_FOV,
  VOXEL_CAMERA_FRAME_MARGIN,
  VOXEL_CAMERA_GLIDE_SPEED,
  VOXEL_DOLLHOUSE_AZIMUTH_DEG,
  VOXEL_DOLLHOUSE_ELEVATION_DEG,
  VOXEL_SIDE_AZIMUTH_DEG,
  VOXEL_SIDE_ELEVATION_DEG,
  VOXEL_SIDE_TARGET_HEIGHT,
  VOXEL_WALL_HEIGHT,
  VOXEL_ZOOM_MAX_FACTOR,
  VOXEL_ZOOM_MIN_FACTOR,
} from '../constants.js';
import { fitDistance, viewDirection } from './cameraFit.js';
import type { VoxelCameraMode } from './voxelViewSetting.js';

interface CameraRigProps {
  mode: VoxelCameraMode;
  /** Room size in blocks (the room is centred on 0). */
  width: number;
  depth: number;
  /** The office's zoom level (1-10), and the level when the 3D view opened. */
  zoom: number;
  baseZoom: number;
}

/**
 * Torovia: moves the 3D camera. Works out where the chosen view (dollhouse or
 * side) should sit so the whole room fits the window, then glides there a
 * little each frame instead of jumping. Zooming in moves the camera closer.
 */
export function CameraRig({ mode, width, depth, zoom, baseZoom }: CameraRigProps) {
  const camera = useThree((state) => state.camera);
  const aspect = useThree((state) => state.size.width / Math.max(state.size.height, 1));

  const goal = useMemo(() => {
    const side = mode === 'side';
    const direction = side
      ? viewDirection(VOXEL_SIDE_ELEVATION_DEG, VOXEL_SIDE_AZIMUTH_DEG)
      : viewDirection(VOXEL_DOLLHOUSE_ELEVATION_DEG, VOXEL_DOLLHOUSE_AZIMUTH_DEG);
    const targetY = side ? VOXEL_SIDE_TARGET_HEIGHT : 0;
    const fit = fitDistance({
      width,
      depth,
      height: VOXEL_WALL_HEIGHT,
      targetY,
      direction,
      fovDeg: VOXEL_CAMERA_FOV,
      aspect,
      margin: VOXEL_CAMERA_FRAME_MARGIN,
    });
    const zoomFactor = Math.min(
      VOXEL_ZOOM_MAX_FACTOR,
      Math.max(VOXEL_ZOOM_MIN_FACTOR, zoom / Math.max(baseZoom, 1)),
    );
    const distance = fit / zoomFactor;
    return {
      position: new Vector3(direction[0], direction[1], direction[2])
        .multiplyScalar(distance)
        .setY(direction[1] * distance + targetY),
      target: new Vector3(0, targetY, 0),
      far: distance * 4,
    };
  }, [mode, width, depth, zoom, baseZoom, aspect]);

  const target = useRef<Vector3 | null>(null);

  useFrame((_, dt) => {
    // First frame: start right at the goal (no glide in from nowhere).
    if (!target.current) {
      target.current = goal.target.clone();
      camera.position.copy(goal.position);
    }
    // Ease toward the goal: the same share of the remaining gap each second.
    const t = 1 - Math.exp(-VOXEL_CAMERA_GLIDE_SPEED * dt);
    camera.position.lerp(goal.position, t);
    target.current.lerp(goal.target, t);
    camera.lookAt(target.current);
    if (camera.far !== goal.far) {
      camera.far = goal.far;
      camera.updateProjectionMatrix();
    }
  });

  return null;
}
