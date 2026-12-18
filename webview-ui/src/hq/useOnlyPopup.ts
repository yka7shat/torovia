import { useEffect, useId, useRef } from 'react';

/**
 * One popup at a time: when a popup or panel opens, every other one that uses
 * this hook closes (the lighting panel no longer stays open behind Settings).
 * Each opening announces itself on the window; the others hear it and close.
 */

const POPUP_OPENED_EVENT = 'torovia:popup-opened';

export function useOnlyPopup(open: boolean, close: () => void): void {
  const id = useId();
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    window.dispatchEvent(new CustomEvent(POPUP_OPENED_EVENT, { detail: id }));
    const other = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== id) closeRef.current();
    };
    window.addEventListener(POPUP_OPENED_EVENT, other);
    return () => window.removeEventListener(POPUP_OPENED_EVENT, other);
  }, [open, id]);
}
