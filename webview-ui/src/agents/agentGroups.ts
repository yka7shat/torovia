export interface LiveAgentInfo {
  sessionKey?: string;
  providerId?: string;
  model?: string;
}
export interface AgentGroup {
  id: string;
  name: string;
  provider: 'current' | 'claude' | 'chatgpt' | 'grok';
  model: string;
  effort: 'fast' | 'balanced' | 'thorough';
}
export interface AgentWorkspace {
  version: 1;
  groups: AgentGroup[];
  assignments: Record<string, string>;
}
export const AGENT_GROUPS_KEY = 'torovia.agent-groups.v1';
export function emptyAgentWorkspace(): AgentWorkspace {
  return { version: 1, groups: [], assignments: {} };
}
export function agentKey(info?: LiveAgentInfo): string | null {
  return info?.sessionKey ? `${info.providerId ?? 'unknown'}:${info.sessionKey}` : null;
}
export function agentStatus(agent: {
  active: boolean;
  permission: boolean;
  waiting: boolean;
}): 'working' | 'idle' | 'approval' | 'waiting' {
  if (agent.permission) return 'approval';
  if (agent.waiting) return 'waiting';
  return agent.active ? 'working' : 'idle';
}
export function parseAgentWorkspace(raw: string | null): AgentWorkspace | null {
  try {
    const value: unknown = raw ? JSON.parse(raw) : null;
    if (!value || typeof value !== 'object') return null;
    const v = value as Record<string, unknown>;
    if (
      v.version !== 1 ||
      !Array.isArray(v.groups) ||
      v.groups.length > 24 ||
      !v.assignments ||
      typeof v.assignments !== 'object' ||
      Array.isArray(v.assignments)
    )
      return null;
    const valid = v.groups.every((entry: unknown) => {
      if (!entry || typeof entry !== 'object') return false;
      const group = entry as Record<string, unknown>;
      return (
        typeof group.id === 'string' &&
        typeof group.name === 'string' &&
        group.name.trim().length > 0 &&
        group.name.length <= 40 &&
        typeof group.model === 'string' &&
        group.model.length <= 100 &&
        ['current', 'claude', 'chatgpt', 'grok'].includes(String(group.provider)) &&
        ['fast', 'balanced', 'thorough'].includes(String(group.effort))
      );
    });
    if (!valid) return null;
    const groups = v.groups as AgentGroup[];
    const ids = new Set(groups.map((group) => group.id));
    if (ids.size !== groups.length) return null;
    const assignments = Object.fromEntries(
      Object.entries(v.assignments).filter(
        ([key, id]) => key.length <= 250 && typeof id === 'string' && ids.has(id),
      ),
    );
    return { version: 1, groups, assignments };
  } catch {
    return null;
  }
}
export function removeAgentGroup(state: AgentWorkspace, id: string): AgentWorkspace {
  return {
    ...state,
    groups: state.groups.filter((group) => group.id !== id),
    assignments: Object.fromEntries(
      Object.entries(state.assignments).filter(([, group]) => group !== id),
    ),
  };
}
