import { useState } from 'react';

import { VOXEL_FLOOR_PRESETS, VOXEL_TERRAIN_COLORS, VOXEL_WALL_SWATCHES } from '../../constants.js';
import { duplicateFurniture, removeFurniture } from '../../office/editor/editorActions.js';
import { getCatalogEntry } from '../../office/layout/furnitureCatalog.js';
import type { ColorValue, OfficeLayout } from '../../office/types.js';
import { TileType } from '../../office/types.js';
import { FurnitureInspector } from '../furniture/FurnitureInspector.js';
import { officeRooms } from '../world/rooms.js';
import { RoomStudio } from './RoomStudio.js';
import {
  setWorldSettings,
  type Terrain,
  useWorldSettings,
  type WallFinish,
} from './worldSettings.js';

export type EditorTab = 'item' | 'office' | 'rooms';

/**
 * Tara HQ round 11: the office editor. Opens when you click a piece of
 * furniture (or Edit), fills the window, and keeps everything in one panel:
 * - Item: the selected piece: turn, duplicate, delete, colours, size, parts;
 * - Office: the ground around the building, the walls, each room's floor;
 * - Rooms: add, rename and resize rooms.
 * Drag pieces in the office to move them while the editor is open.
 */
export function EditorPanel({
  layout,
  tab,
  onTab,
  selected,
  partIndex,
  onSelect,
  onSelectPart,
  onEdit,
  onPickRoom,
  notice,
  onDone,
}: {
  layout: OfficeLayout;
  tab: EditorTab;
  onTab: (tab: EditorTab) => void;
  selected: string;
  partIndex: number;
  onSelect: (uid: string | null) => void;
  onSelectPart: (part: number) => void;
  onEdit: (layout: OfficeLayout) => void;
  onPickRoom: (label: string | null) => void;
  /** What dragging in the office just did (moved, blocked...). */
  notice?: string;
  onDone: () => void;
}) {
  const tabs: Array<[EditorTab, string]> = [
    ['item', 'Item'],
    ['office', 'Office'],
    ['rooms', 'Rooms'],
  ];
  return (
    <aside className="editor-panel" aria-label="Office editor">
      <header className="editor-head">
        <strong>Editor</strong>
        <button className="editor-done" onClick={onDone}>
          Done
        </button>
      </header>
      <div className="editor-tabs" role="tablist">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'is-on' : ''}
            onClick={() => onTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="editor-body">
        {tab === 'item' && (
          <ItemTab
            layout={layout}
            selected={selected}
            partIndex={partIndex}
            onSelect={onSelect}
            onSelectPart={onSelectPart}
            onEdit={onEdit}
          />
        )}
        {tab === 'office' && <OfficeTab layout={layout} onEdit={onEdit} />}
        {tab === 'rooms' && <RoomStudio layout={layout} onEdit={onEdit} onPickRoom={onPickRoom} />}
      </div>
      {notice && (
        <footer className="editor-foot" aria-live="polite">
          {notice}
        </footer>
      )}
    </aside>
  );
}

function ItemTab({
  layout,
  selected,
  partIndex,
  onSelect,
  onSelectPart,
  onEdit,
}: {
  layout: OfficeLayout;
  selected: string;
  partIndex: number;
  onSelect: (uid: string | null) => void;
  onSelectPart: (part: number) => void;
  onEdit: (layout: OfficeLayout) => void;
}) {
  const [note, setNote] = useState('');
  const item = layout.furniture.find((piece) => piece.uid === selected);
  if (!item) {
    return (
      <p className="editor-hint">
        Click any piece of furniture in the office to change its colour, size and details. Drag it
        to move it.
      </p>
    );
  }
  const label = getCatalogEntry(item.type)?.label ?? item.type;
  const duplicate = () => {
    for (const [dc, dr] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
      [2, 0],
      [0, 2],
    ]) {
      const copy = duplicateFurniture(layout, item.uid, item.col + dc, item.row + dr);
      if (copy) {
        onEdit(copy.layout);
        onSelect(copy.uid);
        setNote('Copied next to it.');
        return;
      }
    }
    setNote('No free space next to it for a copy.');
  };
  return (
    <div className="editor-item">
      <div className="editor-item-title">
        <strong>{label}</strong>
        <button aria-label="Deselect" onClick={() => onSelect(null)}>
          ×
        </button>
      </div>
      <div className="editor-actions">
        <button onClick={duplicate}>Duplicate</button>
        <button
          className="is-danger"
          onClick={() => {
            onEdit(removeFurniture(layout, item.uid));
            onSelect(null);
          }}
        >
          Delete
        </button>
      </div>
      {note && <p className="editor-note">{note}</p>}
      <div className="editor-inspector">
        <FurnitureInspector
          layout={layout}
          selected={item.uid}
          partIndex={partIndex}
          onSelect={(uid) => onSelect(uid || null)}
          onSelectPart={onSelectPart}
          onEdit={onEdit}
        />
      </div>
    </div>
  );
}

