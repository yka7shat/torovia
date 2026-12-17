// Torovia: opens the 3D office (demo data) in headless Chrome, measures it and
// prints one JSON line. Run through scripts/speed_test.py, which starts the
// preview and sums up the results.
import { chromium } from 'playwright';

const { url, hour, agents, runs, uncapped, shot, settle } = JSON.parse(process.argv[2]);
const args = ['--use-angle=metal', '--enable-gpu'];
if (uncapped) args.push('--disable-gpu-vsync', '--disable-frame-rate-limit');

/** Runs in the page: frames a second and draw calls a frame over `length` ms. */
const measure = (length) =>
  new Promise((resolve) => {
    let frames = 0;
    const draws = window.__draws ?? 0;
    const start = performance.now();
    const tick = () => {
      frames++;
      const ms = performance.now() - start;
      if (ms < length) requestAnimationFrame(tick);
      else
        resolve({
          fps: (frames * 1000) / ms,
          draws: Math.round(((window.__draws ?? 0) - draws) / frames),
        });
    };
    requestAnimationFrame(tick);
  });

const browser = await chromium.launch({ channel: 'chrome', headless: true, args });
try {
  // An empty page first: if Chrome itself is limiting frames (its Energy Saver
  // does on a low battery), the office can't be blamed for a low number.
  const blank = await browser.newPage();
  const { fps: limit } = await blank.evaluate(measure, 1500);
  await blank.close();
  const page = await browser.newPage({
    viewport: { width: 1500, height: 860 },
    deviceScaleFactor: 2,
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript((time) => {
    localStorage.setItem('torovia.voxelView', '1');
    localStorage.setItem('torovia.voxelCamera', 'dollhouse');
    localStorage.setItem('torovia.voxelTime', time);
    window.__draws = 0;
    const gl = WebGL2RenderingContext.prototype;
    for (const name of [
      'drawElements',
      'drawArrays',
      'drawElementsInstanced',
      'drawArraysInstanced',
    ]) {
      const draw = gl[name];
      gl[name] = function (...a) {
        window.__draws++;
        return draw.apply(this, a);
      };
    }
  }, String(hour));
  await page.goto(url);
  await page.getByTestId('voxel-office').waitFor({ timeout: 60000 });
  await page.waitForTimeout(5000);
  await page.evaluate((n) => {
    const send = (data) => window.dispatchEvent(new MessageEvent('message', { data }));
    for (let id = 101; id < 101 + n; id++) {
      send({ type: 'agentCreated', id, directoryName: 'demo' });
      if (id % 3 !== 0)
        send({
          type: 'agentToolStart',
          id,
          toolId: `t${id}`,
          status: id % 2 ? 'Reading App.tsx' : 'Editing styles.css',
        });
    }
  }, agents);
  await page.waitForTimeout(settle * 1000);
  const samples = [];
  for (let i = 0; i < runs; i++) samples.push(await page.evaluate(measure, 3000));
  if (shot) await page.screenshot({ path: shot });
  console.log(JSON.stringify({ limit, samples, errors: errors.slice(0, 3) }));
} finally {
  await browser.close();
}
