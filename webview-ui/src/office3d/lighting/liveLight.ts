import { Color, type Material } from 'three';

/**
 * Torovia: the light of the moment, shared by everything in the 3D office that
 * changes with the time of day. The sky sets it once per frame (Sky.tsx); lamps,
 * window glass and outdoor things read it in their own frame step. Kept outside
 * React so the day/night change costs no re-renders.
 */
export const liveLight = {
  /** 0 by day, 1 at night. */
  night: 0,
  /** Sunbeam strength through the windows, 0-1. */
  shafts: 1,
  sunColor: new Color(1, 1, 1),
  outdoorTint: new Color(1, 1, 1),
};

/** A material whose colour is multiplied by the outdoor tint (lawn, siding, trees). */
type Tintable = Material & { color: Color };

/** Each outdoor material, with an optional base colour the tint multiplies (round 11: wall colour). */
const outdoor = new Map<Tintable, Color | undefined>();

/** Make a material follow the outdoor tint (it should be white-based). Returns an undo. */
export function tintOutdoors(material: Tintable, base?: Color): () => void {
  outdoor.set(material, base);
  material.color.copy(liveLight.outdoorTint);
  if (base) material.color.multiply(base);
  return () => outdoor.delete(material);
}

/** Called by the sky each frame after it updates the tint. */
export function applyOutdoorTint(): void {
  for (const [material, base] of outdoor) {
    material.color.copy(liveLight.outdoorTint);
    if (base) material.color.multiply(base);
  }
}
