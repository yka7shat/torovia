import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { Color, Group, SpotLight } from 'three';

import {
  ROOM_LIGHT_COLOR,
  ROOM_LIGHT_INTENSITY,
  ROOM_LIGHT_MAX,
  VOXEL_WALL_HEIGHT,
} from '../constants.js';
import { liveLight } from './liveLight.js';
import type { OfficeRoom } from './rooms.js';

/**
 * Tara HQ: real ceiling lights for the Realistic and Blocky styles. Each room
 * gets a soft spotlight from its ceiling that comes on as night falls, so
 * furniture is lit from above with real falloff and shading instead of flat
 * glow; big rooms get a small grid of fixtures. The moon still casts the
 * shadows (a shadow pass per lamp would cost too much). Off (invisible) by day.
 */
export function NightRoomLights({
  rooms,
  width,
  depth,
}: {
  rooms: OfficeRoom[];
  /** The whole office's size (centred on 0), for the open floor between rooms. */
  width: number;
  depth: number;
}) {
  const group = useMemo(() => {
    const root = new Group();
    const color = new Color(ROOM_LIGHT_COLOR);
    // Just under the ceiling: the (invisible) roof casts shadows and would block it.
    const height = VOXEL_WALL_HEIGHT - 0.2;
    let budget = ROOM_LIGHT_MAX;
    // Biggest rooms first, so they get their share of the light budget.
    for (const room of [...rooms].sort((a, b) => b.width * b.depth - a.width * a.depth)) {
      // A small grid of fixtures in big rooms, one in small ones.
      const across = Math.max(1, Math.min(3, Math.round(room.width / 10)));
      const down = Math.max(1, Math.min(2, Math.round(room.depth / 10)));
      if (budget < across * down) continue;
      budget -= across * down;
      const cellW = room.width / across;
      const cellD = room.depth / down;
      const reach = Math.hypot(cellW, cellD) / 2;
      for (let i = 0; i < across; i++) {
        for (let j = 0; j < down; j++) {
          const x = room.x - room.width / 2 + cellW * (i + 0.5);
          const z = room.z - room.depth / 2 + cellD * (j + 0.5);
          const light = new SpotLight(
            color,
            0,
            reach * 2.6 + 4,
            Math.min(1.3, Math.atan((reach * 1.3) / height)),
            1,
            1.1,
          );
          light.position.set(x, height, z);
          light.target.position.set(x, 0, z);
          light.visible = false;
          light.userData.strength = ROOM_LIGHT_INTENSITY * Math.min(1.6, Math.max(0.7, reach / 5));
          root.add(light, light.target);
        }
      }
    }
    // Open floor that isn't a named room (the open-plan middle) gets a grid too.
    const inRoom = (x: number, z: number) =>
      rooms.some(
        (room) => Math.abs(x - room.x) < room.width / 2 && Math.abs(z - room.z) < room.depth / 2,
      );
    const step = 9;
    const across = Math.max(1, Math.round(width / step));
    const down = Math.max(1, Math.round(depth / step));
    for (let i = 0; i < across && budget > 0; i++) {
      for (let j = 0; j < down && budget > 0; j++) {
        const x = -width / 2 + (width / across) * (i + 0.5);
        const z = -depth / 2 + (depth / down) * (j + 0.5);
        if (inRoom(x, z)) continue;
        budget--;
        const light = new SpotLight(color, 0, step * 2 + 4, 1.1, 1, 1.1);
        light.position.set(x, height, z);
        light.target.position.set(x, 0, z);
        light.visible = false;
        light.userData.strength = ROOM_LIGHT_INTENSITY * 1.2;
        root.add(light, light.target);
      }
    }
    return root;
  }, [rooms, width, depth]);

  useEffect(
    () => () => {
      for (const child of group.children) if (child instanceof SpotLight) child.dispose();
    },
    [group],
  );

  useFrame(() => {
    const night = liveLight.night;
    const on = night > 0.05;
    for (const child of group.children) {
      if (!(child instanceof SpotLight)) continue;
      // Toggling visibility recompiles shaders, so it only flips at dusk and dawn.
      if (child.visible !== on) child.visible = on;
      child.intensity = (child.userData.strength as number) * night;
    }
  });

  return <primitive object={group} />;
}
