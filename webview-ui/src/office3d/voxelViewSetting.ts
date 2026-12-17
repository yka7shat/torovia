import { useSyncExternalStore } from 'react';

import { VOXEL_CAMERA_MODE_KEY, VOXEL_VIEW_KEY } from '../constants.js';

/**
 * Torovia: whether this browser shows the 3D voxel office (beta) instead of
 * the 2D one. Remembered per browser, like the radio's volume. Settings flips
 * it; App reads it to pick which office to draw.
 */

const listeners = new Set<() => void>();
let enabled = readStored();

function readStored(): boolean {
  try {
    return localStorage.getItem(VOXEL_VIEW_KEY) !== '0';
  } catch {
    return false;
  }
}

export function isVoxelViewEnabled(): boolean {
  return enabled;
}

export function setVoxelViewEnabled(next: boolean): void {
  enabled = next;
  try {
    if (next) localStorage.setItem(VOXEL_VIEW_KEY, '1');
    else localStorage.setItem(VOXEL_VIEW_KEY, '0');
  } catch {
    // Not remembered; it still switches for this visit.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** React hook: the current setting, re-rendering when it changes. */
export function useVoxelViewEnabled(): boolean {
  return useSyncExternalStore(subscribe, isVoxelViewEnabled);
}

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
