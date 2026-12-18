import { useFrame, useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { PMREMGenerator } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import { liveLight } from '../lighting/liveLight.js';
import { getStyleTheme } from '../styles/styleTheme.js';

/** How strong the reflected surroundings are by day, and how much is left at night. */
const NIGHT_INTENSITY = 0.12;

/**
 * Tara HQ2: soft image-based light. A neutral studio room (made in code by
 * three.js) is blurred into an environment map, so every material has
 * something to reflect: varnish on desks, chrome chair bases, glossy tiles,
 * glass. It also fills shadows gently, the way light bouncing off walls does.
 * Dimmed at night so lamps and screens take over.
 */
export function RealEnvironment() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);

  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, 0.04);
    scene.environment = target.texture;
    return () => {
      scene.environment = null;
      target.dispose();
      room.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  // How much the style wants (Minimal is airier); the scene is rebuilt on style change.
  const day = getStyleTheme().environment;
  useFrame(() => {
    scene.environmentIntensity = day + (NIGHT_INTENSITY - day) * liveLight.night;
  });

  return null;
}
