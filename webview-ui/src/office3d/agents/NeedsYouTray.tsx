import { useEffect, useRef, useState } from 'react';

import { OPEN_AGENT_EVENT } from '../officeEvents.js';
import type { CrewAgent, NeedYouAgent } from './AgentCharacters.js';
import { STATUS_COLOR, STATUS_WORDS } from './agentStatus.js';
import { providerLook } from './characterModel.js';

/** How long "Later" hides a row. */
const SNOOZE_MS = 10 * 60_000;

/**
 * Tara HQ: the office's Activity panel: the agents waiting on you, pinned in the corner of the office so a
 * blocked agent is never just a small tag among the desks. "Show" flies the
 * camera to the agent; "Open" opens its terminal, where you answer it.
 */
export function NeedsYouTray({
  agents,
  crew,
  onShow,
}: {
  agents: NeedYouAgent[];
  /** Everyone in the office, for the team list under the Needs you rows. */
  crew: CrewAgent[];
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
  // Snoozed rows hide for a while; they come back on their own.
  const [snoozed, setSnoozed] = useState<ReadonlyMap<number, number>>(new Map());
  const snooze = (id: number): void => {
    const until = Date.now() + SNOOZE_MS;
    setSnoozed((old) => new Map(old).set(id, until));
    setNow(Date.now());
  };
  const showing = agents.filter((agent) => (snoozed.get(agent.id) ?? 0) <= now);
  // Tara HQ: the window title carries the count, so it shows from the Dock and tabs.
  const real = agents.filter((agent) => !agent.isDemo).length;
  useEffect(() => {
    const base = 'Tara HQ';
    document.title = real > 0 ? `(${real}) ${base}` : base;
    return () => {
      document.title = base;
    };
  }, [real]);
  const [teamOpen, setTeamOpen] = useState(false);
  if (agents.length === 0 && crew.length === 0) return null;
  const calm = showing.length === 0;
  const sorted = [...showing].sort(
    (a, b) => (since.current.get(a.id) ?? 0) - (since.current.get(b.id) ?? 0),
  );
  const waited = (id: number) => {
    const minutes = Math.floor((now - (since.current.get(id) ?? now)) / 60_000);
    return minutes < 1 ? 'just now' : `${minutes}m`;
  };
  const order = { stuck: 0, waiting: 1, working: 2, done: 3, idle: 4 } as const;
  const team = [...crew].sort((a, b) => order[a.status] - order[b.status]);
  return (
    <section
      className={calm ? 'office-needs-you is-calm' : 'office-needs-you'}
      aria-label="Activity"
      aria-live="polite"
    >
      <button
        className="office-needs-you-head"
        aria-expanded={!collapsed}
        onClick={() => setCollapsed(!collapsed)}
      >
        {/* Round 11: one name for the panel, busy or calm; no agent names in it. */}
        {!calm && <span className="office-needs-you-pulse" aria-hidden />}
        <strong>Activity</strong>
        <span className={calm ? 'office-needs-you-team-count' : 'office-needs-you-count'}>
          {calm ? crew.length : showing.length}
        </span>
        <span className="office-needs-you-chevron" aria-hidden>
          {collapsed ? '▾' : '▴'}
        </span>
      </button>
      {!collapsed && !calm && (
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
                title="Show in the office"
                onClick={() => onShow(agent.id)}
              >
                <strong>
                  {agent.text}
                  <em>{waited(agent.id)}</em>
                </strong>
                <small>
                  {agent.status === 'stuck' ? 'Needs approval' : 'Has a question'} ·{' '}
                  {providerLook(agent.providerId).label}
                </small>
              </button>
              <button
                className="office-needs-you-later"
                title="Hide for 10 minutes"
                aria-label="Hide for 10 minutes"
                onClick={() => snooze(agent.id)}
              >
                Later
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
      {!collapsed && crew.length > 0 && (
        <div className="office-team">
          <button
            className="office-team-toggle"
            aria-expanded={teamOpen || calm}
            onClick={() => setTeamOpen(!teamOpen)}
            hidden={calm}
          >
            Everyone ({crew.length}) {teamOpen ? '▴' : '▾'}
          </button>
          {(teamOpen || calm) && (
            <ul>
              {team.map((agent) => (
                <li key={agent.id}>
                  <button title="Show in the office" onClick={() => onShow(agent.id)}>
                    <span
                      className="office-team-dot"
                      style={{ background: STATUS_COLOR[agent.status] ?? undefined }}
                      aria-hidden
                    />
                    <strong>{agent.text || STATUS_WORDS[agent.status]}</strong>
                    <span
                      className="office-team-provider"
                      style={{ background: providerLook(agent.providerId).hoodie }}
                      title={providerLook(agent.providerId).label}
                    >
                      {providerLook(agent.providerId).label}
                    </span>
                    <small>{STATUS_WORDS[agent.status]}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
