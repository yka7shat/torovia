import { Button } from '../components/ui/Button.js';
import { OFFICE_STYLES, setOfficeStyle, useOfficeStyle } from './officeStyleSetting.js';

/**
 * Tara HQ2: choose how the 3D office looks. A small two-way switch: the same
 * office, drawn Realistic or Blocky. The layout never changes; only the look.
 */
export function OfficeStylePicker({ className = '' }: { className?: string }) {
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
            onClick={() => setOfficeStyle(option.id)}
          >
            {option.label}
          </Button>
        );
      })}
    </div>
  );
}
