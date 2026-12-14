import { useEffect, useMemo } from 'react';
import {
  AdditiveBlending,
  CanvasTexture,
  Group,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  MultiplyBlending,
  PlaneGeometry,
} from 'three';

import {
  VOXEL_AO_BLUR_PIXELS,
  VOXEL_AO_COLOR,
  VOXEL_AO_PIXELS_PER_BLOCK,
  VOXEL_AO_STRENGTH,
  VOXEL_CEILING_LIGHT_COLOR,
  VOXEL_CEILING_LIGHT_INTENSITY,
  VOXEL_CEILING_LIGHT_RANGE,
  VOXEL_LANTERN_COLOR,
  VOXEL_LANTERN_INTENSITY,
  VOXEL_LANTERN_RANGE,
} from '../constants.js';
import type { OfficeLayout } from '../office/types.js';
import { TileType } from '../office/types.js';
import { buildFurnitureScene } from './furniturePlacement.js';
import type { RoomBlocks } from './roomBlocks.js';

/** Things standing lower than this count as "on the floor" for the soft shadow. */
const FLOOR_LEVEL = 0.1;
/** Lifts the shadow layer just above the floor so they don't flicker into each other. */
const LIFT = 0.004;

/**
 * Torovia: baked soft shadows on the floor ("ambient occlusion"), the cheap way
 * cozy voxel scenes get their realistic look. Corners, the base of every wall and
 * the floor under furniture get a soft darkening, painted once into a texture
 * and laid over the floor. The warm pools of light under the ceiling lights and
 * lanterns are painted the same way, into a second layer that brightens. Nothing
 * is computed per frame: this is the "baked light" trick.
 */
export function FloorOcclusion({ layout, room }: { layout: OfficeLayout; room: RoomBlocks }) {
  const group = useMemo(() => {
    const g = new Group();
    g.add(buildOcclusion(layout));
    g.add(buildLightPools(room));
    return g;
  }, [layout, room]);
  useEffect(
    () => () => {
      for (const child of group.children) {
        const mesh = child as Mesh<PlaneGeometry, MeshBasicMaterial>;
        mesh.geometry.dispose();
        mesh.material.map?.dispose();
        mesh.material.dispose();
      }
    },
    [group],
  );
  return <primitive object={group} />;
}

/** Warm light pools on the floor under each ceiling light and in front of each lantern. */
function buildLightPools(room: RoomBlocks): Mesh<PlaneGeometry, MeshBasicMaterial> {
  const { cols, rows } = room;
  const px = VOXEL_AO_PIXELS_PER_BLOCK;
  const canvas = document.createElement('canvas');
  canvas.width = cols * px;
  canvas.height = rows * px;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.globalCompositeOperation = 'lighter';
    const pool = (col: number, row: number, radius: number, color: string, strength: number) => {
      const x = (col + 0.5) * px;
      const y = (row + 0.5) * px;
      const r = radius * px;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, color);
      glow.addColorStop(1, 'transparent');
      ctx.globalAlpha = strength;
      ctx.fillStyle = glow;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    for (const light of room.ceilingLights) {
      pool(
        light.col,
        light.row,
        VOXEL_CEILING_LIGHT_RANGE,
        VOXEL_CEILING_LIGHT_COLOR,
        VOXEL_CEILING_LIGHT_INTENSITY,
      );
    }
    for (const lantern of room.lanterns) {
      // The lantern hangs on the wall; its pool lands on the floor just in front.
      pool(
        lantern.col,
        lantern.row + 1.2,
        VOXEL_LANTERN_RANGE,
        VOXEL_LANTERN_COLOR,
        VOXEL_LANTERN_INTENSITY,
      );
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.magFilter = LinearFilter;
  const material = new MeshBasicMaterial({
    map: texture,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new Mesh(new PlaneGeometry(cols, rows), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = LIFT * 2;
  return mesh;
}

function buildOcclusion(layout: OfficeLayout): Mesh<PlaneGeometry, MeshBasicMaterial> {
  const { cols, rows, tiles } = layout;
  const px = VOXEL_AO_PIXELS_PER_BLOCK;
  const width = cols * px;
  const height = rows * px;

  // 1. Paint what blocks light from the side: walls, and furniture standing on the floor.
  const shape = document.createElement('canvas');
  shape.width = width;
  shape.height = height;
  const sctx = shape.getContext('2d');
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const octx = out.getContext('2d');
  if (sctx && octx) {
    sctx.fillStyle = VOXEL_AO_COLOR;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const tile = tiles[row * cols + col];
        if (tile === TileType.WALL || tile === TileType.VOID)
          sctx.fillRect(col * px, row * px, px, px);
      }
    }
    // Furniture boxes are centred on the room; put them back in grid pixels.
    for (const box of buildFurnitureScene(layout).boxes) {
      if (box.y > FLOOR_LEVEL) continue;
      const left = (box.x - box.w / 2 + cols / 2) * px;
      const top = (box.z - box.d / 2 + rows / 2) * px;
      sctx.fillRect(left, top, box.w * px, box.d * px);
    }

    // 2. Blur it into soft shadows, then turn darkness into a multiply colour
    //    (white = untouched floor).
    octx.filter = `blur(${VOXEL_AO_BLUR_PIXELS}px)`;
    octx.drawImage(shape, 0, 0);
    const image = octx.getImageData(0, 0, width, height);
    for (let i = 0; i < image.data.length; i += 4) {
      const shade = Math.round(255 * (1 - VOXEL_AO_STRENGTH * (image.data[i + 3] / 255)));
      image.data[i] = shade;
      image.data[i + 1] = shade;
      image.data[i + 2] = shade;
      image.data[i + 3] = 255;
    }
    octx.putImageData(image, 0, 0);
  }

  const texture = new CanvasTexture(out);
  texture.magFilter = LinearFilter;
  const material = new MeshBasicMaterial({
    map: texture,
    blending: MultiplyBlending,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
  });
  const mesh = new Mesh(new PlaneGeometry(cols, rows), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = LIFT;
  return mesh;
}
