import {
  HQ2_ALUMINIUM_COLOR,
  HQ2_BRASS_COLOR,
  HQ2_CHROME_COLOR,
  HQ2_COFFEE_COLOR,
  HQ2_KEYCAP_COLOR,
  HQ2_MARBLE_COLOR,
  HQ2_MOUSE_COLOR,
  HQ2_POLISHED_COLOR,
  HQ2_SOIL_COLOR,
  VOXEL_APPLIANCE_COLOR,
  VOXEL_APPLIANCE_SHADE_COLOR,
  VOXEL_ARCADE_MARQUEE_COLOR,
  VOXEL_ARCADE_SCREEN_COLOR,
  VOXEL_BALL_COLOR,
  VOXEL_BEDSHEET_COLOR,
  VOXEL_BRASS_COLOR,
  VOXEL_BURNER_COLOR,
  VOXEL_CABINET_COLOR,
  VOXEL_CABINET_LABEL_COLOR,
  VOXEL_CHAIR_FRAME_COLOR,
  VOXEL_CHART_COLOR,
  VOXEL_CHART_FILL_COLOR,
  VOXEL_CHART_TEXT_COLOR,
  VOXEL_CINEMA_HERO_COLOR,
  VOXEL_CINEMA_HILL_COLOR,
  VOXEL_CINEMA_SKY_COLORS,
  VOXEL_DESK_HEIGHT,
  VOXEL_DUMBBELL_COLORS,
  VOXEL_FLOOR_LAMP_POOL_RADIUS,
  VOXEL_FLOOR_LAMP_POOL_STRENGTH,
  VOXEL_FLOOR_LAMP_SHADE_COLOR,
  VOXEL_FOOSBALL_BLUE,
  VOXEL_FOOSBALL_RED,
  VOXEL_FURNITURE_FALLBACK_COLOR,
  VOXEL_GLASS_NIGHT_COLOR,
  VOXEL_GYM_RED,
  VOXEL_LAMP_BULB_COLOR,
  VOXEL_LAMP_COLOR,
  VOXEL_LAMP_POOL_RADIUS,
  VOXEL_LAMP_POOL_STRENGTH,
  VOXEL_LED_COLORS,
  VOXEL_LINE_WHITE,
  VOXEL_LOGO_POOL_RADIUS,
  VOXEL_LOGO_SLAB_COLOR,
  VOXEL_LOW_TABLE_HEIGHT,
  VOXEL_METAL_COLOR,
  VOXEL_MONITOR_COLOR,
  VOXEL_NEON_COLORS,
  VOXEL_RACK_TRIM_COLOR,
  VOXEL_RING_LIGHT_COLOR,
  VOXEL_RUBBER_COLOR,
  VOXEL_SCREEN_IDLE_COLOR,
  VOXEL_SCREEN_PANEL_COLOR,
  VOXEL_SCREEN_POOL_RADIUS,
  VOXEL_SCREEN_POOL_STRENGTH,
  VOXEL_SCREEN_UI_BG,
  VOXEL_SCREEN_UI_COLORS,
  VOXEL_SEAT_HEIGHT,
  VOXEL_SINK_COLOR,
  VOXEL_SPLASHBACK_COLOR,
  VOXEL_STATUS_LED_COLOR,
  VOXEL_STONE_TOP_COLOR,
  VOXEL_TABLE_TENNIS_COLOR,
  VOXEL_TV_CITY_COLOR,
  VOXEL_TV_FRAME_COLOR,
  VOXEL_TV_SKY_COLORS,
  VOXEL_TV_WINDOW_COLOR,
  VOXEL_WOOD_COLOR,
  VOXEL_WOOD_DARK_COLOR,
  VOXEL_WORKTOP_COLOR,
} from '../../constants.js';
import type { SpriteData } from '../../office/types.js';
import type { Finish, Shape } from '../world/realMaterials.js';

/**
 * Torovia: block models for the office furniture.
 *
 * Each kind of furniture (desk, chair, sofa, plant...) has a small recipe that
 * builds it from boxes, like a voxel model. The colours come from the item's own
 * pixel-art sprite, so a recoloured sofa in the 2D editor is recoloured in 3D too.
 *
 * Models are built facing "front" (toward the camera, +z), centred on their
 * footprint, standing on y = 0. The numbers inside the recipes are the model's
 * shape, the same way the 2D sprites' pixels are their shape.
 */

/** One block of a model. x/z: centre; y: bottom; w/h/d: size (x, y, z). */
export interface ModelBox {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: string;
  /** Glows (drawn unlit), like a switched-on screen. */
  glow?: boolean;
  /** Also throws a baked pool of light on the surface it stands on (lamps, screens). */
  pool?: { radius: number; strength: number; color: string };
  /** Tara HQ2: what the part is made of (default: the furniture kind's usual finish). */
  finish?: Finish;
  /** Tara HQ2: the part's shape (default: a box with softened edges). */
  shape?: Shape;
  /** Tara HQ2: turn around the up axis, in radians (for spokes and angled parts). */
  rotY?: number;
}

/** What a piece of furniture is, as far as the 3D view cares. */
export type FurnitureKind =
  | 'desk'
  | 'filingCabinet'
  | 'foosball'
  | 'reception'
  | 'logoWall'
  | 'lowTable'
  | 'chair'
  | 'cushionedChair'
  | 'stool'
  | 'sofa'
  | 'shelf'
  | 'plant'
  | 'largePlant'
  | 'cactus'
  | 'pot'
  | 'hangingPlant'
  | 'computer'
  | 'mug'
  | 'bin'
  | 'serverRack'
  | 'tv'
  | 'counter'
  | 'fridge'
  | 'lamp'
  | 'officeChair'
  | 'revenueScreen'
  | 'cinemaScreen'
  | 'treadmill'
  | 'dumbbellRack'
  | 'weightBench'
  | 'punchingBag'
  | 'arcade'
  | 'pingPong'
  | 'camera'
  | 'ringLight'
  | 'mic'
  | 'bed'
  | 'floorLamp'
  | 'neonSign'
  | 'beanBag'
  | 'gong'
  | 'wallPicture'
  | 'unknown';

/** Match the furniture's asset id to a kind. Unknown items are shown as a flat picture. */
const KIND_RULES: Array<[RegExp, FurnitureKind]> = [
  [/PAINTING|CLOCK|WHITEBOARD|KANBAN|ACOUSTIC/, 'wallPicture'],
  [/^REVENUE_SCREEN/, 'revenueScreen'],
  [/^FILING_CABINET/, 'filingCabinet'],
  [/^FOOSBALL/, 'foosball'],
  [/^RECEPTION_DESK/, 'reception'],
  [/^LOGO_WALL/, 'logoWall'],
  [/^CINEMA_SCREEN/, 'cinemaScreen'],
  [/^TREADMILL/, 'treadmill'],
  [/^DUMBBELL_RACK/, 'dumbbellRack'],
  [/^WEIGHT_BENCH/, 'weightBench'],
  [/^PUNCHING_BAG/, 'punchingBag'],
  [/^ARCADE/, 'arcade'],
  [/^PING_PONG/, 'pingPong'],
  [/^CAMERA_RIG/, 'camera'],
  [/^RING_LIGHT/, 'ringLight'],
  [/^PODCAST_MIC/, 'mic'],
  [/^BED/, 'bed'],
  [/^FLOOR_LAMP/, 'floorLamp'],
  [/^NEON_SIGN/, 'neonSign'],
  [/^BEAN_BAG/, 'beanBag'],
  [/^GONG/, 'gong'],
  [/^SERVER_RACK/, 'serverRack'],
  [/^TV_CONSOLE/, 'tv'],
  [/^KITCHEN_COUNTER/, 'counter'],
  [/^FRIDGE/, 'fridge'],
  [/^DESK_LAMP/, 'lamp'],
  [/^OFFICE_CHAIR/, 'officeChair'],
  [/HANGING_PLANT/, 'hangingPlant'],
  [/LARGE_PLANT/, 'largePlant'],
  [/CACTUS/, 'cactus'],
  [/PLANT/, 'plant'],
  [/^POT/, 'pot'],
  [/BOOKSHELF/, 'shelf'],
  [/COFFEE_TABLE/, 'lowTable'],
  [/DESK|TABLE/, 'desk'],
  [/SOFA/, 'sofa'],
  [/CUSHIONED_CHAIR/, 'cushionedChair'],
  [/CHAIR/, 'chair'],
  [/BENCH/, 'stool'],
  [/^PC/, 'computer'],
  [/^COFFEE/, 'mug'],
  [/^BIN/, 'bin'],
];

export function furnitureKind(type: string): FurnitureKind {
  for (const [pattern, kind] of KIND_RULES) if (pattern.test(type)) return kind;
  return 'unknown';
}

/** Height of the top of a desk-like kind, or null if things can't sit on it. */
export function surfaceHeight(kind: FurnitureKind): number | null {
  if (kind === 'desk' || kind === 'reception') return VOXEL_DESK_HEIGHT;
  if (kind === 'lowTable') return VOXEL_LOW_TABLE_HEIGHT;
  return null;
}

// ── Colours from the sprite ──────────────────────────────────────

/** A sprite's colours, picked for the parts of a model. */
export interface Palette {
  /** The most-used colour (the body of most furniture). */
  main: string;
  /** The darkest common colour (legs, frames, shadows). */
  dark: string;
  /** The lightest common colour (cushions, highlights). */
  light: string;
  /** The most-used green, for leaves (falls back to main). */
  leaf: string;
  /** The most-used colour that isn't green, for plant pots. */
  pot: string;
  /** Common colours, most-used first (for books and other variety). */
  all: string[];
}

export function spritePalette(sprite: SpriteData): Palette {
  const counts = new Map<string, number>();
  let total = 0;
  for (const row of sprite) {
    for (const value of row) {
      if (!value) continue;
      const hex = value.slice(0, 7).toLowerCase();
      counts.set(hex, (counts.get(hex) ?? 0) + 1);
      total++;
    }
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([hex]) => hex);
  if (sorted.length === 0) {
    const c = VOXEL_FURNITURE_FALLBACK_COLOR;
    return { main: c, dark: c, light: c, leaf: c, pot: c, all: [c] };
  }
  // "Common" = at least 4% of the pixels; tiny details don't decide a part's colour.
  // Pixel art is outlined in near-black; that outline isn't the item's colour.
  const colored = sorted.filter((hex) => lightness(hex) >= OUTLINE_LIGHTNESS);
  const source = colored.length > 0 ? colored : sorted;
  const common = source.filter((hex) => (counts.get(hex) ?? 0) >= total * 0.04);
  const pool = common.length > 0 ? common : source.slice(0, 1);
  const byLight = [...pool].sort((a, b) => lightness(a) - lightness(b));
  // Leaves: the most-used green that isn't too dark, brightened a little.
  const green = source.find((hex) => isGreen(hex) && lightness(hex) >= LEAF_MIN_LIGHTNESS);
  const leaf = green ? shade(green, LEAF_BRIGHTEN) : shade(source.find(isGreen) ?? pool[0], 1.6);
  const pot = pool.find((hex) => !isGreen(hex)) ?? byLight[0];
  return {
    main: pool[0],
    dark: byLight[0],
    light: byLight[byLight.length - 1],
    leaf,
    pot,
    all: pool,
  };
}

