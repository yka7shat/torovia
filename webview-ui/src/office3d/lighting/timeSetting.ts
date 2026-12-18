import { useSyncExternalStore } from 'react';

import { VOXEL_TIME_KEY } from '../../constants.js';
import { hourOf } from './dayNight.js';

/**
 * Torovia: the time of day shown in the 3D office. "Live" follows this
 * computer's clock (the office gets dark when you work late); otherwise it is
 * held at a chosen hour. Remembered per browser.
 */

export type VoxelTime = { mode: 'live' } | { mode: 'fixed'; hour: number };

/** Golden hour: a preset in the time panel. */
export const STARTER_LIGHTING_HOUR = 17.9;
/** A new office opens at midday: bright, so desks and people stand out. */
export const DEFAULT_DAYTIME_HOUR = 13;

const listeners = new Set<() => void>();
let current: VoxelTime = readStored();

function readStored(): VoxelTime {
  try {
    const raw = localStorage.getItem(VOXEL_TIME_KEY);
    if (raw === null) return { mode: 'fixed', hour: DEFAULT_DAYTIME_HOUR };
    if (raw === 'live') return { mode: 'live' };
    const hour = Number(raw);
    return Number.isFinite(hour) && hour >= 0 && hour < 24
      ? { mode: 'fixed', hour }
      : { mode: 'live' };
  } catch {
    return { mode: 'live' };
  }
}

export function getVoxelTime(): VoxelTime {
  return current;
}

export function setVoxelTime(next: VoxelTime): void {
  current = next;
  try {
    localStorage.setItem(VOXEL_TIME_KEY, next.mode === 'live' ? 'live' : String(next.hour));
  } catch {
    // Not remembered; it still changes for this visit.
  }
  for (const listener of listeners) listener();
}

/** The hour to show right now (0-24). */
export function currentHour(time: VoxelTime = current, now: Date = new Date()): number {
  return time.mode === 'live' ? hourOf(now) : time.hour;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** React hook: the time setting, re-rendering when it changes. */
export function useVoxelTime(): VoxelTime {
  return useSyncExternalStore(subscribe, getVoxelTime);
}
