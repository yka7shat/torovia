import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Vector3 } from 'three';

import {
  VOXEL_CAMERA_FOV,
  VOXEL_CAMERA_FRAME_MARGIN,
  VOXEL_CAMERA_GLIDE_SPEED,
  VOXEL_DOLLHOUSE_AZIMUTH_DEG,
  VOXEL_DOLLHOUSE_ELEVATION_DEG,
  VOXEL_SIDE_AZIMUTH_DEG,
  VOXEL_SIDE_ELEVATION_DEG,
  VOXEL_SIDE_TARGET_HEIGHT,
  VOXEL_WALL_HEIGHT,
  VOXEL_ZOOM_MAX_FACTOR,
  VOXEL_ZOOM_MIN_FACTOR,
} from '../constants.js';
import { cameraDepthRange, fitDistance, viewDirection } from './cameraFit.js';
import type { VoxelCameraMode } from './styles/voxelViewSetting.js';
import type { FocusRegion } from './world/rooms.js';

interface CameraRigProps {
  mode: VoxelCameraMode;
  editing?: boolean;
  /** Room size in blocks (the room is centred on 0). */
  width: number;
  depth: number;
  /** The office's zoom level (1-10), and the level when the 3D view opened. */
  zoom: number;
  baseZoom: number;
  /** A room to frame instead of the whole office (null: the whole office). */
  focus: FocusRegion | null;
  focusKey: string | number | null;
  /** Someone to follow: where they are now in the world, or null (follow no one). */
  follow?: () => { x: number; z: number } | null;
}

/** How far the mouse wheel can zoom in and out from the framed view. */
const WHEEL_MIN = 0.45;
const WHEEL_MAX = 7;
/** Zoom change per wheel step (a standard mouse notch is about 100). */
const WHEEL_RATE = 0.0016;

/**
 * Torovia: moves the 3D camera. Works out where the chosen view (dollhouse or
 * side) should sit so the whole office, or the chosen room, fits the window,
 * then glides there a little each frame instead of jumping. The + / − buttons
 * and the mouse wheel zoom; dragging moves the camera around the office.
 */
/** Round 9: the load fly-in starts this much further out, turned by this much. */
const FLY_IN_DISTANCE = 1.7;
const FLY_IN_TURN = 0.45;
const UP = new Vector3(0, 1, 0);

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
}