/** Colours darker than this count as outline. */
const OUTLINE_LIGHTNESS = 40;
/** Greens darker than this are leaf shadows, not the leaf colour. */
const LEAF_MIN_LIGHTNESS = 70;
const LEAF_BRIGHTEN = 1.15;

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lightness(hex: string): number {
  const [r, g, b] = channels(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function isGreen(hex: string): boolean {
  const [r, g, b] = channels(hex);
  return g > r + 10 && g > b;
}

/** A colour made darker or lighter (factor < 1 darkens, > 1 lightens). */
function shade(hex: string, factor: number): string {
  const [r, g, b] = channels(hex).map((v) => Math.max(0, Math.min(255, Math.round(v * factor))));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

// ── Recipes ──────────────────────────────────────────────────────

export interface ModelInput {
  kind: FurnitureKind;
  type: string;
  /** Footprint in the model's own front-facing frame (x across, z depth). */
  width: number;
  depth: number;
  /** Sprite height in blocks (used for shelf height). */
  spriteHeight: number;
  palette: Palette;
  /** Round 9: a fixed number per placed item (0..1), so copies vary in shape. */
  seed?: number;
}

export function buildModel(input: ModelInput): ModelBox[] {
  switch (input.kind) {
    case 'desk':
      return table(input, VOXEL_DESK_HEIGHT);
    case 'lowTable':
      return table(input, VOXEL_LOW_TABLE_HEIGHT);
    case 'chair':
      return chair(input, false);
    case 'cushionedChair':
      return chair(input, true);
    case 'stool':
      return stool(input);
    case 'sofa':
      return sofa(input);
    case 'shelf':
      return shelf(input);
    case 'plant':
      return plant(input, 1);
    case 'largePlant':
      return plant(input, 1.7);
    case 'cactus':
      return cactus(input);
    case 'pot':
      return potOnly(input);
    case 'hangingPlant':
      return hangingPlant(input);
    case 'computer':
      return computer(input);
    case 'mug':
      return mug(input);
    case 'bin':
      return bin(input);
    case 'serverRack':
      return serverRack(input);
    case 'tv':
      return tv(input);
    case 'counter':
      return counter(input);
    case 'fridge':
      return fridge(input);
    case 'lamp':
      return lamp();
    case 'officeChair':
      return officeChair(input);
    case 'revenueScreen':
      return revenueScreen(input);
    case 'cinemaScreen':
      return cinemaScreen(input);
    case 'treadmill':
      return treadmill();
    case 'dumbbellRack':
      return dumbbellRack(input);
    case 'weightBench':
      return weightBench();
    case 'punchingBag':
      return punchingBag();
    case 'arcade':
      return arcade(input);
    case 'pingPong':
      return pingPong(input);
    case 'camera':
      return camera();
    case 'ringLight':
      return ringLight();
    case 'mic':
      return mic();
    case 'bed':
      return bed(input);
    case 'floorLamp':
      return floorLamp();
    case 'neonSign':
      return neonSign(input);
    case 'beanBag':
      return beanBag(input);
    case 'gong':
      return gong();
    case 'filingCabinet':
      return filingCabinet();
    case 'foosball':
      return foosball(input);
    case 'reception':
      return reception(input);
    case 'logoWall':
      return logoWall(input);
    default:
      return [];
  }
}

/** Four legs inset from the corners of a w x d area. */
function legs(w: number, d: number, height: number, size: number, color: string): ModelBox[] {
  const lx = w / 2 - size / 2;
  const lz = d / 2 - size / 2;
  // Tara HQ2: round legs.
  return [
    [-lx, -lz],
    [lx, -lz],
    [-lx, lz],
    [lx, lz],
  ].map(([x, z]) => ({ x, z, y: 0, w: size, h: height, d: size, color, shape: 'cyl' as const }));
}

function table({ width, depth, palette }: ModelInput, height: number): ModelBox[] {
  // Tara HQ2: a modern desk: a 3 cm oak top with a soft edge, a slim powder-
  // coated steel frame (rails under the top, square legs inset from the ends)
  // and a modesty panel at the back.
  const w = width - 0.06;
  const d = depth - 0.08;
  // Round 9: a thicker top over a darker apron, so the edge reads from above.
  const top = 0.045;
  const frame = VOXEL_CHAIR_FRAME_COLOR;
  const legH = height - top;
  const lx = w / 2 - 0.09;
  const lz = d / 2 - 0.07;
  const boxes: ModelBox[] = [
    { x: 0, z: 0, y: height - top, w, h: top, d, color: shade(palette.main, 1.04), finish: 'wood' },
    {
      x: 0,
      z: 0,
      y: height - top - 0.035,
      w: w - 0.05,
      h: 0.035,
      d: d - 0.05,
      color: shade(palette.main, 0.62),
      finish: 'wood',
    },
    // Rails under the top along both long sides.
    { x: 0, z: -lz, y: legH - 0.05, w: w - 0.18, h: 0.05, d: 0.035, color: frame, finish: 'metal' },
    { x: 0, z: lz, y: legH - 0.05, w: w - 0.18, h: 0.05, d: 0.035, color: frame, finish: 'metal' },
  ];
  for (const x of [-lx, lx]) {
    for (const z of [-lz, lz]) {
      boxes.push({
        x,
        z,
        y: 0,
        w: 0.045,
        h: legH,
        d: 0.045,
        color: frame,
        finish: 'metal',
        shape: 'box',
      });
    }
    // Floor glide under each end.
    boxes.push({
      x,
      z: 0,
      y: 0,
      w: 0.05,
      h: 0.02,
      d: d - 0.1,
      color: frame,
      finish: 'metal',
      shape: 'box',
    });
  }
  if (height > 0.6) {
    boxes.push({
      x: 0,
      z: -lz + 0.03,
      y: legH - 0.36,
      w: w - 0.3,
      h: 0.3,
      d: 0.015,
      color: shade(palette.main, 0.92),
      finish: 'wood',
    });
  }
  return boxes;
}

function chair({ width, depth, palette }: ModelInput, cushioned: boolean): ModelBox[] {
  const size = Math.min(width, depth) * 0.56;
  const seat = cushioned ? 0.1 : 0.04;
  const seatY = VOXEL_SEAT_HEIGHT - seat;
  const back = -size / 2 + 0.025;
  const boxes: ModelBox[] = [
    ...legs(size - 0.04, size - 0.04, seatY, 0.04, palette.dark),
    // Thin rails between the legs, like a real wooden chair.
    { x: 0, z: size / 2 - 0.04, y: 0.14, w: size - 0.08, h: 0.025, d: 0.025, color: palette.dark },
    { x: 0, z: back + 0.015, y: 0.14, w: size - 0.08, h: 0.025, d: 0.025, color: palette.dark },
    {
      x: 0,
      z: 0,
      y: seatY,
      w: size,
      h: seat,
      d: size,
      color: cushioned ? palette.light : palette.main,
    },
    // Back posts carry on from the back legs, with a curved-looking top rail.
    {
      x: -size / 2 + 0.02,
      z: back,
      y: VOXEL_SEAT_HEIGHT,
      w: 0.04,
      h: 0.46,
      d: 0.04,
      color: palette.dark,
    },
    {
      x: size / 2 - 0.02,
      z: back,
      y: VOXEL_SEAT_HEIGHT,
      w: 0.04,
      h: 0.46,
      d: 0.04,
      color: palette.dark,
    },
    { x: 0, z: back, y: VOXEL_SEAT_HEIGHT + 0.36, w: size, h: 0.1, d: 0.035, color: palette.main },
  ];
  if (cushioned) {
    boxes.push({
      x: 0,
      z: back + 0.04,
      y: VOXEL_SEAT_HEIGHT + 0.06,
      w: size - 0.1,
      h: 0.3,
      d: 0.06,
      color: palette.light,
    });
  } else {
    // Three slim slats in the back.
    for (const x of [-size / 4, 0, size / 4]) {
      boxes.push({
        x,
        z: back,
        y: VOXEL_SEAT_HEIGHT + 0.06,
        w: 0.035,
        h: 0.3,
        d: 0.025,
        color: palette.main,
      });
    }
  }
  return boxes;
}

function stool({ width, depth, palette }: ModelInput): ModelBox[] {
  const size = Math.min(width, depth) * 0.6;
  const seatY = VOXEL_SEAT_HEIGHT - 0.12;
  return [
    ...legs(size - 0.06, size - 0.06, seatY, 0.08, palette.dark),
    { x: 0, z: 0, y: seatY, w: size, h: 0.12, d: size, color: palette.light },
  ];
}

function sofa({ width, depth, palette }: ModelInput): ModelBox[] {
  const w = width - 0.12;
  const d = Math.min(depth, 1) - 0.14;
  const arm = 0.13;
  const back = 0.16;
  const body = palette.main;
  const cushion = shade(palette.main, 1.12);
  const baseY = 0.12;
  const seatTop = VOXEL_SEAT_HEIGHT;
  const boxes: ModelBox[] = [
    // A slim base on tapered wooden legs.
    { x: 0, z: 0, y: baseY, w, h: 0.16, d, color: body },
    // Backrest and arms, with a soft rounded top (a lighter cap).
    { x: 0, z: -d / 2 + back / 2, y: baseY, w, h: 0.74, d: back, color: body },
    {
      x: 0,
      z: -d / 2 + back / 2,
      y: baseY + 0.74,
      w: w - 0.04,
      h: 0.03,
      d: back - 0.03,
      color: cushion,
    },
    { x: -w / 2 + arm / 2, z: 0.01, y: baseY, w: arm, h: 0.48, d: d - 0.02, color: body },
    { x: w / 2 - arm / 2, z: 0.01, y: baseY, w: arm, h: 0.48, d: d - 0.02, color: body },
    ...legs(w - 0.08, d - 0.08, baseY, 0.05, VOXEL_WOOD_DARK_COLOR),
  ];
  // Round 9: a throw pillow against each arm, a shade darker, slightly tilted.
  for (const side of [-1, 1]) {
    boxes.push({
      x: side * (w / 2 - arm - 0.16),
      z: -d / 2 + back + 0.14,
      y: seatTop,
      w: 0.3,
      h: 0.28,
      d: 0.1,
      color: shade(palette.main, 0.8),
      finish: 'fabric',
      shape: 'round',
      rotY: side * 0.25,
    });
  }
  // Seat and back cushions, one per seat, with small gaps between them.
  const inner = w - arm * 2;
  const seats = Math.max(1, Math.round(inner / 0.75));
  const each = inner / seats;
  for (let i = 0; i < seats; i++) {
    const x = -inner / 2 + each * (i + 0.5);
    boxes.push({
      x,
      z: back / 2 + 0.01,
      y: baseY + 0.16,
      w: each - 0.03,
      h: seatTop - baseY - 0.16,
      d: d - back - 0.04,
      color: cushion,
    });
    boxes.push({
      x,
      z: d / 2 - 0.013,
      y: seatTop - 0.035,
      w: each - 0.07,
      h: 0.012,
      d: 0.012,
      color: shade(body, 0.68),
    });
    boxes.push({
      x,
      z: -d / 2 + back + 0.06,
      y: seatTop,
      w: each - 0.05,
      h: 0.34,
      d: 0.1,
      color: cushion,
    });
  }
  return boxes;
}

function shelf({ width, depth, spriteHeight, palette }: ModelInput): ModelBox[] {
  const w = width - 0.06;
  const d = Math.min(depth, 0.5);
  const z = -depth / 2 + d / 2; // Pushed against the wall behind it.
  const height = Math.max(1, Math.round(spriteHeight));
  const board = 0.06;
  const frame = palette.dark;
  const boxes: ModelBox[] = [
    { x: -w / 2 + board / 2, z, y: 0, w: board, h: height, d, color: frame },
    { x: w / 2 - board / 2, z, y: 0, w: board, h: height, d, color: frame },
    { x: 0, z: z - d / 2 + 0.02, y: 0, w, h: height, d: 0.04, color: shade(frame, 0.8) },
    { x: 0, z, y: height - board, w, h: board, d, color: frame },
  ];
  // A shelf every half block, each with a row of books in the sprite's colours.
  const bookColors = palette.all.filter((c) => c !== frame);
  const colors = bookColors.length > 0 ? bookColors : [palette.light];
  const shelves = Math.round(height / 0.5);
  let book = 0;
  for (let s = 0; s < shelves; s++) {
    const y = s * 0.5;
    boxes.push({ x: 0, z, y, w, h: board, d, color: frame });
    let x = -w / 2 + board + 0.02;
    while (x < w / 2 - board - 0.12) {
      // Fixed pattern (not random), so the shelf looks the same every time.
      const bw = 0.07 + ((book * 37) % 5) * 0.012;
      const bh = 0.26 + ((book * 53) % 7) * 0.022;
      if ((book * 29) % 11 !== 0) {
        boxes.push({
          x: x + bw / 2,
          z: z + 0.03,
          y: y + board,
          w: bw,
          h: bh,
          d: d - 0.12,
          color: colors[book % colors.length],
          // Tara HQ2: cloth-bound books with square spines.
          finish: 'paper',
          shape: 'box',
        });
      }
      x += bw + 0.01;
      book++;
    }
  }
  return boxes;
}

/** A leafy voxel bush: a wide layer, a smaller layer on top, and a tip. */
/**
 * Tara HQ2: a leafy crown: overlapping leaf clusters (spheres) in two or three
 * greens, fuller at the bottom, so a plant reads as foliage, not a cube.
 */
function foliage(baseY: number, scale: number, palette: Palette): ModelBox[] {
  const leaf = palette.leaf;
  const tones = [shade(leaf, 0.72), shade(leaf, 0.88), leaf, shade(leaf, 1.15)];
  const c = 0.2 * scale;
  const boxes: ModelBox[] = [];
  const clusters: Array<[number, number, number, number]> = [
    [0, 0, 0.9, 2.0],
    [-0.9, -0.3, 0.4, 1.3],
    [0.85, -0.2, 0.5, 1.35],
    [-0.3, 0.85, 0.45, 1.25],
    [0.4, -0.85, 0.55, 1.2],
    [0.6, 0.7, 0.9, 1.1],
    [-0.6, -0.65, 1.0, 1.1],
    [0.1, 0.1, 1.7, 1.2],
    [-0.35, 0.3, 2.3, 0.9],
    [0.3, -0.2, 2.6, 0.7],
    // Round 9: a fuller crown: outer clusters leaning out, bright tips on top.
    [-1.05, 0.45, 0.7, 1.0],
    [1.05, 0.4, 0.75, 1.0],
    [0.2, 1.05, 0.65, 1.0],
    [-0.2, -1.05, 0.7, 1.0],
    [0.55, 0.35, 2.0, 0.8],
    [-0.5, -0.3, 2.1, 0.8],
  ];
  clusters.forEach(([x, z, y, r], i) => {
    boxes.push({
      x: x * c,
      z: z * c,
      y: baseY + y * c - r * c * 0.5,
      w: r * c * 1.6,
      h: r * c * 1.4,
      d: r * c * 1.6,
      // Higher clusters catch more light.
      color: y > 1.6 ? shade(leaf, 1.28) : tones[(i * 3 + 1) % tones.length],
      finish: 'leaf',
      shape: 'ball',
    });
  });
  return boxes;
}

function pot(scale: number, palette: Palette): ModelBox[] {
  // Tara HQ2: a round glazed planter with a rim and dark soil.
  const w = 0.34 * scale;
  const h = 0.3 * scale;
  return [
    {
      x: 0,
      z: 0,
      y: 0,
      w: w * 0.82,
      h: h * 0.9,
      d: w * 0.82,
      color: palette.pot,
      finish: 'ceramic',
      shape: 'cyl',
    },
    {
      x: 0,
      z: 0,
      y: h * 0.82,
      w,
      h: h * 0.18,
      d: w,
      color: shade(palette.pot, 1.08),
      finish: 'ceramic',
      shape: 'cyl',
    },
    {
      x: 0,
      z: 0,
      y: h * 0.96,
      w: w * 0.86,
      h: 0.02,
      d: w * 0.86,
      color: HQ2_SOIL_COLOR,
      finish: 'concrete',
      shape: 'cyl',
    },
  ];
}

function plant({ palette }: ModelInput, scale: number): ModelBox[] {
  const potHeight = 0.3 * scale;
  const stem = 0.15 * scale;
  return [
    ...pot(scale, palette),
    {
      x: 0,
      z: 0,
      y: potHeight,
      w: 0.035,
      h: stem + 0.1,
      d: 0.035,
      color: shade(palette.leaf, 0.5),
      finish: 'wood',
      shape: 'cyl',
    },
    ...foliage(potHeight + stem, scale, palette),
  ];
}

function cactus({ palette }: ModelInput): ModelBox[] {
  const green = palette.leaf;
  const part = { finish: 'leaf' as const, shape: 'cyl' as const };
  const cap = { finish: 'leaf' as const, shape: 'ball' as const };
  return [
    ...pot(1, palette),
    { x: 0, z: 0, y: 0.28, w: 0.17, h: 0.62, d: 0.17, color: green, ...part },
    { x: 0, z: 0, y: 0.82, w: 0.17, h: 0.16, d: 0.17, color: green, ...cap },
    { x: -0.12, z: 0, y: 0.5, w: 0.14, h: 0.07, d: 0.08, color: green, finish: 'leaf' },
    { x: -0.19, z: 0, y: 0.5, w: 0.08, h: 0.22, d: 0.08, color: green, ...part },
    { x: -0.19, z: 0, y: 0.68, w: 0.08, h: 0.08, d: 0.08, color: green, ...cap },
    { x: 0.12, z: 0, y: 0.6, w: 0.12, h: 0.07, d: 0.08, color: shade(green, 0.9), finish: 'leaf' },
    { x: 0.18, z: 0, y: 0.6, w: 0.08, h: 0.17, d: 0.08, color: shade(green, 0.9), ...part },
    { x: 0.18, z: 0, y: 0.73, w: 0.08, h: 0.08, d: 0.08, color: shade(green, 0.9), ...cap },
  ];
}

function potOnly({ palette }: ModelInput): ModelBox[] {
  return [...pot(1, palette), { x: 0, z: 0, y: 0.3, w: 0.1, h: 0.1, d: 0.1, color: palette.leaf }];
}

function hangingPlant({ depth, palette }: ModelInput): ModelBox[] {
  const z = -depth / 2 + 0.25; // Close to the wall behind it.
  const y = 1.7;
  const leaf = palette.leaf;
  const dark = shade(leaf, 0.75);
  const boxes: ModelBox[] = [
    { x: 0, z: -depth / 2 + 0.05, y: y + 0.35, w: 0.05, h: 0.05, d: 0.1, color: palette.dark },
    { x: 0, z, y, w: 0.3, h: 0.24, d: 0.3, color: palette.pot },
    { x: 0, z, y: y + 0.24, w: 0.34, h: 0.1, d: 0.34, color: leaf },
  ];
  // Vines trailing down from the pot.
  const vines: Array<[number, number, number]> = [
    [-0.16, -0.12, 3],
    [0.16, -0.1, 4],
    [-0.05, 0.16, 2],
    [0.12, 0.14, 3],
  ];
  vines.forEach(([x, dz, length], v) => {
    for (let i = 0; i < length; i++) {
      boxes.push({
        x,
        z: z + dz,
        y: y + 0.12 - i * 0.12,
        w: 0.1,
        h: 0.12,
        d: 0.1,
        color: (i + v) % 2 === 0 ? leaf : dark,
      });
    }
  });
  return boxes;
}

function computer({ type, seed = 0 }: ModelInput): ModelBox[] {
  // Tara HQ2: a modern monitor: a slim aluminium stand on an oval foot, a thin
  // black bezel around a bright panel, a low aluminium keyboard and a mouse.
  const on = /_ON/.test(type);
  const body = VOXEL_MONITOR_COLOR;
  const alu = HQ2_ALUMINIUM_COLOR;
  const screenY = 0.2;
  const screenH = 0.34;
  // Round 9: about a third of desks have a wide monitor.
  const screenW = seed > 0.66 ? 0.82 : 0.6;
  const front = -0.02;
  const boxes: ModelBox[] = [
    { x: 0, z: -0.08, y: 0, w: 0.24, h: 0.012, d: 0.16, color: alu, finish: 'metal', shape: 'cyl' },
    { x: 0, z: -0.1, y: 0.012, w: 0.05, h: 0.21, d: 0.018, color: alu, finish: 'metal' },
    {
      x: 0,
      z: -0.065,
      y: screenY - 0.012,
      w: screenW + 0.024,
      h: screenH + 0.024,
      d: 0.03,
      color: body,
      finish: 'plastic',
    },
    // A rounded housing on the back, so the monitor has depth from above.
    {
      x: 0,
      z: -0.1,
      y: screenY + 0.04,
      w: screenW * 0.6,
      h: screenH * 0.6,
      d: 0.05,
      color: body,
      finish: 'plastic',
      shape: 'round',
    },
    // The screen glows either way: bright with app windows when in use, dim when idle.
    {
      x: 0,
      z: front,
      y: screenY,
      w: screenW,
      h: screenH,
      d: 0.008,
      color: on ? VOXEL_SCREEN_UI_BG : VOXEL_SCREEN_IDLE_COLOR,
      glow: true,
      pool: {
        radius: VOXEL_SCREEN_POOL_RADIUS,
        strength: on ? VOXEL_SCREEN_POOL_STRENGTH : VOXEL_SCREEN_POOL_STRENGTH * 0.4,
        color: on ? VOXEL_SCREEN_UI_BG : VOXEL_SCREEN_IDLE_COLOR,
      },
    },
    // Keyboard: aluminium slab with dark keys; mouse: a rounded pebble.
    { x: -0.02, z: 0.22, y: 0, w: 0.42, h: 0.014, d: 0.13, color: alu, finish: 'metal' },
    {
      x: -0.02,
      z: 0.22,
      y: 0.012,
      w: 0.39,
      h: 0.006,
      d: 0.11,
      color: HQ2_KEYCAP_COLOR,
      finish: 'plastic',
      shape: 'box',
    },
    {
      x: 0.3,
      z: 0.24,
      y: 0,
      w: 0.06,
      h: 0.03,
      d: 0.1,
      color: HQ2_MOUSE_COLOR,
      finish: 'plastic',
      shape: 'ball',
    },
  ];
  if (on) {
    // App windows: a title bar and a few lines of text, in the UI colours.
    const ui = VOXEL_SCREEN_UI_COLORS;
    for (const [x, y, w, c] of SCREEN_LINES) {
      boxes.push({
        x,
        z: front + 0.008,
        y: screenY + y,
        w,
        h: 0.025,
        d: 0.004,
        color: ui[c % ui.length],
        glow: true,
      });
    }
  }
  return boxes;
}

/**
 * A monitor's screen as it looks in use: the bright app colour and a few lines
 * of app windows, just in front of the idle screen. Shown over a monitor while
 * an agent works at it.
 */
export function computerScreenOn(seed = 0): ModelBox[] {
  const screenY = 0.2;
  const front = -0.02;
  const boxes: ModelBox[] = [
    {
      x: 0,
      z: front + 0.004,
      y: screenY,
      // Same width as the monitor it lights (see computer()).
      w: seed > 0.66 ? 0.82 : 0.6,
      h: 0.34,
      d: 0.01,
      color: VOXEL_SCREEN_UI_BG,
      glow: true,
    },
  ];
  for (const [x, y, w, c] of SCREEN_LINES) {
    boxes.push({
      x,
      z: front + 0.012,
      y: screenY + y,
      w,
      h: 0.025,
      d: 0.004,
      color: VOXEL_SCREEN_UI_COLORS[c % VOXEL_SCREEN_UI_COLORS.length],
      glow: true,
    });
  }
  return boxes;
}

/** App windows on a screen in use: x, y (from the screen's bottom), width, colour index. */
const SCREEN_LINES: ReadonlyArray<[number, number, number, number]> = [
  [-0.18, 0.29, 0.2, 0],
  [0.12, 0.29, 0.28, 0],
  [-0.2, 0.22, 0.14, 1],
  [-0.2, 0.17, 0.18, 0],
  [-0.2, 0.12, 0.1, 2],
  [0.1, 0.2, 0.3, 3],
  [0.1, 0.12, 0.3, 0],
  [0.08, 0.06, 0.22, 2],
];

function mug({ palette }: ModelInput): ModelBox[] {
  return [
    {
      x: 0,
      z: 0,
      y: 0,
      w: 0.09,
      h: 0.1,
      d: 0.09,
      color: palette.light,
      finish: 'ceramic',
      shape: 'cyl',
    },
    {
      x: 0.055,
      z: 0,
      y: 0.025,
      w: 0.035,
      h: 0.055,
      d: 0.015,
      color: palette.light,
      finish: 'ceramic',
    },
    {
      x: 0,
      z: 0,
      y: 0.085,
      w: 0.075,
      h: 0.01,
      d: 0.075,
      color: HQ2_COFFEE_COLOR,
      finish: 'ceramic',
      shape: 'cyl',
    },
  ];
}

function bin({ palette }: ModelInput): ModelBox[] {
  return [
    {
      x: 0,
      z: 0,
      y: 0,
      w: 0.3,
      h: 0.36,
      d: 0.3,
      color: palette.main,
      finish: 'metal',
      shape: 'cyl',
    },
    {
      x: 0,
      z: 0,
      y: 0.35,
      w: 0.31,
      h: 0.02,
      d: 0.31,
      color: shade(palette.main, 1.2),
      finish: 'chrome',
      shape: 'cyl',
    },
  ];
}

function serverRack({ palette }: ModelInput): ModelBox[] {
  const w = 0.82;
  const d = 0.78;
  const h = 2;
  const front = d / 2;
  const boxes: ModelBox[] = [
    { x: 0, z: 0, y: 0.04, w, h: h - 0.04, d, color: palette.dark },
    {
      x: 0,
      z: front - 0.02,
      y: 0.1,
      w: w - 0.1,
      h: h - 0.2,
      d: 0.03,
      color: shade(palette.dark, 0.7),
    },
    { x: 0, z: 0, y: h - 0.04, w: w + 0.02, h: 0.04, d: d + 0.02, color: VOXEL_RACK_TRIM_COLOR },
  ];
  // Feet.
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) {
    boxes.push({ x, z: 0, y: 0, w: 0.1, h: 0.04, d: d - 0.1, color: VOXEL_CHAIR_FRAME_COLOR });
  }
  // Servers stacked in the rack: a grey face with a row of status lights each.
  const units = 8;
  for (let u = 0; u < units; u++) {
    const y = 0.16 + u * 0.22;
    boxes.push({ x: 0, z: front, y, w: w - 0.16, h: 0.16, d: 0.02, color: palette.main });
    for (let i = 0; i < 5; i++) {
      const color = VOXEL_LED_COLORS[(u * 3 + i * 2) % VOXEL_LED_COLORS.length];
      // A fixed pattern of lit and unlit lights, so it looks busy but not random.
      const lit = (u * 7 + i * 3) % 5 !== 0;
      boxes.push({
        x: -0.24 + i * 0.07,
        z: front + 0.015,
        y: y + 0.06,
        w: 0.035,
        h: 0.035,
        d: 0.01,
        color: lit ? color : shade(palette.dark, 0.8),
        glow: lit,
      });
    }
    boxes.push({
      x: 0.2,
      z: front + 0.012,
      y: y + 0.05,
      w: 0.14,
      h: 0.05,
      d: 0.008,
      color: shade(palette.main, 0.7),
    });
  }
  return boxes;
}

function tv({ width, depth }: ModelInput): ModelBox[] {
  const w = width - 0.1;
  const consoleD = 0.5;
  const z = -depth / 2 + consoleD / 2 + 0.02; // Against the wall behind.
  const consoleH = 0.5;
  const boxes: ModelBox[] = [
    { x: 0, z, y: 0.06, w, h: consoleH - 0.06, d: consoleD, color: VOXEL_WOOD_DARK_COLOR },
    {
      x: 0,
      z,
      y: consoleH - 0.04,
      w: w + 0.02,
      h: 0.04,
      d: consoleD + 0.02,
      color: VOXEL_WOOD_COLOR,
    },
  ];
  // Console doors, handles and feet.
  const doors = 3;
  for (let i = 0; i < doors; i++) {
    const x = -w / 2 + (w / doors) * (i + 0.5);
    boxes.push({
      x,
      z: z + consoleD / 2,
      y: 0.1,
      w: w / doors - 0.06,
      h: 0.3,
      d: 0.01,
      color: shade(VOXEL_WOOD_DARK_COLOR, 1.15),
    });
    boxes.push({
      x,
      z: z + consoleD / 2 + 0.01,
      y: 0.3,
      w: 0.12,
      h: 0.02,
      d: 0.01,
      color: VOXEL_METAL_COLOR,
    });
  }
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) {
    boxes.push({ x, z, y: 0, w: 0.06, h: 0.06, d: consoleD - 0.1, color: VOXEL_CHAIR_FRAME_COLOR });
  }
  // The TV on a short stand: a sunset over a city on its screen.
  const tvW = Math.min(2.3, w - 0.3);
  const tvH = tvW * 0.56;
  const tvY = consoleH + 0.1;
  const tvZ = z - 0.05;
  boxes.push({ x: 0, z: tvZ, y: consoleH, w: 0.3, h: 0.02, d: 0.2, color: VOXEL_TV_FRAME_COLOR });
  boxes.push({
    x: 0,
    z: tvZ - 0.03,
    y: consoleH,
    w: 0.08,
    h: 0.14,
    d: 0.04,
    color: VOXEL_TV_FRAME_COLOR,
  });
  boxes.push({
    x: 0,
    z: tvZ,
    y: tvY,
    w: tvW + 0.06,
    h: tvH + 0.06,
    d: 0.06,
    color: VOXEL_TV_FRAME_COLOR,
  });
  const screenZ = tvZ + 0.035;
  const sw = tvW;
  const sky = VOXEL_TV_SKY_COLORS;
  const band = tvH / sky.length;
  sky.forEach((color, i) => {
    boxes.push({
      x: 0,
      z: screenZ,
      y: tvY + 0.03 + tvH - band * (i + 1),
      w: sw,
      h: band,
      d: 0.005,
      color,
      glow: true,
      // The TV's light falls on the console and the floor in front of it.
      pool: i === 2 ? { radius: 1.6, strength: 0.28, color } : undefined,
    });
  });
  // City skyline across the bottom of the picture, with a few lit windows.
  const buildings: Array<[number, number]> = [
    [-0.42, 0.22],
    [-0.33, 0.34],
    [-0.22, 0.18],
    [-0.12, 0.4],
    [0.0, 0.26],
    [0.1, 0.46],
    [0.2, 0.2],
    [0.3, 0.32],
    [0.4, 0.24],
  ];
  for (const [fx, fh] of buildings) {
    const bh = tvH * fh;
    const x = fx * sw;
    boxes.push({
      x,
      z: screenZ + 0.006,
      y: tvY + 0.03,
      w: sw * 0.085,
      h: bh,
      d: 0.004,
      color: VOXEL_TV_CITY_COLOR,
    });
    boxes.push({
      x,
      z: screenZ + 0.009,
      y: tvY + 0.03 + bh * 0.6,
      w: 0.03,
      h: 0.03,
      d: 0.003,
      color: VOXEL_TV_WINDOW_COLOR,
      glow: true,
    });
  }
  return boxes;
}

function counter({ width, depth }: ModelInput): ModelBox[] {
  const w = width - 0.02;
  const d = 0.66;
  const back = -depth / 2;
  const z = back + d / 2;
  const h = 0.86;
  const boxes: ModelBox[] = [
    // Cupboards, recessed kick plate and worktop.
    { x: 0, z: z - 0.03, y: 0, w: w - 0.06, h: 0.08, d: d - 0.06, color: VOXEL_CHAIR_FRAME_COLOR },
    { x: 0, z, y: 0.08, w, h: h - 0.08, d, color: VOXEL_APPLIANCE_COLOR },
    { x: 0, z: z + 0.02, y: h, w: w + 0.02, h: 0.05, d: d + 0.04, color: VOXEL_WORKTOP_COLOR },
    // Splashback tiles and upper cupboards on the wall.
    { x: 0, z: back + 0.015, y: h + 0.05, w, h: 0.55, d: 0.03, color: VOXEL_SPLASHBACK_COLOR },
    { x: 0, z: back + 0.18, y: 1.5, w, h: 0.62, d: 0.36, color: VOXEL_WOOD_COLOR },
  ];
  // Doors (lines) and handles, below and above.
  const doors = Math.max(2, Math.round(w * 2));
  for (let i = 0; i < doors; i++) {
    const x = -w / 2 + (w / doors) * (i + 0.5);
    boxes.push({
      x,
      z: z + d / 2,
      y: 0.12,
      w: w / doors - 0.05,
      h: h - 0.2,
      d: 0.01,
      color: VOXEL_APPLIANCE_SHADE_COLOR,
    });
    boxes.push({
      x: x + 0.12,
      z: z + d / 2 + 0.012,
      y: 0.55,
      w: 0.02,
      h: 0.16,
      d: 0.015,
      color: VOXEL_METAL_COLOR,
    });
    boxes.push({
      x,
      z: back + 0.37,
      y: 1.54,
      w: w / doors - 0.05,
      h: 0.54,
      d: 0.01,
      color: shade(VOXEL_WOOD_COLOR, 0.9),
    });
    boxes.push({
      x: x + 0.12,
      z: back + 0.385,
      y: 1.6,
      w: 0.02,
      h: 0.12,
      d: 0.015,
      color: VOXEL_METAL_COLOR,
    });
  }
  // Sink and tap on the left, two burners on the right.
  const sinkX = -w / 4;
  boxes.push({
    x: sinkX,
    z: z + 0.03,
    y: h + 0.035,
    w: 0.5,
    h: 0.02,
    d: 0.36,
    color: VOXEL_SINK_COLOR,
  });
  boxes.push({
    x: sinkX,
    z: back + 0.1,
    y: h + 0.05,
    w: 0.04,
    h: 0.24,
    d: 0.04,
    color: VOXEL_METAL_COLOR,
  });
  boxes.push({
    x: sinkX,
    z: back + 0.17,
    y: h + 0.26,
    w: 0.04,
    h: 0.04,
    d: 0.16,
    color: VOXEL_METAL_COLOR,
  });
  for (const [dx, dz] of [
    [-0.13, -0.1],
    [0.13, -0.1],
    [-0.13, 0.14],
    [0.13, 0.14],
  ]) {
    boxes.push({
      x: w / 4 + dx,
      z: z + dz,
      y: h + 0.05,
      w: 0.16,
      h: 0.015,
      d: 0.16,
      color: VOXEL_BURNER_COLOR,
    });
  }
  return boxes;
}

function fridge({ depth }: ModelInput): ModelBox[] {
  const w = 0.82;
  const d = 0.72;
  const z = -depth / 2 + d / 2 + 0.02;
  const h = 1.95;
  const front = z + d / 2;
  return [
    { x: 0, z, y: 0.03, w, h: h - 0.03, d, color: VOXEL_APPLIANCE_COLOR },
    {
      x: 0,
      z: front + 0.003,
      y: 1.3,
      w: w - 0.02,
      h: 0.02,
      d: 0.01,
      color: VOXEL_APPLIANCE_SHADE_COLOR,
    },
    { x: 0.32, z: front + 0.02, y: 1.42, w: 0.03, h: 0.3, d: 0.03, color: VOXEL_METAL_COLOR },
    { x: 0.32, z: front + 0.02, y: 0.6, w: 0.03, h: 0.55, d: 0.03, color: VOXEL_METAL_COLOR },
    { x: -0.18, z: front + 0.005, y: 1.6, w: 0.16, h: 0.07, d: 0.01, color: VOXEL_BURNER_COLOR },
    {
      x: -0.2,
      z: front + 0.011,
      y: 1.62,
      w: 0.06,
      h: 0.03,
      d: 0.004,
      color: VOXEL_STATUS_LED_COLOR,
      glow: true,
    },
    { x: 0, z, y: 0, w: w - 0.1, h: 0.03, d: d - 0.1, color: VOXEL_CHAIR_FRAME_COLOR },
  ];
}

function lamp(): ModelBox[] {
  // Tara HQ2: an architect's desk lamp: round weighted base, thin chrome arm,
  // a round shade and a warm bulb.
  const body = VOXEL_LAMP_COLOR;
  return [
    { x: 0.08, z: 0, y: 0, w: 0.15, h: 0.025, d: 0.15, color: body, finish: 'metal', shape: 'cyl' },
    {
      x: 0.08,
      z: 0,
      y: 0.025,
      w: 0.018,
      h: 0.27,
      d: 0.018,
      color: HQ2_CHROME_COLOR,
      finish: 'chrome',
      shape: 'cyl',
    },
    {
      x: 0.005,
      z: 0,
      y: 0.285,
      w: 0.16,
      h: 0.016,
      d: 0.016,
      color: HQ2_CHROME_COLOR,
      finish: 'chrome',
    },
    {
      x: -0.07,
      z: 0,
      y: 0.2,
      w: 0.14,
      h: 0.09,
      d: 0.14,
      color: body,
      finish: 'metal',
      shape: 'cyl',
    },
    {
      x: -0.07,
      z: 0,
      y: 0.19,
      w: 0.1,
      h: 0.012,
      d: 0.1,
      color: VOXEL_LAMP_BULB_COLOR,
      glow: true,
      shape: 'cyl',
      pool: {
        radius: VOXEL_LAMP_POOL_RADIUS,
        strength: VOXEL_LAMP_POOL_STRENGTH,
        color: VOXEL_LAMP_BULB_COLOR,
      },
    },
  ];
}

function officeChair({ palette, seed = 0 }: ModelInput): ModelBox[] {
  // Round 9: three models in the same colours, picked per chair:
  // a task chair, a high-back with a headrest, and a low armless stool-chair.
  const model = seed < 0.5 ? 'task' : seed < 0.8 ? 'high' : 'low';
  // Tara HQ2: an ergonomic task chair: five-spoke polished base on round
  // casters, a chrome gas lift, a padded fabric seat, a curved mesh back on a
  // spine, and loop armrests.
  const frame = VOXEL_CHAIR_FRAME_COLOR;
  const fabric = palette.main;
  const seatY = VOXEL_SEAT_HEIGHT - 0.09;
  const boxes: ModelBox[] = [
    {
      x: 0,
      z: 0,
      y: 0.07,
      w: 0.09,
      h: 0.05,
      d: 0.09,
      color: frame,
      finish: 'plastic',
      shape: 'cyl',
    },
    {
      x: 0,
      z: 0,
      y: 0.1,
      w: 0.05,
      h: seatY - 0.12,
      d: 0.05,
      color: HQ2_POLISHED_COLOR,
      finish: 'chrome',
      shape: 'cyl',
    },
    { x: 0, z: 0.01, y: seatY - 0.04, w: 0.2, h: 0.05, d: 0.22, color: frame, finish: 'plastic' },
    // Seat: a soft cushion on a shell.
    { x: 0, z: 0.02, y: seatY, w: 0.5, h: 0.04, d: 0.48, color: frame, finish: 'plastic' },
    {
      x: 0,
      z: 0.025,
      y: seatY + 0.03,
      w: 0.48,
      h: 0.075,
      d: 0.46,
      color: fabric,
      finish: 'fabric',
    },
    // Spine and back.
    { x: 0, z: -0.25, y: seatY, w: 0.07, h: 0.22, d: 0.035, color: frame, finish: 'plastic' },
    {
      x: 0,
      z: -0.27,
      y: seatY + 0.17,
      w: 0.46,
      h: model === 'low' ? 0.3 : 0.52,
      d: 0.05,
      color: frame,
      finish: 'plastic',
    },
    {
      x: 0,
      z: -0.25,
      y: seatY + 0.2,
      w: 0.4,
      h: model === 'low' ? 0.24 : 0.46,
      d: 0.02,
      color: fabric,
      finish: 'fabric',
    },
    // Armrests: a post and a padded top each side.
    {
      x: -0.27,
      z: -0.02,
      y: seatY + 0.02,
      w: 0.03,
      h: 0.2,
      d: 0.03,
      color: frame,
      finish: 'plastic',
    },
    {
      x: 0.27,
      z: -0.02,
      y: seatY + 0.02,
      w: 0.03,
      h: 0.2,
      d: 0.03,
      color: frame,
      finish: 'plastic',
    },
    {
      x: -0.27,
      z: 0.01,
      y: seatY + 0.22,
      w: 0.06,
      h: 0.03,
      d: 0.24,
      color: frame,
      finish: 'rubber',
    },
    {
      x: 0.27,
      z: 0.01,
      y: seatY + 0.22,
      w: 0.06,
      h: 0.03,
      d: 0.24,
      color: frame,
      finish: 'rubber',
    },
  ];
  if (model === 'high') {
    // A padded headrest on a short neck.
    boxes.push(
      {
        x: 0,
        z: -0.28,
        y: seatY + 0.69,
        w: 0.06,
        h: 0.08,
        d: 0.03,
        color: frame,
        finish: 'plastic',
      },
      {
        x: 0,
        z: -0.27,
        y: seatY + 0.77,
        w: 0.3,
        h: 0.13,
        d: 0.07,
        color: fabric,
        finish: 'fabric',
        shape: 'round',
      },
    );
  }
  if (model === 'low') {
    // No armrests: drop the last four parts (two posts, two pads).
    boxes.splice(boxes.length - 4, 4);
  }
  // Five spokes, each ending in a twin-wheel caster.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    const reach = 0.3;
    boxes.push({
      x: (Math.cos(a) * reach) / 2,
      z: (Math.sin(a) * reach) / 2,
      y: 0.065,
      w: reach,
      h: 0.03,
      d: 0.045,
      rotY: -a,
      color: HQ2_POLISHED_COLOR,
      finish: 'chrome',
    });
    boxes.push({
      x: Math.cos(a) * reach,
      z: Math.sin(a) * reach,
      y: 0,
      w: 0.055,
      h: 0.055,
      d: 0.055,
      color: frame,
      finish: 'plastic',
      shape: 'ball',
    });
  }
  return boxes;
}

