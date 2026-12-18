import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';

import {
  VOXEL_BEAM_COLOR,
  VOXEL_BEAM_OPACITY,
  VOXEL_GLASS_COLOR,
  VOXEL_GLASS_NIGHT_COLOR,
  VOXEL_GLASS_OPACITY,
  VOXEL_TRIM_COLOR,
  VOXEL_WINDOW_BAR,
  VOXEL_WINDOW_SILL,
  VOXEL_WINDOW_SPILL_COLOR,
  VOXEL_WINDOW_SPILL_RADIUS,
  VOXEL_WINDOW_SPILL_STRENGTH,
  VOXEL_WINDOW_TOP,
} from '../../constants.js';
import type { Vec3 } from '../cameraFit.js';
import { blockPosition, type RoomBlocks, type WallFixture } from '../world/roomBlocks.js';
import { glowTexture } from '../world/voxelTextures.js';
import { liveLight } from './liveLight.js';

/**
 * Torovia: the windows in the side walls. Each has a glass pane (the sun passes
 * straight through it) and a wooden cross frame that does cast a shadow, so the
 * sun patches on the floor carry the window's cross like real ones. A soft shaft
 * of light in dusty air slants in from each window the sun shines into.
 *
 * The shafts are a cheap fake: two crossed, see-through planes per window that
 * brighten what's behind them (additive blending), fading toward the floor.
 * They take the sun's colour (gold at dawn and dusk) and fade out when it sets.
 * At night the glass glows warm, lit from inside, and throws a soft patch of
 * lamplight onto the lawn under each window.
 */
export function RoomLights({ room, sunDirection }: { room: RoomBlocks; sunDirection: Vec3 }) {
  const beamMaterial = useMemo(() => makeBeamMaterial(), []);
  useEffect(
    () => () => {
      beamMaterial.map?.dispose();
      beamMaterial.dispose();
    },
    [beamMaterial],
  );

  const beams = useMemo(
    () => buildBeams(room, sunDirection, beamMaterial),
    [room, sunDirection, beamMaterial],
  );
  useEffect(() => () => disposeGroup(beams, beamMaterial), [beams, beamMaterial]);

  const frames = useMemo(() => buildFrames(room), [room]);
  useEffect(() => () => disposeGroup(frames.group), [frames]);

  const spill = useMemo(() => buildSpill(room), [room]);
  useEffect(
    () => () => {
      spill.geometry.dispose();
      const material = spill.material as MeshBasicMaterial;
      material.map?.dispose();
      material.dispose();
      spill.dispose();
    },
    [spill],
  );

  const beamColor = useMemo(() => new Color(VOXEL_BEAM_COLOR), []);
  const glassDay = useMemo(() => new Color(0, 0, 0), []);
  const glassNight = useMemo(() => new Color(VOXEL_GLASS_NIGHT_COLOR), []);
  useFrame(() => {
    const { night, shafts, sunColor } = liveLight;
    beamMaterial.opacity = VOXEL_BEAM_OPACITY * shafts;
    beamMaterial.color.copy(beamColor).lerp(sunColor, 0.5);
    beams.visible = shafts > 0.01;
    frames.glass.emissive.copy(glassDay).lerp(glassNight, night);
    frames.glass.opacity = VOXEL_GLASS_OPACITY + (0.75 - VOXEL_GLASS_OPACITY) * night;
    (spill.material as MeshBasicMaterial).color
      .set(VOXEL_WINDOW_SPILL_COLOR)
      .multiplyScalar(VOXEL_WINDOW_SPILL_STRENGTH * night);
    spill.visible = night > 0.02;
  });

  return (
    <>
      <primitive object={frames.group} />
      <primitive object={beams} />
      <primitive object={spill} />
    </>
  );
}

