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

import {
  NIGHT_LIGHT_AMBER,
  NIGHT_LIGHT_NEUTRAL,
  NIGHT_LIGHT_WARM,
  PREVIEW_ACCENT,
  PREVIEW_CLEAR,
  PREVIEW_DESK,
  PREVIEW_FLOOR,
  PREVIEW_ITEM,
  PREVIEW_LAMP,
  PREVIEW_SHADOW,
  PREVIEW_SHINE,
  ROOM_LIGHT_COLOR,
} from '../../constants.js';
import type { Shape } from '../world/realMaterials.js';
import { getOfficeStyle, type OfficeStyle } from './officeStyleSetting.js';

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
  /** Pools of lamp light on the floor around lamps. */
  lightPools: boolean;
  /** Real ceiling lights at night (every style now; kept so a style can opt out). */
  realLights: boolean;
  /** Reflected surroundings' strength by day. */
  environment: number;
  post: {
    aoRadius: number;
    aoIntensity: number;
    bloomThreshold: number;
    bloomStrength: number;
    vignette: number;
    /** A light grade on the final image: -0.1 (softer) to 0.1 (punchier). */
    contrast: number;
    /** A light grade on the final image: lift (+) or deepen (-) every tone. */
    brightness: number;
    /**
     * Round 9: the one effect that makes the style unmistakable:
     * - clean: neutral tone mapping, no grain (Minimal);
     * - photo: AgX film tone mapping and fine grain (Realistic);
     * - miniature: tilt-shift blur at the top and bottom, like a toy model (Clay);
     * - pixel: the whole frame drawn in crisp pixels (Blocky).
     */
    look: 'clean' | 'photo' | 'miniature' | 'pixel';
  };
  /**
   * Torovia: how night looks in this style, so the four nights differ.
   * Light only: material and furniture colours never change.
   */
  night: {
    /** Room lights' strength (1: as built). */
    lights: number;
    /** Room lights' colour: warm or neutral white. */
    lightColor: string;
    /** How much the flat sky fill dims at full night (0: not at all, 1: off). */
    fillDim: number;
    /** Added to the final grade at full night. */
    contrast: number;
    brightness: number;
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
  lightPools: true,
  realLights: true,
  environment: 0.45,
  post: {
    aoRadius: 0.5,
    aoIntensity: 2.1,
    bloomThreshold: 1.0,
    bloomStrength: 0.4,
    vignette: 0.24,
    // Round 7: a deeper, photographic grade so it stands apart from Minimal.
    // Round 9: AgX film tone mapping greys the image a little; more contrast puts the depth back.
    contrast: 0.16,
    brightness: -0.02,
    look: 'photo',
  },
  // Warm lamps in a darker room: deep, cosy contrast.
  night: {
    lights: 1.15,
    lightColor: NIGHT_LIGHT_WARM,
    fillDim: 0.6,
    contrast: 0.1,
    brightness: -0.02,
  },
};

// ── Minimal: the same office, calmer ──────────────────────────────

/**
 * Realistic's materials, calmed: the real grain, weave and brick stay (a
 * quarter faded toward their own average, so nothing reads busy or fake),
 * rounded edges stay, and every surface is satin: no varnish, lacquer or
 * chrome shine to catch the eye.
 */
function minimalSurface(material: Material): void {
  if (isGlassy(material) || !(material instanceof MeshStandardMaterial)) return;
  if (material.map) material.map = redraw(material.map, 'calm') ?? material.map;
  material.roughness = Math.max(material.roughness, 0.5);
  material.metalness *= 0.6;
  if (material instanceof MeshPhysicalMaterial) {
    material.clearcoat = 0;
    material.sheen *= 0.6;
  }
  material.needsUpdate = true;
}

const MINIMAL: StyleTheme = {
  surface: minimalSurface,
  shape: sameShape,
  clutter: false,
  wallArt: false,
  lightPools: false,
  realLights: true,
  environment: 0.5,
  post: {
    // Soft, wide contact shadows; no glare; a clean, light frame.
    aoRadius: 0.65,
    aoIntensity: 1.7,
    bloomThreshold: 1.0,
    bloomStrength: 0.08,
    vignette: 0.08,
    contrast: 0,
    brightness: 0.02,
    look: 'clean',
  },
  // Bright, even, neutral light: everything stays easy to read.
  night: {
    lights: 1.45,
    lightColor: NIGHT_LIGHT_NEUTRAL,
    fillDim: 0.15,
    contrast: -0.04,
    brightness: 0.05,
  },
};

// ── Clay: the same office, as a soft matte model ──────────────────

const redrawn = new Map<string, CanvasTexture>();

/**
 * A texture redrawn for a look, keeping its average colour:
 * - flat: one pixel of its average colour (Clay: no grain at all);
 * - calm: a quarter faded toward its average (Minimal);
 * - pixel: shrunk to 64 pixels and shown as crisp blocks (Blocky).
 * Wrapping, repeat and colour space are kept, so it maps exactly as before.
 */
