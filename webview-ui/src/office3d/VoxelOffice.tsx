import './tileEditor.css';

import { Canvas } from '@react-three/fiber';
import {
  Bloom,
  BrightnessContrast,
  EffectComposer,
  N8AO,
  Noise,
  Pixelation,
  TiltShift2,
  ToneMapping,
  Vignette,
} from '@react-three/postprocessing';
import {
  type BloomEffect,
  type BrightnessContrastEffect,
  ToneMappingMode,
  type VignetteEffect,
} from 'postprocessing';
import type { CSSProperties } from 'react';
import { useCallback, useMemo, useRef, useState } from 'react';

import {
  SPOT_ZOOM_DEPTH,
  SPOT_ZOOM_WIDTH,
  TERMINAL_SIDEBAR_WIDTH_PX,
  TILE_SIZE,
  VOXEL_BG_COLOR,
  VOXEL_BLOOM_RADIUS,
  VOXEL_CAMERA_FOV,
  VOXEL_FOLLOW_FRAME,
  VOXEL_GRAIN_OPACITY,
  VOXEL_MAX_PIXEL_RATIO,
  VOXEL_PIXEL_SIZE,
  VOXEL_STATUS_APPROVAL_COLOR,
  VOXEL_STATUS_WORKING_COLOR,
  VOXEL_TILT_BLUR,
  ZOOM_MAX,
  ZOOM_MIN,
} from '../constants.js';
import { useOnlyPopup } from '../hq/useOnlyPopup.js';
import { usePopoverDismiss } from '../hq/usePopoverDismiss.js';
import { furnitureAt, moveFurniture } from '../office/editor/editorActions.js';
import type { OfficeState } from '../office/engine/officeState.js';
import type { OfficeLayout, ToolActivity } from '../office/types.js';
import type { CrewAgent, NeedYouAgent } from './AgentCharacters.js';
import { AgentCharacters } from './AgentCharacters.js';
import { AgentWorkCard } from './AgentWorkCard.js';
import { AmbientClock } from './AmbientClock.js';
import type { Vec3 } from './cameraFit.js';
import { CameraRig } from './CameraRig.js';
import { skyAt } from './dayNight.js';
import { useDemoAgents } from './demoAgents.js';
import { EdgeArrows } from './EdgeArrows.js';
import { FurnitureInspector } from './FurnitureInspector.js';
import type { FurnitureSelection } from './furniturePlacement.js';
import { NeedsYouTray } from './NeedsYouTray.js';
import { NightRoomLights } from './NightRoomLights.js';
import { NightSurroundings } from './NightSurroundings.js';
import { NEW_AGENT_EVENT, SHOW_AGENTS_EVENT } from './officeEvents.js';
import { OfficeStyleMenu } from './OfficeStylePicker.js';
import { useOfficeStyle } from './officeStyleSetting.js';
import { RealEnvironment } from './RealEnvironment.js';
import { Roof } from './Roof.js';
import { roomBounds } from './roomBlocks.js';
import { RoomLabels } from './RoomLabels.js';
import { RoomList } from './RoomList.js';
import { officeRooms } from './rooms.js';
import { RoomStudio } from './RoomStudio.js';
import { Sky } from './Sky.js';
import { StyleSnapshot } from './StyleSnapshot.js';
import { getStyleTheme } from './styleTheme.js';
import { TeamPanel } from './TeamPanel.js';
import { moveOfficeTile, shiftOffice } from './tileOperations.js';
import { TimePanel } from './TimePanel.js';
import { currentHour } from './timeSetting.js';
import { VoxelRoom } from './VoxelRoom.js';
import { setVoxelCameraMode, useVoxelCameraMode } from './voxelViewSetting.js';

interface VoxelOfficeProps {
  layout: OfficeLayout;
  editMode: boolean;
  onToggleEditMode?: () => void;
  /** The office's zoom level (the + / − buttons), 1-10. */
  zoom: number;
  /** Zoom in or out (the toolbar's + / − buttons). */
  onZoomChange?: (zoom: number) => void;
  onLayoutEdit?: (layout: OfficeLayout) => void;
  /** The live office (agents, seats), shared with the 2D view. */
  officeState: OfficeState;
  /** Each agent's tool calls, for the labels above their heads. */
  agentTools: Record<number, ToolActivity[]>;
}