// ── Room furniture: theater, war room, gym, game lab, studio, nap room ──

/** A flat panel facing front: a thin box at depth z, glowing if asked. */
function panel(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  color: string,
  glow = false,
): ModelBox {
  return { x, y, z, w, h, d: 0.01, color, glow };
}

/** A big screen on two feet, standing near the wall behind it. Returns its frame and where the picture goes. */
function standingScreen(
  width: number,
  bottom: number,
  height: number,
  poolRadius: number,
  poolColor: string,
): { boxes: ModelBox[]; front: number } {
  const z = -0.32;
  const frame = VOXEL_TV_FRAME_COLOR;
  const boxes: ModelBox[] = [
    { x: 0, z, y: bottom, w: width + 0.1, h: height + 0.1, d: 0.08, color: frame },
    { x: 0, z, y: bottom + 0.05, w: width, h: height, d: 0.085, color: VOXEL_SCREEN_PANEL_COLOR },
  ];
  for (const x of [-width / 3, width / 3]) {
    boxes.push({ x, z: z - 0.02, y: 0.04, w: 0.08, h: bottom, d: 0.06, color: frame });
    boxes.push({
      x,
      z: z + 0.06,
      y: 0,
      w: 0.16,
      h: 0.04,
      d: 0.5,
      color: frame,
      // The screen's light falls on the floor in front of it.
      pool: x < 0 ? { radius: poolRadius, strength: 0.32, color: poolColor } : undefined,
    });
  }
  return { boxes, front: z + 0.05 };
}

