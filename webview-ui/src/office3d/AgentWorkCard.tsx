import { useEffect, useState } from 'react';

import { getActivityText } from '../office/components/activityText.js';
import type { OfficeState } from '../office/engine/officeState.js';
import type { ToolActivity } from '../office/types.js';
import { needsYou, STATUS_COLOR, STATUS_WORDS, statusOf } from './agentStatus.js';
import { providerLook } from './characterModel.js';
import { OPEN_AGENT_EVENT } from './officeEvents.js';

/** How many recent steps the card lists. */
const RECENT_STEPS = 6;

/**
 * Tara HQ: what an agent is doing, shown when you click it in the office. The
 * tags over the agents only carry names; this card has the status, the
 * current activity and its latest steps, and opens the agent's terminal.
 */
export function AgentWorkCard({
  agentId,
  officeState,
  agentTools,
  onClose,
}: {
  agentId: number;
  officeState: OfficeState;
  agentTools: Record<number, ToolActivity[]>;
  onClose: () => void;
}) {
  // The agent's state lives outside React; refresh the card every second.
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);

  const ch = officeState.characters.get(agentId);
  if (!ch) return null;
  const name = ch.agentName ?? `Agent ${ch.id}`;
  const text =
    ch.isDemo && ch.demoText
      ? ch.demoText
      : getActivityText(
          ch.id,
          agentTools,
          ch.isActive,
          ch.bubbleType,
          ch.waitingAwaitingInput ?? false,
        );
  const status = statusOf(ch, text, false);
  const color = STATUS_COLOR[status] ?? undefined;
  const steps = (agentTools[agentId] ?? []).slice(-RECENT_STEPS).reverse();

  return (
    <section
      className={needsYou(status) ? 'office-work-card is-asking' : 'office-work-card'}
      aria-label={`${name}'s work`}
    >
      <header>
        <span className="office-work-dot" style={{ background: color }} aria-hidden />
        <strong>{name}</strong>
        <span
          className="office-team-provider"
          style={{ background: providerLook(ch.providerId).hoodie }}
        >
          {providerLook(ch.providerId).label}
        </span>
        {ch.isDemo && <span className="office-work-demo">Demo</span>}
        <button className="office-work-close" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </header>
      <p className="office-work-status" style={{ color }}>
        {STATUS_WORDS[status]}
      </p>
      <p className="office-work-now">{text || 'Nothing running right now.'}</p>
      {steps.length > 0 && (
        <ol className="office-work-steps">
          {steps.map((step) => (
            <li key={step.toolId} className={step.done ? 'is-done' : ''}>
              <span aria-hidden>{step.done ? '✓' : step.permissionWait ? '!' : '•'}</span>
              {step.status}
            </li>
          ))}
        </ol>
      )}
      {!ch.isDemo && (
        <button
          className="office-work-open"
          style={needsYou(status) ? { background: color } : undefined}
          onClick={() =>
            window.dispatchEvent(new CustomEvent(OPEN_AGENT_EVENT, { detail: agentId }))
          }
        >
          {needsYou(status) ? 'Answer in terminal' : 'Open terminal'}
        </button>
      )}
    </section>
  );
}
