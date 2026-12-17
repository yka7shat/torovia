import { describe, expect, it } from 'vitest';

import { OFFICE_MIN_WIDTH_PX, TERMINAL_DRAWER_MIN_WIDTH_PX } from '../src/constants.js';
import { clampDrawerWidth } from '../src/hooks/drawerWidth.js';

describe('clampDrawerWidth and the office minimum', () => {
  it('stops a drag where the office would get narrower than its minimum', () => {
    expect(clampDrawerWidth(5000, 1440)).toBe(1440 - OFFICE_MIN_WIDTH_PX);
    // the open conversation sidebar takes its width from the same row
    expect(clampDrawerWidth(5000, 1440, 260)).toBe(1440 - 260 - OFFICE_MIN_WIDTH_PX);
  });

  it('leaves a narrower drawer alone', () => {
    expect(clampDrawerWidth(520, 1440, 260)).toBe(520);
  });

  it('keeps the drawer its own minimum on a window too small for both', () => {
    expect(clampDrawerWidth(5000, 800)).toBe(TERMINAL_DRAWER_MIN_WIDTH_PX);
    expect(clampDrawerWidth(100, 800, 260)).toBe(TERMINAL_DRAWER_MIN_WIDTH_PX);
  });
});