function revenueScreen({ width }: ModelInput): ModelBox[] {
  const w = Math.min(3.6, width - 0.3);
  const bottom = 0.5;
  const h = 1.85;
  const { boxes, front } = standingScreen(w, bottom, h, 2.2, VOXEL_CHART_COLOR);
  const left = -w / 2 + 0.15;
  const base = bottom + 0.25;
  // The headline figure and its label, top-left.
  boxes.push(panel(left + 0.45, bottom + h - 0.32, front, 0.9, 0.18, VOXEL_CHART_TEXT_COLOR, true));
  boxes.push(panel(left + 0.3, bottom + h - 0.45, front, 0.6, 0.05, VOXEL_METAL_COLOR, true));
  // A line chart going up and to the right, filled underneath.
  const points = [
    0.1, 0.14, 0.13, 0.2, 0.28, 0.25, 0.34, 0.42, 0.4, 0.5, 0.58, 0.55, 0.66, 0.78, 0.85,
  ];
  const chartW = w * 0.62;
  const step = chartW / points.length;
  points.forEach((p, i) => {
    const x = left + step * (i + 0.5);
    const top = base + p * (h - 0.75);
    boxes.push(
      panel(x, base, front - 0.002, step + 0.002, top - base, VOXEL_CHART_FILL_COLOR, true),
    );
    boxes.push(panel(x, top, front + 0.002, step + 0.01, 0.045, VOXEL_CHART_COLOR, true));
  });
  boxes.push(panel(left + chartW / 2, base - 0.03, front, chartW, 0.02, VOXEL_METAL_COLOR, true));
  // Bars on the right: this week, by day.
  const bars = [0.3, 0.42, 0.38, 0.55, 0.7, 0.86];
  bars.forEach((b, i) => {
    const x = left + chartW + 0.2 + i * ((w * 0.3) / bars.length);
    boxes.push(panel(x, base, front, 0.1, b * (h - 0.75), VOXEL_CHART_COLOR, true));
  });
  return boxes;
}

