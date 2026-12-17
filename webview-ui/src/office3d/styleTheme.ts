import {
  CanvasTexture,
  Color,
  type Material,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NearestFilter,
  SRGBColorSpace,
  type Texture,
} from 'three';

import { getOfficeStyle } from './officeStyleSetting.js';
import type { Shape } from './realMaterials.js';

/**
 * Tara HQ2: what each office style changes on top of the realistic models.
 *
 * The strict rule (docs/STYLE-RULES-PROMPT.md): one office, one set of colours.
 * Every colour comes from the layout and the furniture code, and no style may
 * change it. A style is only a look: how surfaces feel (gloss, grain, clearcoat),
 * whether desks carry clutter and walls carry art, and the light and camera
 * effects. Even Blocky is the same furniture, drawn as sharp boxes.
 */

export interface StyleTheme {
  /** Changes how a material's surface looks, never its colour. Called on every material. */
  surface(material: Material): void;
  /** The shape a part is drawn as (Blocky makes everything a sharp box). */
  shape(shape: Shape): Shape;
  /** Papers, notes and pens on desks. */
  clutter: boolean;
  /** Paintings, posters, clocks and whiteboards on walls. */
  wallArt: boolean;
  /** Reflected surroundings' strength by day. */
  environment: number;
  post: {
    aoRadius: number;
    aoIntensity: number;
    bloomThreshold: number;
    bloomStrength: number;
    vignette: number;
  };
}

const isGlassy = (m: Material): boolean => m.transparent || m.opacity < 1;

// ── Realistic: everything as built ────────────────────────────────

const sameShape = (shape: Shape): Shape => shape;

const REALISTIC: StyleTheme = {
  surface: () => {},
  shape: sameShape,
  clutter: true,
  wallArt: true,
  environment: 0.42,
  post: {
    aoRadius: 0.45,
    aoIntensity: 1.6,
    bloomThreshold: 1.0,
    bloomStrength: 0.4,
    vignette: 0.22,
  },
};

// ── Minimal: the same office, calmer ──────────────────────────────

/**
 * Same colours; quiet surfaces. Grain, weave and brick are faded two thirds of
 * the way into their own average colour (so the colour stays), satin instead
 * of gloss, crisp square edges, and bright, even, high-key light.
 */
function minimalSurface(material: Material): void {
  if (isGlassy(material) || !(material instanceof MeshStandardMaterial)) return;
  if (material.map) material.map = redraw(material.map, 'quiet') ?? material.map;
  material.roughness = Math.max(material.roughness, 0.6);
  if (material instanceof MeshPhysicalMaterial) {
    material.clearcoat = 0;
    material.sheen *= 0.4;
  }
  material.needsUpdate = true;
}

const MINIMAL: StyleTheme = {
  surface: minimalSurface,
  shape: (shape) => (shape === 'round' ? 'box' : shape),
  clutter: false,
  wallArt: false,
  environment: 0.85,
  post: {
    aoRadius: 0.35,
    aoIntensity: 0.7,
    bloomThreshold: 1.0,
    bloomStrength: 0.15,
    vignette: 0.03,
  },
};

// ── Clay: the same office, as a soft matte model ──────────────────

const redrawn = new Map<string, CanvasTexture>();

/**
 * A texture redrawn for a look, keeping its average colour:
 * - flat: one pixel of its average colour (Clay: no grain at all);
 * - quiet: faded two thirds of the way to its average (Minimal);
 * - pixel: shrunk to 64 pixels and shown as crisp blocks (Blocky).
 * Wrapping, repeat and colour space are kept, so it maps exactly as before.
 */
function redraw(texture: Texture, mode: 'flat' | 'quiet' | 'pixel'): CanvasTexture | null {
  const key = `${texture.uuid}:${mode}`;
  const cached = redrawn.get(key);
  if (cached) return cached;
  const image = texture.image as HTMLCanvasElement | undefined;
  const g = image?.getContext?.('2d');
  if (!image || !g) return null;
  const { data } = g.getImageData(0, 0, image.width, image.height);
  const stride = Math.max(1, Math.floor(data.length / 4 / 4096)) * 4;
  let r = 0;
  let gr = 0;
  let b = 0;
  let n = 0;
  for (let i = 0; i < data.length; i += stride) {
    r += data[i];
    gr += data[i + 1];
    b += data[i + 2];
    n++;
  }
  const average = new Color()
    .setRGB(r / n / 255, gr / n / 255, b / n / 255, SRGBColorSpace)
    .getStyle(SRGBColorSpace);
  const size = mode === 'flat' ? 1 : mode === 'pixel' ? 64 : image.width;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const out = canvas.getContext('2d');
  if (!out) return null;
  if (mode === 'flat') {
    out.fillStyle = average;
    out.fillRect(0, 0, 1, 1);
  } else {
    out.imageSmoothingEnabled = true;
    out.drawImage(image, 0, 0, size, size);
    if (mode === 'quiet') {
      out.globalAlpha = 0.65;
      out.fillStyle = average;
      out.fillRect(0, 0, size, size);
    }
  }
  const next = new CanvasTexture(canvas);
  next.colorSpace = SRGBColorSpace;
  next.wrapS = texture.wrapS;
  next.wrapT = texture.wrapT;
  next.repeat.copy(texture.repeat);
  if (mode === 'pixel') {
    next.magFilter = NearestFilter;
    next.minFilter = NearestFilter;
    next.generateMipmaps = false;
  } else {
    next.anisotropy = texture.anisotropy;
  }
  redrawn.set(key, next);
  return next;
}

/** Matte and smooth: no shine, no metal, no grain; colours unchanged. */
function claySurface(material: Material): void {
  if (isGlassy(material) || !(material instanceof MeshStandardMaterial)) return;
  if (material.map) material.map = redraw(material.map, 'flat') ?? material.map;
  material.roughness = 0.9;
  material.metalness = 0;
  if (material instanceof MeshPhysicalMaterial) {
    material.clearcoat = 0;
    material.sheen = 0;
  }
  material.needsUpdate = true;
}

const CLAY: StyleTheme = {
  surface: claySurface,
  shape: sameShape,
  clutter: true,
  wallArt: true,
  environment: 0.32,
  post: {
    aoRadius: 0.9,
    aoIntensity: 2.6,
    bloomThreshold: 1.0,
    bloomStrength: 0.2,
    vignette: 0.14,
  },
};

// ── Blocky: the same office, built from blocks ────────────────────

/** Every part a sharp box, every texture chunky pixels; colours unchanged. */
function blockySurface(material: Material): void {
  if (isGlassy(material) || !(material instanceof MeshStandardMaterial)) return;
  if (material.map) material.map = redraw(material.map, 'pixel') ?? material.map;
  material.roughness = Math.max(material.roughness, 0.75);
  if (material instanceof MeshPhysicalMaterial) {
    material.clearcoat = 0;
    material.sheen = 0;
  }
  material.needsUpdate = true;
}

const BLOCKY: StyleTheme = {
  surface: blockySurface,
  shape: () => 'box',
  clutter: true,
  wallArt: true,
  environment: 0.25,
  post: {
    aoRadius: 0.6,
    aoIntensity: 2.2,
    bloomThreshold: 0.92,
    bloomStrength: 0.65,
    vignette: 0.38,
  },
};

/** The theme for the current style. */
export function getStyleTheme(): StyleTheme {
  switch (getOfficeStyle()) {
    case 'minimal':
      return MINIMAL;
    case 'clay':
      return CLAY;
    case 'blocky':
      return BLOCKY;
    default:
      return REALISTIC;
  }
}
