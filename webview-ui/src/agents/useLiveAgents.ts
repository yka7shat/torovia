import { useEffect, useState } from 'react';

import type { OfficeState } from '../office/engine/officeState.js';

export interface LiveAgent {
  id: number;
  name: string;
  active: boolean;
  permission: boolean;
  waiting: boolean;
  helper: boolean;
  parentId: number | null;
  team?: string;
}
function readAgents(office: OfficeState): LiveAgent[] {
  return [...office.characters.values()]
    .filter((agent) => !agent.isGreeter && !agent.isDemo && agent.matrixEffect !== 'despawn')
    .map((agent) => ({
      id: agent.id,
      name: agent.agentName ?? (agent.isSubagent ? `Helper ${agent.id}` : `Agent ${agent.id}`),
      active: agent.isActive,
      permission: agent.bubbleType === 'permission',
      waiting: agent.waitingAwaitingInput === true,
      helper: agent.isSubagent,
      parentId: agent.parentAgentId,
      team: agent.teamName,
    }))
    .sort((a, b) => Number(a.helper) - Number(b.helper) || a.id - b.id);
}
export function useLiveAgents(office: OfficeState): LiveAgent[] {
  const [agents, setAgents] = useState(() => readAgents(office));
  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = readAgents(office);
      setAgents((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
    }, 500);
    return () => window.clearInterval(timer);
  }, [office]);
  return agents;
}
