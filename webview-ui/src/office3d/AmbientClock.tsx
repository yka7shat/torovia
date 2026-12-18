import { useFrame } from '@react-three/fiber';

import { ambientTime } from './ambientMotion.js';

/** Advances the world's ambient clock; holds still when the user prefers reduced motion. */
export function AmbientClock() {
  useFrame((_, dt) => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    ambientTime.value += Math.min(dt, 0.1);
  });
  return null;
}
