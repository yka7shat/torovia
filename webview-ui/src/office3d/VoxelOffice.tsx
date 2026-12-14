import { Canvas, useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Mesh } from 'three';

import {
  VOXEL_AMBIENT_COLOR,
  VOXEL_AMBIENT_INTENSITY,
  VOXEL_BG_COLOR,
  VOXEL_CAMERA_FOV,
  VOXEL_CAMERA_POSITION,
  VOXEL_CUBE_COLOR,
  VOXEL_CUBE_SPIN_SPEED,
  VOXEL_FLOOR_COLOR,
  VOXEL_FLOOR_SIZE,
  VOXEL_FLOOR_THICKNESS,
  VOXEL_SHADOW_MAP_SIZE,
  VOXEL_SUN_COLOR,
  VOXEL_SUN_INTENSITY,
  VOXEL_SUN_POSITION,
} from '../constants.js';

/**
 * Torovia: the 3D voxel office (beta). Step 1 is just a stage: an oak floor
 * and one spinning test cube in warm light, to prove 3D runs in the office.
 * Later steps build the room, furniture and characters from OfficeState.
 */
export function VoxelOffice() {
  return (
    <div className="absolute inset-0" data-testid="voxel-office">
      <Canvas
        shadows
        camera={{ position: [...VOXEL_CAMERA_POSITION], fov: VOXEL_CAMERA_FOV }}
        onCreated={({ camera }) => camera.lookAt(0, 0, 0)}
      >
        <color attach="background" args={[VOXEL_BG_COLOR]} />
        <ambientLight color={VOXEL_AMBIENT_COLOR} intensity={VOXEL_AMBIENT_INTENSITY} />
        <directionalLight
          castShadow
          color={VOXEL_SUN_COLOR}
          intensity={VOXEL_SUN_INTENSITY}
          position={[...VOXEL_SUN_POSITION]}
          shadow-mapSize={[VOXEL_SHADOW_MAP_SIZE, VOXEL_SHADOW_MAP_SIZE]}
        />
        <Floor />
        <TestCube />
      </Canvas>
      <div className="absolute top-8 right-8 bg-accent-bright text-white text-sm py-3 px-8 border-2 border-accent shadow-pixel pointer-events-none">
        3D view (beta): test stage
      </div>
    </div>
  );
}

function Floor() {
  return (
    <mesh receiveShadow position={[0, -VOXEL_FLOOR_THICKNESS / 2, 0]}>
      <boxGeometry args={[VOXEL_FLOOR_SIZE, VOXEL_FLOOR_THICKNESS, VOXEL_FLOOR_SIZE]} />
      <meshStandardMaterial color={VOXEL_FLOOR_COLOR} />
    </mesh>
  );
}

function TestCube() {
  const ref = useRef<Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * VOXEL_CUBE_SPIN_SPEED;
  });
  return (
    <mesh ref={ref} castShadow position={[0, 0.5, 0]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color={VOXEL_CUBE_COLOR} />
    </mesh>
  );
}
