import { useEffect, useRef, useState } from 'react';

import type { NeedYouAgent } from './AgentCharacters.js';
import { OPEN_AGENT_EVENT } from './officeEvents.js';

/**
 * Tara HQ: the agents waiting on you, pinned in the corner of the office so a
 * blocked agent is never just a small tag among the desks. "Show" flies the
 * camera to the agent; "Open" opens its terminal, where you answer it.
 */
export function NeedsYouTray({
  agents,
  onShow,
}: {
  agents: NeedYouAgent[];
  onShow: (id: number) => void;
}) {
  // On a phone the open list would cover the office, so it starts folded.
  const [collapsed, setCollapsed] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(max-width: 768px)').matches,
  );
  // When each agent started needing you, so the longest wait comes first and
  // the row can say how long it has waited.
  const since = useRef(new Map<number, number>());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);
  const seen = new Set(agents.map((agent) => agent.id));
  for (const agent of agents) {
    if (!since.current.has(agent.id)) since.current.set(agent.id, now);
  }
  for (const id of [...since.current.keys()]) if (!seen.has(id)) since.current.delete(id);
  // Tara HQ: the window title carries the count, so it shows from the Dock and tabs.
  const real = agents.filter((agent) => !agent.isDemo).length;
  useEffect(() => {
    const base = 'Tara HQ';
    document.title = real > 0 ? `(${real}) ${base}` : base;
    return () => {
      document.title = base;
    };
  }, [real]);
  if (agents.length === 0) return null;
  const sorted = [...agents].sort(
    (a, b) => (since.current.get(a.id) ?? 0) - (since.current.get(b.id) ?? 0),
  );
  const waited = (id: number) => {
    const minutes = Math.floor((now - (since.current.get(id) ?? now)) / 60_000);
    return minutes < 1 ? 'just now' : `${minutes}m`;
  };
  const allDemo = agents.every((agent) => agent.isDemo);
  return (
    <section className="office-needs-you" aria-label="Agents that need you" aria-live="polite">
      <button
        className="office-needs-you-head"
        aria-expanded={!collapsed}
        onClick={() => setCollapsed(!collapsed)}
      >
        <span className="office-needs-you-pulse" aria-hidden />
        <strong>Needs you</strong>
        <span className="office-needs-you-count">{agents.length}</span>
        {allDemo && <span className="office-needs-you-demo">Demo</span>}
        <span className="office-needs-you-chevron" aria-hidden>
          {collapsed ? '▾' : '▴'}
        </span>
      </button>
      {!collapsed && (
        <ul>
          {sorted.map((agent) => (
            <li key={agent.id} className={`is-${agent.status}`}>
              <span
                className="office-needs-you-dot"
                title={agent.status === 'stuck' ? 'Needs approval' : 'Has a question'}
                aria-hidden
              >
                {agent.status === 'stuck' ? '!' : '?'}
              </span>
              <button
                className="office-needs-you-text"
                title={`Go to ${agent.name}`}
                onClick={() => onShow(agent.id)}
              >
                <strong>
                  {agent.name}
                  <em>{waited(agent.id)}</em>
                </strong>
                <small>{agent.text}</small>
              </button>
              {!agent.isDemo && (
                <button
                  className="is-primary"
                  onClick={() =>
                    window.dispatchEvent(new CustomEvent(OPEN_AGENT_EVENT, { detail: agent.id }))
                  }
                >
                  Open
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
