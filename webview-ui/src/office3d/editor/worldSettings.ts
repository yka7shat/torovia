import { useSyncExternalStore } from 'react';

/**
 * Tara HQ round 11: the look of the whole office, outside the furniture:
 * the ground around the building and the walls. Changed in the editor's
 * Office tab; saved on this device. (Floors are part of the layout itself.)
 */
export type Terrain = 'grass' | 'meadow' | 'sand' | 'snow' | 'stone';
export type WallFinish = 'wood' | 'paint' | 'concrete';

export interface WorldSettings {
  terrain: Terrain;
  /** A colour for the walls (null: their own colour). */
  wallColor: string | null;
  wallFinish: WallFinish;
}

const KEY = 'tarahq.world';
const DEFAULTS: WorldSettings = { terrain: 'grass', wallColor: null, wallFinish: 'wood' };
const TERRAINS: readonly Terrain[] = ['grass', 'meadow', 'sand', 'snow', 'stone'];
const FINISHES: readonly WallFinish[] = ['wood', 'paint', 'concrete'];
const listeners = new Set<() => void>();

function read(): WorldSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<WorldSettings>;
    return {
      terrain: TERRAINS.includes(saved.terrain as Terrain) ? (saved.terrain as Terrain) : 'grass',
      wallColor:
        typeof saved.wallColor === 'string' && /^#[0-9a-f]{6}$/i.test(saved.wallColor)
          ? saved.wallColor
          : null,
      wallFinish: FINISHES.includes(saved.wallFinish as WallFinish)
        ? (saved.wallFinish as WallFinish)
        : 'wood',
    };
  } catch {
    return DEFAULTS;
  }
}

let current = read();

export function getWorldSettings(): WorldSettings {
  return current;
}

export function setWorldSettings(change: Partial<WorldSettings>): void {
  current = { ...current, ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Not saved (storage blocked): the change still applies until reload.
  }
  for (const listener of listeners) listener();
}

export function useWorldSettings(): WorldSettings {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}
