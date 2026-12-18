import { useFrame, useThree } from '@react-three/fiber';
import type { BloomEffect, BrightnessContrastEffect, VignetteEffect } from 'postprocessing';
import { type RefObject, useRef } from 'react';
import { Color, type DirectionalLight, type HemisphereLight } from 'three';

import {
  VOXEL_BLOOM_NIGHT_STRENGTH,
  VOXEL_DAY_VIGNETTE,
  VOXEL_OUTDOOR_DAY_DIM,
  VOXEL_OUTDOOR_DESATURATE,
  VOXEL_SHADOW_BIAS,
  VOXEL_SHADOW_MAP_SIZE,
  VOXEL_SHADOW_MARGIN,
  VOXEL_SHADOW_NORMAL_BIAS,
  VOXEL_SUN_DAY_SCALE,
  VOXEL_SURROUND_COLOR,
  VOXEL_SURROUND_MIX,
} from '../../constants.js';
import type { Vec3 } from '../cameraFit.js';
import { getStyleTheme } from '../styles/styleTheme.js';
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
  /** Torovia: the final grade, moved toward the style's night grade after dark. */
  grade?: RefObject<BrightnessContrastEffect | null>;
}

/** Re-aim the sunbeams every this many hours of sun movement (10 minutes). */
const BEAM_STEP_HOURS = 1 / 6;

/**
 * Torovia: the sun (or moon) and the sky light for the time of day, updated
 * every frame without re-rendering React. Also tells the rest of the office how
 * dark it is (liveLight), so lamps and windows can glow.
 */
const surround = new Color(VOXEL_SURROUND_COLOR);
const greyTint = new Color();

export function Sky({ size, onSunMoved, bloom, vignette, grade }: SkyProps) {
  const sun = useRef<DirectionalLight>(null);
  const fill = useRef<HemisphereLight>(null);
  const scene = useThree((state) => state.scene);
  const lastStep = useRef<number | null>(null);

  // The style's day-time glow and lens edge (the scene is rebuilt when style changes).
  const realLights = getStyleTheme().realLights;
  const base = {
    bloom: getStyleTheme().post.bloomStrength,
    vignette: getStyleTheme().post.vignette,
  };
  const { post, night: nightLook } = getStyleTheme();

  useFrame(() => {
    const hour = currentHour();
    const sky = skyAt(hour);

    const light = sun.current;
    if (light) {
      light.position.set(
        sky.lightDirection[0] * size,
        sky.lightDirection[1] * size,
        sky.lightDirection[2] * size,
      );
      light.color.copy(sky.lightColor);
      // Round 11: a slightly softer sun, so the office doesn't wash out.
      light.intensity = sky.lightIntensity * VOXEL_SUN_DAY_SCALE;
    }
    const hemi = fill.current;
    if (hemi) {
      hemi.color.copy(sky.fillSky);
      hemi.groundColor.copy(sky.fillGround);
      // With real room lights, the flat fill dims at night so lamps model the
      // furniture with real light and shade.
      hemi.intensity = sky.fillIntensity * (realLights ? 1 - nightLook.fillDim * sky.night : 1);
    }
    // Round 11: by day the world past the plot falls away into a deep surround,
    // so the eye goes to the office, not the sky.
    const day = 1 - sky.night;
    if (scene.background instanceof Color) {
      scene.background.copy(sky.background).lerp(surround, VOXEL_SURROUND_MIX * day);
    }

    liveLight.night = sky.night;
    liveLight.shafts = sky.sunUp ? sky.shafts : 0;
    liveLight.sunColor.copy(sky.lightColor);
    // Round 11: outdoors is dimmer and greyer than the office by day.
    liveLight.outdoorTint.copy(sky.outdoorTint);
    const grey =
      0.2126 * liveLight.outdoorTint.r +
      0.7152 * liveLight.outdoorTint.g +
      0.0722 * liveLight.outdoorTint.b;
    liveLight.outdoorTint
      .lerp(greyTint.setScalar(grey), VOXEL_OUTDOOR_DESATURATE * day)
      .multiplyScalar(1 - VOXEL_OUTDOOR_DAY_DIM * day);
    applyOutdoorTint();

    if (bloom.current) {
      bloom.current.intensity = base.bloom + (VOXEL_BLOOM_NIGHT_STRENGTH - base.bloom) * sky.night;
    }
    if (vignette.current) {
      vignette.current.darkness = base.vignette + 0.08 * sky.night + VOXEL_DAY_VIGNETTE * day;
    }
    if (grade?.current) {
      grade.current.brightness = post.brightness + nightLook.brightness * sky.night;
      grade.current.contrast = post.contrast + nightLook.contrast * sky.night;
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
