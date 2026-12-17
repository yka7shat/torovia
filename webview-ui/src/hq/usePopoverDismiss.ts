import { type RefObject, useEffect } from 'react';

/** Native buttons retain Tab navigation; Escape closes and restores the trigger. */
export function usePopoverDismiss(
  open: boolean,
  root: RefObject<HTMLElement | null>,
  close: () => void,
  trigger?: RefObject<HTMLButtonElement | null>,
) {
  useEffect(() => {
    if (!open) return;
    const pointer = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !root.current?.contains(event.target) &&
        !trigger?.current?.contains(event.target)
      )
        close();
    };
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        trigger?.current?.focus();
      }
    };
    window.addEventListener('pointerdown', pointer);
    window.addEventListener('keydown', keyboard);
    return () => {
      window.removeEventListener('pointerdown', pointer);
      window.removeEventListener('keydown', keyboard);
    };
  }, [open, root, close, trigger]);
}
