import { useMemo, useState } from 'react';

import { VOXEL_FURNITURE_SWATCHES } from '../../constants.js';
import { moveFurniture, rotateFurniture } from '../../office/editor/editorActions.js';
import { getCatalogEntry, getRotatedType } from '../../office/layout/furnitureCatalog.js';
import type { FurnitureAppearance, OfficeLayout, PlacedFurniture } from '../../office/types.js';
import { buildFurnitureScene } from './furniturePlacement.js';

const field = 'w-full min-w-0 bg-btn-bg border border-border px-5 py-4 text-text-solid';
const button =
  'bg-btn-bg border border-border px-6 py-4 text-text-solid hover:bg-accent focus-visible:outline focus-visible:outline-accent-bright';

interface Props {
  layout: OfficeLayout;
  selected: string;
  partIndex: number;
  onSelectPart: (part: number) => void;
  onSelect: (uid: string) => void;
  onEdit: (layout: OfficeLayout) => void;
}

export function FurnitureInspector({
  layout,
  selected,
  partIndex,
  onSelectPart,
  onSelect,
  onEdit,
}: Props) {
  const item = layout.furniture.find((piece) => piece.uid === selected);
  const scene = useMemo(() => buildFurnitureScene(layout), [layout]);

  function setAppearance(piece: PlacedFurniture, appearance?: FurnitureAppearance) {
    onEdit({
      ...layout,
      furniture: layout.furniture.map((current) =>
        current.uid === piece.uid ? { ...current, appearance } : current,
      ),
    });
  }

  function rotate(piece: PlacedFurniture, direction: 'cw' | 'ccw'): boolean {
    if (getRotatedType(piece.type, direction)) {
      const next = rotateFurniture(layout, piece.uid, direction);
      if (next === layout) return false;
      onEdit(next);
      return true;
    }

    const entry = getCatalogEntry(piece.type);
    // Keep rectangular models in their existing tile footprint. Wall art can
    // turn in its own plane, while square floor pieces can take a quarter turn.
    const increment = entry?.canPlaceOnWalls || entry?.footprintW === entry?.footprintH ? 1 : 2;
    const step = direction === 'cw' ? increment : -increment;
    setAppearance(piece, {
      ...piece.appearance,
      turns: ((piece.appearance?.turns ?? 0) + step + 4) % 4,
    });
    return true;
  }

  return (
    <section aria-label="Furniture editor" className="grid gap-8">
      <label className="grid gap-4">
        Select furniture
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
          partIndex={partIndex}
          onSelectPart={onSelectPart}
          colors={scene.parts.get(item.uid) ?? []}
          flat={scene.pictures.some((picture) => picture.key === item.uid)}
          onRotate={(direction) => rotate(item, direction)}
          onMove={(x, z) => {
            const next = moveFurniture(layout, item.uid, item.col + x, item.row + z);
            if (next === layout) return false;
            onEdit(next);
            return true;
          }}
          onSave={(appearance) => setAppearance(item, appearance)}
        />
      ) : (
        <p className="text-text-muted">Pick an item in the list or click one in the office.</p>
      )}
    </section>
  );
}

