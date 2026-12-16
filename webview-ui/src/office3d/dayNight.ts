import { Color } from 'three';

import type { ToroviaLook } from '../constants.js';
import {
  VOXEL_MOON_COLOR,
  VOXEL_MOON_DIRECTION,
  VOXEL_MOON_INTENSITY,
  VOXEL_SKY_KEYS,
  VOXEL_SUN_BACK_LEAN,
  VOXEL_SUN_NOON_ELEVATION_DEG,
  VOXEL_SUN_SINK_PER_HOUR,
  VOXEL_SUNRISE_HOUR,
  VOXEL_SUNSET_HOUR,
} from '../constants.js';
import type { Vec3 } from './cameraFit.js';

/**
 * Torovia: the sky over the 3D office at any hour of the day.
 *
 * The sun rises on the left of the office, arcs over the back and sets on the
 * right, so mornings shine in through the left windows and evenings through the
 * right ones. Its colour and the sky's come from how high it is (golden and red
 * near the horizon, white-gold at noon, blue twilight just after sunset). At
 * night a dim, cool moon takes over the shadows, the outdoors goes deep blue,
 * and the office lamps and screens glow.
 *
 * Pure maths: no drawing, so it is easy to test.
 */

export interface SkyState {
  /** Unit vector pointing toward the light that casts the shadows (sun or moon). */
  lightDirection: Vec3;
  lightColor: Color;
  lightIntensity: number;
  /** The soft light from everywhere: sky colour, ground colour, strength. */
  fillSky: Color;
  fillGround: Color;
  fillIntensity: number;
  background: Color;
  /** Multiplies outdoor things (lawn, siding, trees, street). */
  outdoorTint: Color;
  /** 0 by day, 1 at night: how strongly lamps, screens and windows glow. */
  night: number;
  /** 0-1: how strong the dusty sunbeams through the windows are. */
  shafts: number;
  /** The sun's height above the horizon, in degrees (negative below it). */
  elevation: number;
  /** Whether the shadows come from the sun (false: the moon). */
  sunUp: boolean;
}

/** The hour (0-24, fractional) for a moment in local time. */
export function hourOf(date: Date): number {
  return date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
}

/** How far through the day the sun is: 0 at sunrise, 1 at sunset (outside: <0 or >1). */
function dayProgress(hour: number): number {
  return (hour - VOXEL_SUNRISE_HOUR) / (VOXEL_SUNSET_HOUR - VOXEL_SUNRISE_HOUR);
}

/** The sun's height in degrees: an arc by day, sinking steadily below the horizon by night. */
export function sunElevation(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  const p = dayProgress(h);
  if (p >= 0 && p <= 1) return VOXEL_SUN_NOON_ELEVATION_DEG * Math.sin(Math.PI * p);
  // Hours since sunset (wrapping past midnight) or until sunrise; whichever is nearer.
  const afterSunset = (h - VOXEL_SUNSET_HOUR + 24) % 24;
  const beforeSunrise = (VOXEL_SUNRISE_HOUR - h + 24) % 24;
  return -VOXEL_SUN_SINK_PER_HOUR * Math.min(afterSunset, beforeSunrise);
}

/** Unit vector toward the sun: left (-x) in the morning, right (+x) in the evening. */
export function sunDirection(hour: number): Vec3 {
  const p = Math.min(1, Math.max(0, dayProgress(((hour % 24) + 24) % 24)));
  const elevation = (Math.max(sunElevation(hour), 2) * Math.PI) / 180;
  const across = -Math.cos(Math.PI * p);
  const flat = Math.cos(elevation);
  const v: Vec3 = [across * flat, Math.sin(elevation), -VOXEL_SUN_BACK_LEAN * flat];
  const length = Math.hypot(...v);
  return [v[0] / length, v[1] / length, v[2] / length];
}

const MOON_LENGTH = Math.hypot(...VOXEL_MOON_DIRECTION);
const MOON: Vec3 = [
  VOXEL_MOON_DIRECTION[0] / MOON_LENGTH,
  VOXEL_MOON_DIRECTION[1] / MOON_LENGTH,
  VOXEL_MOON_DIRECTION[2] / MOON_LENGTH,
];

