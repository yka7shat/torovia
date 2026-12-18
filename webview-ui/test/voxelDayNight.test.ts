import { describe, expect, it } from 'vitest';

import {
  clockText,
  partOfDay,
  skyAt,
  sunDirection,
  sunElevation,
} from '../src/office3d/lighting/dayNight.js';

describe('3D office day and night', () => {
  it('puts the sun high at noon and below the horizon at midnight', () => {
    expect(sunElevation(12.5)).toBeGreaterThan(55);
    expect(sunElevation(0)).toBeLessThan(-20);
    expect(sunElevation(6.25)).toBeCloseTo(0, 5);
  });

  it('rises on the left and sets on the right', () => {
    expect(sunDirection(8)[0]).toBeLessThan(-0.3);
    expect(sunDirection(17)[0]).toBeGreaterThan(0.3);
    for (const hour of [7, 12, 18]) expect(Math.hypot(...sunDirection(hour))).toBeCloseTo(1, 5);
  });

  it('lights the lamps at night and the sunbeams by day', () => {
    const noon = skyAt(12.5);
    const night = skyAt(23);
    expect(noon.sunUp).toBe(true);
    expect(noon.night).toBe(0);
    expect(noon.shafts).toBeGreaterThan(0.3);
    expect(night.sunUp).toBe(false);
    expect(night.night).toBeGreaterThan(0.9);
    expect(night.lightIntensity).toBeLessThan(noon.lightIntensity);
  });

  it('changes smoothly through sunset (no jumps between minutes)', () => {
    let last = skyAt(17).fillIntensity;
    for (let h = 17; h < 21; h += 1 / 60) {
      const now = skyAt(h).fillIntensity;
      expect(Math.abs(now - last)).toBeLessThan(0.05);
      last = now;
    }
  });

  it('names the time', () => {
    expect(clockText(18.7)).toBe('18:42');
    expect(clockText(23.999)).toBe('00:00');
    expect(partOfDay(12.5)).toBe('Midday');
    expect(partOfDay(2)).toBe('Night');
    expect(partOfDay(18)).toBe('Golden hour');
  });
});
