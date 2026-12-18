import { useSyncExternalStore } from 'react';

import { setIdleWander } from '../../office/engine/characters.js';

/**
 * Tara HQ round 11: who shows in the 3D office, and what idle agents do.
 * Changed from the Agents tab in the right-hand dock; saved on this device.
 *
 * - show: 'all' (everyone), 'working' (only agents doing something or
 *   needing you), or 'some' (at most `limit` agents, busiest first).
 * - wander: idle agents stroll around the office; off, they sit at their desk.
 */
export interface AgentOfficeSettings {
  show: 'all' | 'working' | 'some';
  limit: number;
  wander: boolean;
}

const KEY = 'tarahq.agentOffice';
const DEFAULTS: AgentOfficeSettings = { show: 'all', limit: 6, wander: false };
const listeners = new Set<() => void>();

function read(): AgentOfficeSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<AgentOfficeSettings>;
    return {
      show: saved.show === 'working' || saved.show === 'some' ? saved.show : 'all',
      limit: Math.max(1, Math.min(50, Number(saved.limit) || DEFAULTS.limit)),
      wander: saved.wander === true,
    };
  } catch {
    return DEFAULTS;
  }
}

let current = read();
setIdleWander(current.wander);

export function getAgentOfficeSettings(): AgentOfficeSettings {
  return current;
}

export function setAgentOfficeSettings(change: Partial<AgentOfficeSettings>): void {
  current = { ...current, ...change };
  setIdleWander(current.wander);
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Not saved (storage blocked): the change still applies until reload.
  }
  for (const listener of listeners) listener();
}

export function useAgentOfficeSettings(): AgentOfficeSettings {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}
