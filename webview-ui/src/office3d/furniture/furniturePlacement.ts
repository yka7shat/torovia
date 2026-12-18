import {
  TILE_SIZE,
  VOXEL_DESK_COFFEE_COLOR,
  VOXEL_DESK_MUG_COLORS,
  VOXEL_DESK_PHONE_COLOR,
  VOXEL_DESK_PLANT_COLOR,
  VOXEL_DESK_POT_COLOR,
  VOXEL_NOTE_COLORS,
  VOXEL_PAPER_COLOR,
  VOXEL_PEN_COLOR,
  VOXEL_WALL_ART_OFFSET,
  VOXEL_WALL_ART_TOP_GAP,
  VOXEL_WALL_HEIGHT,
} from '../../constants.js';
import { getColorizedSprite } from '../../office/colorize.js';
import { getCatalogEntry } from '../../office/layout/furnitureCatalog.js';
import type { OfficeLayout, PlacedFurniture, SpriteData } from '../../office/types.js';
import { TileType } from '../../office/types.js';
import { getStyleTheme } from '../styles/styleTheme.js';
import { blockPosition } from '../world/roomBlocks.js';
import {
  buildModel,
  computerScreenOn,
  type FurnitureKind,
  furnitureKind,
  type ModelBox,
  spritePalette,
  surfaceHeight,
} from './furnitureModels.js';
import { finishFor } from './kindFinish.js';

/**
 * Torovia: where each piece of office furniture goes in 3D.
 *
 * Pure data, no drawing. Turns the layout's furniture list into:
 * - blocks, already turned to face the right way and moved into place;
 * - pictures: flat images of the item's sprite, for wall art (paintings,
 *   clocks, whiteboards) and for any item without a block model yet.
 */

/** A flat picture in the room. x/y/z: centre; rotationY: which way it faces. */
export interface FurniturePicture {
  key: string;
  sprite: SpriteData;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  rotationY: number;
  rotationZ?: number;
  mirrored: boolean;
}

/** A soft pool of light baked onto a surface (a desk lamp's glow on the desk). */
export interface LightPool {
  x: number;
  y: number;
  z: number;
  radius: number;
  strength: number;
  color: string;
}

/** A monitor's "in use" screen, shown while an agent works at it (by the item's uid). */
export interface ComputerScreen {
  uid: string;
  boxes: ModelBox[];
}

export interface FurnitureSelection {
  uid: string;
  part?: number;
}

type PlacedBox = ModelBox & { uid?: string; part?: number };

export interface FurnitureScene {
  boxes: PlacedBox[];
  parts: Map<string, string[]>;
  pictures: FurniturePicture[];
  pools: LightPool[];
  screens: ComputerScreen[];
}

/** Quarter turns (around the up axis) for each way an item can face. */
const QUARTER_TURNS: Record<string, number> = { front: 0, right: 1, back: 2, left: 3 };

interface Footprint {
  col: number;
  row: number;
  cols: number;
  rows: number;
}

