#!/usr/bin/env node
/**
 * Torovia: one 2D and two 3D pictures of each named office, for the office
 * gallery (docs/torovia/gallery/).
 *
 *   node scripts/torovia-gallery-shots.mjs <outDir> <office> [office...]
 *
 * Start the dev server first (cd webview-ui && npx vite --port 5199). Works on
 * machines without a GPU (software WebGL), so it is slower than
 * torovia-showroom-shots.mjs but runs anywhere. Writes, per office:
 *   <office>-2d.png, <office>-3d-golden.png, <office>-3d-night.png
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { chromium } from 'playwright';

const [outDir, ...offices] = process.argv.slice(2);
if (!outDir || offices.length === 0) {
  console.error('usage: torovia-gallery-shots.mjs <outDir> <office> [office...]');
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });
const port = process.env.TOROVIA_PORT ?? '5199';
const only = process.env.TOROVIA_SHOTS; // optional: "2d" or "3d"

const browser = await chromium.launch({
  // TOROVIA_CHROME: a Chrome binary to use instead of Playwright's own.
  ...(process.env.TOROVIA_CHROME ? { executablePath: process.env.TOROVIA_CHROME } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

async function shoot(office, name, { view, hour, camera }) {
  const page = await browser.newPage({
    viewport: view ? { width: 1400, height: 860 } : { width: 1800, height: 1100 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(
    ({ view, hour, camera }) => {
      localStorage.setItem('torovia.voxelView', view ? '1' : '0');
      localStorage.setItem('torovia.voxelCamera', camera);
      localStorage.setItem('torovia.voxelTime', String(hour));
    },
    { view, hour, camera },
  );
  const url = new URL(`http://127.0.0.1:${port}/`);
  url.searchParams.set('office', office);
  await page.goto(url.href);
  if (view) {
    await page.getByTestId('voxel-office').waitFor({ timeout: 90000 });
    await page.waitForTimeout(9000);
  } else {
    await page.waitForTimeout(5000);
  }
  const file = join(outDir, `${office}-${name}.png`);
  await page.screenshot({ path: file });
  console.log(`${file}${errors.length ? `  errors: ${errors.slice(0, 2).join(' | ')}` : ''}`);
  await page.close();
}

for (const office of offices) {
  if (only !== '3d') await shoot(office, '2d', { view: false, hour: 12, camera: 'overhead' });
  if (only !== '2d') {
    await shoot(office, '3d-golden', { view: true, hour: 17, camera: 'overhead' });
    await shoot(office, '3d-night', { view: true, hour: 21, camera: 'overhead' });
  }
}
await browser.close();
