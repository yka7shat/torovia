import { useEffect, useRef } from 'react';

import { useLook } from './lookSetting.js';

/**
 * Torovia: the screen-space part of a look's signature detail, drawn on a
 * see-through canvas over the office (both the 3D and the 2D view): blossom
 * petals drifting through a Storybook afternoon, rain streaking down a Neon
 * Rain night, or the dot-matrix LCD grid of the Retro Handheld. Cedar has no
 * overlay at all, so the original office is untouched.
 */
export function LookOverlay() {
  const look = useLook();
  const mode = look.signature;
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (mode === 'none') return;
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cssW = 1;
    let cssH = 1;
    let raf = 0;
    const resize = (): void => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cssW = Math.max(1, rect.width);
      cssH = Math.max(1, rect.height);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (mode === 'retro-handheld') paintRetro(ctx, cssW, cssH);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    if (mode === 'storybook') {
      const petals = makePetals(cssW, cssH);
      const start = performance.now();
      const frame = (now: number): void => {
        paintStorybook(ctx, cssW, cssH, petals, (now - start) / 1000);
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    } else if (mode === 'neon-rain') {
      const drops = makeRain(cssW, cssH);
      const start = performance.now();
      const frame = (now: number): void => {
        paintNeonRain(ctx, cssW, cssH, drops, (now - start) / 1000);
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    }

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [mode]);

  if (mode === 'none') return null;
  return (
    <canvas
      ref={ref}
      data-testid="look-overlay"
      data-look-overlay={mode}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
}

function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ── Storybook: blossom petals and a soft paper-edge warm glow ────────────────

interface Petal {
  x: number;
  y: number;
  size: number;
  fall: number;
  drift: number;
  sway: number;
  phase: number;
  spin: number;
  color: string;
}

const PETAL_COLORS = ['#ffd3de', '#fff1e4', '#ffc0cf', '#f6dcff', '#ffe6c8'];

function makePetals(w: number, h: number): Petal[] {
  const rand = random(11);
  return Array.from({ length: 34 }, () => ({
    x: rand() * (w + 120),
    y: rand() * (h + 120),
    size: 4 + rand() * 5,
    fall: 16 + rand() * 26,
    drift: 10 + rand() * 22,
    sway: 14 + rand() * 24,
    phase: rand() * Math.PI * 2,
    spin: (rand() - 0.5) * 2.4,
    color: PETAL_COLORS[Math.floor(rand() * PETAL_COLORS.length) % PETAL_COLORS.length],
  }));
}

function paintStorybook(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  petals: Petal[],
  t: number,
): void {
  ctx.clearRect(0, 0, w, h);
  // Warm paper edge: a soft honey-brown halo around the page.
  const edge = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.52,
    w / 2,
    h / 2,
    Math.max(w, h) * 0.78,
  );
  edge.addColorStop(0, 'rgba(255, 233, 207, 0)');
  edge.addColorStop(1, 'rgba(255, 214, 170, 0.22)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, w, h);
  // A thin painted cream border, like the edge of a picture-book plate.
  ctx.strokeStyle = 'rgba(255, 246, 228, 0.75)';
  ctx.lineWidth = 3;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  for (const p of petals) {
    const y = ((p.y + t * p.fall) % (h + 120)) - 60;
    const x =
      ((((p.x + t * p.drift + Math.sin(t * 0.9 + p.phase) * p.sway) % (w + 120)) + w + 120) %
        (w + 120)) -
      60;
    const angle = p.phase + t * p.spin;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-p.size * 0.25, -p.size * 0.1, p.size * 0.4, p.size * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ── Neon Rain: fast cyan rain streaks and wet neon haze along the bottom ─────

interface Drop {
  x: number;
  y: number;
  len: number;
  speed: number;
  width: number;
  color: string;
}

const DROP_COLORS = [
  'rgba(175, 230, 255, 0.55)',
  'rgba(140, 210, 255, 0.4)',
  'rgba(255, 150, 220, 0.38)',
];

function makeRain(w: number, h: number): Drop[] {
  const rand = random(23);
  return Array.from({ length: 120 }, (_, i) => ({
    x: rand() * (w + 160),
    y: rand() * (h + 160),
    len: 14 + rand() * 26,
    speed: 620 + rand() * 760,
    width: 1 + rand() * 1.1,
    color: DROP_COLORS[i % DROP_COLORS.length],
  }));
}

function paintNeonRain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  drops: Drop[],
  t: number,
): void {
  ctx.clearRect(0, 0, w, h);
  // Wet-street glow: cyan and pink light pooling along the bottom of the view.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const haze = (cx: number, color: string): void => {
    const g = ctx.createRadialGradient(
      cx * w,
      h * 0.98,
      0,
      cx * w,
      h * 0.98,
      Math.max(w * 0.32, h * 0.28),
    );
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, h * 0.55, w, h * 0.45);
  };
  const flicker = 0.82 + 0.18 * Math.sin(t * 2.1);
  haze(0.2, `rgba(70, 235, 255, ${0.22 * flicker})`);
  haze(0.78, `rgba(255, 80, 200, ${0.22 * (2 - flicker) * 0.85})`);
  ctx.restore();

  // Rain: slanted streaks falling fast toward the bottom-left.
  ctx.save();
  ctx.lineCap = 'round';
  const slant = 0.18;
  for (const d of drops) {
    const y = ((d.y + t * d.speed) % (h + 160)) - 80;
    const x = ((((d.x + (y - d.y) * -slant) % (w + 160)) + w + 160) % (w + 160)) - 80;
    ctx.strokeStyle = d.color;
    ctx.lineWidth = d.width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + d.len * slant, y + d.len);
    ctx.stroke();
  }
  ctx.restore();
}

// ── Retro Handheld: dot-matrix LCD grid and glass glare ──────────────────────

function paintRetro(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
  // Dot-matrix: a dark cell wall every 3 CSS pixels both ways.
  ctx.fillStyle = 'rgba(11, 26, 14, 0.1)';
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
  for (let x = 0; x < w; x += 3) ctx.fillRect(x, 3 - 1, 1, h);
  // Scanline shimmer every 6 pixels.
  ctx.fillStyle = 'rgba(11, 26, 14, 0.06)';
  for (let y = 2; y < h; y += 6) ctx.fillRect(0, y, w, 1);
  // Glass glare in the top-left corner, like a pocket console held to the light.
  const glare = ctx.createLinearGradient(0, 0, w * 0.35, h * 0.3);
  glare.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
  glare.addColorStop(0.35, 'rgba(255, 255, 255, 0.03)');
  glare.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glare;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w * 0.34, 0);
  ctx.lineTo(0, h * 0.5);
  ctx.closePath();
  ctx.fill();
}