export function buildFurnitureScene(layout: OfficeLayout): FurnitureScene {
  const { cols, rows, tiles } = layout;
  const tileAt = (col: number, row: number): number | undefined =>
    col < 0 || row < 0 || col >= cols || row >= rows ? undefined : tiles[row * cols + col];

  const items = layout.furniture
    .map((item) => describe(item, tileAt, rows))
    .filter((item): item is Described => item !== null);

  // Desk tops: anything that can sit on a surface and overlaps one sits on top.
  const surfaceAt = new Map<string, number>();
  for (const item of items) {
    const height = surfaceHeight(item.kind);
    if (height === null) continue;
    forEachTile(item.footprint, (c, r) => {
      surfaceAt.set(
        `${c},${r}`,
        Math.max(height * scale(item.item.appearance?.height), surfaceAt.get(`${c},${r}`) ?? 0),
      );
    });
  }

  const boxes: PlacedBox[] = [];
  const parts = new Map<string, string[]>();
  const pictures: FurniturePicture[] = [];
  const pools: LightPool[] = [];
  const screens: ComputerScreen[] = [];
  // Desk squares that already hold something (a monitor, a lamp, a mug).
  const taken = new Set<string>();
  for (const item of items) {
    if (!item.entry.canPlaceOnSurfaces) continue;
    forEachTile(item.footprint, (c, r) => taken.add(`${c},${r}`));
  }
  for (const item of items) {
    const appearance = item.item.appearance;
    const widthScale = scale(appearance?.width);
    const heightScale = scale(appearance?.height);
    const depthScale = scale(appearance?.depth);
    const extraTurns = Number.isInteger(appearance?.turns) ? (appearance?.turns ?? 0) % 4 : 0;

    if (item.kind === 'wallPicture') {
      const picture = wallPicture(item, layout, tileAt);
      if (picture && getStyleTheme().wallArt) {
        const palette = spriteColors(item.sprite);
        parts.set(item.uid, palette);
        pictures.push({
          ...picture,
          rotationZ: (extraTurns * Math.PI) / 2,
          sprite: recolorSprite(item.sprite, item.item, palette),
          width: picture.width * widthScale,
          height: picture.height * heightScale,
          z: picture.z + (depthScale - 1) * 0.12,
        });
      }
      continue;
    }

    const baseTurns = QUARTER_TURNS[item.facing] ?? 0;
    const turns = (baseTurns + extraTurns + 4) % 4;
    const sideways = baseTurns % 2 === 1;
    const { footprint } = item;
    // Centre of the footprint, in the same units as blockPosition.
    const first = blockPosition(footprint.col, footprint.row, cols, rows);
    const centerX = first.x - 0.5 + footprint.cols / 2;
    const centerZ = first.z - 0.5 + footprint.rows / 2;

    let baseY = 0;
    if (item.entry.canPlaceOnSurfaces) {
      forEachTile(footprint, (c, r) => {
        baseY = Math.max(baseY, surfaceAt.get(`${c},${r}`) ?? 0);
      });
    }

    if (item.kind === 'unknown') {
      // No block model yet: stand the sprite up as a picture in its footprint.
      const palette = spriteColors(item.sprite);
      parts.set(item.uid, palette);
      pictures.push({
        key: item.uid,
        sprite: recolorSprite(item.sprite, item.item, palette),
        x: centerX,
        y: baseY + (item.spriteHeight * heightScale) / 2,
        z: centerZ + (depthScale - 1) * 0.12,
        width: item.spriteWidth * widthScale,
        height: item.spriteHeight * heightScale,
        rotationY: (extraTurns * Math.PI) / 2,
        mirrored: item.facing === 'left',
      });
      continue;
    }

    const model = buildModel({
      kind: item.kind,
      type: item.entry.type,
      // A sideways item's own "across" runs along the room's depth.
      width: sideways ? footprint.rows : footprint.cols,
      depth: sideways ? footprint.cols : footprint.rows,
      spriteHeight: item.spriteHeight,
      palette: spritePalette(item.sprite),
      seed: seedOf(item.uid),
    });
    if (item.kind === 'desk' && getStyleTheme().clutter) {
      const clutter: ModelBox[] = [];
      addClutter(item, layout, taken, clutter);
      model.push(
        ...clutter.map((box) =>
          turn(
            {
              ...box,
              x: box.x - centerX,
              z: box.z - centerZ,
            },
            (4 - baseTurns) % 4,
          ),
        ),
      );
    }
    parts.set(
      item.uid,
      model.map((box) => box.color),
    );
    const place = (box: ModelBox, index?: number): PlacedBox => {
      const part = index === undefined ? undefined : appearance?.parts?.[String(index)];
      const partWidth = scale(part?.width ?? part?.size);
      const partHeight = scale(part?.height ?? part?.size);
      const partDepth = scale(part?.depth ?? part?.size);
      const turned = turn(
        {
          ...box,
          finish: box.finish ?? finishFor(item.kind, box),
          color: validHex(part?.color) ? part.color : tint(box.color, appearance?.color),
          x: box.x * widthScale,
          z: box.z * depthScale,
          y: (box.y + (box.h * (1 - partHeight)) / 2) * heightScale,
          w: box.w * widthScale * partWidth,
          d: box.d * depthScale * partDepth,
          h: box.h * heightScale * partHeight,
        },
        turns,
      );
      return {
        ...turned,
        uid: item.uid,
        part: index,
        x: turned.x + centerX,
        y: turned.y + baseY,
        z: turned.z + centerZ,
      };
    };
    model.forEach((box, index) => {
      const placed = place(box, index);
      boxes.push(placed);
      if (box.pool) {
        pools.push({
          x: placed.x,
          y: baseY,
          z: placed.z,
          ...box.pool,
          color: validHex(appearance?.parts?.[String(index)]?.color)
            ? placed.color
            : tint(box.pool.color, appearance?.color),
        });
      }
    });
    if (item.kind === 'computer' && !/_ON/.test(item.entry.type)) {
      screens.push({
        uid: item.uid,
        boxes: computerScreenOn(seedOf(item.uid)).map((box) => place(box)),
      });
    }
  }
  return { boxes, pictures, pools, screens, parts };
}

