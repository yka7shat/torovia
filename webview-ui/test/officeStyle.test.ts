import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OFFICE_STYLE_KEY } from '../src/constants.js';

/** A tiny in-memory localStorage, since the tests run in node. */
function stubStorage(initial: Record<string, string> = {}): Map<string, string> {
  const store = new Map(Object.entries(initial));
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  });
  return store;
}

async function freshSetting() {
  vi.resetModules();
  return import('../src/office3d/officeStyleSetting.js');
}

describe('office style setting', () => {
  beforeEach(() => vi.unstubAllGlobals());

  it('starts realistic for a new user', async () => {
    stubStorage();
    const setting = await freshSetting();
    expect(setting.getOfficeStyle()).toBe('realistic');
    expect(setting.isBlocky()).toBe(false);
  });

  it('remembers the chosen style', async () => {
    const store = stubStorage();
    const setting = await freshSetting();
    setting.setOfficeStyle('blocky');
    expect(setting.isBlocky()).toBe(true);
    expect(store.get(OFFICE_STYLE_KEY)).toBe('blocky');
  });

  it('reads a saved style, and ignores a value it does not know', async () => {
    stubStorage({ [OFFICE_STYLE_KEY]: 'blocky' });
    expect((await freshSetting()).getOfficeStyle()).toBe('blocky');
    stubStorage({ [OFFICE_STYLE_KEY]: 'neon' });
    expect((await freshSetting()).getOfficeStyle()).toBe('realistic');
  });

  it('still switches when storage is unavailable', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    const setting = await freshSetting();
    expect(setting.getOfficeStyle()).toBe('realistic');
    setting.setOfficeStyle('blocky');
    expect(setting.getOfficeStyle()).toBe('blocky');
  });
});