function PieceEditor({
  item,
  partIndex,
  onSelectPart,
  colors,
  flat,
  onRotate,
  onMove,
  onSave,
}: {
  item: PlacedFurniture;
  partIndex: number;
  onSelectPart: (part: number) => void;
  colors: string[];
  flat: boolean;
  onRotate: (direction: 'cw' | 'ccw') => boolean;
  onMove: (x: number, z: number) => boolean;
  onSave: (appearance?: FurnitureAppearance) => void;
}) {
  const [status, setStatus] = useState('');
  const appearance = item.appearance ?? {};
  const part = String(Math.min(partIndex, Math.max(0, colors.length - 1)));
  const partValue = appearance.parts?.[part];

  function setPart(patch: NonNullable<FurnitureAppearance['parts']>[string]) {
    onSave({
      ...appearance,
      parts: { ...appearance.parts, [part]: { ...partValue, ...patch } },
    });
    setStatus('Part updated');
  }

  return (
    <>
      <fieldset className="grid grid-cols-2 gap-4">
        <legend className="mb-4 font-semibold">Position and rotation</legend>
        <button
          className={button}
          onClick={() =>
            setStatus(
              onRotate('ccw') ? 'Rotated left' : 'Rotation blocked by nearby furniture or walls',
            )
          }
        >
          Rotate left
        </button>
        <button
          className={button}
          onClick={() =>
            setStatus(
              onRotate('cw') ? 'Rotated right' : 'Rotation blocked by nearby furniture or walls',
            )
          }
        >
          Rotate right
        </button>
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
            onClick={() => setStatus(onMove(x, z) ? 'Position updated' : 'That space is blocked')}
          >
            Move {label.toLowerCase()}
          </button>
        ))}
      </fieldset>
      <fieldset className="grid gap-6 border-t border-border pt-6">
        <legend className="pr-5 font-semibold">Whole piece</legend>
        <Swatches
          label="Whole piece color"
          value={appearance.color}
          onChange={(color) => {
            onSave({ ...appearance, color });
            setStatus('Color updated');
          }}
        />
        {(['width', 'height', 'depth'] as const)
          .filter((axis) => !flat || axis !== 'depth')
          .map((axis) => (
            <SizeControl
              key={axis}
              label={axis[0].toUpperCase() + axis.slice(1)}
              value={appearance[axis]}
              onChange={(value) => {
                onSave({ ...appearance, [axis]: value });
                setStatus('Size updated');
              }}
            />
          ))}
      </fieldset>
      {colors.length > 0 && (
        <fieldset className="grid gap-6 border-t border-border pt-6">
          <legend className="pr-5 font-semibold">
            {flat ? 'Artwork colors' : 'Individual parts'}
          </legend>
          <select
            aria-label={flat ? 'Palette shade' : 'Furniture part'}
            className={field}
            value={part}
            onChange={(event) => onSelectPart(Number(event.target.value))}
          >
            {colors.map((color, index) => (
              <option key={index} value={index}>
                {flat ? 'Shade' : 'Part'} {index + 1} ({color})
              </option>
            ))}
          </select>
          <Swatches
            label={flat ? 'Shade color' : 'Part color'}
            value={partValue?.color}
            original={colors[Number(part)]}
            onChange={(color) => setPart({ color })}
          />
          {!flat &&
            (['width', 'height', 'depth'] as const).map((axis) => (
              <SizeControl
                key={axis}
                label={'Part ' + axis}
                value={partValue?.[axis] ?? partValue?.size}
                onChange={(value) => setPart({ [axis]: value })}
              />
            ))}
        </fieldset>
      )}
      <div className="flex items-center justify-between gap-5">
        <button
          className={button}
          onClick={() => {
            onSave(appearance.turns ? { turns: appearance.turns } : undefined);
            setStatus('Appearance reset');
          }}
        >
          Reset appearance
        </button>
        <p role="status" className="min-w-0 text-text-muted">
          {status}
        </p>
      </div>
    </>
  );
}

function Swatches({
  label,
  value,
  original,
  onChange,
}: {
  label: string;
  value?: string;
  original?: string;
  onChange: (color?: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="grid gap-4">
      <span>{label}</span>
      <div className="flex flex-wrap items-center gap-4">
        <button className={button} aria-pressed={!value} onClick={() => onChange()}>
          Original
        </button>
        {Object.entries(VOXEL_FURNITURE_SWATCHES).map(([name, color]) => (
          <button
            key={name}
            type="button"
            className="h-20 w-20 border-2 border-border aria-pressed:border-text-solid focus-visible:outline focus-visible:outline-accent-bright"
            title={name}
            aria-label={name}
            aria-pressed={value === color}
            style={{ backgroundColor: color }}
            onClick={() => onChange(color)}
          />
        ))}
        <input
          type="color"
          className="h-20 w-24 cursor-pointer border border-border"
          aria-label={`Custom ${label.toLowerCase()}`}
          value={
            value ??
            (original && /^#[0-9a-f]{6}$/i.test(original)
              ? original
              : VOXEL_FURNITURE_SWATCHES.Walnut)
          }
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    </div>
  );
}

function SizeControl({
  label,
  value = 1,
  onChange,
}: {
  label: string;
  value?: number;
  onChange: (value: number) => void;
}) {
  const percent = Math.round(value * 100);
  return (
    <div className="flex items-center justify-between gap-4">
      <span>{label}</span>
      <div className="flex items-center gap-4">
        <button
          className={button}
          aria-label={`Decrease ${label.toLowerCase()}`}
          disabled={percent <= 65}
          onClick={() => onChange(Math.max(65, percent - 5) / 100)}
        >
          −
        </button>
        <output aria-label={label} className="w-28 text-center">
          {percent}%
        </output>
        <button
          className={button}
          aria-label={`Increase ${label.toLowerCase()}`}
          disabled={percent >= 125}
          onClick={() => onChange(Math.min(125, percent + 5) / 100)}
        >
          +
        </button>
      </div>
    </div>
  );
}
