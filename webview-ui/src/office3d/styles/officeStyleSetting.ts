import { useSyncExternalStore } from 'react';

import { OFFICE_STYLE_KEY } from '../../constants.js';

/**
 * Tara HQ2: how the 3D office looks. The same office (rooms, walls, furniture,
 * where everything goes) can be drawn in different styles; switching style never
 * changes the layout. Remembered per browser, like the 3D view itself.
 *
 * - realistic: real materials and shapes (oak, plaster, glass, fabric, chrome).
 * - blocky: the original Torovia voxel look (16-pixel textures, block models).
 */
export type OfficeStyle = 'minimal' | 'realistic' | 'clay' | 'blocky';

export const OFFICE_STYLES: ReadonlyArray<{ id: OfficeStyle; label: string; hint: string }> = [
  { id: 'minimal', label: 'Minimal', hint: 'Calm and clean: soft light, no clutter' },
  { id: 'realistic', label: 'Realistic', hint: 'Rich and lived-in: grain, gloss, lamplight' },
  { id: 'clay', label: 'Clay', hint: 'Smooth and matte, like a little model' },
  { id: 'blocky', label: 'Blocky', hint: 'Sharp blocks and chunky pixels' },
];

export const DEFAULT_OFFICE_STYLE: OfficeStyle = 'minimal';

const listeners = new Set<() => void>();
let style: OfficeStyle = readStored();

function isOfficeStyle(value: unknown): value is OfficeStyle {
  return OFFICE_STYLES.some((option) => option.id === value);
}

function readStored(): OfficeStyle {
  try {
    const stored = localStorage.getItem(OFFICE_STYLE_KEY);
    return isOfficeStyle(stored) ? stored : DEFAULT_OFFICE_STYLE;
  } catch {
    return DEFAULT_OFFICE_STYLE;
  }
}

/** The current style. Scene builders read this when they build. */
export function getOfficeStyle(): OfficeStyle {
  return style;
}

export function isBlocky(): boolean {
  return style === 'blocky';
}

export function setOfficeStyle(next: OfficeStyle): void {
  if (next === style) return;
  style = next;
  try {
    localStorage.setItem(OFFICE_STYLE_KEY, next);
  } catch {
    // Not remembered; it still switches for this visit.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** React hook: the current style, re-rendering when it changes. */
export function useOfficeStyle(): OfficeStyle {
  return useSyncExternalStore(subscribe, getOfficeStyle);
}

/** Where a style's real preview (a snapshot of your office in it) is kept. */
export function snapshotKey(style: OfficeStyle): string {
  // v2 (round 10): retaken after each style got its own effect, so old,
  // look-alike snapshots are not shown.
  return `torovia.stylePreview.v2.${style}`;
}
