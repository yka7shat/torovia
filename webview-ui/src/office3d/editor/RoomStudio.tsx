import { useState } from 'react';

import { HQ_ROOM_THEMES } from '../../constants.js';
import {
  placeNewFurniture,
  renameArea,
  updateAreaColor,
} from '../../office/editor/editorActions.js';
import { getCatalogByCategory, getCatalogEntry } from '../../office/layout/furnitureCatalog.js';
import type { OfficeLayout } from '../../office/types.js';

const categories = ['desks', 'chairs', 'storage', 'decor', 'electronics', 'wall', 'misc'] as const;

export function RoomStudio({
  layout,
  onEdit,
  onPickRoom,
}: {
  layout: OfficeLayout;
  onEdit: (layout: OfficeLayout) => void;
  onPickRoom: (label: string | null) => void;
}) {
  const [selected, setSelected] = useState(layout.areas?.[0]?.label ?? '');
  const [name, setName] = useState(selected);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const room = layout.areas?.find((area) => area.label === selected);
  const catalog = categories.flatMap((category) => getCatalogByCategory(category));
  const furniture = layout.furniture.filter(
    (piece) => layout.areaTiles?.[piece.row * layout.cols + piece.col] === selected,
  );

  function select(label: string) {
    setSelected(label);
    setName(label);
    setStatus('');
    onPickRoom(label);
  }

  function rename(nextName: string) {
    const next = renameArea(layout, selected, nextName);
    if (next === layout) {
      setStatus('Choose a unique, nonempty room name.');
      return;
    }
    onEdit(next);
    setSelected(nextName.trim());
    setName(nextName.trim());
    onPickRoom(nextName.trim());
    setStatus('Room updated');
  }

  function addFurniture(type: string, label: string) {
    for (let index = 0; index < layout.tiles.length; index++) {
      if (layout.areaTiles?.[index] !== selected) continue;
      const next = placeNewFurniture(
        layout,
        type,
        index % layout.cols,
        Math.floor(index / layout.cols),
        null,
      );
      if (next !== layout) {
        onEdit(next);
        setStatus(`${label} added. Click it in the office to edit.`);
        return;
      }
    }
    setStatus(`No free space for ${label} in this room. Move furniture or choose another room.`);
  }

  return (
    <section className="hq-room-studio" aria-label="Room studio">
      <h2>Make room for your work.</h2>
      <p>Personalize a room, then click any piece to adjust its details.</p>
      <label>
        Room
        <select value={room?.label ?? ''} onChange={(event) => select(event.target.value)}>
          <option value="" disabled>
            Choose a room
          </option>
          {layout.areas?.map((area) => (
            <option key={area.label}>{area.label}</option>
          ))}
        </select>
      </label>
      {room ? (
        <>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              rename(name);
            }}
          >
            <label>
              Room name
              <input
                value={name}
                maxLength={60}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <button type="submit">Rename room</button>
          </form>
          <label className="hq-room-color">
            Room marker color
            <input
              type="color"
              value={room.color}
              onChange={(event) => {
                onEdit(updateAreaColor(layout, selected, event.target.value));
                setStatus('Room color updated');
              }}
            />
          </label>
          <fieldset>
            <legend>Room purpose</legend>
            <div className="hq-room-presets">
              {['Focus room', 'Content studio', 'Podcast studio', 'Team room'].map((purpose) => (
                <button key={purpose} onClick={() => rename(purpose)}>
                  {purpose}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Furniture palette</legend>
            <div className="hq-room-palettes">
              {HQ_ROOM_THEMES.map((theme) => (
                <button
                  key={theme.name}
                  title={`Apply ${theme.name} to furniture in this room`}
                  onClick={() => {
                    if (!furniture.length) {
                      setStatus('Add furniture to this room first.');
                      return;
                    }
                    const ids = new Set(furniture.map((piece) => piece.uid));
                    onEdit({
                      ...layout,
                      furniture: layout.furniture.map((piece) =>
                        ids.has(piece.uid)
                          ? {
                              ...piece,
                              appearance: {
                                ...piece.appearance,
                                color: ['chairs', 'decor'].includes(
                                  getCatalogEntry(piece.type)?.category ?? '',
                                )
                                  ? theme.accent
                                  : theme.wood,
                              },
                            }
                          : piece,
                      ),
                    });
                    setStatus(`${theme.name} applied to ${furniture.length} pieces`);
                  }}
                >
                  <i style={{ background: theme.wood }} />
                  <i style={{ background: theme.accent }} />
                  <span>{theme.name}</span>
                </button>
              ))}
            </div>
            <p>Applies to furniture in this room. Individual pieces can be recolored separately.</p>
          </fieldset>
          <fieldset>
            <legend>Add furniture</legend>
            <input
              aria-label="Search furniture"
              placeholder="Search desks, plants, lights…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <div className="hq-room-catalog">
              {catalog
                .filter((item) => item.label.toLowerCase().includes(search.toLowerCase()))
                .map((item) => (
                  <button key={item.type} onClick={() => addFurniture(item.type, item.label)}>
                    <span>{item.label}</span>
                    <span>+</span>
                  </button>
                ))}
            </div>
          </fieldset>
        </>
      ) : (
        <p>Use the layout editor to create a named room before customizing it.</p>
      )}
      <p className="hq-room-status" role="status">
        {status || 'Changes save automatically to this office.'}
      </p>
    </section>
  );
}
