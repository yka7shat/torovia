import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { Group, type InstancedMesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';

import {
  VOXEL_CAR_COLORS,
  VOXEL_CAR_TRIM_COLOR,
  VOXEL_HEADLIGHT_COLOR,
  VOXEL_HEADLIGHT_POOL_RADIUS,
  VOXEL_TRAFFIC_PER_LANE,
  VOXEL_TRAFFIC_SPEED_MAX,
  VOXEL_TRAFFIC_SPEED_MIN,
} from '../constants.js';
import { CAR_LENGTH, carParts } from './cars.js';
import { liveLight, tintOutdoors } from './liveLight.js';
import { isBlocky } from './officeStyleSetting.js';
import { finishedMeshes } from './realMaterials.js';
import { boxMesh, poolMesh } from './voxelMeshes.js';

/** The street the cars drive along: its two ends (x) and its lanes. */
export interface Street {
  x0: number;
  x1: number;
  /** Each lane's middle (z), and whether cars in it drive toward -x. */
  lanes: Array<{ z: number; turned: boolean }>;
}

interface Driver {
  group: Group;
  /** The car's own meshes (body and lights), freed when the street changes. */
  meshes: InstancedMesh[];
  speed: number;
  /** Direction along x: +1 or -1. */
  dir: number;
  /** Slow, gentle changes of speed, so cars don't move like a conveyor belt. */
  phase: number;
}

/**
 * Torovia: cars driving along the street in both directions, all the time.
 * Each car loops back to the start of its lane when it leaves the street. At
 * night their headlights come on and throw light on the road ahead.
 */
export function Traffic({ street }: { street: Street | null }) {
  const scene = useMemo(() => (street ? buildTraffic(street) : null), [street]);
  useEffect(() => () => scene?.dispose(), [scene]);

  useFrame((state, delta) => {
    if (!scene || !street) return;
    const dt = Math.min(delta, 0.1);
    const t = state.clock.elapsedTime;
    const span = street.x1 - street.x0 + CAR_LENGTH * 2;
    for (const driver of scene.drivers) {
      // Speed drifts by ±15% over a few seconds.
      const speed = driver.speed * (1 + 0.15 * Math.sin(t * 0.35 + driver.phase));
      let x = driver.group.position.x + driver.dir * speed * dt;
      if (driver.dir > 0 && x > street.x1 + CAR_LENGTH) x -= span;
      if (driver.dir < 0 && x < street.x0 - CAR_LENGTH) x += span;
      driver.group.position.x = x;
    }
    const night = liveLight.night;
    scene.glow.color.setScalar(0.25 + 1.75 * night);
    scene.pools.color.setScalar(night);
    scene.pools.visible = night > 0.02;
  });

  if (!scene) return null;
  return (
    <>
      {scene.drivers.map((driver) => (
        <primitive key={driver.group.uuid} object={driver.group} />
      ))}
    </>
  );
}

function buildTraffic(street: Street): {
  drivers: Driver[];
  glow: MeshBasicMaterial;
  pools: MeshBasicMaterial;
  dispose: () => void;
} {
  // Tara HQ2: each car is drawn in real materials (glossy paint, tinted glass, chrome).
  const untints: Array<() => void> = [];
  const glow = new MeshBasicMaterial();
  // One pool shape (shared) for every car's headlights, ahead of the bumper.
  const front = CAR_LENGTH / 2;
  const beam = poolMesh([
    {
      x: front + VOXEL_HEADLIGHT_POOL_RADIUS * 0.75,
      y: 0.02,
      z: 0,
      radius: VOXEL_HEADLIGHT_POOL_RADIUS,
      strength: 0.7,
      color: VOXEL_HEADLIGHT_COLOR,
    },
  ]);
  const pools = beam.material as MeshBasicMaterial;
  const drivers: Driver[] = [];
  const length = street.x1 - street.x0;
  let n = 0;
  street.lanes.forEach((lane, laneIndex) => {
    for (let i = 0; i < VOXEL_TRAFFIC_PER_LANE; i++) {
      const paint = VOXEL_CAR_COLORS[(n * 3 + laneIndex) % VOXEL_CAR_COLORS.length];
      const parts = carParts(paint, VOXEL_CAR_TRIM_COLOR);
      const group = new Group();
      const bodies = isBlocky()
        ? [boxMesh(parts.solid, new MeshStandardMaterial({ roughness: 0.55, metalness: 0.15 }))]
        : finishedMeshes(parts.solid);
      for (const body of bodies) {
        body.castShadow = true;
        untints.push(tintOutdoors(body.material as MeshStandardMaterial));
      }
      const lights = boxMesh(parts.glow, glow);
      group.add(...bodies, lights);
      // Every car's headlight pool shares the one pool mesh's geometry and material.
      group.add(beam.clone());
      const dir = lane.turned ? -1 : 1;
      group.rotation.y = lane.turned ? Math.PI : 0;
      // Spread evenly along the lane, nudged a little so they don't look lined up.
      const spacing = length / VOXEL_TRAFFIC_PER_LANE;
      const offset = (i + 0.5 + ((n * 0.37) % 0.4) - 0.2) * spacing + laneIndex * spacing * 0.5;
      group.position.set(street.x0 + (offset % length), 0, lane.z);
      const speed =
        VOXEL_TRAFFIC_SPEED_MIN +
        ((n * 0.618) % 1) * (VOXEL_TRAFFIC_SPEED_MAX - VOXEL_TRAFFIC_SPEED_MIN);
      drivers.push({ group, meshes: [...bodies, lights], speed, dir, phase: n * 1.7 });
      n++;
    }
  });
  return {
    drivers,
    glow,
    pools,
    dispose: () => {
      for (const untint of untints) untint();
      for (const { meshes } of drivers) {
        for (const mesh of meshes) {
          mesh.geometry.dispose();
          if (mesh.material !== glow) (mesh.material as MeshStandardMaterial).dispose();
          mesh.dispose();
        }
      }
      beam.geometry.dispose();
      (beam.material as MeshBasicMaterial).map?.dispose();
      pools.dispose();
      glow.dispose();
    },
  };
}
