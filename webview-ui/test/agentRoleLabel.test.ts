/**
 * The label above an agent's head: a role agent says what it is.
 *
 * A Content Agent's tag reads "Content Agent" when idle and "Content Agent ·
 * <activity>" while working, so the role is visible in the office itself. A
 * plain agent's label is exactly the activity text as before, and an unknown
 * role id is ignored rather than echoed.
 *
 * Run with: npm test
 */

import assert from 'node:assert/strict';

import { describe, test } from 'vitest';

import { agentLabelText } from '../src/office/components/activityText.js';

describe('agentLabelText', () => {
  test('a plain agent keeps its activity text alone', () => {
    assert.equal(agentLabelText(undefined, 'Idle'), 'Idle');
    assert.equal(agentLabelText(undefined, 'Read file'), 'Read file');
  });

  test('a role agent shows its role, and its activity after it', () => {
    assert.equal(agentLabelText('content-agent', 'Idle'), 'Content Agent');
    assert.equal(agentLabelText('content-agent', 'Read brief.md'), 'Content Agent · Read brief.md');
  });

  test('an unknown role id is ignored, never echoed', () => {
    assert.equal(agentLabelText('not-a-role', 'Idle'), 'Idle');
    assert.equal(agentLabelText('not-a-role', 'Typing'), 'Typing');
  });
});
