import { useEffect, useState } from 'react';

import { transport } from '../transport/index.js';
import type { TransportState } from '../transport/types.js';

const STATE_LABELS: Partial<Record<TransportState, string>> = {
  connecting: 'Connecting…',
  reconnecting: 'Reconnecting…',
  disconnected: 'Disconnected',
};

/**
 * Standalone connection status badge. Renders nothing while connected (the happy
 * path, and always in VS Code where the transport is permanently connected), so
 * it is invisible unless the WebSocket drops in standalone mode. Modeled on
 * VersionIndicator's absolute-overlay + pixel-panel convention.
 */
export function ConnectionIndicator() {
  const [state, setState] = useState<TransportState>(transport.state);

  useEffect(() => {
    // Re-read on mount in case the state changed before this subscribed.
    setState(transport.state);
    return transport.onStateChange(setState);
  }, []);

  // Tara HQ: a normal connect takes a moment; only show the pill when it is
  // still not connected after a few seconds, so it never reads as a bug.
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (state === 'connected') {
      setLate(false);
      return;
    }
    const id = window.setTimeout(() => setLate(true), 3000);
    return () => window.clearTimeout(id);
  }, [state]);
  if (state === 'connected' || !late) return null;

  const label = STATE_LABELS[state] ?? 'Disconnected';
  const dotClass = state === 'connecting' ? 'bg-status-permission' : 'bg-status-error';

  return (
    <div className="office-connection absolute mobile-safe-top left-1/2 -translate-x-1/2 z-20 pixel-panel py-6 px-12 flex items-center gap-8 text-sm">
      <span className={`w-8 h-8 rounded-full inline-block shrink-0 ${dotClass} pixel-pulse`} />
      {label}
    </div>
  );
}
