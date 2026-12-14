import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useRef } from 'react';

import { Button } from '../components/ui/Button.js';
import {
  VOXEL_BG_COLOR,
  VOXEL_BLOOM_RADIUS,
  VOXEL_BLOOM_STRENGTH,
  VOXEL_BLOOM_THRESHOLD,
  VOXEL_CAMERA_FOV,
  VOXEL_FILL_INTENSITY,
  VOXEL_GROUND_COLOR,
  VOXEL_MAX_PIXEL_RATIO,
  VOXEL_ROOF_THICKNESS,
  VOXEL_SHADOW_BIAS,
  VOXEL_SHADOW_MAP_SIZE,
  VOXEL_SHADOW_MARGIN,
  VOXEL_SHADOW_NORMAL_BIAS,
  VOXEL_SKY_COLOR,
  VOXEL_SSAO_INTENSITY,
  VOXEL_SSAO_RADIUS,
  VOXEL_SUN_COLOR,
  VOXEL_SUN_INTENSITY,
  VOXEL_SUN_OFFSET,
  VOXEL_VIGNETTE_DARKNESS,
  VOXEL_WALL_HEIGHT,
} from '../constants.js';
import type { OfficeState } from '../office/engine/officeState.js';
import type { OfficeLayout, ToolActivity } from '../office/types.js';
import { AgentCharacters } from './AgentCharacters.js';
import type { Vec3 } from './cameraFit.js';
import { CameraRig } from './CameraRig.js';
import { roomBounds } from './roomBlocks.js';
import { VoxelRoom } from './VoxelRoom.js';
import { setVoxelCameraMode, useVoxelCameraMode } from './voxelViewSetting.js';

/** Direction toward the sun (the same for any room size). */
const SUN_LENGTH = Math.hypot(...VOXEL_SUN_OFFSET);
const SUN_DIRECTION: Vec3 = [
  VOXEL_SUN_OFFSET[0] / SUN_LENGTH,
  VOXEL_SUN_OFFSET[1] / SUN_LENGTH,
  VOXEL_SUN_OFFSET[2] / SUN_LENGTH,
];

interface VoxelOfficeProps {
  layout: OfficeLayout;
  /** The office's zoom level (the + / − buttons), 1-10. */
  zoom: number;
  /** The live office (agents, seats), shared with the 2D view. */
  officeState: OfficeState;
  /** Each agent's tool calls, for the labels above their heads. */
  agentTools: Record<number, ToolActivity[]>;
}

/**
 * Torovia: the 3D voxel office (beta). Builds the room's floors and walls from
 * the same layout as the 2D office. Two cameras: the overhead "dollhouse" and a
 * Terraria-style side view, switched with the button top-right. Light: a low
 * sun from the left shining in through the side windows, a soft sky fill, and
 * shader post-processing for a Minecraft-with-shaders look.
 */
export function VoxelOffice({ layout, zoom, officeState, agentTools }: VoxelOfficeProps) {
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
      <Canvas shadows="soft" dpr={[1, VOXEL_MAX_PIXEL_RATIO]} camera={{ fov: VOXEL_CAMERA_FOV }}>
        <color attach="background" args={[VOXEL_BG_COLOR]} />
        <CameraRig
          mode={mode}
          width={bounds.width}
          depth={bounds.depth}
          zoom={zoom}
          baseZoom={baseZoom}
        />
        <hemisphereLight args={[VOXEL_SKY_COLOR, VOXEL_GROUND_COLOR, VOXEL_FILL_INTENSITY]} />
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
          shadow-bias={VOXEL_SHADOW_BIAS}
          shadow-normalBias={VOXEL_SHADOW_NORMAL_BIAS}
        />
        {/* Invisible roof: never drawn (so the dollhouse stays open to the
            camera) but it still blocks the sun, so light only gets in through
            the windows. */}
        <mesh castShadow position={[0, VOXEL_WALL_HEIGHT + VOXEL_ROOF_THICKNESS / 2, 0]}>
          <boxGeometry args={[bounds.width, VOXEL_ROOF_THICKNESS, bounds.depth]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
        <group position={[-bounds.centerX, 0, -bounds.centerZ]}>
          <VoxelRoom layout={layout} sunDirection={SUN_DIRECTION} />
          <AgentCharacters officeState={officeState} agentTools={agentTools} />
        </group>
        {/* The "shaders": soft contact shadows in every corner (ambient
            occlusion), a glow around bright things only (screens, lamps), film
            tone mapping for rich colour, and a soft dark edge. */}
        <EffectComposer multisampling={0}>
          <N8AO
            halfRes
            aoRadius={VOXEL_SSAO_RADIUS}
            intensity={VOXEL_SSAO_INTENSITY}
            distanceFalloff={0.5}
          />
          <Bloom
            mipmapBlur
            luminanceThreshold={VOXEL_BLOOM_THRESHOLD}
            luminanceSmoothing={0.1}
            intensity={VOXEL_BLOOM_STRENGTH}
            radius={VOXEL_BLOOM_RADIUS}
          />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <Vignette offset={0.3} darkness={VOXEL_VIGNETTE_DARKNESS} />
        </EffectComposer>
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
