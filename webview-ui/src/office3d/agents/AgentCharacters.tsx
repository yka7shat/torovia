import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import {
  AdditiveBlending,
  type Camera,
  CanvasTexture,
  Group,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  PlaneGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';

import {
  MATRIX_EFFECT_DURATION_SEC,
  MAX_DELTA_TIME_SEC,
  TILE_SIZE,
  VOXEL_CHARACTER_SCALE,
  VOXEL_CHARACTER_SHADOW,
  VOXEL_LABEL_BG,
  VOXEL_LABEL_FONT,
  VOXEL_LABEL_GROW_FROM,
  VOXEL_LABEL_GROW_MAX,
  VOXEL_LABEL_HEIGHT,
  VOXEL_LABEL_SCALE,
  VOXEL_LABEL_TEXT,
  VOXEL_SEAT_HEIGHT,
  VOXEL_STATUS_HALO_RADIUS,
  VOXEL_STATUS_HALO_STRENGTH,
  VOXEL_STATUS_MARKER_CORE,
  VOXEL_STATUS_MARKER_RING,
  VOXEL_STATUS_MARKER_SIZE,
  VOXEL_SUBAGENT_SCALE,
  VOXEL_TURN_SPEED,
  VOXEL_TYPE_SPEED,
  VOXEL_WALK_SWING,
} from '../../constants.js';
import { getActivityText } from '../../office/components/activityText.js';
import type { OfficeState } from '../../office/engine/officeState.js';
import type { Character, ToolActivity } from '../../office/types.js';
import { CharacterState, Direction } from '../../office/types.js';
import { glowTexture } from '../world/voxelTextures.js';
import { type AgentOfficeSettings, getAgentOfficeSettings } from './agentSettings.js';
import { type AgentStatus, needsYou, STATUS_COLOR, statusOf } from './agentStatus.js';
import { buildChibi, CHIBI_HIP, type ChibiRig, providerLook } from './characterModel.js';
import { type EdgeItem, edgeState } from './edgeStore.js';

interface Props {
  officeState: OfficeState;
  /** Each agent's tool calls, for the label ("Reading App.tsx", "Needs approval"). */
  agentTools: Record<number, ToolActivity[]>;
  /** Tara HQ: an agent was clicked. */
  onPick?: (id: number) => void;
  /** Tara HQ: the agents that are stuck or waiting for you (called on change). */
  onNeedYou?: (agents: NeedYouAgent[]) => void;
  /** Tara HQ: every agent in the office with its status (called on change). */
  onCrew?: (agents: CrewAgent[]) => void;
}

type Status = AgentStatus;

/** An agent in the office, for the team list. */
export interface CrewAgent {
  id: number;
  name: string;
  /** The AI company running it ('claude', 'codex', ...), if known. */
  providerId?: string;
  text: string;
  status: AgentStatus;
  isDemo: boolean;
}

/** An agent that needs you, for the Needs you tray. */
export interface NeedYouAgent {
  id: number;
  name: string;
  text: string;
  status: 'stuck' | 'waiting';
  isDemo: boolean;
  /** The AI company running it, for the Activity panel (which names no one). */
  providerId?: string;
}

interface Tracked {
  rig: ChibiRig;
  label: Sprite;
  labelText: string;
  /** The tag's size before it grows with distance. */
  labelSize: [number, number];
  /** How much the tag grows this frame (distance and urgency). */
  grow: number;
  name: string;
  isDemo: boolean;
  status: Status;
  halo: Mesh;
  /** The coloured marker over the head (hidden while idle). */
  marker: Sprite;
  /** Finished a turn and not started another: stays "done" until it works again. */
  finished: boolean;
  /** Round 10: when the agent last became "done" (clock seconds), for the done pop. */
  doneAt: number;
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

/** One soft round marker, tinted per agent by its status colour. */
let markerTexture: CanvasTexture | null = null;
function markerMap(): CanvasTexture {
  if (markerTexture) return markerTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  if (g) {
    g.fillStyle = VOXEL_STATUS_MARKER_RING;
    g.beginPath();
    g.arc(32, 32, 30, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = VOXEL_STATUS_MARKER_CORE;
    g.beginPath();
    g.arc(32, 32, 22, 0, Math.PI * 2);
    g.fill();
  }
  markerTexture = new CanvasTexture(canvas);
  markerTexture.colorSpace = SRGBColorSpace;
  return markerTexture;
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
export function AgentCharacters({ officeState, agentTools, onPick, onNeedYou, onCrew }: Props) {
  const attention = useRef('');
  const crewKey = useRef('');
  const group = useRef<Group>(null);
  const tracked = useRef(new Map<number, Tracked>());
  const tools = useRef(agentTools);
  tools.current = agentTools;
  // One soft glow shape for every agent's status halo.
  const halo = useRef<{
    geometry: PlaneGeometry;
    texture: CanvasTexture;
    shadow: MeshBasicMaterial;
  } | null>(null);
  if (!halo.current) {
    const texture = glowTexture();
    halo.current = {
      geometry: new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      texture,
      // Tara HQ: a soft dark spot under every character, so it sits on the floor.
      shadow: new MeshBasicMaterial({
        map: texture,
        color: VOXEL_CHARACTER_SHADOW,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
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
      shared?.shadow.dispose();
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
    const needYou: NeedYouAgent[] = [];
    const crew: CrewAgent[] = [];
    for (const ch of characters) {
      seen.add(ch.id);
      let entry = tracked.current.get(ch.id);
      if (!entry) {
        const rig = buildChibi(ch.palette, ch.repeat, ch.providerId);
        // toneMapped off: the tag keeps its true dark colour instead of being
        // washed toward lavender by the scene's tone mapping and grade.
        const label = new Sprite(
          new SpriteMaterial({ depthTest: false, transparent: true, toneMapped: false }),
        );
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
        const contact = new Mesh(shared.geometry, shared.shadow);
        contact.scale.set(0.8, 1, 0.8);
        contact.position.y = 0.02;
        contact.renderOrder = 1;
        rig.root.add(contact);
        glow.renderOrder = 1;
        glow.visible = false;
        rig.root.add(glow);
        const marker = new Sprite(
          new SpriteMaterial({
            map: markerMap(),
            depthTest: false,
            transparent: true,
            toneMapped: false,
          }),
        );
        marker.renderOrder = 11;
        marker.visible = false;
        rig.root.add(marker);
        parent.add(rig.root);
        entry = {
          rig,
          label,
          labelText: '',
          labelSize: [1, 1],
          grow: 1,
          name: '',
          isDemo: false,
          status: 'idle',
          halo: glow,
          marker,
          finished: false,
          doneAt: -Infinity,
          facing: FACING[ch.dir] ?? 0,
          stride: 0,
          last: null,
          shown: { ...REST },
        };
        tracked.current.set(ch.id, entry);
      }
      pose(entry, ch, officeState, time, delta);
      entry.rig.root.position.set(ch.x / TILE_SIZE - cols / 2, 0, ch.y / TILE_SIZE - rows / 2);

      const name = ch.isGreeter ? '' : (ch.agentName ?? `Agent ${ch.id}`);
      const text = ch.isGreeter
        ? 'Hello!'
        : ch.isDemo && ch.demoText
          ? ch.demoText
          : getActivityText(
              ch.id,
              tools.current,
              ch.isActive,
              ch.bubbleType,
              ch.waitingAwaitingInput ?? false,
            );
      if (ch.isActive) entry.finished = false;
      else if (ch.bubbleType === 'waiting' && !ch.waitingAwaitingInput) entry.finished = true;
      const status = ch.isGreeter ? 'idle' : statusOf(ch, text, entry.finished);
      entry.name = name;
      entry.isDemo = !!ch.isDemo;
      if (!ch.isGreeter) {
        crew.push({
          id: ch.id,
          name,
          text,
          status,
          isDemo: !!ch.isDemo,
          providerId: ch.providerId,
        });
      }
      if (needsYou(status)) {
        needYou.push({
          id: ch.id,
          name,
          text,
          status,
          isDemo: !!ch.isDemo,
          providerId: ch.providerId,
        });
      }
      // The tag shows just the name (the greeter says hello); click the agent
      // for what it is doing.
      const tag = name || text;
      if (tag !== entry.labelText || status !== entry.status) {
        // Round 10: a small celebration when work finishes (not on first sight).
        if (status === 'done' && entry.status !== 'done' && entry.labelText !== '') {
          entry.doneAt = time;
        }
        entry.labelText = tag;
        entry.status = status;
        entry.labelSize = drawLabel(
          entry.label,
          tag,
          status,
          ch.isGreeter ? undefined : providerLook(ch.providerId).tag,
        );
        const color = STATUS_COLOR[status];
        entry.halo.visible = color !== null;
        entry.marker.visible = color !== null;
        if (color) entry.marker.material.color.set(color);
        if (color) {
          (entry.halo.material as MeshBasicMaterial).color
            .set(color)
            .multiplyScalar(VOXEL_STATUS_HALO_STRENGTH);
        }
      }
      // Far away, tags grow so they can still be read.
      entry.rig.root.getWorldPosition(where.current);
      const distance = state.camera.position.distanceTo(where.current);
      let grow = Math.min(VOXEL_LABEL_GROW_MAX, Math.max(1, distance / VOXEL_LABEL_GROW_FROM));
      // Agents that need you get a bigger tag, so their name reads from afar.
      if (needsYou(entry.status)) grow *= 1.15;
      // The character is drawn bigger (VOXEL_CHARACTER_SCALE); its tag must not be.
      entry.grow = grow / VOXEL_CHARACTER_SCALE;
      entry.label.scale.set(entry.labelSize[0] * entry.grow, entry.labelSize[1] * entry.grow, 1);
      // Their glow pulses so the eye finds them first.
      let pulse = needsYou(entry.status) ? 1 + 0.22 * Math.sin(time * 2.2 + ch.id) : 1;
      // Done pop: the ring bursts outward once, over DONE_POP seconds.
      const popped = (time - entry.doneAt) / DONE_POP;
      if (popped >= 0 && popped < 1 && !reducedMotion()) pulse *= 1 + 1.6 * easeOut(popped);
      entry.halo.scale.set(
        VOXEL_STATUS_HALO_RADIUS * 2 * pulse,
        1,
        VOXEL_STATUS_HALO_RADIUS * 2 * pulse,
      );
    }

    applyHeadcount(tracked.current, seen, getAgentOfficeSettings());
    declutter(tracked.current, state.camera, state.size, where.current);
    pointAtHidden(tracked.current, state.camera, state.size, where.current);

    for (const [id, entry] of tracked.current) {
      if (!seen.has(id)) continue;
      // The marker floats just above the tag, bobbing gently; it beats for
      // agents that need you.
      let beat = needsYou(entry.status) ? 1 + 0.14 * Math.sin(time * 2.6 + id) : 1;
      const popped = (time - entry.doneAt) / DONE_POP;
      // Done pop: the marker jumps to 1.7x and settles back with a little overshoot.
      if (popped >= 0 && popped < 1 && !reducedMotion()) {
        beat *= 1 + 0.7 * Math.sin(Math.PI * popped) * (1 - popped * 0.5);
      }
      const size = VOXEL_STATUS_MARKER_SIZE * entry.grow * beat;
      entry.marker.scale.set(size, size, 1);
      entry.marker.position.y =
        entry.label.position.y +
        (entry.labelSize[1] * entry.grow) / 2 +
        size * 0.75 +
        Math.sin(time * 2.4 + id) * 0.04;
    }

    const key = needYou.map((a) => `${a.id}:${a.status}:${a.text}`).join('|');
    const crewNow = crew.map((a) => `${a.id}:${a.status}:${a.text}:${a.providerId}`).join('|');
    if (crewNow !== crewKey.current) {
      crewKey.current = crewNow;
      onCrew?.(crew);
    }
    if (key !== attention.current) {
      attention.current = key;
      onNeedYou?.(needYou);
    }

    for (const [id, entry] of tracked.current) {
      if (seen.has(id)) continue;
      parent.remove(entry.rig.root);
      disposeEntry(entry);
      tracked.current.delete(id);
    }
  });

  return (
    <group
      ref={group}
      onClick={(event) => {
        if (!onPick) return;
        // Walk up from the part that was hit to the character it belongs to.
        for (let object = event.object as Object3D | null; object; object = object.parent) {
          for (const [id, entry] of tracked.current) {
            if (entry.rig.root === object) {
              event.stopPropagation();
              onPick(id);
              return;
            }
          }
        }
      }}
    />
  );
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
  // Round 11: seated and idle is not typing; hands rest until work starts.
  const typing = ch.state === CharacterState.TYPE && (ch.isActive || !!ch.isSubagent);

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
  // Breathing: a slow 3% rise, kept volume-neutral below (wider when shorter).
  goal.breathe = 1 + Math.sin(time * 1.6 + phase) * 0.03;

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
    goal.bodyY = VOXEL_SEAT_HEIGHT / VOXEL_CHARACTER_SCALE - CHIBI_HIP + 0.02;
    goal.legL = -Math.PI / 2;
    goal.legR = -Math.PI / 2;
    if (typing) {
      // Typing comes in bursts: quick alternating taps, then a short pause to read.
      const burst = Math.sin(time * 0.9 + phase) > -0.35 ? 1 : 0;
      const tap = Math.sin(time * VOXEL_TYPE_SPEED * 1.4 + phase) * 0.22 * burst;
      goal.armL = -1.28 + tap;
      goal.armR = -1.28 - tap;
      goal.lean = 0.08;
      // A small nod while typing, a look up between bursts.
      goal.headX = 0.14 + (1 - burst) * 0.05 + Math.sin(time * 5 + phase) * 0.04 * burst;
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
  rig.body.scale.set(1 / Math.sqrt(shown.breathe), shown.breathe, 1 / Math.sqrt(shown.breathe));
  rig.leftLeg.rotation.x = shown.legL;
  rig.rightLeg.rotation.x = shown.legR;
  // Knees: bend fully when the thigh is forward (sitting), a little on each step.
  rig.leftShin.rotation.x = Math.min(Math.PI / 2, Math.max(0, -shown.legL * 1.0));
  rig.rightShin.rotation.x = Math.min(Math.PI / 2, Math.max(0, -shown.legR * 1.0));
  rig.leftArm.rotation.x = shown.armL;
  rig.rightArm.rotation.x = shown.armR;
  rig.head.rotation.x = shown.headX;
  rig.head.rotation.y = shown.headY;

  // Appear / disappear effect, and helpers drawn a bit smaller.
  let scale = VOXEL_CHARACTER_SCALE * (ch.isSubagent ? VOXEL_SUBAGENT_SCALE : 1);
  if (ch.matrixEffect) {
    const progress = Math.min(1, ch.matrixEffectTimer / MATRIX_EFFECT_DURATION_SEC);
    // Ease out: pop up quickly, settle gently.
    const eased = 1 - (1 - progress) ** 3;
    scale *= ch.matrixEffect === 'spawn' ? eased : 1 - eased;
  }
  rig.root.scale.setScalar(Math.max(scale, 0.001));
  entry.label.position.y =
    (VOXEL_LABEL_HEIGHT + (seated ? VOXEL_SEAT_HEIGHT - CHIBI_HIP : 0)) / VOXEL_CHARACTER_SCALE;
}

/**
 * A small dark name tag over the agent with a status dot. Agents that need you
 * get a border in their status colour. Returns the tag's size in world blocks.
 */
/** Round 10: how long the "done" celebration lasts, in seconds. */
const DONE_POP = 0.9;

function easeOut(t: number): number {
  return 1 - (1 - t) ** 3;
}

function reducedMotion(): boolean {
  return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function drawLabel(label: Sprite, name: string, status: Status, accent?: string): [number, number] {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return [1, 1];
  const loud = needsYou(status);
  const shown = name.length > 18 ? `${name.slice(0, 17)}…` : name;
  const dotColor = STATUS_COLOR[status];
  const dot = dotColor ? 14 : 0;
  const pad = 16;
  const gap = 10;
  ctx.font = VOXEL_LABEL_FONT;
  const width = Math.ceil(pad * 2 + (dot ? dot + gap : 0) + ctx.measureText(shown).width);
  const height = 48;
  canvas.width = width;
  canvas.height = height;
  ctx.beginPath();
  ctx.roundRect(1, 1, width - 2, height - 2, height / 2 - 1);
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = VOXEL_LABEL_BG;
  ctx.fill();
  ctx.globalAlpha = 1;
  if (loud && dotColor) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = dotColor;
    ctx.stroke();
  } else if (accent) {
    // Tara HQ: a thin edge in the AI company's colour (Claude, OpenAI...).
    ctx.lineWidth = 3;
    ctx.strokeStyle = accent;
    ctx.stroke();
  }
  let x = pad;
  if (dotColor) {
    ctx.fillStyle = dotColor;
    ctx.beginPath();
    ctx.arc(x + dot / 2, height / 2, dot / 2, 0, Math.PI * 2);
    ctx.fill();
    x += dot + gap;
  }
  ctx.font = VOXEL_LABEL_FONT;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = VOXEL_LABEL_TEXT;
  ctx.fillText(shown, x, height / 2 + 1);

  const material = label.material;
  material.map?.dispose();
  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearFilter;
  texture.colorSpace = SRGBColorSpace;
  material.map = texture;
  material.needsUpdate = true;
  return [width * VOXEL_LABEL_SCALE, height * VOXEL_LABEL_SCALE];
}

const projected = new Vector3();
const lifted = new Vector3();
const cameraUp = new Vector3();

/**
 * Keeps tags from piling on top of each other: in screen space, each tag that
 * overlaps one already placed is lifted above it. Tags that need you are
 * placed first, so they keep their spot.
 */
/** How busy a status is, for picking who stays when the office shows only a few. */
const BUSY: Record<string, number> = { stuck: 4, waiting: 3, working: 2, done: 1, idle: 0 };

/**
 * Round 11: hide agents the office settings leave out. 'working' keeps agents
 * that are working or need you; 'some' keeps the busiest `limit` agents.
 */
function applyHeadcount(
  tracked: Map<number, Tracked>,
  seen: Set<number>,
  settings: AgentOfficeSettings,
): void {
  const entries = [...tracked].filter(([id]) => seen.has(id));
  let keep: Set<number>;
  if (settings.show === 'all') keep = new Set(entries.map(([id]) => id));
  else if (settings.show === 'working') {
    keep = new Set(
      entries.filter(([, e]) => e.status === 'working' || needsYou(e.status)).map(([id]) => id),
    );
  } else {
    keep = new Set(
      entries
        .sort(([ia, a], [ib, b]) => (BUSY[b.status] ?? 0) - (BUSY[a.status] ?? 0) || ia - ib)
        .slice(0, settings.limit)
        .map(([id]) => id),
    );
  }
  for (const [id, entry] of entries) entry.rig.root.visible = keep.has(id) || entry.name === '';
}

function declutter(
  tracked: Map<number, Tracked>,
  camera: Camera,
  size: { width: number; height: number },
  scratch: Vector3,
): void {
  const entries = [...tracked.values()].filter((e) => e.rig.root.visible && e.labelText);
  entries.sort((a, b) => Number(needsYou(b.status)) - Number(needsYou(a.status)));
  cameraUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
  const placed: Array<[number, number, number, number]> = [];
  for (const entry of entries) {
    const worldHeight = entry.labelSize[1] * entry.grow * (entry.rig.root.scale.y || 1);
    entry.label.getWorldPosition(scratch);
    projected.copy(scratch).project(camera);
    if (projected.z > 1) continue;
    lifted.copy(scratch).addScaledVector(cameraUp, worldHeight).project(camera);
    const px = ((projected.x + 1) / 2) * size.width;
    const py = ((1 - projected.y) / 2) * size.height;
    const h = Math.abs(((projected.y - lifted.y) / 2) * size.height);
    if (h < 1) continue;
    const w = h * (entry.labelSize[0] / entry.labelSize[1]);
    let lift = 0;
    for (let tries = 0; tries < 5; tries++) {
      const top = py - h / 2 - lift;
      const hit = placed.some(
        ([x, y, pw, ph]) => px - w / 2 < x + pw && px + w / 2 > x && top < y + ph && top + h > y,
      );
      if (!hit) break;
      lift += h + 3;
    }
    placed.push([px - w / 2, py - h / 2 - lift, w, h]);
    if (lift > 0) {
      const scale = entry.rig.root.scale.y || 1;
      entry.label.position.y += ((lift / h) * worldHeight) / scale;
    }
  }
}

/** How far in from the canvas edge the arrows sit, in pixels. */
const EDGE_INSET = 34;

/**
 * Tara HQ: for each agent that needs you but is off screen, where an arrow at
 * the screen edge should point. Written to edgeState for EdgeArrows.
 */
function pointAtHidden(
  tracked: Map<number, Tracked>,
  camera: Camera,
  size: { width: number; height: number },
  scratch: Vector3,
): void {
  const items: EdgeItem[] = [];
  const hw = size.width / 2;
  const hh = size.height / 2;
  for (const [id, entry] of tracked) {
    if (!needsYou(entry.status) || !entry.rig.root.visible) continue;
    entry.rig.root.getWorldPosition(scratch);
    projected.copy(scratch).project(camera);
    let x = projected.x * hw;
    let y = -projected.y * hh;
    // Behind the camera, the projection flips: point the other way.
    if (projected.z > 1) {
      x = -x;
      y = -y;
    }
    const inside =
      projected.z <= 1 && Math.abs(x) < hw - EDGE_INSET && Math.abs(y) < hh - EDGE_INSET;
    if (inside) continue;
    const reachX = hw - EDGE_INSET;
    const reachY = hh - EDGE_INSET;
    const t = Math.min(reachX / Math.max(Math.abs(x), 1e-3), reachY / Math.max(Math.abs(y), 1e-3));
    items.push({
      id,
      name: entry.name,
      status: entry.status,
      x: hw + x * t,
      y: hh + y * t,
      angle: Math.atan2(y, x),
    });
  }
  edgeState.items = items;
  edgeState.key = items.map((item) => `${item.id}:${item.status}`).join('|');
}

function disposeEntry(entry: Tracked): void {
  // The body's merged geometry is this agent's own (materials are shared).
  entry.rig.body.traverse((part) => {
    if (part instanceof Mesh) part.geometry.dispose();
  });
  entry.marker.material.dispose();
  entry.label.material.map?.dispose();
  entry.label.material.dispose();
  (entry.halo.material as MeshBasicMaterial).dispose();
}