/** Soft pools of lamplight on the lawn outside every window (seen at night). */
function buildSpill(room: RoomBlocks): InstancedMesh {
  const material = new MeshBasicMaterial({
    map: glowTexture(),
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new InstancedMesh(
    new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    material,
    Math.max(1, room.windows.length),
  );
  const placer = new Object3D();
  room.windows.forEach((window, i) => {
    const { x, z, inward } = windowSpot(room, window);
    placer.position.set(x - inward * (0.5 + VOXEL_WINDOW_SPILL_RADIUS * 0.6), 0.01, z);
    placer.scale.set(VOXEL_WINDOW_SPILL_RADIUS * 1.6, 1, VOXEL_WINDOW_SPILL_RADIUS * 2.2);
    placer.updateMatrix();
    mesh.setMatrixAt(i, placer.matrix);
  });
  mesh.count = room.windows.length;
  mesh.renderOrder = 1;
  return mesh;
}

/** Where a window's opening is: its centre, and which way is into the room (+1 = +x). */
function windowSpot(
  room: RoomBlocks,
  window: WallFixture,
): { x: number; z: number; inward: number } {
  const { x, z } = blockPosition(window.col, window.row, room.cols, room.rows);
  return { x, z, inward: window.side === 'left' ? 1 : -1 };
}

function buildFrames(room: RoomBlocks): { group: Group; glass: MeshStandardMaterial } {
  const group = new Group();
  const glass = new MeshStandardMaterial({
    color: VOXEL_GLASS_COLOR,
    transparent: true,
    opacity: VOXEL_GLASS_OPACITY,
    roughness: 0.05,
    metalness: 0.1,
    depthWrite: false,
  });
  const wood = new MeshStandardMaterial({ color: VOXEL_TRIM_COLOR, roughness: 0.8 });
  const height = VOXEL_WINDOW_TOP - VOXEL_WINDOW_SILL;
  const middle = (VOXEL_WINDOW_TOP + VOXEL_WINDOW_SILL) / 2;
  const bar = VOXEL_WINDOW_BAR;
  const pane = new PlaneGeometry(1, height).rotateY(Math.PI / 2);
  const upright = new BoxGeometry(bar, height, bar);
  const crossbar = new BoxGeometry(bar, bar, 1);
  for (const window of room.windows) {
    const { x, z, inward } = windowSpot(room, window);
    // Glass sits in the wall's room-side half; the frame right in front of it.
    const gx = x + inward * 0.25;
    const sheet = new Mesh(pane, glass);
    sheet.position.set(gx, middle, z);
    sheet.renderOrder = 2;
    group.add(sheet);
    for (const [geometry, y] of [
      [upright, middle],
      [crossbar, middle],
    ] as const) {
      const piece = new Mesh(geometry, wood);
      piece.position.set(gx + inward * bar, y, z);
      piece.castShadow = true;
      group.add(piece);
    }
  }
  return { group, glass };
}

function makeBeamMaterial(): MeshBasicMaterial {
  return new MeshBasicMaterial({
    map: makeBeamTexture(),
    color: new Color(VOXEL_BEAM_COLOR),
    transparent: true,
    opacity: VOXEL_BEAM_OPACITY,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  });
}

function buildBeams(room: RoomBlocks, sunDirection: Vec3, material: MeshBasicMaterial): Group {
  const group = new Group();
  // Light travels away from the sun: down, and in through the windows.
  const travel = new Vector3(-sunDirection[0], -sunDirection[1], -sunDirection[2]).normalize();
  if (travel.y >= -0.05) return group; // Sun too low to shine down through a window.

  // A frame that runs along the beam: "across" is as close to world-z (along
  // the side wall) as it can be, and "thick" is square to both.
  const worldZ = new Vector3(0, 0, 1);
  const across = worldZ
    .clone()
    .sub(travel.clone().multiplyScalar(worldZ.dot(travel)))
    .normalize();
  const thick = new Vector3().crossVectors(across, travel).normalize();
  const basis = new Matrix4().makeBasis(across, travel, thick);

  const windowHeight = VOXEL_WINDOW_TOP - VOXEL_WINDOW_SILL;
  const centerY = (VOXEL_WINDOW_SILL + VOXEL_WINDOW_TOP) / 2;
  // How far the beam's middle travels before reaching the floor.
  const length = centerY / -travel.y;

  for (const window of room.windows) {
    const { x, z, inward } = windowSpot(room, window);
    if (travel.x * inward <= 0.05) continue; // The sun is on the other side.
    const start = new Vector3(x + inward * 0.5, centerY, z);
    const middle = start.clone().add(travel.clone().multiplyScalar(length / 2));

    // Plane 1 spans the window's width; plane 2 (turned a quarter) its height.
    const wide = new PlaneGeometry(1, length);
    const tall = new PlaneGeometry(windowHeight, length).rotateY(Math.PI / 2);
    for (const geometry of [wide, tall]) {
      const plane = new Mesh(geometry, material);
      plane.applyMatrix4(basis);
      plane.position.copy(middle);
      plane.renderOrder = 1;
      group.add(plane);
    }
  }
  return group;
}

/** Bright at the window end, fading to nothing at the floor; soft at the sides. */
function makeBeamTexture(): CanvasTexture {
  const width = 32;
  const height = 64;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const image = ctx.createImageData(width, height);
    for (let y = 0; y < height; y++) {
      // Canvas top = far (floor) end of the beam, bottom = window end.
      const along = y / (height - 1);
      for (let x = 0; x < width; x++) {
        const side = Math.sin((Math.PI * (x + 0.5)) / width);
        const alpha = along * along * side;
        const i = (y * width + x) * 4;
        image.data[i] = 255;
        image.data[i + 1] = 255;
        image.data[i + 2] = 255;
        image.data[i + 3] = Math.round(alpha * 255);
      }
    }
    ctx.putImageData(image, 0, 0);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Free a group's geometry and materials (except one that is shared and freed elsewhere). */
function disposeGroup(group: Group, keep?: Material): void {
  const materials = new Set<Material>();
  group.traverse((object) => {
    if (object instanceof Mesh) {
      object.geometry.dispose();
      materials.add(object.material as Material);
    }
  });
  for (const material of materials) if (material !== keep) material.dispose();
}
