import { Canvas } from '@react-three/fiber';
import { useRef } from 'react';

import { Button } from '../components/ui/Button.js';
import {
  VOXEL_AMBIENT_COLOR,
  VOXEL_AMBIENT_INTENSITY,
  VOXEL_BG_COLOR,
  VOXEL_CAMERA_FOV,
  VOXEL_SHADOW_MAP_SIZE,
  VOXEL_SHADOW_MARGIN,
  VOXEL_SUN_COLOR,
  VOXEL_SUN_INTENSITY,
  VOXEL_SUN_OFFSET,
} from '../constants.js';
import type { OfficeLayout } from '../office/types.js';
import { CameraRig } from './CameraRig.js';
import { roomBounds } from './roomBlocks.js';
import { VoxelRoom } from './VoxelRoom.js';
import { setVoxelCameraMode, useVoxelCameraMode } from './voxelViewSetting.js';

interface VoxelOfficeProps {
  layout: OfficeLayout;
  /** The office's zoom level (the + / − buttons), 1-10. */
  zoom: number;
}

/**
 * Torovia: the 3D voxel office (beta). Builds the room's floors and walls from
 * the same layout as the 2D office. Two cameras: the overhead "dollhouse" and a
 * Terraria-style side view, switched with the button top-right. Furniture and
 * characters come in later steps.
 */
export function VoxelOffice({ layout, zoom }: VoxelOfficeProps) {
  const mode = useVoxelCameraMode();
  // Zoom is relative to the level the office had when 3D opened.
  const baseZoom = useRef(zoom).current;

  // The room is moved so its middle sits at the centre of the 3D world;
  // the camera and sun are placed around that centre.
  const bounds = roomBounds(layout);
  const size = Math.max(bounds.width, bounds.depth, 1);
  const sunPosition: [number, number, number] = [
    VOXEL_SUN_OFFSET[0] * size,
    VOXEL_SUN_OFFSET[1] * size,
    VOXEL_SUN_OFFSET[2] * size,
  ];
  const shadowReach = size / 2 + VOXEL_SHADOW_MARGIN;

  return (
    <div className="absolute inset-0" data-testid="voxel-office">
      <Canvas shadows camera={{ fov: VOXEL_CAMERA_FOV }}>
        <color attach="background" args={[VOXEL_BG_COLOR]} />
        <CameraRig
          mode={mode}
          width={bounds.width}
          depth={bounds.depth}
          zoom={zoom}
          baseZoom={baseZoom}
        />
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
      <div className="absolute top-8 right-8 flex items-center gap-8">
        <Button
          variant="accent"
          size="sm"
          data-testid="voxel-camera-toggle"
          title="Switch between the overhead dollhouse view and the side view"
          onClick={() => setVoxelCameraMode(mode === 'side' ? 'dollhouse' : 'side')}
        >
          {mode === 'side' ? 'Dollhouse view' : 'Side view'}
        </Button>
        <div className="bg-accent-bright text-white text-sm py-3 px-8 border-2 border-accent shadow-pixel pointer-events-none">
          3D view (beta)
        </div>
      </div>
    </div>
  );
}