function cinemaScreen({ width }: ModelInput): ModelBox[] {
  const w = Math.min(5.6, width - 0.3);
  const bottom = 0.4;
  const h = 2.0;
  const sky = VOXEL_CINEMA_SKY_COLORS;
  const { boxes, front } = standingScreen(w, bottom, h, 3.4, sky[3]);
  const band = (h * 0.7) / sky.length;
  sky.forEach((color, i) => {
    boxes.push(panel(0, bottom + h - band * (i + 1), front, w - 0.02, band, color, true));
  });
  // Rolling hills along the bottom, a sun, and the game's little hero.
  const hills = 14;
  for (let i = 0; i < hills; i++) {
    const hh = h * (0.3 + 0.08 * Math.sin(i * 0.9));
    const x = -w / 2 + (w / hills) * (i + 0.5);
    boxes.push(
      panel(x, bottom + 0.05, front + 0.003, w / hills + 0.01, hh, VOXEL_CINEMA_HILL_COLOR, true),
    );
  }
  boxes.push(panel(w * 0.25, bottom + h * 0.72, front + 0.004, 0.24, 0.24, sky[4], true));
  boxes.push(panel(0, bottom + h * 0.33, front + 0.006, 0.12, 0.2, VOXEL_CINEMA_HERO_COLOR, true));
  return boxes;
}

