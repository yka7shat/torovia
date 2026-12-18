import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';

import { liveLight } from '../lighting/liveLight.js';
import { type OfficeStyle, snapshotKey } from './officeStyleSetting.js';

/**
 * Tara HQ: a real preview for the style menu. A few seconds after a style has
 * loaded, take a small picture of what is on screen and keep it, so the menu
 * shows your own office in that style. Taken right after the frame is drawn
 * (a higher priority than the effects pass), while the picture is still there.
 */
const WIDTH = 264;
const HEIGHT = 144;
const AFTER_SECONDS = 4;

export function StyleSnapshot({ style }: { style: OfficeStyle }) {
  const gl = useThree((state) => state.gl);
  const done = useRef(false);
  useFrame((state) => {
    if (done.current || state.clock.elapsedTime < AFTER_SECONDS) return;
    // Only by day, so a preview never comes out black.
    if (liveLight.night > 0.3) return;
    done.current = true;
    try {
      const source = gl.domElement;
      const canvas = document.createElement('canvas');
      canvas.width = WIDTH;
      canvas.height = HEIGHT;
      const g = canvas.getContext('2d');
      if (!g) return;
      // The middle of the view, cropped to the card's shape.
      const scale = Math.min(source.width / WIDTH, source.height / HEIGHT) * 0.6;
      const w = WIDTH * scale;
      const h = HEIGHT * scale;
      g.drawImage(
        source,
        (source.width - w) / 2,
        (source.height - h) / 2,
        w,
        h,
        0,
        0,
        WIDTH,
        HEIGHT,
      );
      localStorage.setItem(snapshotKey(style), canvas.toDataURL('image/jpeg', 0.7));
      // The snapshot from before round 10 (look-alike styles) is no longer used.
      localStorage.removeItem(`torovia.stylePreview.${style}`);
    } catch {
      // No picture (storage full or blocked): the menu keeps its drawn preview.
    }
  }, 2);
  return null;
}