const TERRAINS: Array<[Terrain, string]> = [
  ['grass', 'Grass'],
  ['meadow', 'Meadow'],
  ['sand', 'Sand'],
  ['snow', 'Snow'],
  ['stone', 'Stone'],
];
const FINISHES: Array<[WallFinish, string]> = [
  ['wood', 'Wood'],
  ['paint', 'Paint'],
  ['concrete', 'Concrete'],
];
/** Floor patterns (tile values) offered in the editor. */
const FLOORS: Array<[number, string]> = [
  [TileType.FLOOR_7, 'Wood'],
  [TileType.FLOOR_1, 'Carpet'],
  [TileType.FLOOR_9, 'Tiles'],
  [TileType.FLOOR_2, 'Concrete'],
];

function OfficeTab({
  layout,
  onEdit,
}: {
  layout: OfficeLayout;
  onEdit: (layout: OfficeLayout) => void;
}) {
  const world = useWorldSettings();
  const rooms = officeRooms(layout);
  const setFloor = (label: string, change: { pattern?: number; color?: ColorValue | null }) => {
    const tiles = [...layout.tiles];
    const colors = [...(layout.tileColors ?? layout.tiles.map(() => null))];
    layout.areaTiles?.forEach((area, i) => {
      if (area !== label || tiles[i] === TileType.WALL || tiles[i] === TileType.VOID) return;
      if (change.pattern !== undefined) tiles[i] = change.pattern as (typeof tiles)[number];
      if (change.color !== undefined) colors[i] = change.color;
    });
    onEdit({ ...layout, tiles, tileColors: colors });
  };
  const floorOf = (label: string): number | undefined => {
    const i = layout.areaTiles?.findIndex(
      (area, index) => area === label && layout.tiles[index] !== TileType.WALL,
    );
    return i === undefined || i < 0 ? undefined : layout.tiles[i];
  };
  return (
    <div className="editor-office">
      <section>
        <h3>Ground</h3>
        <div className="editor-swatches is-big">
          {TERRAINS.map(([id, name]) => (
            <button
              key={id}
              aria-pressed={world.terrain === id}
              onClick={() => setWorldSettings({ terrain: id })}
            >
              <span style={{ background: VOXEL_TERRAIN_COLORS[id] }} className={`is-${id}`} />
              {name}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3>Walls</h3>
        <div className="editor-segment">
          {FINISHES.map(([id, name]) => (
            <button
              key={id}
              aria-pressed={world.wallFinish === id}
              onClick={() => setWorldSettings({ wallFinish: id })}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="editor-swatches">
          <button
            aria-pressed={world.wallColor === null}
            className="is-original"
            onClick={() => setWorldSettings({ wallColor: null })}
          >
            Original
          </button>
          {VOXEL_WALL_SWATCHES.map((color) => (
            <button
              key={color}
              aria-label={color}
              aria-pressed={world.wallColor === color}
              className="is-dot"
              style={{ background: color }}
              onClick={() => setWorldSettings({ wallColor: color })}
            />
          ))}
        </div>
      </section>
      <section>
        <h3>Floors</h3>
        {rooms.length === 0 && (
          <p className="editor-hint">Name a room in Rooms to set its floor.</p>
        )}
        {rooms.map((room) => (
          <div key={room.label} className="editor-floor">
            <div className="editor-floor-head">
              <span className="editor-room-dot" style={{ background: room.color }} />
              <strong>{room.label}</strong>
              <select
                aria-label={`${room.label} floor`}
                value={floorOf(room.label) ?? ''}
                onChange={(event) => setFloor(room.label, { pattern: Number(event.target.value) })}
              >
                {FLOORS.map(([pattern, name]) => (
                  <option key={pattern} value={pattern}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div className="editor-swatches">
              <button className="is-original" onClick={() => setFloor(room.label, { color: null })}>
                Original
              </button>
              {VOXEL_FLOOR_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  title={preset.name}
                  aria-label={`${room.label}: ${preset.name}`}
                  className="is-dot"
                  style={{ background: preset.swatch }}
                  onClick={() => setFloor(room.label, { color: { ...preset.value } })}
                />
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