function treadmill(): ModelBox[] {
  const frame = VOXEL_RUBBER_COLOR;
  return [
    { x: 0, z: 0.2, y: 0, w: 0.72, h: 0.16, d: 1.5, color: frame },
    { x: 0, z: 0.2, y: 0.16, w: 0.56, h: 0.02, d: 1.42, color: shade(frame, 1.4) },
    { x: -0.34, z: -0.55, y: 0.16, w: 0.05, h: 1.05, d: 0.05, color: VOXEL_METAL_COLOR },
    { x: 0.34, z: -0.55, y: 0.16, w: 0.05, h: 1.05, d: 0.05, color: VOXEL_METAL_COLOR },
    { x: 0, z: -0.55, y: 1.15, w: 0.74, h: 0.05, d: 0.08, color: VOXEL_METAL_COLOR },
    { x: 0, z: -0.52, y: 1.2, w: 0.42, h: 0.22, d: 0.08, color: frame },
    {
      x: 0,
      z: -0.475,
      y: 1.25,
      w: 0.3,
      h: 0.12,
      d: 0.01,
      color: VOXEL_ARCADE_SCREEN_COLOR,
      glow: true,
    },
  ];
}

function dumbbellRack({ width }: ModelInput): ModelBox[] {
  const w = width - 0.2;
  const boxes: ModelBox[] = [];
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) {
    boxes.push({ x, z: 0, y: 0, w: 0.08, h: 0.7, d: 0.5, color: VOXEL_RUBBER_COLOR });
  }
  for (const [y, z] of [
    [0.32, 0.1],
    [0.62, -0.08],
  ]) {
    boxes.push({ x: 0, z, y, w, h: 0.04, d: 0.3, color: VOXEL_METAL_COLOR });
    const count = 5;
    for (let i = 0; i < count; i++) {
      const x = -w / 2 + 0.25 + i * ((w - 0.5) / (count - 1));
      const color = VOXEL_DUMBBELL_COLORS[i % VOXEL_DUMBBELL_COLORS.length];
      boxes.push({ x, z, y: y + 0.04, w: 0.06, h: 0.14, d: 0.24, color: VOXEL_METAL_COLOR });
      boxes.push({ x, z: z - 0.1, y: y + 0.04, w: 0.16, h: 0.14, d: 0.08, color });
      boxes.push({ x, z: z + 0.1, y: y + 0.04, w: 0.16, h: 0.14, d: 0.08, color });
    }
  }
  return boxes;
}

function weightBench(): ModelBox[] {
  const frame = VOXEL_RUBBER_COLOR;
  return [
    { x: 0, z: 0.25, y: 0, w: 0.1, h: 0.4, d: 0.1, color: frame },
    { x: 0, z: -0.3, y: 0, w: 0.1, h: 0.4, d: 0.1, color: frame },
    { x: 0, z: 0.0, y: 0.4, w: 0.34, h: 0.1, d: 1.2, color: VOXEL_GYM_RED },
    // Uprights with the barbell resting across them.
    { x: -0.36, z: -0.55, y: 0, w: 0.06, h: 1.0, d: 0.06, color: VOXEL_METAL_COLOR },
    { x: 0.36, z: -0.55, y: 0, w: 0.06, h: 1.0, d: 0.06, color: VOXEL_METAL_COLOR },
    { x: 0, z: -0.55, y: 0.98, w: 1.5, h: 0.035, d: 0.035, color: VOXEL_METAL_COLOR },
    { x: -0.62, z: -0.55, y: 0.82, w: 0.07, h: 0.36, d: 0.36, color: VOXEL_RUBBER_COLOR },
    { x: 0.62, z: -0.55, y: 0.82, w: 0.07, h: 0.36, d: 0.36, color: VOXEL_RUBBER_COLOR },
  ];
}

function punchingBag(): ModelBox[] {
  return [
    { x: 0, z: 0, y: 0, w: 0.6, h: 0.06, d: 0.6, color: VOXEL_RUBBER_COLOR },
    { x: -0.25, z: -0.25, y: 0, w: 0.06, h: 2.2, d: 0.06, color: VOXEL_METAL_COLOR },
    { x: -0.05, z: -0.25, y: 2.15, w: 0.45, h: 0.05, d: 0.05, color: VOXEL_METAL_COLOR },
    { x: 0.1, z: -0.05, y: 1.9, w: 0.02, h: 0.25, d: 0.02, color: VOXEL_METAL_COLOR },
    { x: 0.1, z: -0.05, y: 0.75, w: 0.36, h: 1.15, d: 0.36, color: VOXEL_GYM_RED },
    { x: 0.1, z: -0.05, y: 1.05, w: 0.38, h: 0.06, d: 0.38, color: VOXEL_RUBBER_COLOR },
    { x: 0.1, z: -0.05, y: 1.6, w: 0.38, h: 0.06, d: 0.38, color: VOXEL_RUBBER_COLOR },
  ];
}

