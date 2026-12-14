import { useSyncExternalStore } from 'react';

import { VOXEL_VIEW_KEY } from '../constants.js';

/**
 * Torovia: whether this browser shows the 3D voxel office (beta) instead of
 * the 2D one. Remembered per browser, like the radio's volume. Settings flips
 * it; App reads it to pick which office to draw.
 */

const listeners = new Set<() => void>();
let enabled = readStored();

function readStored(): boolean {
  try {
    return localStorage.getItem(VOXEL_VIEW_KEY) === '1';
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
    else localStorage.removeItem(VOXEL_VIEW_KEY);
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
