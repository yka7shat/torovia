import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import {
  AdditiveBlending,
  CanvasTexture,
  Group,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';

import {
  MATRIX_EFFECT_DURATION_SEC,
  MAX_DELTA_TIME_SEC,
  TILE_SIZE,
  VOXEL_LABEL_ALERT,
  VOXEL_LABEL_BG,
  VOXEL_LABEL_FONT,
  VOXEL_LABEL_GROW_FROM,
  VOXEL_LABEL_GROW_MAX,
  VOXEL_LABEL_HEIGHT,
  VOXEL_LABEL_SCALE,
  VOXEL_LABEL_TEXT,
  VOXEL_SEAT_HEIGHT,
  VOXEL_STATUS_APPROVAL_COLOR,
  VOXEL_STATUS_HALO_RADIUS,
  VOXEL_STATUS_HALO_STRENGTH,
  VOXEL_STATUS_WAITING_COLOR,
  VOXEL_STATUS_WORKING_COLOR,
  VOXEL_SUBAGENT_SCALE,
  VOXEL_TURN_SPEED,
  VOXEL_TYPE_SPEED,
  VOXEL_WALK_SWING,
  VOXEL_WALK_SWING_SPEED,
} from '../constants.js';
import { getActivityText } from '../office/components/activityText.js';
import type { OfficeState } from '../office/engine/officeState.js';
import type { Character, ToolActivity } from '../office/types.js';
import { CharacterState, Direction } from '../office/types.js';
import { buildChibi, CHIBI_HIP, type ChibiRig } from './characterModel.js';
import { glowTexture } from './voxelTextures.js';

interface Props {
  officeState: OfficeState;
  /** Each agent's tool calls, for the label ("Reading App.tsx", "Needs approval"). */
  agentTools: Record<number, ToolActivity[]>;
}

/** What an agent is up to, as shown by the glow under it and the dot on its tag. */
type Status = 'working' | 'waiting' | 'approval' | 'idle';

const STATUS_COLOR: Record<Status, string | null> = {
  working: VOXEL_STATUS_WORKING_COLOR,
  waiting: VOXEL_STATUS_WAITING_COLOR,
  approval: VOXEL_STATUS_APPROVAL_COLOR,
  idle: null,
};

interface Tracked {
  rig: ChibiRig;
  label: Sprite;
  labelText: string;
  /** The tag's size before it grows with distance. */
  labelSize: [number, number];
  status: Status;
  halo: Mesh;
  facing: number;
}

function statusOf(ch: Character, text: string): Status {
  if (ch.bubbleType === 'permission' || text === 'Needs approval') return 'approval';
  if (ch.waitingAwaitingInput || ch.bubbleType === 'waiting') return 'waiting';
  if (ch.isActive) return 'working';
  return 'idle';
}

/** Which way the model turns (around the up axis) for each 2D direction. */
const FACING: Record<number, number> = {
  [Direction.DOWN]: 0,
  [Direction.RIGHT]: Math.PI / 2,
  [Direction.UP]: Math.PI,
  [Direction.LEFT]: -Math.PI / 2,
};

/**
 * Torovia: the real agents, as blocky voxel office workers. Reads the same live office state
 * the 2D office draws (where each agent is, where it walks, whether it is
 * typing) and also keeps that state ticking, since the 2D game loop is off
 * while the 3D view is showing. Characters are managed directly (not through
 * React) so 60 updates a second don't re-render the page.
 */
export function AgentCharacters({ officeState, agentTools }: Props) {
  const group = useRef<Group>(null);
  const tracked = useRef(new Map<number, Tracked>());
  const tools = useRef(agentTools);
  tools.current = agentTools;
  // One soft glow shape for every agent's status halo.
  const halo = useRef<{ geometry: PlaneGeometry; texture: CanvasTexture } | null>(null);
  if (!halo.current) {
    halo.current = {
      geometry: new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      texture: glowTexture(),
    };
  }
  const where = useRef(new Vector3());

  useEffect(() => {
    const map = tracked.current;
    const shared = halo.current;
    return () => {
      for (const entry of map.values()) disposeEntry(entry);
      map.clear();
      shared?.geometry.dispose();
      shared?.texture.dispose();
    };
  }, []);

  useFrame((state, delta) => {
    const parent = group.current;
    const shared = halo.current;
    if (!parent || !shared) return;
    officeState.update(Math.min(delta, MAX_DELTA_TIME_SEC));

    const { cols, rows } = officeState.layout;
    const time = state.clock.elapsedTime;
    const characters: Character[] = [...officeState.characters.values()];
    if (officeState.greeter) characters.push(officeState.greeter);

    const seen = new Set<number>();
    for (const ch of characters) {
      seen.add(ch.id);
      let entry = tracked.current.get(ch.id);
      if (!entry) {
        const rig = buildChibi(ch.palette, ch.repeat);
        const label = new Sprite(new SpriteMaterial({ depthTest: false, transparent: true }));
        label.renderOrder = 10;
        rig.root.add(label);
        const glow = new Mesh(
          shared.geometry,
          new MeshBasicMaterial({
            map: shared.texture,
            transparent: true,
            blending: AdditiveBlending,
            depthWrite: false,
          }),
        );
        glow.scale.set(VOXEL_STATUS_HALO_RADIUS * 2, 1, VOXEL_STATUS_HALO_RADIUS * 2);
        glow.position.y = 0.045;
        glow.renderOrder = 1;
        glow.visible = false;
        rig.root.add(glow);
        parent.add(rig.root);
        entry = {
          rig,
          label,
          labelText: '',
          labelSize: [1, 1],
          status: 'idle',
          halo: glow,
          facing: FACING[ch.dir] ?? 0,
        };
        tracked.current.set(ch.id, entry);
      }
      pose(entry, ch, officeState, time, delta);
      entry.rig.root.position.set(ch.x / TILE_SIZE - cols / 2, 0, ch.y / TILE_SIZE - rows / 2);

      const text = ch.isGreeter
        ? 'Hello!'
        : getActivityText(
            ch.id,
            tools.current,
            ch.isActive,
            ch.bubbleType,
            ch.waitingAwaitingInput ?? false,
          );
      const status = ch.isGreeter ? 'idle' : statusOf(ch, text);
      if (text !== entry.labelText || status !== entry.status) {
        entry.labelText = text;
        entry.status = status;
        entry.labelSize = drawLabel(entry.label, text, status);
        const color = STATUS_COLOR[status];
        entry.halo.visible = color !== null;
        if (color) {
          (entry.halo.material as MeshBasicMaterial).color
            .set(color)
            .multiplyScalar(VOXEL_STATUS_HALO_STRENGTH);
        }
      }
      // Far away, tags grow so they can still be read.
      entry.rig.root.getWorldPosition(where.current);
      const distance = state.camera.position.distanceTo(where.current);
      const grow = Math.min(VOXEL_LABEL_GROW_MAX, Math.max(1, distance / VOXEL_LABEL_GROW_FROM));
      entry.label.scale.set(entry.labelSize[0] * grow, entry.labelSize[1] * grow, 1);
    }

    for (const [id, entry] of tracked.current) {
      if (seen.has(id)) continue;
      parent.remove(entry.rig.root);
      disposeEntry(entry);
      tracked.current.delete(id);
    }
  });

  return <group ref={group} />;
}

/** Sit, walk, type or stand, and turn to face the way the agent faces. */
function pose(
  entry: Tracked,
  ch: Character,
  officeState: OfficeState,
  time: number,
  delta: number,
): void {
  const { rig } = entry;
  const seat = ch.seatId ? officeState.seats.get(ch.seatId) : undefined;
  const walking = ch.state === CharacterState.WALK;
  const seated =
    !walking && seat !== undefined && seat.seatCol === ch.tileCol && seat.seatRow === ch.tileRow;
  const typing = ch.state === CharacterState.TYPE;

  // Turn smoothly toward the facing direction (the short way round).
  const target = FACING[ch.dir] ?? 0;
  let diff = target - entry.facing;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  entry.facing += diff * Math.min(1, delta * VOXEL_TURN_SPEED);
  rig.body.rotation.y = entry.facing;

  // Phase offset per agent, so a room of agents doesn't move in lockstep.
  const phase = ch.id * 1.7;
  let legSwing = 0;
  let armSwing = 0;
  let lift = 0;
  if (walking) {
    const swing = Math.sin(time * VOXEL_WALK_SWING_SPEED + phase);
    legSwing = swing * VOXEL_WALK_SWING;
    armSwing = -swing * VOXEL_WALK_SWING * 0.6;
    lift = Math.abs(swing) * 0.012;
  }

  if (seated) {
    rig.body.position.y = VOXEL_SEAT_HEIGHT - CHIBI_HIP + 0.02;
    rig.leftLeg.rotation.x = -Math.PI / 2;
    rig.rightLeg.rotation.x = -Math.PI / 2;
  } else {
    rig.body.position.y = lift;
    rig.leftLeg.rotation.x = legSwing;
    rig.rightLeg.rotation.x = -legSwing;
  }

  if (typing) {
    // Arms reach forward to the keyboard with small, calm taps; eyes on the screen.
    const tap = Math.sin(time * VOXEL_TYPE_SPEED + phase) * 0.06;
    rig.leftArm.rotation.x = -1.3 + tap;
    rig.rightArm.rotation.x = -1.3 - tap;
    rig.head.rotation.x = 0.12;
    rig.head.rotation.y = 0;
  } else {
    rig.leftArm.rotation.x = armSwing;
    rig.rightArm.rotation.x = -armSwing;
    // Idle: a slow look around.
    rig.head.rotation.x = 0;
    rig.head.rotation.y = walking ? 0 : Math.sin(time * 0.35 + phase) * 0.12;
  }

  // Appear / disappear effect, and helpers drawn a bit smaller.
  let scale = ch.isSubagent ? VOXEL_SUBAGENT_SCALE : 1;
  if (ch.matrixEffect) {
    const progress = Math.min(1, ch.matrixEffectTimer / MATRIX_EFFECT_DURATION_SEC);
    scale *= ch.matrixEffect === 'spawn' ? progress : 1 - progress;
  }
  rig.root.scale.setScalar(Math.max(scale, 0.001));
  entry.label.position.y = VOXEL_LABEL_HEIGHT + (seated ? VOXEL_SEAT_HEIGHT - CHIBI_HIP : 0);
}

/**
 * A small pixel-style tag with the agent's current activity, and a dot in its
 * status colour. Returns the tag's size in world blocks.
 */
function drawLabel(label: Sprite, text: string, status: Status): [number, number] {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return [1, 1];
  ctx.font = VOXEL_LABEL_FONT;
  const shown = text.length > 34 ? `${text.slice(0, 33)}…` : text;
  const dotColor = STATUS_COLOR[status];
  const dot = dotColor ? 12 : 0;
  const pad = 12;
  const width = Math.ceil(ctx.measureText(shown).width) + pad * 2 + (dot ? dot + 8 : 0);
  const height = 44;
  canvas.width = width;
  canvas.height = height;
  ctx.font = VOXEL_LABEL_FONT;
  ctx.fillStyle = VOXEL_LABEL_BG;
  ctx.fillRect(0, 0, width, height);
  const alert = status === 'approval';
  ctx.fillStyle = alert ? VOXEL_LABEL_ALERT : VOXEL_LABEL_TEXT;
  ctx.fillRect(0, height - 4, width, 4);
  if (dotColor) {
    ctx.fillStyle = dotColor;
    ctx.fillRect(pad, (height - dot) / 2 - 2, dot, dot);
  }
  ctx.fillStyle = alert ? VOXEL_LABEL_ALERT : VOXEL_LABEL_TEXT;
  ctx.textBaseline = 'middle';
  ctx.fillText(shown, pad + (dot ? dot + 8 : 0), height / 2 - 1);

  const material = label.material;
  material.map?.dispose();
  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearFilter;
  material.map = texture;
  material.needsUpdate = true;
  return [width * VOXEL_LABEL_SCALE, height * VOXEL_LABEL_SCALE];
}

function disposeEntry(entry: Tracked): void {
  entry.label.material.map?.dispose();
  entry.label.material.dispose();
  (entry.halo.material as MeshBasicMaterial).dispose();
}
