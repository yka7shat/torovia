import { useState } from 'react';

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
  if (agents.length === 0) return null;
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
          {agents.map((agent) => (
            <li key={agent.id} className={`is-${agent.status}`}>
              <span className="office-needs-you-dot" aria-hidden />
              <span className="office-needs-you-text">
                <strong>{agent.name}</strong>
                <small>{agent.text}</small>
              </span>
              <button onClick={() => onShow(agent.id)}>Show</button>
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