function arcade({ palette }: ModelInput): ModelBox[] {
  // The cabinet's colour comes from its sprite, so each can be recoloured in the editor.
  const body = palette.main;
  return [
    { x: 0, z: -0.1, y: 0, w: 0.72, h: 1.7, d: 0.62, color: body },
    { x: 0, z: 0.05, y: 0.85, w: 0.72, h: 0.12, d: 0.5, color: VOXEL_RUBBER_COLOR },
    { x: 0, z: 0.31, y: 0.86, w: 0.6, h: 0.08, d: 0.02, color: shade(body, 0.7) },
    { x: -0.12, z: 0.18, y: 0.97, w: 0.05, h: 0.07, d: 0.05, color: VOXEL_GYM_RED },
    { x: 0.1, z: 0.18, y: 0.97, w: 0.05, h: 0.03, d: 0.05, color: VOXEL_DUMBBELL_COLORS[3] },
    { x: 0.2, z: 0.12, y: 0.97, w: 0.05, h: 0.03, d: 0.05, color: VOXEL_DUMBBELL_COLORS[2] },
    {
      x: 0,
      z: 0.215,
      y: 1.05,
      w: 0.56,
      h: 0.45,
      d: 0.01,
      color: VOXEL_ARCADE_SCREEN_COLOR,
      glow: true,
    },
    {
      x: 0,
      z: 0.215,
      y: 1.56,
      w: 0.66,
      h: 0.12,
      d: 0.01,
      color: VOXEL_ARCADE_MARQUEE_COLOR,
      glow: true,
      pool: { radius: 1.1, strength: 0.3, color: VOXEL_ARCADE_SCREEN_COLOR },
    },
  ];
}

function pingPong({ width, depth }: ModelInput): ModelBox[] {
  const w = width - 0.25;
  const d = depth - 0.35;
  const top = 0.76;
  const boxes: ModelBox[] = [
    { x: 0, z: 0, y: top - 0.05, w, h: 0.05, d, color: VOXEL_TABLE_TENNIS_COLOR },
    { x: 0, z: 0, y: top, w: 0.03, h: 0.15, d: d + 0.1, color: VOXEL_LINE_WHITE },
    { x: 0, z: 0, y: top, w, h: 0.004, d: 0.02, color: VOXEL_LINE_WHITE },
    { x: 0, z: -d / 2 + 0.02, y: top, w, h: 0.004, d: 0.03, color: VOXEL_LINE_WHITE },
    { x: 0, z: d / 2 - 0.02, y: top, w, h: 0.004, d: 0.03, color: VOXEL_LINE_WHITE },
    { x: -w / 2 + 0.02, z: 0, y: top, w: 0.03, h: 0.004, d, color: VOXEL_LINE_WHITE },
    { x: w / 2 - 0.02, z: 0, y: top, w: 0.03, h: 0.004, d, color: VOXEL_LINE_WHITE },
    { x: -0.7, z: 0.3, y: top, w: 0.05, h: 0.05, d: 0.05, color: VOXEL_BALL_COLOR },
    // Bats resting on the table.
    { x: 0.9, z: -0.2, y: top, w: 0.16, h: 0.02, d: 0.18, color: VOXEL_GYM_RED },
    { x: -0.95, z: 0.25, y: top, w: 0.16, h: 0.02, d: 0.18, color: VOXEL_RUBBER_COLOR },
  ];
  boxes.push(...legs(w - 0.4, d - 0.3, top - 0.05, 0.08, VOXEL_RUBBER_COLOR));
  return boxes;
}

/** A camera on a tripod, pointing back (-z) at the set behind it. */
function camera(): ModelBox[] {
  const legColor = VOXEL_METAL_COLOR;
  return [
    { x: -0.2, z: -0.15, y: 0, w: 0.04, h: 1.2, d: 0.04, color: legColor },
    { x: 0.2, z: -0.15, y: 0, w: 0.04, h: 1.2, d: 0.04, color: legColor },
    { x: 0, z: 0.25, y: 0, w: 0.04, h: 1.2, d: 0.04, color: legColor },
    { x: 0, z: 0, y: 1.15, w: 0.16, h: 0.08, d: 0.16, color: VOXEL_RUBBER_COLOR },
    { x: 0, z: 0, y: 1.23, w: 0.3, h: 0.22, d: 0.24, color: VOXEL_RUBBER_COLOR },
    { x: 0, z: -0.18, y: 1.27, w: 0.15, h: 0.15, d: 0.14, color: VOXEL_CHAIR_FRAME_COLOR },
    // The flip-out screen on the operator's side, and the red "recording" light.
    {
      x: 0.17,
      z: 0.04,
      y: 1.26,
      w: 0.01,
      h: 0.12,
      d: 0.16,
      color: VOXEL_SCREEN_IDLE_COLOR,
      glow: true,
    },
    { x: -0.11, z: -0.125, y: 1.4, w: 0.04, h: 0.04, d: 0.01, color: VOXEL_GYM_RED, glow: true },
  ];
}

function ringLight(): ModelBox[] {
  const boxes: ModelBox[] = [
    { x: 0, z: 0, y: 0, w: 0.5, h: 0.04, d: 0.5, color: VOXEL_RUBBER_COLOR },
    { x: 0, z: 0, y: 0.04, w: 0.04, h: 1.25, d: 0.04, color: VOXEL_METAL_COLOR },
  ];
  // The ring: a square of glowing blocks around a phone.
  const r = 0.3;
  const cy = 1.55;
  const t = 0.06;
  const ring = { color: VOXEL_RING_LIGHT_COLOR, glow: true, d: 0.05, z: 0 };
  boxes.push({ ...ring, x: 0, y: cy + r - t, w: r * 2, h: t });
  boxes.push({
    ...ring,
    x: 0,
    y: cy - r,
    w: r * 2,
    h: t,
    pool: { radius: 1.3, strength: 0.4, color: VOXEL_RING_LIGHT_COLOR },
  });
  boxes.push({ ...ring, x: -r + t / 2, y: cy - r, w: t, h: r * 2 });
  boxes.push({ ...ring, x: r - t / 2, y: cy - r, w: t, h: r * 2 });
  boxes.push({
    x: 0,
    z: 0,
    y: cy - 0.14,
    w: 0.14,
    h: 0.26,
    d: 0.03,
    color: VOXEL_CHAIR_FRAME_COLOR,
  });
  return boxes;
}

function mic(): ModelBox[] {
  return [
    { x: 0.15, z: -0.1, y: 0, w: 0.12, h: 0.03, d: 0.12, color: VOXEL_RUBBER_COLOR },
    { x: 0.1, z: -0.05, y: 0.03, w: 0.03, h: 0.3, d: 0.03, color: VOXEL_METAL_COLOR },
    { x: 0.02, z: 0.03, y: 0.3, w: 0.18, h: 0.03, d: 0.03, color: VOXEL_METAL_COLOR },
    { x: -0.08, z: 0.06, y: 0.2, w: 0.09, h: 0.16, d: 0.09, color: VOXEL_RUBBER_COLOR },
    { x: -0.08, z: 0.06, y: 0.33, w: 0.07, h: 0.04, d: 0.07, color: VOXEL_METAL_COLOR },
  ];
}

function bed({ palette, depth }: ModelInput): ModelBox[] {
  const d = depth - 0.1;
  const blanket =
    palette.all.find((hex) => hex !== palette.dark && hex !== palette.light) ?? palette.main;
  return [
    { x: 0, z: 0, y: 0.08, w: 0.9, h: 0.22, d, color: VOXEL_WOOD_DARK_COLOR },
    { x: 0, z: 0, y: 0.3, w: 0.86, h: 0.14, d: d - 0.04, color: VOXEL_BEDSHEET_COLOR },
    { x: 0, z: -d / 2 + 0.06, y: 0.08, w: 0.94, h: 0.75, d: 0.1, color: VOXEL_WOOD_COLOR },
    { x: 0, z: -d / 2 + 0.35, y: 0.44, w: 0.62, h: 0.1, d: 0.3, color: VOXEL_BEDSHEET_COLOR },
    { x: 0, z: 0.25, y: 0.44, w: 0.9, h: 0.06, d: d - 0.6, color: blanket },
    { x: 0, z: -0.12, y: 0.44, w: 0.9, h: 0.07, d: 0.12, color: shade(blanket, 1.25) },
    ...legs(0.84, d - 0.06, 0.08, 0.08, VOXEL_WOOD_DARK_COLOR),
  ];
}

function floorLamp(): ModelBox[] {
  // Tara HQ2: a round marble base, a slim brass pole and a linen drum shade.
  return [
    {
      x: 0,
      z: 0,
      y: 0,
      w: 0.3,
      h: 0.035,
      d: 0.3,
      color: HQ2_MARBLE_COLOR,
      finish: 'stone',
      shape: 'cyl',
    },
    {
      x: 0,
      z: 0,
      y: 0.035,
      w: 0.025,
      h: 1.42,
      d: 0.025,
      color: HQ2_BRASS_COLOR,
      finish: 'chrome',
      shape: 'cyl',
    },
    {
      x: 0,
      z: 0,
      y: 1.42,
      w: 0.46,
      h: 0.32,
      d: 0.46,
      color: VOXEL_FLOOR_LAMP_SHADE_COLOR,
      finish: 'fabric',
      shape: 'cyl',
    },
    {
      x: 0,
      z: 0,
      y: 1.41,
      w: 0.4,
      h: 0.012,
      d: 0.4,
      color: VOXEL_LAMP_BULB_COLOR,
      glow: true,
      shape: 'cyl',
      pool: {
        radius: VOXEL_FLOOR_LAMP_POOL_RADIUS,
        strength: VOXEL_FLOOR_LAMP_POOL_STRENGTH,
        color: VOXEL_LAMP_BULB_COLOR,
      },
    },
    {
      x: 0,
      z: 0,
      y: 1.74,
      w: 0.4,
      h: 0.01,
      d: 0.4,
      color: VOXEL_LAMP_BULB_COLOR,
      glow: true,
      shape: 'cyl',
    },
  ];
}

/** A neon squiggle on a dark backing board, hung on the wall behind its square. */
function neonSign({ width }: ModelInput): ModelBox[] {
  const w = width - 0.2;
  const z = -0.47;
  const y = 1.45;
  const boxes: ModelBox[] = [{ x: 0, z, y, w, h: 0.62, d: 0.04, color: VOXEL_RUBBER_COLOR }];
  const segments = 16;
  for (let i = 0; i < segments; i++) {
    const x = -w / 2 + 0.12 + (i * (w - 0.24)) / (segments - 1);
    const dy = 0.31 + 0.16 * Math.sin(i * 0.9);
    const color = VOXEL_NEON_COLORS[i < segments / 2 ? 0 : 1];
    boxes.push({
      x,
      z: z + 0.04,
      y: y + dy - 0.03,
      w: (w - 0.24) / (segments - 1) + 0.02,
      h: 0.05,
      d: 0.03,
      color,
      glow: true,
      pool: i === 3 ? { radius: 1.3, strength: 0.3, color } : undefined,
    });
  }
  return boxes;
}

