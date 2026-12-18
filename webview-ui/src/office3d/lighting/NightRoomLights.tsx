import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { Color, Group, PointLight } from 'three';

import {
  NIGHT_LIGHT_NEUTRAL,
  NIGHT_LIGHT_WARM,
  ROOM_LIGHT_INTENSITY,
  ROOM_LIGHT_MAX,
  VOXEL_WALL_HEIGHT,
} from '../../constants.js';
import { getStyleTheme } from '../styles/styleTheme.js';
import type { OfficeRoom } from '../world/rooms.js';
import { liveLight } from './liveLight.js';

/**
 * Tara HQ: real ceiling lights for every style. Each room gets soft point
 * lights just under its ceiling (no cone, so no hard-edged disc on the floor),
 * reaching far enough to overlap, and they come on as night falls, so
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
    // Torovia: each style's own night light (styleTheme.ts); the scene is rebuilt on a style change.
    const night = getStyleTheme().night;
    const color = new Color(night.lightColor);
    // Each kind of room gets its own light at night, so rooms read apart:
    // work and meeting rooms cooler and clearer, lounge and lobby warmer and
    // a little brighter (the cosy focal points). Half the style's colour,
    // half the room's, so every style keeps its own feel.
    const roomLight = (label: string): { color: Color; boost: number } => {
      const name = label.toLowerCase();
      if (/lounge|lobby|kitchen|cafe/.test(name)) {
        return { color: color.clone().lerp(new Color(NIGHT_LIGHT_WARM), 0.5), boost: 1.25 };
      }
      if (/meeting|podcast|studio|ops|files|focus/.test(name)) {
        return { color: color.clone().lerp(new Color(NIGHT_LIGHT_NEUTRAL), 0.5), boost: 1 };
      }
      return { color, boost: 1 };
    };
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
      const tint = roomLight(room.label);
      for (let i = 0; i < across; i++) {
        for (let j = 0; j < down; j++) {
          const x = room.x - room.width / 2 + cellW * (i + 0.5);
          const z = room.z - room.depth / 2 + cellD * (j + 0.5);
          const light = new PointLight(tint.color, 0, reach * 2.4 + 5, 2);
          light.position.set(x, height, z);
          light.visible = false;
          light.userData.strength =
            ROOM_LIGHT_INTENSITY *
            night.lights *
            tint.boost *
            Math.min(1.6, Math.max(0.7, reach / 5));
          root.add(light);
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
        const light = new PointLight(color, 0, step * 2 + 5, 2);
        light.position.set(x, height, z);
        light.visible = false;
        light.userData.strength = ROOM_LIGHT_INTENSITY * night.lights * 1.2;
        root.add(light);
      }
    }
    return root;
  }, [rooms, width, depth]);

  useEffect(
    () => () => {
      for (const child of group.children) if (child instanceof PointLight) child.dispose();
    },
    [group],
  );

  useFrame(() => {
    const night = liveLight.night;
    const on = night > 0.05;
    for (const child of group.children) {
      if (!(child instanceof PointLight)) continue;
      // Toggling visibility recompiles shaders, so it only flips at dusk and dawn.
      if (child.visible !== on) child.visible = on;
      child.intensity = (child.userData.strength as number) * night;
    }
  });

  return <primitive object={group} />;
}