export function CameraRig({
  mode,
  editing = false,
  width,
  depth,
  zoom,
  baseZoom,
  focus,
  focusKey,
  follow,
}: CameraRigProps) {
  const camera = useThree((state) => state.camera);
  const gl = useThree((state) => state.gl);
  const aspect = useThree((state) => state.size.width / Math.max(state.size.height, 1));

  const goal = useMemo(() => {
    const side = mode === 'side';
    const direction = side
      ? viewDirection(VOXEL_SIDE_ELEVATION_DEG, VOXEL_SIDE_AZIMUTH_DEG)
      : viewDirection(VOXEL_DOLLHOUSE_ELEVATION_DEG, VOXEL_DOLLHOUSE_AZIMUTH_DEG);
    const targetY = side ? VOXEL_SIDE_TARGET_HEIGHT : 0;
    const fit = fitDistance({
      width: focus?.width ?? width,
      depth: focus?.depth ?? depth,
      height: VOXEL_WALL_HEIGHT,
      targetY,
      direction,
      fovDeg: VOXEL_CAMERA_FOV,
      aspect,
      margin: VOXEL_CAMERA_FRAME_MARGIN,
    });
    const zoomFactor = Math.min(
      VOXEL_ZOOM_MAX_FACTOR,
      Math.max(VOXEL_ZOOM_MIN_FACTOR, zoom / Math.max(baseZoom, 1)),
    );
    // Tara HQ: on a tall phone screen, fitting the whole width leaves mostly
    // grass above and below. Come in closer (the sides crop a little; drag to
    // pan) so the office fills the screen.
    // Torovia: only the frame's margin is trimmed now, so the whole building
    // stays in view on a phone (docs/GOALS.md: zoom to fit the building).
    const portrait = aspect < 1 ? 1 / VOXEL_CAMERA_FRAME_MARGIN : 1;
    const distance = (fit * portrait) / zoomFactor;
    return {
      // From the target back toward the camera, at the framing distance.
      offset: new Vector3(direction[0], direction[1], direction[2]).multiplyScalar(distance),
      target: new Vector3(focus?.x ?? 0, targetY, focus?.z ?? 0),
      far: distance * 6,
    };
  }, [mode, width, depth, zoom, baseZoom, aspect, focus]);

  const target = useRef<Vector3 | null>(null);
  const pan = useRef(new Vector3());
  const wheel = useRef(1);

  // A new framing (another room, the other view) starts centred, unzoomed.
  useEffect(() => {
    pan.current.set(0, 0, 0);
    wheel.current = 1;
  }, [focusKey, mode]);

  // Drag to move around, wheel to zoom.
  useEffect(() => {
    const element = gl.domElement;
    let last: { x: number; y: number } | null = null;
    const right = new Vector3();
    const ahead = new Vector3();
    const onDown = (event: PointerEvent) => {
      if (!editing && event.button === 0) last = { x: event.clientX, y: event.clientY };
    };
    const onMove = (event: PointerEvent) => {
      if (!last || (event.buttons & 1) === 0) {
        last = null;
        return;
      }
      const dx = event.clientX - last.x;
      const dy = event.clientY - last.y;
      last = { x: event.clientX, y: event.clientY };
      // World blocks per screen pixel at the target's distance.
      const distance = target.current ? camera.position.distanceTo(target.current) : 1;
      const perPixel =
        (2 * distance * Math.tan((VOXEL_CAMERA_FOV * Math.PI) / 360)) /
        Math.max(element.clientHeight, 1);
      right.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
      camera.getWorldDirection(ahead).setY(0).normalize();
      // Grab-and-drag: the floor follows the pointer. Looking down steeply,
      // a pixel up the screen covers more floor.
      const tilt =
        mode === 'side' ? 1 : 1 / Math.sin((VOXEL_DOLLHOUSE_ELEVATION_DEG * Math.PI) / 180);
      pan.current.addScaledVector(right, -dx * perPixel);
      pan.current.addScaledVector(ahead, dy * perPixel * tilt);
      const limitX = width / 2 + 52;
      const limitZ = depth / 2 + 44;
      pan.current.x = Math.max(-limitX, Math.min(limitX, pan.current.x));
      pan.current.z = Math.max(-limitZ, Math.min(limitZ, pan.current.z));
    };
    const onUp = () => {
      last = null;
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const next = wheel.current * Math.exp(-event.deltaY * WHEEL_RATE);
      wheel.current = Math.max(WHEEL_MIN, Math.min(WHEEL_MAX, next));
    };
    element.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      element.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      element.removeEventListener('wheel', onWheel);
    };
  }, [gl, camera, mode, width, depth, editing]);

  const goalTarget = useMemo(() => new Vector3(), []);
  const goalPosition = useMemo(() => new Vector3(), []);
  useFrame((_, dt) => {
    const followed = follow?.();
    if (followed) goalTarget.set(followed.x, goal.target.y, followed.z).add(pan.current);
    else goalTarget.copy(goal.target).add(pan.current);
    goalPosition.copy(goal.offset).divideScalar(wheel.current).add(goalTarget);
    // First frame: round 9 fly-in. Start further out and turned a little,
    // then the usual glide brings the camera in. Reduced motion: start at the goal.
    if (!target.current) {
      target.current = goalTarget.clone();
      if (prefersReducedMotion()) camera.position.copy(goalPosition);
      else {
        const offset = goalPosition.clone().sub(goalTarget);
        offset.applyAxisAngle(UP, FLY_IN_TURN).multiplyScalar(FLY_IN_DISTANCE);
        camera.position.copy(goalTarget).add(offset);
      }
    }
    // Ease toward the goal: the same share of the remaining gap each second.
    const t = 1 - Math.exp(-VOXEL_CAMERA_GLIDE_SPEED * dt);
    camera.position.lerp(goalPosition, t);
    target.current.lerp(goalTarget, t);
    camera.lookAt(target.current);
    // Keep nearby floor/grass/light layers distinguishable when viewing a large
    // office. A fixed 0.1 near plane wastes most depth precision near the camera.
    // Use the actual eased distance so zooming and room transitions stay stable.
    const { near, far } = cameraDepthRange(camera.position.distanceTo(target.current), goal.far);
    if (camera.near !== near || camera.far !== far) {
      camera.near = near;
      camera.far = far;
      camera.updateProjectionMatrix();
    }
  });

  return null;
}
