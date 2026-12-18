import { useEffect, useMemo } from 'react';
import { BoxGeometry, Color, InstancedMesh, MeshStandardMaterial, Object3D } from 'three';

import type { ColorValue } from '../../components/ui/types.js';
import {
  CARPET_DEFAULT_ACCENT_COLOR,
  CARPET_DEFAULT_COLOR,
  VOXEL_RUG_BORDER,
  VOXEL_RUG_HEIGHT,
  VOXEL_RUG_SAMPLE_PIXEL,
} from '../../constants.js';
import { flatColorizeSprite } from '../../office/colorize.js';
import type { CarpetTile, OfficeLayout } from '../../office/types.js';
import { getStyleTheme } from '../styles/styleTheme.js';
import { blockPosition } from '../world/roomBlocks.js';
import { fabricTexture } from '../world/voxelTextures.js';

/**
 * Torovia: the layout's carpets as real rugs, a little raised off the floor.
 * Each rug wears a woven texture in its main colour, a border in its accent
 * colour wherever it ends, and a scatter of small accent flecks. Carpets drawn
 * in the 2D editor show up here with the same colours.
 */
export function Rugs({ layout }: { layout: OfficeLayout }) {
  const meshes = useMemo(() => buildRugs(layout), [layout]);
  useEffect(
    () => () => {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        const material = mesh.material as MeshStandardMaterial;
        material.map?.dispose();
        material.dispose();
        mesh.dispose();
      }
    },
    [meshes],
  );
  return (
    <>
      {meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  );
}

/** The flat colour a carpet colour setting gives (as the 2D carpets are tinted). */
function carpetHex(color: ColorValue): string {
  const tinted = flatColorizeSprite([[VOXEL_RUG_SAMPLE_PIXEL]], color)[0][0];
  return tinted.slice(0, 7);
}

interface Piece {
  x: number;
  z: number;
  w: number;
  d: number;
  y: number;
  h: number;
  color: Color;
}

function buildRugs(layout: OfficeLayout): InstancedMesh[] {
  const { cols, rows } = layout;
  const carpets = layout.carpetTiles ?? [];
  const at = (col: number, row: number): CarpetTile | null =>
    col < 0 || row < 0 || col >= cols || row >= rows ? null : (carpets[row * cols + col] ?? null);
  const key = (tile: CarpetTile | null): string =>
    tile
      ? `${tile.variant}-${JSON.stringify(tile.color ?? null)}-${JSON.stringify(tile.accentColor ?? null)}`
      : '';

  const slabs: Piece[] = [];
  const trims: Piece[] = [];
  const h = VOXEL_RUG_HEIGHT;
  const edge = VOXEL_RUG_BORDER;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const tile = at(col, row);
      if (!tile) continue;
      const main = new Color(carpetHex(tile.color ?? CARPET_DEFAULT_COLOR));
      const accent = new Color(carpetHex(tile.accentColor ?? CARPET_DEFAULT_ACCENT_COLOR));
      const { x, z } = blockPosition(col, row, cols, rows);
      slabs.push({ x, z, w: 1, d: 1, y: 0, h, color: main });

      // A border wherever the rug ends (the next square has a different or no carpet).
      const same = key(tile);
      const top = h;
      const borders: Array<[number, number, number, number]> = [];
      if (key(at(col, row - 1)) !== same) borders.push([x, z - 0.5 + edge / 2, 1, edge]);
      if (key(at(col, row + 1)) !== same) borders.push([x, z + 0.5 - edge / 2, 1, edge]);
      if (key(at(col - 1, row)) !== same) borders.push([x - 0.5 + edge / 2, z, edge, 1]);
      if (key(at(col + 1, row)) !== same) borders.push([x + 0.5 - edge / 2, z, edge, 1]);
      for (const [bx, bz, bw, bd] of borders) {
        trims.push({ x: bx, z: bz, w: bw, d: bd, y: top, h: 0.004, color: accent });
      }
      // Two small flecks per square, in a fixed pattern.
      const seed = (col * 73856093) ^ (row * 19349663);
      for (let i = 0; i < 2; i++) {
        const fx = (((seed >>> (i * 5)) & 15) / 15 - 0.5) * 0.6;
        const fz = (((seed >>> (i * 5 + 10)) & 15) / 15 - 0.5) * 0.6;
        trims.push({ x: x + fx, z: z + fz, w: 0.07, d: 0.035, y: top, h: 0.003, color: accent });
      }
    }
  }

  const meshes: InstancedMesh[] = [];
  const geometry = () => new BoxGeometry(1, 1, 1);
  if (slabs.length > 0) {
    meshes.push(
      instanced(
        slabs,
        new MeshStandardMaterial({ map: fabricTexture(), roughness: 1 }),
        geometry(),
      ),
    );
  }
  if (trims.length > 0) {
    meshes.push(instanced(trims, new MeshStandardMaterial({ roughness: 1 }), geometry()));
  }
  return meshes;
}

function instanced(pieces: Piece[], material: MeshStandardMaterial, geometry: BoxGeometry) {
  const mesh = new InstancedMesh(geometry, material, pieces.length);
  const placer = new Object3D();
  getStyleTheme().surface(material);
  pieces.forEach((piece, i) => {
    placer.position.set(piece.x, piece.y + piece.h / 2, piece.z);
    placer.scale.set(piece.w, piece.h, piece.d);
    placer.updateMatrix();
    mesh.setMatrixAt(i, placer.matrix);
    mesh.setColorAt(i, piece.color);
  });
  mesh.receiveShadow = true;
  return mesh;
}
