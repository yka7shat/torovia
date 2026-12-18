import type { ReactNode } from 'react';

import { Button } from '../../components/ui/Button.js';
import { plankTexture } from '../world/voxelTextures.js';
import {
  OFFICE_STYLES,
  type OfficeStyle,
  setOfficeStyle,
  snapshotKey,
  useOfficeStyle,
} from './officeStyleSetting.js';
import { stylePreview } from './styleTheme.js';

/**
 * Tara HQ2: choose how the 3D office looks: Minimal, Realistic, Clay or
 * Blocky. The same office every time; the layout and colours never change.
 */
export function OfficeStylePicker({
  className = '',
  onPick,
}: {
  className?: string;
  /** Called after a style is chosen (a dropdown closes itself). */
  onPick?: () => void;
}) {
  const style = useOfficeStyle();
  return (
    <div
      role="radiogroup"
      aria-label="Office style"
      data-testid="office-style-picker"
      className={`flex items-center gap-2 pointer-events-auto ${className}`}
    >
      {OFFICE_STYLES.map((option) => {
        const selected = option.id === style;
        return (
          <Button
            key={option.id}
            role="radio"
            aria-checked={selected}
            variant={selected ? 'active' : 'default'}
            size="sm"
            title={option.hint}
            data-testid={`office-style-${option.id}`}
            onClick={() => {
              setOfficeStyle(option.id);
              onPick?.();
            }}
          >
            {option.label}
          </Button>
        );
      })}
    </div>
  );
}

/**
 * Tara HQ: the toolbar's style menu. Each office style as a card with a
 * preview (a piece of the real floor in that style, with a desk), its name
 * and one line on the look; then links to make the office your own.
 */
export function OfficeStyleMenu({
  onClose,
  onCustomizeFurniture,
  onCustomizeLayout,
  header,
}: {
  onClose: () => void;
  /** Shown above the style cards (the View menu puts the camera choice here). */
  header?: ReactNode;
  onCustomizeFurniture?: () => void;
  onCustomizeLayout?: () => void;
}) {
  const style = useOfficeStyle();
  return (
    <div className="office-style-menu" role="dialog" aria-label="Office view">
      {header}
      <div role="radiogroup" aria-label="Office style" className="office-style-cards">
        {OFFICE_STYLES.map((option) => {
          const selected = option.id === style;
          return (
            <button
              key={option.id}
              role="radio"
              aria-checked={selected}
              className={selected ? 'office-style-card is-on' : 'office-style-card'}
              data-testid={`office-style-${option.id}`}
              title={option.hint}
              onClick={() => {
                setOfficeStyle(option.id);
                onClose();
              }}
            >
              <img src={savedPreview(option.id) ?? stylePreview(option.id, plankTexture)} alt="" />
              <strong>{option.label}</strong>
              <small>{option.hint}</small>
            </button>
          );
        })}
      </div>
      {(onCustomizeFurniture || onCustomizeLayout) && (
        <div className="office-style-own">
          <span>Make it yours</span>
          {onCustomizeFurniture && (
            <button className="office-tool" onClick={onCustomizeFurniture}>
              Your furniture
            </button>
          )}
          {onCustomizeLayout && (
            <button className="office-tool" onClick={onCustomizeLayout}>
              Your layout
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Your own office in that style, if you have seen it (else null: the drawn preview). */
function savedPreview(style: OfficeStyle): string | null {
  try {
    return localStorage.getItem(snapshotKey(style));
  } catch {
    return null;
  }
}
