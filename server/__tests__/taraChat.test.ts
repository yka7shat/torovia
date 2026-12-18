import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, expect, it } from 'vitest';

import {
  askTara,
  parseTaraTask,
  parseTaraTurns,
  readClaudeOutput,
  runTask,
  taraPrompt,
} from '../src/taraChat.js';

describe('parseTaraTurns', () => {
  it('accepts a conversation that ends with the user', () => {
    expect(parseTaraTurns({ turns: [{ role: 'user', text: 'hi' }] })).toEqual([
      { role: 'user', text: 'hi' },
    ]);
  });
  it('rejects bad shapes, empty text and a trailing assistant turn', () => {
    expect(parseTaraTurns(null)).toBeNull();
    expect(parseTaraTurns({ turns: [] })).toBeNull();
    expect(parseTaraTurns({ turns: [{ role: 'system', text: 'x' }] })).toBeNull();
    expect(parseTaraTurns({ turns: [{ role: 'user', text: '  ' }] })).toBeNull();
    expect(
      parseTaraTurns({
        turns: [
          { role: 'user', text: 'a' },
          { role: 'assistant', text: 'b' },
        ],
      }),
    ).toBeNull();
    expect(parseTaraTurns({ turns: [{ role: 'user', text: 'x'.repeat(12001) }] })).toBeNull();
  });
});

describe('taraPrompt', () => {
  it('sends a single message as is and earlier turns as a transcript', () => {
    expect(taraPrompt([{ role: 'user', text: 'hello' }])).toBe('hello');
    const prompt = taraPrompt([
      { role: 'user', text: 'one' },
      { role: 'assistant', text: 'two' },
      { role: 'user', text: 'three' },
    ]);
    expect(prompt).toContain('User: one');
    expect(prompt).toContain('Tara: two');
    expect(prompt.endsWith('three')).toBe(true);
  });
});

describe('readClaudeOutput', () => {
  it('reads a reply', () => {
    expect(readClaudeOutput(0, JSON.stringify({ result: 'Hi!' }), '')).toEqual({
      ok: true,
      reply: 'Hi!',
    });
  });
  it('spots a missing sign-in', () => {
    expect(readClaudeOutput(1, '', 'Invalid API key · Please run /login').ok).toBe(false);
    expect(readClaudeOutput(1, '', 'Invalid API key · Please run /login')).toMatchObject({
      reason: 'not-signed-in',
    });
  });
  it('reports other failures', () => {
    expect(readClaudeOutput(1, 'garbage', '')).toMatchObject({ ok: false, reason: 'failed' });
  });
});

describe('askTara', () => {
  it('says when the CLI is not installed', async () => {
    expect(await askTara([{ role: 'user', text: 'hi' }], 'no-such-cli-tara-test')).toEqual({
      ok: false,
      reason: 'not-installed',
    });
  });
  it('pipes the prompt through stdin and returns the reply', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tara-fake-'));
    const fake = path.join(dir, 'fake-claude');
    fs.writeFileSync(fake, '#!/bin/sh\ninput=$(cat)\nprintf \'{"result":"echo: %s"}\' "$input"\n', {
      mode: 0o755,
    });
    try {
      expect(await askTara([{ role: 'user', text: 'ping' }], fake)).toEqual({
        ok: true,
        reply: 'echo: ping',
      });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('runTask (office agent tasks)', () => {
  it('accepts one short task and rejects the rest', () => {
    expect(parseTaraTask({ task: '  find 3 trends ' })).toBe('find 3 trends');
    expect(parseTaraTask({ task: '' })).toBeNull();
    expect(parseTaraTask({ task: 'x'.repeat(2001) })).toBeNull();
    expect(parseTaraTask({})).toBeNull();
  });
  it('runs Sonnet with only the web tools', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tara-fake-'));
    const fake = path.join(dir, 'fake-claude');
    // Echo the arguments back, so the test sees the model and tool flags.
    fs.writeFileSync(fake, '#!/bin/sh\ncat >/dev/null\nprintf \'{"result":"%s"}\' "$*"\n', {
      mode: 0o755,
    });
    try {
      const result = await runTask('find 3 trends', fake);
      expect(result.ok).toBe(true);
      const args = result.ok ? result.reply : '';
      expect(args).toContain('--model sonnet');
      expect(args).toContain('--tools WebSearch,WebFetch');
      expect(args).toContain('--allowedTools WebSearch,WebFetch');
      expect(args).toContain('--strict-mcp-config');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
