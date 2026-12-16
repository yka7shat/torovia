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
} from '../constants.js';
import { agentLabelText, getActivityText } from '../office/components/activityText.js';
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
  /** Walk cycle position, advanced by the distance walked (so feet don't slide). */
  stride: number;
  last: { x: number; z: number } | null;
  /** The pose as currently shown, eased toward each frame's target. */
  shown: PoseValues;
}

/** The joint angles and offsets of a pose. */
interface PoseValues {
  bodyY: number;
  lean: number;
  sway: number;
  legL: number;
  legR: number;
  armL: number;
  armR: number;
  headX: number;
  headY: number;
  breathe: number;
}

const REST: PoseValues = {
  bodyY: 0,
  lean: 0,
  sway: 0,
  legL: 0,
  legR: 0,
  armL: 0,
  armR: 0,
  headX: 0,
  headY: 0,
  breathe: 1,
};

/** Walk cycle radians per block walked (one stride is about 0.9 blocks). */
const STRIDE_PER_BLOCK = 7;
/** How fast a pose eases toward its target (higher: snappier). */
const POSE_EASE = 10;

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
          stride: 0,
          last: null,
          shown: { ...REST },
        };
        tracked.current.set(ch.id, entry);
      }
      pose(entry, ch, officeState, time, delta);
      entry.rig.root.position.set(ch.x / TILE_SIZE - cols / 2, 0, ch.y / TILE_SIZE - rows / 2);

      const activity = ch.isGreeter
        ? 'Hello!'
        : getActivityText(
            ch.id,
            tools.current,
            ch.isActive,
            ch.bubbleType,
            ch.waitingAwaitingInput ?? false,
          );
      // A role agent's tag carries its role name (e.g. "Content Agent"), alone
      // when idle and before the activity otherwise; a plain agent's is unchanged.
      const text = ch.isGreeter ? activity : agentLabelText(ch.role, activity);
      const status = ch.isGreeter ? 'idle' : statusOf(ch, activity);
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

/** Sit, walk, type or stand: work out the pose, then ease the model toward it. */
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

  // Advance the walk cycle by the distance actually walked.
  const x = ch.x / TILE_SIZE;
  const z = ch.y / TILE_SIZE;
  if (entry.last) entry.stride += Math.hypot(x - entry.last.x, z - entry.last.z) * STRIDE_PER_BLOCK;
  entry.last = { x, z };

  // Phase offset per agent, so a room of agents doesn't move in lockstep.
  const phase = ch.id * 1.7;
  const goal: PoseValues = { ...REST };
  goal.breathe = 1 + Math.sin(time * 1.6 + phase) * 0.012;

  if (walking) {
    const swing = Math.sin(entry.stride);
    goal.legL = swing * VOXEL_WALK_SWING;
    goal.legR = -swing * VOXEL_WALK_SWING;
    goal.armL = -swing * VOXEL_WALK_SWING * 0.7;
    goal.armR = swing * VOXEL_WALK_SWING * 0.7;
    // Two soft bobs per stride, a slight forward lean and a sway of the hips.
    goal.bodyY = Math.abs(Math.cos(entry.stride)) * 0.03;
    goal.lean = 0.06;
    goal.sway = Math.sin(entry.stride) * 0.035;
    goal.headX = -0.04;
  } else if (seated) {
    goal.bodyY = VOXEL_SEAT_HEIGHT - CHIBI_HIP + 0.02;
    goal.legL = -Math.PI / 2;
    goal.legR = -Math.PI / 2;
    if (typing) {
      // Typing comes in bursts: quick alternating taps, then a short pause to read.
      const burst = Math.sin(time * 0.9 + phase) > -0.35 ? 1 : 0;
      const tap = Math.sin(time * VOXEL_TYPE_SPEED * 1.4 + phase) * 0.07 * burst;
      goal.armL = -1.28 + tap;
      goal.armR = -1.28 - tap;
      goal.lean = 0.08;
      goal.headX = 0.14 + (1 - burst) * 0.05;
      goal.headY = (1 - burst) * Math.sin(time * 0.5 + phase) * 0.15;
    } else {
      // Waiting at the desk: lean back, hands in the lap, glance around.
      goal.armL = -0.5;
      goal.armR = -0.5;
      goal.lean = -0.1;
      goal.headX = -0.05;
      goal.headY = Math.sin(time * 0.4 + phase) * 0.35;
    }
  } else {
    // Standing: shift weight from foot to foot now and then, look around.
    const shift = Math.sin(time * 0.45 + phase);
    goal.sway = shift * 0.025;
    goal.armL = 0.05 + shift * 0.03;
    goal.armR = 0.05 - shift * 0.03;
    goal.headY = Math.sin(time * 0.3 + phase) * 0.3;
    goal.headX = Math.sin(time * 0.21 + phase) * 0.06;
  }

  // Ease every joint toward its goal (walk swings follow faster).
  const shown = entry.shown;
  const ease = 1 - Math.exp(-(walking ? POSE_EASE * 2.5 : POSE_EASE) * delta);
  for (const key of Object.keys(goal) as Array<keyof PoseValues>) {
    shown[key] += (goal[key] - shown[key]) * ease;
  }
  rig.body.position.y = shown.bodyY;
  rig.body.rotation.x = shown.lean;
  rig.body.rotation.z = shown.sway;
  rig.body.scale.y = shown.breathe;
  rig.leftLeg.rotation.x = shown.legL;
  rig.rightLeg.rotation.x = shown.legR;
  rig.leftArm.rotation.x = shown.armL;
  rig.rightArm.rotation.x = shown.armR;
  rig.head.rotation.x = shown.headX;
  rig.head.rotation.y = shown.headY;

  // Appear / disappear effect, and helpers drawn a bit smaller.
  let scale = ch.isSubagent ? VOXEL_SUBAGENT_SCALE : 1;
  if (ch.matrixEffect) {
    const progress = Math.min(1, ch.matrixEffectTimer / MATRIX_EFFECT_DURATION_SEC);
    // Ease out: pop up quickly, settle gently.
    const eased = 1 - (1 - progress) ** 3;
    scale *= ch.matrixEffect === 'spawn' ? eased : 1 - eased;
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
