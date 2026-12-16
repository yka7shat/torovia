import { useSyncExternalStore } from 'react';

import { DEFAULT_LOOK_ID, LOOK_STYLE_KEY, TOROVIA_LOOKS, type ToroviaLook } from './constants.js';

/**
 * Torovia: which look (visual style) the whole office wears. Remembered per
 * browser in localStorage only; with nothing stored the office is Cedar, the
 * original look, exactly as before. The picker is in the 3D view; the 2D view
 * and the panels follow the same setting.
 */

const listeners = new Set<() => void>();

function readStored(): string {
  try {
    const raw = localStorage.getItem(LOOK_STYLE_KEY);
    return raw && TOROVIA_LOOKS.some((look) => look.id === raw) ? raw : DEFAULT_LOOK_ID;
  } catch {
    return DEFAULT_LOOK_ID;
  }
}

let lookId = readStored();

/** The look entry with this id (unknown ids fall back to Cedar). */
export function lookById(id: string): ToroviaLook {
  return TOROVIA_LOOKS.find((look) => look.id === id) ?? TOROVIA_LOOKS[0];
}

export function getLookId(): string {
  return lookId;
}

export function getLook(): ToroviaLook {
  return lookById(lookId);
}

export function setLookId(next: string): void {
  const valid = TOROVIA_LOOKS.some((look) => look.id === next) ? next : DEFAULT_LOOK_ID;
  lookId = valid;
  try {
    if (valid === DEFAULT_LOOK_ID) localStorage.removeItem(LOOK_STYLE_KEY);
    else localStorage.setItem(LOOK_STYLE_KEY, valid);
  } catch {
    // Not remembered; it still changes for this visit.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** React hook: the chosen look's id, re-rendering when it changes. */
export function useLookId(): string {
  return useSyncExternalStore(subscribe, getLookId);
}

/** React hook: the chosen look entry. */
export function useLook(): ToroviaLook {
  return lookById(useLookId());
}
