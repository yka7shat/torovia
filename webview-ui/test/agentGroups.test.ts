import { describe, expect, it } from 'vitest';

import {
  agentKey,
  agentStatus,
  emptyAgentWorkspace,
  parseAgentWorkspace,
  removeAgentGroup,
} from '../src/agents/agentGroups.js';

describe('agent group preferences', () => {
  it('keeps membership tied to a session and provider rather than a reused numeric id', () => {
    expect(agentKey({ providerId: 'claude', sessionKey: 'first' })).not.toBe(
      agentKey({ providerId: 'claude', sessionKey: 'second' }),
    );
    expect(agentKey({ providerId: 'claude', sessionKey: 'first' })).not.toBe(
      agentKey({ providerId: 'grok', sessionKey: 'first' }),
    );
    expect(agentKey()).toBeNull();
  });
  it('gives approval and input waits priority over working animation', () => {
    expect(agentStatus({ active: true, permission: true, waiting: true })).toBe('approval');
    expect(agentStatus({ active: true, permission: false, waiting: true })).toBe('waiting');
    expect(agentStatus({ active: true, permission: false, waiting: false })).toBe('working');
    expect(agentStatus({ active: false, permission: false, waiting: false })).toBe('idle');
  });
  it('round-trips group preferences without claiming an applied runtime setting', () => {
    const state = emptyAgentWorkspace();
    state.groups.push({
      id: 'build',
      name: 'Builders',
      provider: 'claude',
      model: 'preferred-model',
      effort: 'thorough',
    });
    state.assignments['claude:session-one'] = 'build';
    expect(parseAgentWorkspace(JSON.stringify(state))).toEqual(state);
  });
  it('cleans orphan assignments and rejects corrupt group settings', () => {
    const state = emptyAgentWorkspace();
    state.assignments.missing = 'unknown';
    expect(parseAgentWorkspace(JSON.stringify(state))?.assignments).toEqual({});
    expect(parseAgentWorkspace('{bad')).toBeNull();
    expect(
      parseAgentWorkspace(
        JSON.stringify({
          ...state,
          groups: [
            { id: '1', name: 'Bad', provider: 'not-a-provider', model: '', effort: 'balanced' },
          ],
        }),
      ),
    ).toBeNull();
  });
  it('removes only the selected group and its memberships', () => {
    const state = emptyAgentWorkspace();
    state.groups.push(
      { id: 'a', name: 'A', provider: 'current', model: '', effort: 'balanced' },
      { id: 'b', name: 'B', provider: 'current', model: '', effort: 'fast' },
    );
    state.assignments = { first: 'a', second: 'b' };
    const next = removeAgentGroup(state, 'a');
    expect(next.groups.map((group) => group.id)).toEqual(['b']);
    expect(next.assignments).toEqual({ second: 'b' });
    expect(state.groups).toHaveLength(2);
  });
});
