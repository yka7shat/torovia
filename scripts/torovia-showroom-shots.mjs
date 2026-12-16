#!/usr/bin/env node
/**
 * Torovia: pictures of an office layout in the browser, for design reviews.
 *
 *   node scripts/torovia-showroom-shots.mjs docs/torovia/shots [office] [room...]
 *
 * Opens the dev server on 127.0.0.1:5199 (start it first) in headless Chrome,
 * once per scene, and writes:
 *   2d.png                       the flat 2D office
 *   3d-overhead-noon.png         the voxel office from above at 12:00
 *   3d-overhead-golden.png       17:00
 *   3d-overhead-night.png        21:00
 *   3d-side-noon.png             the side view at 12:00
 *   3d-side-golden.png           17:00
 *   3d-side-night.png            21:00
 *
 * With `office` and one or more room names, it also clicks each room in the
 * room list and repeats the 3D scenes framed on that room:
 *   room-<slug>-3d-overhead-noon.png, room-<slug>-3d-side-night.png, ...
 *
 * `office` is the name used with ?office= (default: no option, the live layout).
 * Demo agents are injected so the room isn't empty, matching speed-probe.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { chromium } from 'playwright';

const outDir = process.argv[2] ?? 'docs/torovia/shots';
const office = process.argv[3];
const rooms = process.argv.slice(4);
mkdirSync(outDir, { recursive: true });

const port = process.env.TOROVIA_PORT ?? '5199';
const url = new URL(`http://127.0.0.1:${port}/`);
if (office) url.searchParams.set('office', office);

const slug = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=metal', '--enable-gpu'],
});

async function shoot({ name, view, camera, hour, room }) {
  const page = await browser.newPage({
    // The 2D office draws at 1:1 and is panned, so give it a wider window.
    viewport: view ? { width: 1500, height: 900 } : { width: 2200, height: 1400 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(
    ({ view, camera, hour }) => {
      localStorage.setItem('torovia.voxelView', view ? '1' : '0');
      localStorage.setItem('torovia.voxelCamera', camera);
      localStorage.setItem('torovia.voxelTime', String(hour));
    },
    { view, camera, hour },
  );
  await page.goto(url.href);
  if (view) {
    await page.getByTestId('voxel-office').waitFor({ timeout: 60000 });
    if (room) {
      await page.getByText(room, { exact: true }).first().click();
      await page.waitForTimeout(2500);
    }
    await page.waitForTimeout(3000);
  } else {
    await page.waitForTimeout(4500);
  }
  await page.screenshot({ path: join(outDir, `${name}.png`) });
  if (errors.length) console.warn(`${name}: ${errors.slice(0, 2).join(' | ')}`);
  await page.close();
}

try {
  const shots = [
    { name: '2d', view: false, camera: 'dollhouse', hour: 12 },
    { name: '3d-overhead-noon', view: true, camera: 'dollhouse', hour: 12 },
    { name: '3d-overhead-golden', view: true, camera: 'dollhouse', hour: 17 },
    { name: '3d-overhead-night', view: true, camera: 'dollhouse', hour: 21 },
    { name: '3d-side-noon', view: true, camera: 'side', hour: 12 },
    { name: '3d-side-golden', view: true, camera: 'side', hour: 17 },
    { name: '3d-side-night', view: true, camera: 'side', hour: 21 },
  ];
  for (const shot of shots) await shoot(shot);
  for (const room of rooms) {
    for (const camera of ['dollhouse', 'side']) {
      for (const [label, hour] of [
        ['noon', 12],
        ['golden', 17],
        ['night', 21],
      ]) {
        await shoot({
          name: `room-${slug(room)}-3d-${camera}-${label}`,
          view: true,
          camera,
          hour,
          room,
        });
      }
    }
  }
} finally {
  await browser.close();
}
console.log(`Wrote ${join(outDir, '*.png')}`);
