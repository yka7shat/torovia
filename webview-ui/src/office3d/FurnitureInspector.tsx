import { useMemo, useState } from 'react';

import { VOXEL_WOOD_COLOR } from '../constants.js';
import { moveFurniture } from '../office/editor/editorActions.js';
import { getCatalogEntry } from '../office/layout/furnitureCatalog.js';
import type { FurnitureAppearance, OfficeLayout, PlacedFurniture } from '../office/types.js';
import { buildFurnitureScene } from './furniturePlacement.js';

const field = 'min-w-0 bg-btn-bg border border-border px-4 py-3 text-text-solid';
const button = 'bg-btn-bg border border-border px-6 py-3 text-text-solid hover:bg-accent';

interface Props {
  layout: OfficeLayout;
  selected: string;
  onSelect: (uid: string) => void;
  onEdit: (layout: OfficeLayout) => void;
}

export function FurnitureInspector({ layout, selected, onSelect, onEdit }: Props) {
  const item = layout.furniture.find((piece) => piece.uid === selected);
  const scene = useMemo(() => buildFurnitureScene(layout), [layout]);

  return (
    <section aria-label="Furniture editor" className="grid gap-6">
      <label className="grid gap-3">
        Piece
        <select
          className={field}
          value={item?.uid ?? ''}
          onChange={(event) => onSelect(event.target.value)}
        >
          <option value="">Choose a piece</option>
          {layout.furniture.map((piece) => (
            <option key={piece.uid} value={piece.uid}>
              {getCatalogEntry(piece.type)?.label ?? piece.type} ({piece.col + 1}, {piece.row + 1})
            </option>
          ))}
        </select>
      </label>
      {item ? (
        <PieceEditor
          key={item.uid}
          item={item}
          colors={scene.parts.get(item.uid) ?? []}
          flat={scene.pictures.some((picture) => picture.key === item.uid)}
          onMove={(x, z) => {
            const next = moveFurniture(layout, item.uid, item.col + x, item.row + z);
            if (next === layout) return false;
            onEdit(next);
            return true;
          }}
          onSave={(appearance) =>
            onEdit({
              ...layout,
              furniture: layout.furniture.map((piece) =>
                piece.uid === item.uid ? { ...piece, appearance } : piece,
              ),
            })
          }
        />
      ) : (
        <p className="text-text-muted">Click a piece in the office or choose one above.</p>
      )}
    </section>
  );
}

function PieceEditor({
  item,
  colors,
  flat,
  onMove,
  onSave,
}: {
  item: PlacedFurniture;
  colors: string[];
  flat: boolean;
  onMove: (x: number, z: number) => boolean;
  onSave: (appearance?: FurnitureAppearance) => void;
}) {
  const [draft, setDraft] = useState<FurnitureAppearance>(() => item.appearance ?? {});
  const [partIndex, setPartIndex] = useState(0);
  const [message, setMessage] = useState('');
  const part = String(partIndex);
  const partValue = draft.parts?.[part];
  const setPart = (patch: NonNullable<FurnitureAppearance['parts']>[string]) =>
    setDraft((previous) => ({
      ...previous,
      parts: { ...previous.parts, [part]: { ...previous.parts?.[part], ...patch } },
    }));

  return (
    <>
      <fieldset className="grid grid-cols-2 gap-4">
        <legend className="mb-4">Move one tile</legend>
        {(
          [
            ['Up', 0, -1],
            ['Down', 0, 1],
            ['Left', -1, 0],
            ['Right', 1, 0],
          ] as const
        ).map(([label, x, z]) => (
          <button
            className={button}
            key={label}
            onClick={() => setMessage(onMove(x, z) ? 'Position saved.' : 'That space is blocked.')}
          >
            {label}
          </button>
        ))}
      </fieldset>
      <fieldset className="grid gap-4">
        <legend className="mb-4">Whole piece</legend>
        <label className="flex items-center justify-between gap-4">
          Color
          <input
            type="color"
            value={draft.color ?? VOXEL_WOOD_COLOR}
            onChange={(event) => setDraft({ ...draft, color: event.target.value })}
          />
        </label>
        {(['width', 'height', 'depth'] as const)
          .filter((axis) => !flat || axis !== 'depth')
          .map((axis) => (
            <label key={axis} className="flex items-center justify-between gap-4">
              <span className="capitalize">{axis}</span>
              <input
                type="range"
                min="0.65"
                max="1.25"
                step="0.05"
                value={draft[axis] ?? 1}
                onChange={(event) => setDraft({ ...draft, [axis]: event.target.valueAsNumber })}
              />
              <output>{Math.round((draft[axis] ?? 1) * 100)}%</output>
            </label>
          ))}
      </fieldset>
      {colors.length > 0 && (
        <fieldset className="grid gap-4">
          <legend className="mb-4">{flat ? 'Artwork palette' : 'Individual parts'}</legend>
          <select
            aria-label={flat ? 'Palette shade' : 'Furniture part'}
            className={field}
            value={partIndex}
            onChange={(event) => setPartIndex(Number(event.target.value))}
          >
            {colors.map((color, index) => (
              <option key={index} value={index}>
                {flat ? 'Shade' : 'Part'} {index + 1} ({color})
              </option>
            ))}
          </select>
          <label className="flex items-center justify-between gap-4">
            {flat ? 'Shade color' : 'Part color'}
            <input
              type="color"
              value={partValue?.color ?? colors[partIndex]}
              onChange={(event) => setPart({ color: event.target.value })}
            />
          </label>
          {!flat && (
            <label className="flex items-center justify-between gap-4">
              Part size
              <input
                type="range"
                min="0.65"
                max="1.25"
                step="0.05"
                value={partValue?.size ?? 1}
                onChange={(event) => setPart({ size: event.target.valueAsNumber })}
              />
              <output>{Math.round((partValue?.size ?? 1) * 100)}%</output>
            </label>
          )}
        </fieldset>
      )}
      <div className="flex gap-4">
        <button
          className={button}
          onClick={() => {
            onSave(draft);
            setMessage('Appearance saved.');
          }}
        >
          Apply appearance
        </button>
        <button
          className={button}
          onClick={() => {
            setDraft({});
            onSave();
            setMessage('Appearance reset.');
          }}
        >
          Reset
        </button>
      </div>
      <p role="status" className="text-text-muted">
        {message}
      </p>
    </>
  );
}