/**
 * Torovia: the 3D voxel office (beta). Builds the room's floors and walls from
 * the same layout as the 2D office. Two cameras: the overhead "dollhouse" and a
 * Terraria-style side view, switched with the button top-right. Light: the sun
 * and sky for the time of day (live, or a chosen hour; see Sky and TimePanel),
 * shining in through the side windows, and shader post-processing for a
 * Minecraft-with-shaders look.
 */
/** Set once the first-run welcome card has been closed. */
const WELCOMED_KEY = 'tarahq.welcomed';

export function VoxelOffice({
  layout,
  editMode,
  onToggleEditMode,
  zoom,
  onZoomChange,
  officeState,
  agentTools,
  onLayoutEdit,
}: VoxelOfficeProps) {
  // Demo workers while no real agent is connected, so the office isn't empty.
  const demoShowing = useDemoAgents(officeState, true);
  // Agents that are stuck or waiting for you: the Needs you tray, and the
  // Agents button's badge (real agents only).
  const [needYouAgents, setNeedYouAgents] = useState<NeedYouAgent[]>([]);
  const needYou = needYouAgents.filter((agent) => !agent.isDemo).length;
  const [editMenuOpen, setEditMenuOpen] = useState(false);
  const [crew, setCrew] = useState<CrewAgent[]>([]);
  // Tara HQ: a one-time welcome card over the office on first run.
  const [welcomed, setWelcomed] = useState(() => {
    try {
      return localStorage.getItem(WELCOMED_KEY) === '1';
    } catch {
      return true;
    }
  });
  const finishWelcome = (start: boolean): void => {
    try {
      localStorage.setItem(WELCOMED_KEY, '1');
    } catch {
      // Private mode: the card simply shows again next time.
    }
    setWelcomed(true);
    if (start) window.dispatchEvent(new Event(NEW_AGENT_EVENT));
  };
  const [editFurniture, setEditFurniture] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const tileEditorOpen = editMode && !!onLayoutEdit;
  const [worldLayer, setWorldLayer] = useState<'furniture' | 'tile' | 'office'>('furniture');
  const dragRef = useRef<{
    col: number;
    row: number;
    uid?: string;
    originCol?: number;
    originRow?: number;
    pointerId: number;
    x: number;
    z: number;
  } | null>(null);
  const [dragTarget, setDragTarget] = useState<{
    col: number;
    row: number;
    x: number;
    z: number;
  } | null>(null);
  const [worldNotice, setWorldNotice] = useState(
    'Grab and drag a piece of furniture in the office.',
  );
  const drag = tileEditorOpen ? dragRef.current : null;
  const previewLayout = useMemo(() => {
    if (!drag || !dragTarget || worldLayer !== 'furniture' || !drag.uid) return layout;
    return moveFurniture(
      layout,
      drag.uid,
      drag.originCol! + dragTarget.col - drag.col,
      drag.originRow! + dragTarget.row - drag.row,
    );
  }, [layout, drag, dragTarget, worldLayer]);
  const blocked =
    !!drag &&
    !!dragTarget &&
    worldLayer === 'furniture' &&
    (dragTarget.col !== drag.col || dragTarget.row !== drag.row) &&
    previewLayout === layout;
  const [roomsOpen, setRoomsOpen] = useState(false);
  const [selection, setSelection] = useState<FurnitureSelection>();
  const [dockLeft, setDockLeft] = useState(false);
  const pickFurniture = useCallback(
    (item: FurnitureSelection, rightOfCenter: boolean) => {
      setSelection(item);
      setDockLeft(rightOfCenter);
      setStudioOpen(false);
      setEditFurniture(false);
      setWorldLayer('furniture');
      setWorldNotice('Selected. Grab this piece and drag it to move.');
      if (!tileEditorOpen) onToggleEditMode?.();
    },
    [tileEditorOpen, onToggleEditMode],
  );
  const mode = useVoxelCameraMode();
  // Tara HQ2: the office's look. Changing it rebuilds the whole scene.
  const style = useOfficeStyle();
  const post = getStyleTheme().post;
  const [styleOpen, setStyleOpen] = useState(false);
  // One popup at a time across the office, its toolbar and the side panel.
  useOnlyPopup(roomsOpen, () => setRoomsOpen(false));
  useOnlyPopup(studioOpen, () => setStudioOpen(false));
  useOnlyPopup(styleOpen, () => setStyleOpen(false));
  useOnlyPopup(editMenuOpen, () => setEditMenuOpen(false));
  // A click elsewhere or Escape closes the Edit and View menus.
  const editMenu = useRef<HTMLDivElement>(null);
  usePopoverDismiss(editMenuOpen, editMenu, () => setEditMenuOpen(false));
  const viewMenu = useRef<HTMLDivElement>(null);
  usePopoverDismiss(styleOpen, viewMenu, () => setStyleOpen(false));
  useOnlyPopup(editFurniture, () => setEditFurniture(false));
  // Zoom is relative to the level the office had when 3D opened.
  const baseZoom = useRef(zoom).current;

  // The room is moved so its middle sits at the centre of the 3D world;
  // the camera and sun are placed around that centre.
  const bounds = roomBounds(layout);
  const worldOrigin = useRef({ x: bounds.centerX, z: bounds.centerZ }).current;
  const size = Math.max(bounds.width, bounds.depth, 1);
  const bloom = useRef<BloomEffect>(null);
  const vignette = useRef<VignetteEffect>(null);
  const grade = useRef<BrightnessContrastEffect>(null);
  // Where the sunbeams through the windows point; the sky moves it now and then.
  const [beamSun, setBeamSun] = useState(() => skyAt(currentHour()).lightDirection);
  const onSunMoved = useCallback((direction: Vec3) => setBeamSun(direction), []);
  // The named rooms, and the one the camera is framing (null: the whole office).
  const rooms = useMemo(() => officeRooms(layout), [layout]);
  const [focusLabel, setFocusLabel] = useState<string | null>(null);
  // The agent the camera follows (null: no one). Picking a room stops following.
  const [followId, setFollowId] = useState<number | null>(null);
  // Tara HQ: the agent whose work card is open (you clicked it).
  const [pickedId, setPickedId] = useState<number | null>(null);
  // The agent card is a popup too: opening a menu closes it, and the other way round.
  useOnlyPopup(pickedId !== null, () => setPickedId(null));
  const followFocus = useMemo(
    () => (followId === null ? null : { x: 0, z: 0, ...VOXEL_FOLLOW_FRAME }),
    [followId],
  );
  // Tara HQ: a spot zoomed into by double-click or right-click (null: none).
  const [spot, setSpot] = useState<{ x: number; z: number; n: number } | null>(null);
  const spotFocus = useMemo(
    () => (spot ? { x: spot.x, z: spot.z, width: SPOT_ZOOM_WIDTH, depth: SPOT_ZOOM_DEPTH } : null),
    [spot],
  );
  const focus = followFocus ?? spotFocus ?? rooms.find((room) => room.label === focusLabel) ?? null;
  const zoomToSpot = useCallback((x: number, z: number) => {
    setFollowId(null);
    setSpot((current) =>
      // The same spot again: back out to the whole office.
      current && Math.hypot(current.x - x, current.z - z) < 2
        ? null
        : { x, z, n: (current?.n ?? 0) + 1 },
    );
  }, []);
  const follow = useCallback(() => {
    if (followId === null) return null;
    const ch = officeState.characters.get(followId);
    if (!ch) return null;
    return {
      x: ch.x / TILE_SIZE - layout.cols / 2 - worldOrigin.x,
      z: ch.y / TILE_SIZE - layout.rows / 2 - worldOrigin.z,
    };
  }, [followId, officeState, layout.cols, layout.rows, worldOrigin.x, worldOrigin.z]);
  const pickRoom = useCallback((label: string | null) => {
    setFollowId(null);
    setSpot(null);
    setFocusLabel(label);
    setRoomsOpen(false);
  }, []);

  return (
    <div
      className="absolute inset-0"
      data-testid="voxel-office"
      // Right-click zooms into the office instead of opening the browser menu.
      onContextMenu={(event) => event.preventDefault()}
    >
      <Canvas
        key={style}
        shadows="soft"
        dpr={[1, VOXEL_MAX_PIXEL_RATIO]}
        camera={{ fov: VOXEL_CAMERA_FOV }}
      >
        <color attach="background" args={[VOXEL_BG_COLOR]} />
        <CameraRig
          mode={mode}
          editing={tileEditorOpen}
          width={bounds.width}
          depth={bounds.depth}
          zoom={zoom}
          baseZoom={baseZoom}
          focus={focus}
          focusKey={followId !== null ? followId : spot ? `spot-${spot.n}` : focusLabel}
          follow={follow}
        />
        <RealEnvironment />
        <Sky size={size} onSunMoved={onSunMoved} bloom={bloom} vignette={vignette} grade={grade} />
        {!focus && <RoomLabels rooms={rooms} onPick={(room) => pickRoom(room.label)} />}
        <NightSurroundings size={size} />
        <StyleSnapshot style={style} />
        {getStyleTheme().realLights && (
          <NightRoomLights rooms={rooms} width={bounds.width} depth={bounds.depth} />
        )}
        <group
          position={[-worldOrigin.x, 0, -worldOrigin.z]}
          onDoubleClick={(event) => {
            if (tileEditorOpen) return;
            event.stopPropagation();
            zoomToSpot(event.point.x, event.point.z);
          }}
          onContextMenu={(event) => {
            if (tileEditorOpen) return;
            event.stopPropagation();
            event.nativeEvent.preventDefault();
            zoomToSpot(event.point.x, event.point.z);
          }}
        >
          <group
            position={
              tileEditorOpen && worldLayer === 'office' && dragTarget && dragRef.current
                ? [dragTarget.x - dragRef.current.x, 0, dragTarget.z - dragRef.current.z]
                : [0, 0, 0]
            }
          >
            <Roof layout={layout} />
            <VoxelRoom
              layout={previewLayout}
              sunDirection={beamSun}
              officeState={officeState}
              onPickFurniture={onLayoutEdit ? pickFurniture : undefined}
              selection={tileEditorOpen || editFurniture ? selection : undefined}
            />
            <AgentCharacters
              officeState={officeState}
              agentTools={agentTools}
              onNeedYou={setNeedYouAgents}
              onCrew={setCrew}
              onPick={(id) => {
                // Follow the agent and show what it is doing.
                setSpot(null);
                setRoomsOpen(false);
                setFollowId(id);
                setPickedId(id);
              }}
            />
          </group>
          {tileEditorOpen && (
            <gridHelper
              args={[
                Math.max(layout.cols, layout.rows),
                Math.max(layout.cols, layout.rows),
                VOXEL_STATUS_WORKING_COLOR,
                VOXEL_STATUS_WORKING_COLOR,
              ]}
              position={[0, 0.14, 0]}
            />
          )}
          {tileEditorOpen && dragTarget && (
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[
                dragTarget.col - layout.cols / 2 + 0.5,
                0.22,
                dragTarget.row - layout.rows / 2 + 0.5,
              ]}
            >
              <planeGeometry args={[1, 1]} />
              <meshBasicMaterial
                color={blocked ? VOXEL_STATUS_APPROVAL_COLOR : VOXEL_STATUS_WORKING_COLOR}
                transparent
                opacity={0.6}
                depthWrite={false}
              />
            </mesh>
          )}
          {tileEditorOpen && onLayoutEdit && (
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, 0.18, 0]}
              onPointerDown={(event) => {
                if (event.button !== 0) return;
                event.stopPropagation();
                const point = event.object.parent!.worldToLocal(event.point.clone());
                const col = Math.floor(point.x + layout.cols / 2);
                const row = Math.floor(point.z + layout.rows / 2);
                if (col < 0 || row < 0 || col >= layout.cols || row >= layout.rows) return;
                const hit =
                  worldLayer === 'furniture'
                    ? event.intersections
                        .map((intersection) => {
                          const selections = intersection.object.userData.toroviaFurniture as
                            Array<FurnitureSelection | undefined> | undefined;
                          return selections?.[intersection.instanceId ?? 0];
                        })
                        .find(Boolean)
                    : undefined;
                const piece =
                  worldLayer === 'furniture'
                    ? hit
                      ? layout.furniture.find((item) => item.uid === hit.uid)
                      : furnitureAt(layout, col, row)
                    : undefined;
                if (worldLayer === 'furniture' && !piece) {
                  setWorldNotice('Grab a piece of furniture.');
                  return;
                }
                if (worldLayer !== 'furniture' && layout.tiles[row * layout.cols + col] === 255) {
                  setWorldNotice('Grab an office tile.');
                  return;
                }
                dragRef.current = {
                  col,
                  row,
                  uid: piece?.uid,
                  originCol: piece?.col,
                  originRow: piece?.row,
                  pointerId: event.pointerId,
                  x: point.x,
                  z: point.z,
                };
                setDragTarget({ col, row, x: point.x, z: point.z });
                setWorldNotice('Drag to position. Blue means available; orange means blocked.');
                (event.target as Element).setPointerCapture(event.pointerId);
              }}
              onPointerMove={(event) => {
                if (!dragRef.current || dragRef.current.pointerId !== event.pointerId) return;
                event.stopPropagation();
                const point = event.object.parent!.worldToLocal(event.point.clone());
                setDragTarget({
                  col: Math.floor(point.x + layout.cols / 2),
                  row: Math.floor(point.z + layout.rows / 2),
                  x: point.x,
                  z: point.z,
                });
              }}
              onPointerUp={(event) => {
                const drag = dragRef.current;
                if (!drag || drag.pointerId !== event.pointerId) return;
                event.stopPropagation();
                dragRef.current = null;
                (event.target as Element).releasePointerCapture(event.pointerId);
                const point = event.object.parent!.worldToLocal(event.point.clone());
                const col = Math.floor(point.x + layout.cols / 2);
                const row = Math.floor(point.z + layout.rows / 2);
                setDragTarget(null);
                if (col === drag.col && row === drag.row) {
                  setWorldNotice('Grab and drag to another square.');
                  return;
                }
                const next =
                  worldLayer === 'furniture' && drag.uid
                    ? moveFurniture(
                        layout,
                        drag.uid,
                        drag.originCol! + col - drag.col,
                        drag.originRow! + row - drag.row,
                      )
                    : worldLayer === 'office'
                      ? shiftOffice(layout, col - drag.col, row - drag.row)
                      : moveOfficeTile(
                          layout,
                          drag.row * layout.cols + drag.col,
                          row * layout.cols + col,
                        );
                if (next && next !== layout) {
                  onLayoutEdit(next);
                  setWorldNotice('Moved. Grab another item.');
                } else setWorldNotice('That move is blocked or reaches the edge of the world.');
              }}
              onPointerCancel={() => {
                dragRef.current = null;
                setDragTarget(null);
                setWorldNotice('Move cancelled.');
              }}
            >
              <planeGeometry args={[layout.cols, layout.rows]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          )}
        </group>
        {/* The "shaders": soft contact shadows in every corner (ambient
            occlusion), a glow around bright things only (screens, lamps), film
            tone mapping for rich colour, and a soft dark edge. */}
        <AmbientClock />
        <EffectComposer multisampling={0}>
          <N8AO
            halfRes
            aoRadius={post.aoRadius}
            intensity={post.aoIntensity}
            distanceFalloff={0.35}
            quality="high"
          />
          <Bloom
            ref={bloom}
            mipmapBlur
            luminanceThreshold={post.bloomThreshold}
            luminanceSmoothing={0.1}
            intensity={post.bloomStrength}
            radius={VOXEL_BLOOM_RADIUS}
          />
          <ToneMapping
            mode={
              post.look === 'clean'
                ? ToneMappingMode.NEUTRAL
                : post.look === 'photo'
                  ? ToneMappingMode.AGX
                  : ToneMappingMode.ACES_FILMIC
            }
          />
          <BrightnessContrast ref={grade} brightness={post.brightness} contrast={post.contrast} />
          {/* Round 9: one signature effect per style, so the four look nothing alike. */}
          {post.look === 'miniature' ? (
            <TiltShift2 blur={VOXEL_TILT_BLUR} taper={0.9} start={[0.5, 0]} end={[0.5, 1]} />
          ) : (
            <></>
          )}
          {post.look === 'pixel' ? <Pixelation granularity={VOXEL_PIXEL_SIZE} /> : <></>}
          {post.look === 'photo' ? <Noise premultiply opacity={VOXEL_GRAIN_OPACITY} /> : <></>}
          <Vignette ref={vignette} offset={0.3} darkness={post.vignette} />
        </EffectComposer>
      </Canvas>
      {tileEditorOpen && (
        <div className="world-edit-controls">
          <strong>World editor</strong>
          <div role="group" aria-label="Edit layer">
            {(['furniture', 'tile', 'office'] as const).map((layer) => (
              <button
                key={layer}
                aria-pressed={worldLayer === layer}
                onClick={() => {
                  setWorldLayer(layer);
                  setSelection(undefined);
                  dragRef.current = null;
                  setDragTarget(null);
                  setWorldNotice(
                    layer === 'furniture'
                      ? 'Grab and drag a piece of furniture in the office.'
                      : 'Grab and drag an office square.',
                  );
                }}
              >
                {layer === 'furniture'
                  ? 'Furniture & items'
                  : layer === 'tile'
                    ? 'Office tiles'
                    : 'Whole office'}
              </button>
            ))}
          </div>
          <p aria-live="polite">{worldNotice}</p>
        </div>
      )}
      {/* Left: below the sidebar toggle and zoom buttons, above the toolbar. The
          room list scrolls when the window is too short for both panels. */}
      {/* Tara HQ: one slim toolbar. Rooms and Agents first (what you use most),
          then View (camera and style) and Edit (furniture and rooms) as menus.
          The clock sits on its own on the right; zoom is a small stack in the
          bottom-right corner. */}
      <div className="office-toolbar" data-testid="office-toolbar">
        <div className="office-toolbar-group">
          <button
            className="office-tool"
            aria-expanded={roomsOpen}
            onClick={() => setRoomsOpen(!roomsOpen)}
          >
            Rooms
          </button>
          <button
            className="office-tool"
            data-testid="office-agents-button"
            onClick={() => window.dispatchEvent(new Event(SHOW_AGENTS_EVENT))}
          >
            Agents
            {needYou > 0 && (
              <span className="office-tool-badge" title={`${needYou} need you`}>
                {needYou}
              </span>
            )}
          </button>
          <div className="relative" ref={viewMenu}>
            <button
              className="office-tool"
              data-testid="office-style-toggle"
              title="Camera and look of the office. Your layout and colours stay the same."
              aria-expanded={styleOpen}
              onClick={() => setStyleOpen(!styleOpen)}
            >
              View ▾
            </button>
            {styleOpen && (
              <OfficeStyleMenu
                onClose={() => setStyleOpen(false)}
                header={
                  <div className="office-view-camera" role="radiogroup" aria-label="Camera">
                    {(['dollhouse', 'side'] as const).map((option) => (
                      <button
                        key={option}
                        role="radio"
                        aria-checked={mode === option}
                        data-testid={option === 'side' ? 'voxel-camera-toggle' : undefined}
                        className={mode === option ? 'is-on' : ''}
                        onClick={() => setVoxelCameraMode(option)}
                      >
                        {option === 'side' ? 'Side view' : 'Top view'}
                      </button>
                    ))}
                  </div>
                }
              />
            )}
          </div>
          {onLayoutEdit && onToggleEditMode && tileEditorOpen ? (
            <button
              className="office-tool is-on"
              aria-pressed
              onClick={() => {
                dragRef.current = null;
                setDragTarget(null);
                setSelection(undefined);
                onToggleEditMode();
              }}
            >
              Done editing
            </button>
          ) : (
            onLayoutEdit && (
              <div className="relative" ref={editMenu}>
                <button
                  className={studioOpen || editFurniture ? 'office-tool is-on' : 'office-tool'}
                  aria-expanded={editMenuOpen}
                  onClick={() => setEditMenuOpen(!editMenuOpen)}
                >
                  Edit ▾
                </button>
                {editMenuOpen && (
                  <div className="office-edit-menu" role="menu">
                    {onToggleEditMode && (
                      <button
                        role="menuitem"
                        onClick={() => {
                          setEditMenuOpen(false);
                          dragRef.current = null;
                          setDragTarget(null);
                          setSelection(undefined);
                          setEditFurniture(false);
                          setStudioOpen(false);
                          setWorldNotice('Grab and drag a piece of furniture in the office.');
                          onToggleEditMode();
                        }}
                      >
                        <strong>Move things</strong>
                        <small>Drag furniture and floor in the office</small>
                      </button>
                    )}
                    <button
                      role="menuitem"
                      onClick={() => {
                        setEditMenuOpen(false);
                        setStudioOpen(false);
                        setEditFurniture(true);
                      }}
                    >
                      <strong>Furniture</strong>
                      <small>Pick pieces, colours and items</small>
                    </button>
                    <button
                      role="menuitem"
                      onClick={() => {
                        setEditMenuOpen(false);
                        setEditFurniture(false);
                        setStudioOpen(true);
                      }}
                    >
                      <strong>Rooms</strong>
                      <small>Add, rename and resize rooms</small>
                    </button>
                  </div>
                )}
              </div>
            )
          )}
          {(studioOpen || editFurniture) && (
            <button
              className="office-tool"
              onClick={() => {
                setStudioOpen(false);
                setEditFurniture(false);
              }}
            >
              Close
            </button>
          )}
        </div>
        <div className="office-toolbar-group office-toolbar-clock">
          <TimePanel />
        </div>
      </div>
      <EdgeArrows
        onShow={(id) => {
          setRoomsOpen(false);
          setFollowId(id);
          setPickedId(id);
        }}
      />
      <NeedsYouTray
        agents={needYouAgents}
        crew={crew}
        onShow={(id) => {
          setRoomsOpen(false);
          setFollowId(id);
          setPickedId(id);
        }}
      />
      {pickedId !== null && (
        <AgentWorkCard
          agentId={pickedId}
          officeState={officeState}
          agentTools={agentTools}
          onClose={() => {
            setPickedId(null);
            setFollowId(null);
          }}
        />
      )}
      {onZoomChange && (
        <div className="office-zoom-stack" role="group" aria-label={`Zoom ${zoom}x`}>
          <button
            aria-label="Zoom in"
            title="Zoom in (Ctrl+Scroll)"
            disabled={zoom >= ZOOM_MAX}
            onClick={() => onZoomChange(zoom + 1)}
          >
            +
          </button>
          <button
            aria-label="Zoom out"
            title="Zoom out (Ctrl+Scroll)"
            disabled={zoom <= ZOOM_MIN}
            onClick={() => onZoomChange(zoom - 1)}
          >
            −
          </button>
        </div>
      )}
      {spot && (
        <button className="office-spot-back" onClick={() => setSpot(null)}>
          ← Whole office
        </button>
      )}
      {demoShowing && !welcomed && (
        <section className="office-welcome" role="dialog" aria-label="Welcome to Tara HQ">
          <strong>Welcome to Tara HQ</strong>
          <p>
            Your AI agents work in this office. Start one and it takes a desk. When it needs you, it
            shows up under Needs you.
          </p>
          <div>
            <button className="is-primary" onClick={() => finishWelcome(true)}>
              Start an agent
            </button>
            <button onClick={() => finishWelcome(false)}>Look around first</button>
          </div>
        </section>
      )}
      {demoShowing && welcomed && (
        <div className="office-demo-note" role="status">
          <span className="office-demo-tag">Demo</span>
          <span>These are demo workers. Your agents will appear here.</span>
          <button onClick={() => window.dispatchEvent(new Event(NEW_AGENT_EVENT))}>
            Start your first agent
          </button>
        </div>
      )}
      <div
        className={`hq-voxel-left ${roomsOpen ? 'hq-rooms-open' : ''} absolute left-8 top-[152px] bottom-[84px] w-[168px] flex flex-col justify-between gap-8 pointer-events-none`}
      >
        <RoomList rooms={rooms} current={followId === null ? focusLabel : ''} onPick={pickRoom} />
        <TeamPanel officeState={officeState} followId={followId} onFollow={setFollowId} />
      </div>
      {studioOpen && onLayoutEdit && (
        <div className="hq-studio-panel">
          <header>
            <strong>Room studio</strong>
            <button aria-label="Close room studio" onClick={() => setStudioOpen(false)}>
              ×
            </button>
          </header>
          <RoomStudio layout={layout} onEdit={onLayoutEdit} onPickRoom={pickRoom} />
        </div>
      )}
      {editFurniture && onLayoutEdit && (
        <div
          style={{ '--voxel-office-right': `${TERMINAL_SIDEBAR_WIDTH_PX + 8}px` } as CSSProperties}
          className={`hq-furniture-panel absolute right-8 top-[150px] z-20 ${dockLeft ? 'md:left-8 md:right-auto' : 'md:right-[var(--voxel-office-right)]'} max-h-[62dvh] w-[300px] max-w-[calc(100vw-16px)] overflow-auto overscroll-contain border-2 border-border bg-bg-dark p-8 text-sm text-text-solid shadow-pixel`}
        >
          {!editMode && onToggleEditMode && (
            <button
              className="world-move-entry"
              onClick={() => {
                setEditFurniture(false);
                setWorldLayer('furniture');
                onToggleEditMode();
              }}
            >
              Move furniture in the office
            </button>
          )}
          <FurnitureInspector
            layout={layout}
            selected={selection?.uid ?? ''}
            partIndex={selection?.part ?? 0}
            onSelect={(uid) => setSelection({ uid })}
            onSelectPart={(part) => setSelection((current) => current && { ...current, part })}
            onEdit={onLayoutEdit}
          />
        </div>
      )}
    </div>
  );
}
