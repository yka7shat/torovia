#!/usr/bin/env node
/**
 * Torovia: pictures of each office look, for design reviews.
 *
 *   node scripts/torovia-look-shots.mjs [outDir]
 *
 * Opens the dev server on 127.0.0.1:5196 (start it first) in headless Chrome,
 * once per look, and writes:
 *   <look>-2d.png            the flat 2D office
 *   <look>-3d-noon.png       the voxel office from above at 12:00
 *   <look>-3d-night.png      the voxel office from above at 21:00
 *   <look>-3d-side-noon.png  the side view at 12:00
 *
 * Demo agents are injected so the office isn't empty, matching speed-probe.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { chromium } from 'playwright';

const outDir = process.argv[2] ?? 'docs/torovia/looks';
mkdirSync(outDir, { recursive: true });
const port = process.env.TOROVIA_PORT ?? '5196';
const url = new URL(`http://127.0.0.1:${port}/`);

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=metal', '--enable-gpu'],
});

async function shoot({ name, look, view, camera, hour }) {
  const page = await browser.newPage({
    viewport: view ? { width: 1500, height: 900 } : { width: 2200, height: 1400 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(
    ({ look, view, camera, hour }) => {
      localStorage.setItem('torovia.voxelView', view ? '1' : '0');
      localStorage.setItem('torovia.voxelCamera', camera);
      localStorage.setItem('torovia.voxelTime', String(hour));
      if (look === 'cedar') localStorage.removeItem('torovia.lookStyle');
      else localStorage.setItem('torovia.lookStyle', look);
    },
    { look, view, camera, hour },
  );
  await page.goto(url.href);
  if (view) await page.getByTestId('voxel-office').waitFor({ timeout: 60000 });
  await page.waitForTimeout(view ? 6000 : 4500);
  await page.screenshot({ path: join(outDir, `${name}.png`) });
  if (errors.length) console.warn(`${name}: ${errors.slice(0, 2).join(' | ')}`);
  await page.close();
}

try {
  // Keep in sync with TOROVIA_LOOKS in webview-ui/src/constants.ts.
  for (const look of ['cedar', 'storybook', 'neon-rain', 'retro-handheld']) {
    await shoot({ name: `${look}-2d`, look, view: false, camera: 'dollhouse', hour: 12 });
    await shoot({ name: `${look}-3d-noon`, look, view: true, camera: 'dollhouse', hour: 12 });
    await shoot({ name: `${look}-3d-night`, look, view: true, camera: 'dollhouse', hour: 21 });
    await shoot({ name: `${look}-3d-side-noon`, look, view: true, camera: 'side', hour: 12 });
  }
} finally {
  await browser.close();
}
console.log(`Wrote ${join(outDir, '*.png')}`);
