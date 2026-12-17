import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing';
import { type BloomEffect, ToneMappingMode, type VignetteEffect } from 'postprocessing';
import type { CSSProperties } from 'react';
import { useCallback, useMemo, useRef, useState } from 'react';

import { Button } from '../components/ui/Button.js';
import {
  TERMINAL_SIDEBAR_WIDTH_PX,
  TILE_SIZE,
  VOXEL_BG_COLOR,
  VOXEL_BLOOM_RADIUS,
  VOXEL_BLOOM_STRENGTH,
  VOXEL_BLOOM_THRESHOLD,
  VOXEL_CAMERA_FOV,
  VOXEL_FOLLOW_FRAME,
  VOXEL_MAX_PIXEL_RATIO,
  VOXEL_SSAO_INTENSITY,
  VOXEL_SSAO_RADIUS,
  VOXEL_VIGNETTE_DARKNESS,
} from '../constants.js';
import type { OfficeState } from '../office/engine/officeState.js';
import type { OfficeLayout, ToolActivity } from '../office/types.js';
import { AgentCharacters } from './AgentCharacters.js';
import type { Vec3 } from './cameraFit.js';
import { CameraRig } from './CameraRig.js';
import { skyAt } from './dayNight.js';
import { FurnitureInspector } from './FurnitureInspector.js';
import type { FurnitureSelection } from './furniturePlacement.js';
import { Roof } from './Roof.js';
import { roomBounds } from './roomBlocks.js';
import { RoomLabels } from './RoomLabels.js';
import { RoomList } from './RoomList.js';
import { officeRooms } from './rooms.js';
import { RoomStudio } from './RoomStudio.js';
import { Sky } from './Sky.js';
import { TeamPanel } from './TeamPanel.js';
import { TimePanel } from './TimePanel.js';
import { currentHour } from './timeSetting.js';
import { VoxelRoom } from './VoxelRoom.js';
import { setVoxelCameraMode, useVoxelCameraMode } from './voxelViewSetting.js';

