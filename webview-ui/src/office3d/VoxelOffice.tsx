import { Canvas } from '@react-three/fiber';

import {
  VOXEL_AMBIENT_COLOR,
  VOXEL_AMBIENT_INTENSITY,
  VOXEL_BG_COLOR,
  VOXEL_CAMERA_AZIMUTH_DEG,
  VOXEL_CAMERA_ELEVATION_DEG,
  VOXEL_CAMERA_FOV,
  VOXEL_CAMERA_FRAME_MARGIN,
  VOXEL_SHADOW_MAP_SIZE,
  VOXEL_SHADOW_MARGIN,
  VOXEL_SUN_COLOR,
  VOXEL_SUN_INTENSITY,
  VOXEL_SUN_OFFSET,
} from '../constants.js';
import type { OfficeLayout } from '../office/types.js';
import { roomBounds } from './roomBlocks.js';
import { VoxelRoom } from './VoxelRoom.js';

/**
 * Torovia: the 3D voxel office (beta). Step 2 builds the room's floors and
 * walls from the same layout as the 2D office, seen from a "dollhouse" camera.
 * Furniture and characters come in later steps.
 */
export function VoxelOffice({ layout }: { layout: OfficeLayout }) {
  // The room is moved so its middle sits at the centre of the 3D world;
  // the camera and sun are placed around that centre.
  const bounds = roomBounds(layout);
  const size = Math.max(bounds.width, bounds.depth, 1);

  // Dollhouse camera: up at an angle, a little to the right, far enough back
  // that a circle around the whole room fits in view.
  const radius = Math.hypot(bounds.width, bounds.depth) / 2;
  const halfFov = (VOXEL_CAMERA_FOV * Math.PI) / 360;
  const distance = (radius * VOXEL_CAMERA_FRAME_MARGIN) / Math.tan(halfFov);
  const elevation = (VOXEL_CAMERA_ELEVATION_DEG * Math.PI) / 180;
  const azimuth = (VOXEL_CAMERA_AZIMUTH_DEG * Math.PI) / 180;
  const cameraPosition: [number, number, number] = [
    distance * Math.cos(elevation) * Math.sin(azimuth),
    distance * Math.sin(elevation),
    distance * Math.cos(elevation) * Math.cos(azimuth),
  ];

  // The sun scales with the room, and its shadows cover the whole office.
  const sunPosition: [number, number, number] = [
    VOXEL_SUN_OFFSET[0] * size,
    VOXEL_SUN_OFFSET[1] * size,
    VOXEL_SUN_OFFSET[2] * size,
  ];
  const shadowReach = size / 2 + VOXEL_SHADOW_MARGIN;

  return (
    <div className="absolute inset-0" data-testid="voxel-office">
      <Canvas
        shadows
        camera={{ position: cameraPosition, fov: VOXEL_CAMERA_FOV, far: distance * 4 }}
        onCreated={({ camera }) => camera.lookAt(0, 0, 0)}
      >
        <color attach="background" args={[VOXEL_BG_COLOR]} />
        <ambientLight color={VOXEL_AMBIENT_COLOR} intensity={VOXEL_AMBIENT_INTENSITY} />
        <directionalLight
          castShadow
          color={VOXEL_SUN_COLOR}
          intensity={VOXEL_SUN_INTENSITY}
          position={sunPosition}
          shadow-mapSize={[VOXEL_SHADOW_MAP_SIZE, VOXEL_SHADOW_MAP_SIZE]}
          shadow-camera-left={-shadowReach}
          shadow-camera-right={shadowReach}
          shadow-camera-top={shadowReach}
          shadow-camera-bottom={-shadowReach}
          shadow-camera-far={size * 4}
        />
        <group position={[-bounds.centerX, 0, -bounds.centerZ]}>
          <VoxelRoom layout={layout} />
        </group>
      </Canvas>
      <div className="absolute top-8 right-8 bg-accent-bright text-white text-sm py-3 px-8 border-2 border-accent shadow-pixel pointer-events-none">
        3D view (beta)
      </div>
    </div>
  );
}
