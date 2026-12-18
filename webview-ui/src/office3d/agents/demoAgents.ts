import { useEffect, useState } from 'react';

import type { OfficeState } from '../../office/engine/officeState.js';

/**
 * Tara HQ: demo workers, so a new office isn't empty. While no real agent is
 * connected, four labelled demo characters sit at desks, one in each status
 * (working, waiting for you, stuck, done), and swap statuses every few
 * seconds. They are marked `isDemo`, so agent lists and counts skip them, and
 * they leave as soon as a real agent joins.
 */

const DEMO_IDS = [-9101, -9102, -9103, -9104];

const DEMO_PEOPLE: ReadonlyArray<{ name: string; tasks: Record<DemoStatus, string> }> = [
  {
    name: 'Ava',
    tasks: {
      working: 'Writing the launch post',
      waiting: 'Which headline do you like?',
      stuck: 'Needs approval to publish',
      done: 'Launch post drafted',
    },
  },
  {
    name: 'Leo',
    tasks: {
      working: 'Fixing the login bug',
      waiting: 'Merge to main?',
      stuck: 'Needs approval to run tests',
      done: 'Login bug fixed',
    },
  },
  {
    name: 'Mia',
    tasks: {
      working: 'Reading customer emails',
      waiting: 'Reply to 3 customers?',
      stuck: 'Needs approval to send',
      done: 'Inbox sorted',
    },
  },
  {
    name: 'Kai',
    tasks: {
      working: 'Building the pricing page',
      waiting: 'Monthly or yearly first?',
      stuck: 'Needs approval to deploy',
      done: 'Pricing page ready',
    },
  },
];

type DemoStatus = 'working' | 'waiting' | 'stuck' | 'done';
const ORDER: DemoStatus[] = ['working', 'waiting', 'stuck', 'done'];
const STEP_SECONDS = 7;

function hasRealAgents(office: OfficeState): boolean {
  for (const ch of office.characters.values()) if (!ch.isDemo) return true;
  return false;
}

function applyStatus(office: OfficeState, id: number, status: DemoStatus, text: string): void {
  const ch = office.characters.get(id);
  if (!ch) return;
  ch.demoText = text;
  office.clearPermissionBubble(id);
  ch.bubbleType = null;
  ch.waitingAwaitingInput = false;
  office.setAgentActive(id, status === 'working');
  if (status === 'stuck') office.showPermissionBubble(id);
  if (status === 'waiting') office.showWaitingBubble(id, true);
  if (status === 'done') office.showWaitingBubble(id, false);
  // Keep the bubble up for the whole step (a real "done" fades after 2 s).
  ch.bubbleTimer = STEP_SECONDS + 1;
}

/** Tara HQ: the demo workers' AI companies, in order. */
const DEMO_PROVIDERS = ['claude', 'codex', 'gemini', 'grok'] as const;

/**
 * Shows demo workers while `enabled` and no real agent is connected.
 * Returns whether they are showing right now.
 */
export function useDemoAgents(office: OfficeState, enabled: boolean): boolean {
  const [showing, setShowing] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let step = 0;
    const remove = () => {
      for (const id of DEMO_IDS) if (office.characters.get(id)?.isDemo) office.removeAgent(id);
      setShowing(false);
    };
    const tick = () => {
      if (hasRealAgents(office)) {
        remove();
        return;
      }
      DEMO_IDS.forEach((id, i) => {
        if (!office.characters.has(id)) {
          office.addAgent(id, i % 6, 0, undefined, true);
          const ch = office.characters.get(id);
          if (!ch) return;
          ch.isDemo = true;
          ch.agentName = DEMO_PEOPLE[i].name;
          // One of each company, so the colour code shows before any real agent.
          ch.providerId = DEMO_PROVIDERS[i % DEMO_PROVIDERS.length];
        }
        const status = ORDER[(i + step) % ORDER.length];
        applyStatus(office, id, status, DEMO_PEOPLE[i].tasks[status]);
      });
      step++;
      setShowing(true);
    };
    // Wait a moment first, so real agents that are reconnecting aren't covered up.
    const start = window.setTimeout(tick, 1500);
    const timer = window.setInterval(tick, STEP_SECONDS * 1000);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(timer);
      remove();
    };
  }, [office, enabled]);
  return showing;
}
