import { describe, expect, it } from 'vitest';

import { DEFAULT_LOOK_ID, RETRO_PALETTE, TOROVIA_LOOKS } from '../src/constants.js';
import {
  contrastRatio,
  gradeHex,
  groundHex,
  isIdentityGrade,
  lookCssFilter,
  lookCssVars,
  shiftColorValue,
} from '../src/lookStyle.js';

describe('office looks', () => {
  it('ships four looks with Cedar as the default', () => {
    expect(DEFAULT_LOOK_ID).toBe('cedar');
    expect(TOROVIA_LOOKS.map((look) => look.id)).toEqual([
      'cedar',
      'storybook',
      'neon-rain',
      'retro-handheld',
    ]);
    for (const look of TOROVIA_LOOKS) {
      expect(look.name.length).toBeGreaterThan(0);
      expect(look.mood.length).toBeGreaterThan(0);
      expect(look.signatureDetail.length).toBeGreaterThan(0);
      expect(look.skyKeys.length).toBeGreaterThan(1);
    }
  });

  it('leaves Cedar exactly alone', () => {
    const cedar = TOROVIA_LOOKS[0];
    expect(isIdentityGrade(cedar.floorGrade)).toBe(true);
    expect(gradeHex('#5e4330', cedar.floorGrade)).toBe('#5e4330');
    expect(groundHex('#4f8f3a', cedar)).toBe('#4f8f3a');
    expect(lookCssFilter(cedar)).toBe('none');
    expect(lookCssVars(cedar)['--color-bg']).toBe('#1e1e2e');
  });

  it('grades each other look and remaps its grounds', () => {
    for (const look of TOROVIA_LOOKS.slice(1)) {
      expect(lookCssFilter(look)).not.toBe('none');
      expect(look.floorGrade).not.toEqual({ hue: 0, sat: 1, bright: 1 });
      expect(look.palette === null || look.palette.length >= 12).toBe(true);
    }
    const storybook = TOROVIA_LOOKS[1];
    expect(groundHex('#4f8f3a', storybook)).toBe('#8fcf8a');
    expect(gradeHex('#888888', { hue: 0, sat: 1, bright: 1.5 })).not.toBe('#888888');
  });

  it('shifts 2D layout colours without leaving their ranges', () => {
    const shifted = shiftColorValue({ h: 350, s: 95, b: 80, c: -5 }, [20, 10, -30]);
    expect(shifted).toEqual({ h: 10, s: 100, b: 50, c: -5 });
  });

  it('keeps every panel readable (WCAG AA body text)', () => {
    for (const look of TOROVIA_LOOKS) {
      const body = contrastRatio(look.panel.textSolid, look.panel.bg);
      const active = contrastRatio(look.panel.textSolid, look.panel.btnBg);
      expect(body, `${look.id} text on bg`).toBeGreaterThanOrEqual(4.5);
      expect(active, `${look.id} text on buttons`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('gives the handheld a strict 16-colour palette', () => {
    const retro = TOROVIA_LOOKS.find((look) => look.id === 'retro-handheld');
    expect(retro?.palette).toBe(RETRO_PALETTE);
    expect(RETRO_PALETTE).toHaveLength(16);
    expect(new Set(RETRO_PALETTE).size).toBe(16);
    // 0.62 renders the 3D view at handheld resolution, then CSS scales it up.
    expect(retro?.dpr).toBe(0.62);
    expect(retro?.pixelated).toBe(true);
  });
});
