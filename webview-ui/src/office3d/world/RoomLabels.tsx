import { type ThreeEvent, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, LinearFilter, type Sprite, SRGBColorSpace } from 'three';

import {
  VOXEL_LABEL_GROW_FROM,
  VOXEL_LABEL_GROW_MAX,
  VOXEL_ROOM_LABEL_BG,
  VOXEL_ROOM_LABEL_FONT,
  VOXEL_ROOM_LABEL_HEIGHT,
  VOXEL_ROOM_LABEL_SCALE,
  VOXEL_ROOM_LABEL_TEXT,
} from '../../constants.js';
import type { OfficeRoom } from './rooms.js';

interface Label {
  room: OfficeRoom;
  texture: CanvasTexture;
  width: number;
  height: number;
}

/** A click that moved less than this many pixels is a click, not a drag. */
const CLICK_SLOP = 6;

/**
 * Torovia: each room's name, floating above its back wall: a small dark
 * tag with a dot of the room's colour. Click one to fly the camera there.
 */
export function RoomLabels({
  rooms,
  onPick,
}: {
  rooms: OfficeRoom[];
  onPick: (room: OfficeRoom) => void;
}) {
  const labels = useMemo(() => rooms.map(makeLabel), [rooms]);
  useEffect(() => () => labels.forEach((label) => label.texture.dispose()), [labels]);
  const sprites = useRef<Array<Sprite | null>>([]);
  // Far away, tags grow (up to a limit) so the names stay readable.
  useFrame(({ camera }) => {
    labels.forEach(({ width, height }, i) => {
      const sprite = sprites.current[i];
      if (!sprite) return;
      const distance = camera.position.distanceTo(sprite.position);
      const grow = Math.min(VOXEL_LABEL_GROW_MAX, Math.max(1, distance / VOXEL_LABEL_GROW_FROM));
      sprite.scale.set(
        width * VOXEL_ROOM_LABEL_SCALE * grow,
        height * VOXEL_ROOM_LABEL_SCALE * grow,
        1,
      );
    });
  });

  return (
    <>
      {labels.map(({ room, texture, width, height }, i) => (
        <sprite
          key={room.label}
          ref={(sprite) => {
            sprites.current[i] = sprite;
          }}
          position={[room.x, VOXEL_ROOM_LABEL_HEIGHT, room.topZ + 0.3]}
          scale={[width * VOXEL_ROOM_LABEL_SCALE, height * VOXEL_ROOM_LABEL_SCALE, 1]}
          renderOrder={9}
          onClick={(event: ThreeEvent<MouseEvent>) => {
            if (event.delta > CLICK_SLOP) return;
            event.stopPropagation();
            onPick(room);
          }}
          onPointerOver={() => (document.body.style.cursor = 'pointer')}
          onPointerOut={() => (document.body.style.cursor = '')}
        >
          <spriteMaterial map={texture} transparent depthWrite={false} depthTest={false} />
        </sprite>
      ))}
    </>
  );
}

function makeLabel(room: OfficeRoom): Label {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const text = room.label.toUpperCase();
  // Drawn at twice the old size so names stay sharp and readable.
  const pad = 22;
  const dot = 22;
  let width = 320;
  const height = 76;
  if (ctx) {
    ctx.font = VOXEL_ROOM_LABEL_FONT;
    width = Math.ceil(ctx.measureText(text).width) + pad * 3 + dot;
  }
  canvas.width = width;
  canvas.height = height;
  if (ctx) {
    ctx.fillStyle = VOXEL_ROOM_LABEL_BG;
    ctx.globalAlpha = 0.82;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
    ctx.fillStyle = room.color;
    ctx.fillRect(pad, (height - dot) / 2, dot, dot);
    ctx.fillRect(0, height - 6, width, 6);
    ctx.font = VOXEL_ROOM_LABEL_FONT;
    ctx.fillStyle = VOXEL_ROOM_LABEL_TEXT;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, pad * 2 + dot, height / 2 + 1);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  return { room, texture, width, height };
}