interface VoxelOfficeProps {
  layout: OfficeLayout;
  /** The office's zoom level (the + / − buttons), 1-10. */
  zoom: number;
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
export function VoxelOffice({
  layout,
  zoom,
  officeState,
  agentTools,
  onLayoutEdit,
}: VoxelOfficeProps) {
  const [editFurniture, setEditFurniture] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [roomsOpen, setRoomsOpen] = useState(false);
  const [selection, setSelection] = useState<FurnitureSelection>();
  const [dockLeft, setDockLeft] = useState(false);
  const pickFurniture = useCallback((item: FurnitureSelection, rightOfCenter: boolean) => {
    setSelection(item);
    setDockLeft(rightOfCenter);
    setStudioOpen(false);
    setEditFurniture(true);
  }, []);
  const mode = useVoxelCameraMode();
  // Zoom is relative to the level the office had when 3D opened.
  const baseZoom = useRef(zoom).current;

  // The room is moved so its middle sits at the centre of the 3D world;
  // the camera and sun are placed around that centre.
  const bounds = roomBounds(layout);
  const size = Math.max(bounds.width, bounds.depth, 1);
  const bloom = useRef<BloomEffect>(null);
  const vignette = useRef<VignetteEffect>(null);
  // Where the sunbeams through the windows point; the sky moves it now and then.
  const [beamSun, setBeamSun] = useState(() => skyAt(currentHour()).lightDirection);
  const onSunMoved = useCallback((direction: Vec3) => setBeamSun(direction), []);
  // The named rooms, and the one the camera is framing (null: the whole office).
  const rooms = useMemo(() => officeRooms(layout), [layout]);
  const [focusLabel, setFocusLabel] = useState<string | null>(null);
  // The agent the camera follows (null: no one). Picking a room stops following.
  const [followId, setFollowId] = useState<number | null>(null);
  const followFocus = useMemo(
    () => (followId === null ? null : { x: 0, z: 0, ...VOXEL_FOLLOW_FRAME }),
    [followId],
  );
  const focus = followFocus ?? rooms.find((room) => room.label === focusLabel) ?? null;
  const follow = useCallback(() => {
    if (followId === null) return null;
    const ch = officeState.characters.get(followId);
    if (!ch) return null;
    return {
      x: ch.x / TILE_SIZE - layout.cols / 2 - bounds.centerX,
      z: ch.y / TILE_SIZE - layout.rows / 2 - bounds.centerZ,
    };
  }, [followId, officeState, layout.cols, layout.rows, bounds.centerX, bounds.centerZ]);
  const pickRoom = useCallback((label: string | null) => {
    setFollowId(null);
    setFocusLabel(label);
    setRoomsOpen(false);
  }, []);

  return (
    <div className="absolute inset-0" data-testid="voxel-office">
      <Canvas shadows="soft" dpr={[1, VOXEL_MAX_PIXEL_RATIO]} camera={{ fov: VOXEL_CAMERA_FOV }}>
        <color attach="background" args={[VOXEL_BG_COLOR]} />
        <CameraRig
          mode={mode}
          width={bounds.width}
          depth={bounds.depth}
          zoom={zoom}
          baseZoom={baseZoom}
          focus={focus}
          focusKey={followId === null ? focusLabel : followId}
          follow={follow}
        />
        <Sky size={size} onSunMoved={onSunMoved} bloom={bloom} vignette={vignette} />
        {!focus && <RoomLabels rooms={rooms} onPick={(room) => pickRoom(room.label)} />}
        <group position={[-bounds.centerX, 0, -bounds.centerZ]}>
          <Roof layout={layout} />
          <VoxelRoom
            layout={layout}
            sunDirection={beamSun}
            officeState={officeState}
            onPickFurniture={onLayoutEdit ? pickFurniture : undefined}
            selection={editFurniture ? selection : undefined}
          />
          <AgentCharacters officeState={officeState} agentTools={agentTools} />
        </group>
        {/* The "shaders": soft contact shadows in every corner (ambient
            occlusion), a glow around bright things only (screens, lamps), film
            tone mapping for rich colour, and a soft dark edge. */}
        <EffectComposer multisampling={0}>
          <N8AO
            halfRes
            aoRadius={VOXEL_SSAO_RADIUS}
            intensity={VOXEL_SSAO_INTENSITY}
            distanceFalloff={0.5}
          />
          <Bloom
            ref={bloom}
            mipmapBlur
            luminanceThreshold={VOXEL_BLOOM_THRESHOLD}
            luminanceSmoothing={0.1}
            intensity={VOXEL_BLOOM_STRENGTH}
            radius={VOXEL_BLOOM_RADIUS}
          />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <Vignette ref={vignette} offset={0.3} darkness={VOXEL_VIGNETTE_DARKNESS} />
        </EffectComposer>
      </Canvas>
      {/* Left: below the sidebar toggle and zoom buttons, above the toolbar. The
          room list scrolls when the window is too short for both panels. */}
      <button
        className="hq-map-toggle"
        aria-expanded={roomsOpen}
        onClick={() => setRoomsOpen(!roomsOpen)}
      >
        {roomsOpen ? 'Close rooms' : 'Rooms'}
      </button>
      <div
        className={`hq-voxel-left ${roomsOpen ? 'hq-rooms-open' : ''} absolute left-8 top-[152px] bottom-[84px] w-[168px] flex flex-col justify-between gap-8 pointer-events-none`}
      >
        <RoomList rooms={rooms} current={followId === null ? focusLabel : ''} onPick={pickRoom} />
        <TeamPanel officeState={officeState} followId={followId} onFollow={setFollowId} />
      </div>
      {/* Right: beside the column of agent cards, never under it. */}
      <div
        className="hq-voxel-controls pointer-events-none absolute right-8 top-8 z-10 flex flex-col items-end gap-8 md:right-[var(--voxel-office-right)]"
        style={{ '--voxel-office-right': `${TERMINAL_SIDEBAR_WIDTH_PX + 8}px` } as CSSProperties}
      >
        <div className="flex items-center gap-8 pointer-events-auto">
          <Button
            variant="accent"
            size="sm"
            data-testid="voxel-camera-toggle"
            title="Switch between the overhead dollhouse view and the side view"
            onClick={() => setVoxelCameraMode(mode === 'side' ? 'dollhouse' : 'side')}
          >
            {mode === 'side' ? 'Dollhouse view' : 'Side view'}
          </Button>
          <div className="bg-accent-bright text-white text-sm py-3 px-8 border-2 border-accent shadow-pixel pointer-events-none">
            Tara HQ
          </div>
        </div>
        <TimePanel />
        {onLayoutEdit && (
          <Button
            size="sm"
            className="pointer-events-auto"
            aria-expanded={editFurniture}
            onClick={() => {
              setStudioOpen(false);
              setEditFurniture(!editFurniture);
            }}
          >
            {editFurniture ? 'Close furniture editor' : 'Edit furniture'}
          </Button>
        )}
      </div>
      {onLayoutEdit && (
        <button
          className="hq-studio-toggle"
          aria-expanded={studioOpen}
          onClick={() => {
            setEditFurniture(false);
            setStudioOpen(!studioOpen);
          }}
        >
          {studioOpen ? 'Close room studio' : 'Rooms & style'}
        </button>
      )}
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
          className={`absolute right-8 top-[150px] z-20 ${dockLeft ? 'md:left-8 md:right-auto' : 'md:right-[var(--voxel-office-right)]'} max-h-[62dvh] w-[300px] max-w-[calc(100vw-16px)] overflow-auto overscroll-contain border-2 border-border bg-bg-dark p-8 text-sm text-text-solid shadow-pixel`}
        >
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
