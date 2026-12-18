import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
} from 'three';

import { NIGHT_LIGHT_WARM, VOXEL_WINDOW_SILL, VOXEL_WINDOW_TOP } from '../../constants.js';
import { liveLight } from '../lighting/liveLight.js';
import { blockPosition, type RoomBlocks } from './roomBlocks.js';

/** How bright a lit window is at full night (additive, so this is subtle). */
const WINDOW_GLOW = 0.4;

/**
 * Tara HQ: at night the outer windows glow warm, as if the office is lit from
 * inside. By day they are invisible. Light only: no wall or colour changes.
 */
export function WindowGlow({ room }: { room: RoomBlocks }) {
  const mesh = useMemo(() => buildGlow(room), [room]);
  useEffect(
    () => () => {
      if (!mesh) return;
      mesh.geometry.dispose();
      (mesh.material as MeshBasicMaterial).dispose();
      mesh.dispose();
    },
    [mesh],
  );
  useFrame(() => {
    if (!mesh) return;
    const night = liveLight.night;
    mesh.visible = night > 0.05;
    (mesh.material as MeshBasicMaterial).opacity = WINDOW_GLOW * night;
  });
  return mesh ? <primitive object={mesh} /> : null;
}

function buildGlow(room: RoomBlocks): InstancedMesh | null {
  const { cols, rows } = room;
  const windows = room.walls.filter((wall) => wall.window && !wall.interior);
  if (windows.length === 0) return null;
  const height = VOXEL_WINDOW_TOP - VOXEL_WINDOW_SILL;
  const material = new MeshBasicMaterial({
    color: new Color(NIGHT_LIGHT_WARM),
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  // A block filling the window opening, a touch smaller so it sits inside it.
  const mesh = new InstancedMesh(
    new BoxGeometry(0.92, height * 0.94, 0.92),
    material,
    windows.length,
  );
  const matrix = new Matrix4();
  windows.forEach((wall, i) => {
    const { x, z } = blockPosition(wall.col, wall.row, cols, rows);
    matrix.makeTranslation(x, VOXEL_WINDOW_SILL + height / 2, z);
    mesh.setMatrixAt(i, matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.visible = false;
  mesh.renderOrder = 2;
  return mesh;
}
