import { useEffect, useMemo } from 'react';
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';

import {
  VOXEL_BEAM_COLOR,
  VOXEL_BEAM_OPACITY,
  VOXEL_HALO_OPACITY,
  VOXEL_HALO_SIZE,
  VOXEL_LANTERN_COLOR,
  VOXEL_LANTERN_HEIGHT,
  VOXEL_LANTERN_OFFSET,
  VOXEL_LANTERN_SIZE,
  VOXEL_WALL_GLOW_OPACITY,
  VOXEL_WALL_GLOW_SIZE,
  VOXEL_WINDOW_SILL,
  VOXEL_WINDOW_TOP,
} from '../constants.js';
import type { Vec3 } from './cameraFit.js';
import { blockPosition, type RoomBlocks } from './roomBlocks.js';

/**
 * Torovia: the room's light fixtures. Sunbeams slant in through each back-wall
 * window down to the floor, and lanterns between the windows glow warm. All of
 * it is faked with glowing see-through shapes; their light on the floor is baked
 * (FloorOcclusion), because real-time lights cost every pixel every frame.
 *
 * The beams are a cheap fake of light in dusty air: two crossed, see-through
 * planes per window that brighten whatever is behind them (additive blending)
 * and fade out toward the floor. No real volumetric lighting, so it stays fast.
 */
export function RoomLights({ room, sunDirection }: { room: RoomBlocks; sunDirection: Vec3 }) {
  const textures = useMemo(() => ({ beam: beamTexture(), halo: haloTexture() }), []);
  useEffect(
    () => () => {
      textures.beam.dispose();
      textures.halo.dispose();
    },
    [textures],
  );

  const beams = useMemo(
    () => buildBeams(room, sunDirection, textures.beam),
    [room, sunDirection, textures.beam],
  );
  useEffect(() => () => disposeGroup(beams), [beams]);

  const lanterns = room.lanterns.map((lantern) => {
    const { x, z } = blockPosition(lantern.col, lantern.row, room.cols, room.rows);
    // z + 0.5 is the wall's room-side face; the lantern hangs just in front of it.
    return { key: `${lantern.col}-${lantern.row}`, x, z: z + 0.5 + VOXEL_LANTERN_OFFSET };
  });

  return (
    <>
      <primitive object={beams} />
      {lanterns.map(({ key, x, z }) => (
        <group key={key} position={[x, VOXEL_LANTERN_HEIGHT, z]}>
          <mesh castShadow={false}>
            <boxGeometry
              args={[VOXEL_LANTERN_SIZE, VOXEL_LANTERN_SIZE * 1.3, VOXEL_LANTERN_SIZE]}
            />
            <meshStandardMaterial
              color={VOXEL_LANTERN_COLOR}
              emissive={VOXEL_LANTERN_COLOR}
              emissiveIntensity={2}
            />
          </mesh>
          {/* Warm glow on the wall behind the lantern (baked, not a real light). */}
          <mesh position={[0, 0, -VOXEL_LANTERN_OFFSET + 0.01]}>
            <planeGeometry args={[VOXEL_WALL_GLOW_SIZE, VOXEL_WALL_GLOW_SIZE]} />
            <meshBasicMaterial
              map={textures.halo}
              color={VOXEL_LANTERN_COLOR}
              transparent
              opacity={VOXEL_WALL_GLOW_OPACITY}
              blending={AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
          <sprite scale={[VOXEL_HALO_SIZE, VOXEL_HALO_SIZE, 1]}>
            <spriteMaterial
              map={textures.halo}
              color={VOXEL_LANTERN_COLOR}
              transparent
              opacity={VOXEL_HALO_OPACITY}
              blending={AdditiveBlending}
              depthWrite={false}
            />
          </sprite>
        </group>
      ))}
    </>
  );
}

function buildBeams(room: RoomBlocks, sunDirection: Vec3, texture: CanvasTexture): Group {
  const group = new Group();
  // Light travels away from the sun: down, and out of the windows into the room.
  const travel = new Vector3(-sunDirection[0], -sunDirection[1], -sunDirection[2]).normalize();
  if (travel.y >= -0.05) return group; // Sun too low to shine down through a window.

  // A frame that runs along the beam: "across" is as close to world-x as it
  // can be, and "thick" is square to both.
  const worldX = new Vector3(1, 0, 0);
  const across = worldX
    .clone()
    .sub(travel.clone().multiplyScalar(worldX.dot(travel)))
    .normalize();
  const thick = new Vector3().crossVectors(across, travel).normalize();
  const basis = new Matrix4().makeBasis(across, travel, thick);

  const material = new MeshBasicMaterial({
    map: texture,
    color: new Color(VOXEL_BEAM_COLOR),
    transparent: true,
    opacity: VOXEL_BEAM_OPACITY,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  });
  const windowHeight = VOXEL_WINDOW_TOP - VOXEL_WINDOW_SILL;
  const centerY = (VOXEL_WINDOW_SILL + VOXEL_WINDOW_TOP) / 2;
  // How far the beam's middle travels before reaching the floor.
  const length = centerY / -travel.y;

  for (const window of room.windows) {
    const { x, z } = blockPosition(window.col, window.row, room.cols, room.rows);
    const start = new Vector3(x, centerY, z + 0.5);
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
function beamTexture(): CanvasTexture {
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

/** A soft round glow, bright in the middle, for the lantern halos. */
function haloTexture(): CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const glow = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    glow.addColorStop(0, 'white');
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function disposeGroup(group: Group): void {
  const materials = new Set<MeshBasicMaterial>();
  group.traverse((object) => {
    if (object instanceof Mesh) {
      object.geometry.dispose();
      materials.add(object.material as MeshBasicMaterial);
    }
  });
  for (const material of materials) material.dispose();
}