function scale(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(1.25, Math.max(0.65, value))
    : 1;
}

function validHex(value: string | undefined): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}

/** Keep material shading visible when applying one color to a whole piece. */
function tint(source: string, color: string | undefined): string {
  if (!validHex(source) || !validHex(color)) return source;
  const channels = (hex: string) =>
    [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
  const [r, g, b] = channels(source);
  const light = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return (
    '#' +
    channels(color)
      .map((channel) =>
        Math.min(255, Math.round(channel * (0.48 + light * 0.85)))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

function spriteColors(sprite: SpriteData): string[] {
  return [...new Set(sprite.flat().filter(validHex))].sort();
}

function recolorSprite(sprite: SpriteData, item: PlacedFurniture, palette: string[]): SpriteData {
  if (!item.appearance) return sprite;
  const colors = new Map(
    palette.map((color, index) => {
      const override = item.appearance?.parts?.[String(index)]?.color;
      return [color, validHex(override) ? override : tint(color, item.appearance?.color)];
    }),
  );
  return sprite.map((row) => row.map((pixel) => colors.get(pixel) ?? pixel));
}

/**
 * The little things that make a desk look used: a stack of paper, a few sticky
 * notes, a pen. Placed on free desk squares in a fixed pattern (the same every
 * time for the same desk), so nothing jumps around when the office reloads.
 */
function addClutter(
  item: Described,
  layout: OfficeLayout,
  taken: Set<string>,
  boxes: ModelBox[],
): void {
  const top = surfaceHeight(item.kind) ?? 0;
  let seed = 0;
  for (const ch of item.uid) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const random = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  forEachTile(item.footprint, (col, row) => {
    if (taken.has(`${col},${row}`)) return;
    const roll = random();
    if (roll < 0.3) return;
    const { x, z } = blockPosition(col, row, layout.cols, layout.rows);
    const dx = (random() - 0.5) * 0.4;
    const dz = (random() - 0.5) * 0.3;
    const spin = (random() - 0.5) * 0.9;
    if (roll < 0.47) {
      // A small stack of paper, slightly squint.
      const sheets = 1 + Math.floor(random() * 3);
      for (let i = 0; i < sheets; i++) {
        boxes.push({
          x: x + dx + (random() - 0.5) * 0.03,
          z: z + dz + (random() - 0.5) * 0.03,
          y: top + i * 0.008,
          w: 0.22,
          h: 0.008,
          d: 0.3,
          color: VOXEL_PAPER_COLOR,
          finish: 'paper',
          shape: 'box',
          rotY: spin * 0.4,
        });
      }
    } else if (roll < 0.58) {
      // A few sticky notes.
      const notes = 1 + Math.floor(random() * 3);
      for (let i = 0; i < notes; i++) {
        boxes.push({
          x: x + dx + i * 0.1,
          z: z + dz + (random() - 0.5) * 0.08,
          y: top,
          w: 0.08,
          h: 0.006,
          d: 0.08,
          color: VOXEL_NOTE_COLORS[Math.floor(random() * VOXEL_NOTE_COLORS.length)],
          finish: 'paper',
          shape: 'box',
        });
      }
    } else if (roll < 0.7) {
      // A mug of coffee (round 9).
      const mug = VOXEL_DESK_MUG_COLORS[Math.floor(random() * VOXEL_DESK_MUG_COLORS.length)];
      boxes.push(
        {
          x: x + dx,
          z: z + dz,
          y: top,
          w: 0.09,
          h: 0.1,
          d: 0.09,
          color: mug,
          finish: 'plastic',
          shape: 'cyl',
        },
        {
          x: x + dx,
          z: z + dz,
          y: top + 0.085,
          w: 0.07,
          h: 0.017,
          d: 0.07,
          color: VOXEL_DESK_COFFEE_COLOR,
          finish: 'plastic',
          shape: 'cyl',
        },
        {
          x: x + dx + 0.06,
          z: z + dz,
          y: top + 0.03,
          w: 0.03,
          h: 0.05,
          d: 0.015,
          color: mug,
          finish: 'plastic',
        },
      );
    } else if (roll < 0.78) {
      // A phone, face down or up.
      boxes.push({
        x: x + dx,
        z: z + dz,
        y: top,
        w: 0.08,
        h: 0.012,
        d: 0.16,
        color: VOXEL_DESK_PHONE_COLOR,
        finish: 'plastic',
        rotY: spin,
      });
    } else if (roll < 0.86) {
      // A small succulent in a white pot.
      boxes.push(
        {
          x: x + dx,
          z: z + dz,
          y: top,
          w: 0.1,
          h: 0.08,
          d: 0.1,
          color: VOXEL_DESK_POT_COLOR,
          finish: 'plastic',
          shape: 'cyl',
        },
        {
          x: x + dx,
          z: z + dz,
          y: top + 0.07,
          w: 0.12,
          h: 0.09,
          d: 0.12,
          color: VOXEL_DESK_PLANT_COLOR,
          finish: 'leaf',
          shape: 'ball',
        },
      );
    } else if (roll < 0.92) {
      // Over-ear headphones lying flat.
      for (const side of [-1, 1]) {
        boxes.push({
          x: x + dx + side * 0.07,
          z: z + dz,
          y: top,
          w: 0.08,
          h: 0.035,
          d: 0.08,
          color: VOXEL_DESK_PHONE_COLOR,
          finish: 'plastic',
          shape: 'cyl',
        });
      }
      boxes.push({
        x: x + dx,
        z: z + dz - 0.04,
        y: top + 0.01,
        w: 0.14,
        h: 0.02,
        d: 0.025,
        color: VOXEL_DESK_PHONE_COLOR,
        finish: 'plastic',
      });
    } else {
      // A notebook with a pen on it.
      boxes.push({
        x: x + dx,
        z: z + dz,
        y: top,
        w: 0.2,
        h: 0.02,
        d: 0.26,
        color: VOXEL_NOTE_COLORS[3],
        finish: 'paper',
        rotY: spin * 0.3,
      });
      boxes.push({
        x: x + dx + 0.03,
        z: z + dz,
        y: top + 0.02,
        w: 0.015,
        h: 0.015,
        d: 0.18,
        color: VOXEL_PEN_COLOR,
        finish: 'plastic',
      });
    }
  });
}

/** A fixed number in 0..1 for an item, from its id (the same on every load). */
function seedOf(uid: string): number {
  let h = 2166136261;
  for (const ch of uid) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

interface Described {
  uid: string;
  kind: FurnitureKind;
  entry: NonNullable<ReturnType<typeof getCatalogEntry>>;
  sprite: SpriteData;
  spriteWidth: number;
  spriteHeight: number;
  facing: string;
  footprint: Footprint;
  item: PlacedFurniture;
}

function isFloorTile(tile: number | undefined): boolean {
  return tile !== undefined && tile !== TileType.WALL && tile !== TileType.VOID;
}

function describe(
  item: PlacedFurniture,
  tileAt: (col: number, row: number) => number | undefined,
  tileRows: number,
): Described | null {
  const entry = getCatalogEntry(item.type);
  if (!entry) return null;
  const kind = furnitureKind(item.type);

  // Use the same colour override as the 2D office.
  let sprite = entry.sprite;
  if (item.color) {
    const { h, s, b, c } = item.color;
    sprite = getColorizedSprite(
      `furn-${item.type}-${h}-${s}-${b}-${c}-${item.color.colorize ? 1 : 0}`,
      entry.sprite,
      item.color,
    );
  }

  // The footprint's top rows can be "background" (the part of the 2D drawing
  // that rises above the item). Desks keep their whole footprint; everything else
  // stands on the rows below the background. Wall items only use floor rows.
  const background = surfaceHeight(kind) !== null ? 0 : (entry.backgroundTiles ?? 0);
  let firstRow = item.row + background;
  let lastRow = item.row + entry.footprintH - 1;
  if (entry.canPlaceOnWalls) {
    // A wall item's bottom row is on the wall (it may rise above it); it stands
    // on the floor just in front of that wall. Works for walls between rooms too.
    firstRow = item.row + entry.footprintH - 1;
    while (firstRow < tileRows && !isFloorTile(tileAt(item.col, firstRow))) firstRow++;
    lastRow = Math.max(lastRow, firstRow);
  }

  const orientation = entry.orientation ?? 'front';
  let facing = orientation === 'side' ? 'right' : orientation;
  // A side-on computer's screen faces the other way from a side-on chair: in the
  // 2D layouts a "side" PC sits right of the chair that faces it.
  if (kind === 'computer' && (facing === 'right' || facing === 'left')) {
    facing = facing === 'right' ? 'left' : 'right';
  }
  return {
    uid: item.uid,
    kind,
    entry,
    sprite,
    spriteWidth: (sprite[0]?.length ?? 0) / TILE_SIZE,
    spriteHeight: sprite.length / TILE_SIZE,
    facing,
    footprint: {
      col: item.col,
      row: firstRow,
      cols: entry.footprintW,
      rows: Math.max(1, lastRow - firstRow + 1),
    },
    item,
  };
}

/** A painting, clock or whiteboard: the sprite, hung flat on the wall behind it. */
function wallPicture(
  item: Described,
  layout: OfficeLayout,
  tileAt: (col: number, row: number) => number | undefined,
): FurniturePicture | null {
  // Find the wall's face: the first floor square below the item's wall row.
  let row = item.item.row + item.entry.footprintH - 1;
  while (row < layout.rows && !isFloorTile(tileAt(item.item.col, row))) row++;
  if (row >= layout.rows) return null;
  const position = blockPosition(item.item.col, row, layout.cols, layout.rows);
  const top = VOXEL_WALL_HEIGHT - VOXEL_WALL_ART_TOP_GAP;
  return {
    key: item.uid,
    sprite: item.sprite,
    x: position.x - 0.5 + item.spriteWidth / 2,
    y: top - item.spriteHeight / 2,
    z: position.z - 0.5 + VOXEL_WALL_ART_OFFSET,
    width: item.spriteWidth,
    height: item.spriteHeight,
    rotationY: 0,
    mirrored: false,
  };
}

/** Turn a box a number of quarter turns (counter-clockwise seen from above). */
function turn(box: ModelBox, turns: number): ModelBox {
  let { x, z, w, d } = box;
  for (let i = 0; i < turns; i++) {
    // Front (+z) turns to face right (+x).
    [x, z] = [z, -x];
    [w, d] = [d, w];
  }
  return { ...box, x, z, w, d };
}

function forEachTile(footprint: Footprint, visit: (col: number, row: number) => void): void {
  for (let r = 0; r < footprint.rows; r++) {
    for (let c = 0; c < footprint.cols; c++) visit(footprint.col + c, footprint.row + r);
  }
}