/** The colours as Color objects, made once. */
const KEYS = VOXEL_SKY_KEYS.map((key) => ({
  ...key,
  sunColor: new Color(key.sun),
  fillColor: new Color(key.fill),
  groundColor: new Color(key.ground),
  bgColor: new Color(key.bg),
  tintColor: new Color(key.tint),
}));
const MOON_COLOR = new Color(VOXEL_MOON_COLOR);

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** A look's sky, prepared once: its rows as Colors, moon, and light scales. */
interface SkySetup {
  rows: typeof KEYS;
  moon: Color;
  moonIntensity: number;
  sunScale: number;
  fillScale: number;
}

const CEDAR_SETUP: SkySetup = {
  rows: KEYS,
  moon: MOON_COLOR,
  moonIntensity: VOXEL_MOON_INTENSITY,
  sunScale: 1,
  fillScale: 1,
};
const lookSetups = new Map<string, SkySetup>();

function setupFor(look: ToroviaLook | undefined): SkySetup {
  if (!look) return CEDAR_SETUP;
  let setup = lookSetups.get(look.id);
  if (!setup) {
    setup = {
      rows: look.skyKeys.map((key) => ({
        ...key,
        sunColor: new Color(key.sun),
        fillColor: new Color(key.fill),
        groundColor: new Color(key.ground),
        bgColor: new Color(key.bg),
        tintColor: new Color(key.tint),
      })),
      moon: new Color(look.moonColor),
      moonIntensity: look.moonIntensity,
      sunScale: look.sunScale,
      fillScale: look.fillScale,
    };
    lookSetups.set(look.id, setup);
  }
  return setup;
}

/** The whole sky at an hour of the day (0-24), optionally in a look's own light. */
export function skyAt(hour: number, look?: ToroviaLook): SkyState {
  const setup = setupFor(look);
  const rows = setup.rows;
  const elevation = sunElevation(hour);
  // The two sky rows the sun's height falls between, and how far between.
  let upper = rows.findIndex((key) => key.elevation >= elevation);
  if (upper <= 0) upper = upper === 0 ? 1 : rows.length - 1;
  const a = rows[upper - 1];
  const b = rows[upper];
  const t = smooth(
    Math.min(1, Math.max(0, (elevation - a.elevation) / (b.elevation - a.elevation))),
  );
  const mix = (from: Color, to: Color): Color => from.clone().lerp(to, t);
  const lerp = (from: number, to: number): number => from + (to - from) * t;

  const sunIntensity = lerp(a.sunI, b.sunI);
  // The moon fades in once the sun is well down.
  const moonIntensity =
    setup.moonIntensity * smooth(Math.min(1, Math.max(0, (-elevation - 2) / 10)));
  const sunUp = sunIntensity >= moonIntensity;
  return {
    lightDirection: sunUp ? sunDirection(hour) : MOON,
    lightColor: sunUp ? mix(a.sunColor, b.sunColor) : setup.moon.clone(),
    lightIntensity: sunUp ? sunIntensity * setup.sunScale : moonIntensity,
    fillSky: mix(a.fillColor, b.fillColor),
    fillGround: mix(a.groundColor, b.groundColor),
    fillIntensity: lerp(a.fillI, b.fillI) * setup.fillScale,
    background: mix(a.bgColor, b.bgColor),
    outdoorTint: mix(a.tintColor, b.tintColor),
    night: lerp(a.night, b.night),
    shafts: lerp(a.shafts, b.shafts),
    elevation,
    sunUp,
  };
}

/** A friendly name for the light at an hour, for the clock in the corner. */
export function partOfDay(hour: number): string {
  const elevation = sunElevation(hour);
  const h = ((hour % 24) + 24) % 24;
  const morning = h < 12;
  if (elevation < -12) return 'Night';
  if (elevation < -1) return morning ? 'Blue hour' : 'Twilight';
  if (elevation < 4) return morning ? 'Sunrise' : 'Sunset';
  if (elevation < 14) return morning ? 'Morning light' : 'Golden hour';
  if (h < 11) return 'Morning';
  if (h < 14) return 'Midday';
  return 'Afternoon';
}

/** "18:42" for an hour of the day. */
export function clockText(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  let hh = Math.floor(h);
  let mm = Math.round((h - hh) * 60);
  if (mm === 60) {
    mm = 0;
    hh = (hh + 1) % 24;
  }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