function beanBag({ palette }: ModelInput): ModelBox[] {
  const c = palette.main;
  // Tara HQ2: a slouched sack: a wide soft base and a raised back, all fabric.
  return [
    { x: 0, z: 0.04, y: 0, w: 0.82, h: 0.38, d: 0.78, color: c, finish: 'fabric', shape: 'ball' },
    {
      x: 0,
      z: -0.18,
      y: 0.12,
      w: 0.7,
      h: 0.5,
      d: 0.42,
      color: shade(c, 0.95),
      finish: 'fabric',
      shape: 'ball',
    },
    {
      x: 0,
      z: 0.1,
      y: 0.2,
      w: 0.5,
      h: 0.14,
      d: 0.4,
      color: shade(c, 1.1),
      finish: 'fabric',
      shape: 'ball',
    },
  ];
}

function gong(): ModelBox[] {
  const wood = VOXEL_WOOD_DARK_COLOR;
  return [
    { x: -0.4, z: 0, y: 0, w: 0.08, h: 1.6, d: 0.1, color: wood },
    { x: 0.4, z: 0, y: 0, w: 0.08, h: 1.6, d: 0.1, color: wood },
    { x: 0, z: 0, y: 1.6, w: 0.96, h: 0.1, d: 0.12, color: wood },
    { x: 0, z: 0, y: 0, w: 0.96, h: 0.06, d: 0.4, color: wood },
    { x: 0, z: 0, y: 1.42, w: 0.02, h: 0.18, d: 0.02, color: VOXEL_METAL_COLOR },
    { x: 0, z: 0, y: 0.62, w: 0.62, h: 0.8, d: 0.05, color: VOXEL_BRASS_COLOR },
    { x: 0, z: 0.03, y: 0.86, w: 0.28, h: 0.32, d: 0.02, color: shade(VOXEL_BRASS_COLOR, 1.2) },
  ];
}

// ── Files, foosball, reception, logo wall ─────────────────────────

/** A steel filing cabinet: four drawers, each with a handle and a label. */
function filingCabinet(): ModelBox[] {
  const w = 0.56;
  const d = 0.6;
  const h = 1.3;
  const z = -0.12;
  const front = z + d / 2;
  const boxes: ModelBox[] = [
    { x: 0, z, y: 0, w, h, d, color: VOXEL_CABINET_COLOR },
    { x: 0, z, y: h, w: w + 0.02, h: 0.02, d: d + 0.02, color: shade(VOXEL_CABINET_COLOR, 0.8) },
  ];
  const drawer = (h - 0.08) / 4;
  for (let i = 0; i < 4; i++) {
    const y = 0.04 + i * drawer;
    boxes.push({
      x: 0,
      z: front + 0.004,
      y: y + 0.01,
      w: w - 0.06,
      h: drawer - 0.025,
      d: 0.01,
      color: shade(VOXEL_CABINET_COLOR, 1.12),
    });
    boxes.push({
      x: 0,
      z: front + 0.02,
      y: y + drawer * 0.45,
      w: 0.16,
      h: 0.025,
      d: 0.025,
      color: VOXEL_METAL_COLOR,
    });
    boxes.push({
      x: 0,
      z: front + 0.012,
      y: y + drawer * 0.68,
      w: 0.1,
      h: 0.05,
      d: 0.005,
      color: VOXEL_CABINET_LABEL_COLOR,
    });
  }
  return boxes;
}

/** A foosball table: a green pitch in a wooden box, rods with little players. */
function foosball({ width, depth }: ModelInput): ModelBox[] {
  const w = Math.min(1.5, width - 0.3);
  const d = Math.min(0.85, depth - 0.6);
  const top = 0.86;
  const wood = VOXEL_WOOD_DARK_COLOR;
  const boxes: ModelBox[] = [
    { x: 0, z: 0, y: top - 0.2, w, h: 0.04, d, color: VOXEL_TABLE_TENNIS_COLOR },
    { x: 0, z: -d / 2, y: top - 0.2, w, h: 0.22, d: 0.05, color: wood },
    { x: 0, z: d / 2, y: top - 0.2, w, h: 0.22, d: 0.05, color: wood },
    { x: -w / 2, z: 0, y: top - 0.2, w: 0.05, h: 0.22, d, color: wood },
    { x: w / 2, z: 0, y: top - 0.2, w: 0.05, h: 0.22, d, color: wood },
    { x: 0, z: 0, y: top - 0.16, w: 0.015, h: 0.003, d: d - 0.06, color: VOXEL_LINE_WHITE },
    ...legs(w - 0.06, d - 0.06, top - 0.2, 0.07, wood),
    { x: 0.1, z: 0.1, y: top - 0.155, w: 0.035, h: 0.035, d: 0.035, color: VOXEL_LINE_WHITE },
  ];
  const rods = 6;
  for (let i = 0; i < rods; i++) {
    const x = -w / 2 + (w / (rods + 1)) * (i + 1);
    const color = i % 2 ? VOXEL_FOOSBALL_BLUE : VOXEL_FOOSBALL_RED;
    boxes.push({
      x,
      z: 0,
      y: top - 0.06,
      w: 0.018,
      h: 0.018,
      d: d + 0.3,
      color: VOXEL_METAL_COLOR,
    });
    boxes.push({
      x,
      z: d / 2 + 0.17,
      y: top - 0.075,
      w: 0.04,
      h: 0.05,
      d: 0.1,
      color: VOXEL_RUBBER_COLOR,
    });
    for (const z of [-d / 4, 0, d / 4].slice(0, i % 3 === 0 ? 3 : 2)) {
      boxes.push({ x, z, y: top - 0.13, w: 0.04, h: 0.11, d: 0.035, color });
    }
  }
  return boxes;
}

/** A reception counter: an oak front with slats, a stone top, a raised ledge for visitors. */
function reception({ width, depth, palette }: ModelInput): ModelBox[] {
  const w = width - 0.2;
  const d = depth - 0.3;
  const oak = palette.main;
  const boxes: ModelBox[] = [
    // The working top (staff side, -z) at desk height.
    {
      x: 0,
      z: -0.1,
      y: VOXEL_DESK_HEIGHT - 0.04,
      w,
      h: 0.04,
      d: d - 0.2,
      color: VOXEL_STONE_TOP_COLOR,
    },
    // The front panel facing visitors (+z), taller, with a ledge on top.
    { x: 0, z: d / 2 - 0.06, y: 0, w, h: 1.05, d: 0.12, color: oak },
    { x: 0, z: d / 2 - 0.02, y: 1.05, w: w + 0.06, h: 0.04, d: 0.3, color: VOXEL_STONE_TOP_COLOR },
    // Ends and a kick plate.
    { x: -w / 2 + 0.05, z: 0, y: 0, w: 0.1, h: VOXEL_DESK_HEIGHT - 0.04, d, color: oak },
    { x: w / 2 - 0.05, z: 0, y: 0, w: 0.1, h: VOXEL_DESK_HEIGHT - 0.04, d, color: oak },
    { x: 0, z: d / 2 + 0.005, y: 0, w: w - 0.02, h: 0.08, d: 0.01, color: palette.dark },
  ];
  // Vertical slats across the front.
  for (let x = -w / 2 + 0.15; x < w / 2 - 0.1; x += 0.14) {
    boxes.push({ x, z: d / 2 + 0.006, y: 0.1, w: 0.05, h: 0.9, d: 0.012, color: shade(oak, 0.82) });
  }
  // A warm strip of light under the ledge.
  boxes.push({
    x: 0,
    z: d / 2 + 0.05,
    y: 1.02,
    w: w - 0.1,
    h: 0.015,
    d: 0.02,
    color: VOXEL_GLASS_NIGHT_COLOR,
    glow: true,
    pool: { radius: 1.6, strength: 0.35, color: VOXEL_GLASS_NIGHT_COLOR },
  });
  return boxes;
}

/** A free-standing dark oak slab with the brass Torovia mark, lit from below. */
function logoWall({ width }: ModelInput): ModelBox[] {
  const w = width - 0.3;
  const h = 2.1;
  const z = -0.1;
  const front = z + 0.09;
  const boxes: ModelBox[] = [
    { x: 0, z, y: 0, w, h, d: 0.18, color: VOXEL_LOGO_SLAB_COLOR },
    { x: 0, z, y: h, w: w + 0.04, h: 0.04, d: 0.2, color: shade(VOXEL_LOGO_SLAB_COLOR, 0.8) },
    // Vertical grooves in the wood.
  ];
  for (let x = -w / 2 + 0.2; x < w / 2; x += 0.3) {
    boxes.push({
      x,
      z: front + 0.002,
      y: 0.05,
      w: 0.015,
      h: h - 0.1,
      d: 0.004,
      color: shade(VOXEL_LOGO_SLAB_COLOR, 0.75),
    });
  }
  // The mark: a brass "T", then a row of brass letters.
  const brass = VOXEL_BRASS_COLOR;
  const y = 1.15;
  boxes.push({
    x: -w / 2 + 0.75,
    z: front + 0.02,
    y: y + 0.42,
    w: 0.5,
    h: 0.1,
    d: 0.03,
    color: brass,
    glow: true,
  });
  boxes.push({
    x: -w / 2 + 0.75,
    z: front + 0.02,
    y,
    w: 0.12,
    h: 0.45,
    d: 0.03,
    color: brass,
    glow: true,
  });
  for (let i = 0; i < 7; i++) {
    boxes.push({
      x: -w / 2 + 1.35 + i * 0.42,
      z: front + 0.02,
      y: y + 0.12,
      w: 0.28,
      h: 0.32,
      d: 0.03,
      color: i % 2 ? shade(brass, 0.85) : brass,
      glow: true,
    });
  }
  // Warm uplight washing the slab.
  boxes.push({
    x: 0,
    z: front + 0.12,
    y: 0,
    w: w - 0.2,
    h: 0.04,
    d: 0.06,
    color: VOXEL_GLASS_NIGHT_COLOR,
    glow: true,
    pool: { radius: VOXEL_LOGO_POOL_RADIUS, strength: 0.45, color: VOXEL_GLASS_NIGHT_COLOR },
  });
  return boxes;
}
