/**
 * The role list and the Markdown that is its source of truth.
 *
 * `core/src/roles.ts` embeds the Content Agent's instructions so the server can
 * append them without reading files at runtime; that makes it possible for the
 * two to drift. `scripts/torovia/sync_roles.py` rewrites the TypeScript from
 * `content/roles/content-agent.md`, and this test fails until it is re-run.
 *
 * Run with: npm test
 */

import * as fs from 'fs';
import { describe, expect, it } from 'vitest';

import { AGENT_ROLES, CONTENT_AGENT_INSTRUCTIONS, findAgentRole } from '../../core/src/roles.js';

const MARKDOWN = new URL('../../content/roles/content-agent.md', import.meta.url);

describe('agent roles', () => {
  it('embeds the Content Agent instructions verbatim from the Markdown', () => {
    const source = fs.readFileSync(MARKDOWN, 'utf8');
    expect(CONTENT_AGENT_INSTRUCTIONS).toBe(source);
  });

  it('offers the Content Agent with its name and preferred Area', () => {
    const role = findAgentRole('content-agent');
    expect(role).toBeDefined();
    expect(role?.id).toBe('content-agent');
    expect(role?.name).toBe('Content Agent');
    expect(role?.areaLabel).toBe('Content Studio');
    expect(role?.instructions).toBe(CONTENT_AGENT_INSTRUCTIONS);
    // These are requirements, not empty strings nobody would notice.
    expect(role?.instructions.length).toBeGreaterThan(500);
  });

  it('every role has a unique id and non-empty metadata', () => {
    const ids = AGENT_ROLES.map((role) => role.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const role of AGENT_ROLES) {
      expect(role.id.length).toBeGreaterThan(0);
      expect(role.name.length).toBeGreaterThan(0);
      expect(role.areaLabel.length).toBeGreaterThan(0);
      expect(role.instructions.length).toBeGreaterThan(0);
    }
  });

  it('an unknown or non-string id is not a role (a plain agent)', () => {
    // Nothing a client sends may become a role, and the lookup never throws.
    for (const id of [
      'not-a-role',
      '',
      'Content Agent',
      undefined,
      null,
      7,
      {},
      ['content-agent'],
    ]) {
      expect(findAgentRole(id)).toBeUndefined();
    }
  });
});