function redraw(texture: Texture, mode: 'flat' | 'calm' | 'pixel'): CanvasTexture | null {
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
    if (mode === 'calm') {
      out.globalAlpha = 0.25;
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
  // Every edge soft, like modelled clay: no hard boxes.
  shape: (shape) => (shape === 'box' ? 'round' : shape),
  clutter: true,
  wallArt: true,
  lightPools: true,
  realLights: true,
  environment: 0.32,
  post: {
    // Round 7: wide, soft contact shadows and a lifted, matte grade: clay, not plastic.
    aoRadius: 1.35,
    aoIntensity: 2.6,
    bloomThreshold: 1.0,
    bloomStrength: 0.2,
    vignette: 0.14,
    contrast: -0.05,
    brightness: 0.03,
    look: 'miniature',
  },
  // Soft, as before: a gentle warm glow.
  night: { lights: 1, lightColor: ROOM_LIGHT_COLOR, fillDim: 0.4, contrast: 0, brightness: 0 },
};

// ── Blocky: the same office, built from blocks ────────────────────

/** Every part a sharp box, every texture chunky pixels; colours unchanged. */
function blockySurface(material: Material): void {
  if (isGlassy(material) || !(material instanceof MeshStandardMaterial)) return;
  if (material.map) material.map = redraw(material.map, 'pixel') ?? material.map;
  material.roughness = Math.max(material.roughness, 0.8);
  material.metalness *= 0.5;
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
  lightPools: true,
  realLights: true,
  environment: 0.28,
  post: {
    // Deep voxel corners, a warm glow on lamps and screens, a punchy grade.
    aoRadius: 0.75,
    aoIntensity: 2.6,
    bloomThreshold: 0.9,
    bloomStrength: 0.6,
    vignette: 0.3,
    contrast: 0.08,
    brightness: 0,
    look: 'pixel',
  },
  // Amber lamps and strong contrast, like a lit voxel game at night.
  night: {
    lights: 1.2,
    lightColor: NIGHT_LIGHT_AMBER,
    fillDim: 0.65,
    contrast: 0.12,
    brightness: -0.03,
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

// ── Previews for the style menu ────────────────────────────────────

const previews = new Map<OfficeStyle, string>();
let previewFloor: CanvasTexture | null = null;

/**
 * A small picture of a style: a piece of the office's real oak floor, put
 * through that style's own surface treatment, with a desk drawn the way the
 * style draws it (rounded or sharp, glossy, matte or pixel). Made once.
 */
export function stylePreview(style: OfficeStyle, makeFloor: () => CanvasTexture): string {
  const cached = previews.get(style);
  if (cached) return cached;
  previewFloor ??= makeFloor();
  const floor =
    style === 'clay'
      ? redraw(previewFloor, 'flat')
      : style === 'minimal'
        ? redraw(previewFloor, 'calm')
        : style === 'blocky'
          ? redraw(previewFloor, 'pixel')
          : previewFloor;
  const image = (floor ?? previewFloor).image as HTMLCanvasElement;
  const w = 132;
  const h = 72;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  if (!g) return '';
  g.imageSmoothingEnabled = style !== 'blocky';
  // A quarter of the floor texture (one metre), stretched over the swatch.
  g.drawImage(image, 0, 0, image.width / 4, image.height / 4, 0, 0, w, h);
  // The texture is neutral; the office tints it, so tint the swatch the same.
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = PREVIEW_FLOOR;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
  if (style === 'realistic') {
    // A warm pool of lamplight on the floor.
    const pool = g.createRadialGradient(108, 58, 2, 108, 58, 40);
    pool.addColorStop(0, PREVIEW_LAMP);
    pool.addColorStop(1, PREVIEW_CLEAR);
    g.fillStyle = pool;
    g.fillRect(0, 0, w, h);
  }
  const round = style === 'blocky' ? 0 : style === 'clay' ? 12 : 5;
  const desk = { x: 30, y: 18, w: 72, h: 34 };
  // Contact shadow: soft for most, a hard block for Blocky.
  g.fillStyle = PREVIEW_SHADOW;
  if (style === 'blocky') g.fillRect(desk.x + 5, desk.y + 6, desk.w, desk.h);
  else {
    g.filter = style === 'minimal' ? 'blur(6px)' : 'blur(4px)';
    roundRect(g, desk.x + 3, desk.y + 6, desk.w, desk.h, round);
    g.filter = 'none';
  }
  g.fillStyle = PREVIEW_DESK;
  roundRect(g, desk.x, desk.y, desk.w, desk.h, round);
  if (style === 'realistic') {
    // Varnish: a soft highlight across the top.
    const shine = g.createLinearGradient(desk.x, desk.y, desk.x + desk.w, desk.y + desk.h);
    shine.addColorStop(0, PREVIEW_SHINE);
    shine.addColorStop(0.5, PREVIEW_CLEAR);
    g.fillStyle = shine;
    roundRect(g, desk.x, desk.y, desk.w, desk.h, round);
  }
  if (style !== 'minimal') {
    // Desk things (a laptop and a mug); Minimal keeps a clear desk.
    g.fillStyle = PREVIEW_ITEM;
    const r = style === 'blocky' ? 0 : style === 'clay' ? 4 : 2;
    roundRect(g, desk.x + 12, desk.y + 9, 24, 15, r);
    g.fillStyle = PREVIEW_ACCENT;
    roundRect(g, desk.x + 50, desk.y + 12, 9, 9, style === 'blocky' ? 0 : 5);
  }
  const url = canvas.toDataURL();
  previews.set(style, url);
  return url;
}

function roundRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}
