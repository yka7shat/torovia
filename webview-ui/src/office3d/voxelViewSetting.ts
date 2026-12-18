import { useSyncExternalStore } from 'react';

import { VOXEL_CAMERA_MODE_KEY } from '../constants.js';

// ── Which 3D camera: the overhead "dollhouse" or the Terraria-style side view ──

export type VoxelCameraMode = 'dollhouse' | 'side';

const cameraListeners = new Set<() => void>();
let cameraMode: VoxelCameraMode = readStoredCameraMode();

function readStoredCameraMode(): VoxelCameraMode {
  try {
    return localStorage.getItem(VOXEL_CAMERA_MODE_KEY) === 'side' ? 'side' : 'dollhouse';
  } catch {
    return 'dollhouse';
  }
}

export function getVoxelCameraMode(): VoxelCameraMode {
  return cameraMode;
}

export function setVoxelCameraMode(next: VoxelCameraMode): void {
  cameraMode = next;
  try {
    localStorage.setItem(VOXEL_CAMERA_MODE_KEY, next);
  } catch {
    // Not remembered; it still switches for this visit.
  }
  for (const listener of cameraListeners) listener();
}

function subscribeCamera(listener: () => void): () => void {
  cameraListeners.add(listener);
  return () => cameraListeners.delete(listener);
}

/** React hook: the current 3D camera, re-rendering when it changes. */
export function useVoxelCameraMode(): VoxelCameraMode {
  return useSyncExternalStore(subscribeCamera, getVoxelCameraMode);
}
