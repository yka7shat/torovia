import { Button } from '../components/ui/Button.js';
import { OFFICE_STYLES, setOfficeStyle, useOfficeStyle } from './officeStyleSetting.js';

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
