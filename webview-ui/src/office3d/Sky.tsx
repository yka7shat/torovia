import { useFrame, useThree } from '@react-three/fiber';
import type { BloomEffect, VignetteEffect } from 'postprocessing';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
import { Color, type DirectionalLight, FogExp2, type HemisphereLight } from 'three';

import {
  VOXEL_SHADOW_BIAS,
  VOXEL_SHADOW_MAP_SIZE,
  VOXEL_SHADOW_MARGIN,
  VOXEL_SHADOW_NORMAL_BIAS,
} from '../constants.js';
import { useLook } from '../lookSetting.js';
import type { Vec3 } from './cameraFit.js';
import { skyAt } from './dayNight.js';
import { applyOutdoorTint, liveLight } from './liveLight.js';
import { currentHour } from './timeSetting.js';

interface SkyProps {
  /** The office's size in blocks (its longer side), for the sun's distance and shadow area. */
  size: number;
  /** Told the sun's direction whenever it has moved enough to re-aim the sunbeams. */
  onSunMoved: (direction: Vec3) => void;
  bloom: RefObject<BloomEffect | null>;
  vignette: RefObject<VignetteEffect | null>;
}

/** Re-aim the sunbeams every this many hours of sun movement (10 minutes). */
const BEAM_STEP_HOURS = 1 / 6;

/**
 * Torovia: the sun (or moon) and the sky light for the time of day, updated
 * every frame without re-rendering React. Also tells the rest of the office how
 * dark it is (liveLight), so lamps and windows can glow. The active look brings
 * its own sky colours, sun/fill strength, fog, bloom and vignette.
 */
export function Sky({ size, onSunMoved, bloom, vignette }: SkyProps) {
  const look = useLook();
  const sun = useRef<DirectionalLight>(null);
  const fill = useRef<HemisphereLight>(null);
  const scene = useThree((state) => state.scene);
  const lastStep = useRef<number | null>(null);
  const fog = useMemo(
    () => (look.fog.density > 0 ? new FogExp2(look.fog.day, look.fog.density) : null),
    [look],
  );
  const fogDay = useMemo(() => new Color(look.fog.day), [look]);
  const fogNight = useMemo(() => new Color(look.fog.night), [look]);

  // A look with fog owns the scene's fog; leaving it clears the fog again.
  useEffect(
    () => () => {
      if (fog && scene.fog === fog) scene.fog = null;
    },
    [fog, scene],
  );

  useFrame(() => {
    const hour = currentHour();
    const sky = skyAt(hour, look);

    const light = sun.current;
    if (light) {
      light.position.set(
        sky.lightDirection[0] * size,
        sky.lightDirection[1] * size,
        sky.lightDirection[2] * size,
      );
      light.color.copy(sky.lightColor);
      light.intensity = sky.lightIntensity;
    }
    const hemi = fill.current;
    if (hemi) {
      hemi.color.copy(sky.fillSky);
      hemi.groundColor.copy(sky.fillGround);
      hemi.intensity = sky.fillIntensity;
    }
    if (scene.background instanceof Color) scene.background.copy(sky.background);
    if (fog) {
      if (scene.fog !== fog) scene.fog = fog;
      fog.color.copy(fogDay).lerp(fogNight, sky.night);
      fog.density = look.fog.density + (look.fog.nightDensity - look.fog.density) * sky.night;
    } else if (scene.fog) {
      scene.fog = null;
    }

    liveLight.night = sky.night;
    liveLight.shafts = sky.sunUp ? sky.shafts : 0;
    liveLight.sunColor.copy(sky.lightColor);
    liveLight.outdoorTint.copy(sky.outdoorTint);
    applyOutdoorTint();

    if (bloom.current) {
      bloom.current.intensity =
        look.bloom.strength + (look.bloom.night - look.bloom.strength) * sky.night;
    }
    if (vignette.current) {
      vignette.current.darkness = look.vignette + (look.vignetteNight - look.vignette) * sky.night;
    }

    // Sunbeams are built from the sun's direction; rebuild them only now and then.
    const step = Math.round(hour / BEAM_STEP_HOURS);
    if (sky.sunUp && step !== lastStep.current) {
      lastStep.current = step;
      onSunMoved(sky.lightDirection);
    }
  });

  const shadowReach = size / 2 + VOXEL_SHADOW_MARGIN;
  return (
    <>
      <hemisphereLight ref={fill} />
      <directionalLight
        ref={sun}
        castShadow
        shadow-mapSize={[VOXEL_SHADOW_MAP_SIZE, VOXEL_SHADOW_MAP_SIZE]}
        shadow-camera-left={-shadowReach}
        shadow-camera-right={shadowReach}
        shadow-camera-top={shadowReach}
        shadow-camera-bottom={-shadowReach}
        shadow-camera-far={size * 4}
        shadow-bias={VOXEL_SHADOW_BIAS}
        shadow-normalBias={VOXEL_SHADOW_NORMAL_BIAS}
      />
    </>
  );
}
