import { EventEmitter } from 'node:events';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { PassThrough } from 'node:stream';

import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AgentStateStore } from '../src/agentStateStore.js';
import { registerTaraRoutes } from '../src/taraManager.js';

const { spawnMock } = vi.hoisted(() => ({ spawnMock: vi.fn() }));
vi.mock('node:child_process', () => ({ spawn: spawnMock }));

function fakeProcess() {
  return Object.assign(new EventEmitter(), {
    stdin: new PassThrough(),
    stdout: new PassThrough(),
    stderr: new PassThrough(),
    kill: vi.fn(),
  });
}

const headers = { authorization: 'Bearer test-token', host: '127.0.0.1:3100' };
let app: FastifyInstance;
let directory: string;
let active: ReturnType<typeof fakeProcess>;
let store: AgentStateStore;

beforeEach(() => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), 'tara-manager-'));
  active = fakeProcess();
  spawnMock.mockReset().mockReturnValue(active);
  store = new AgentStateStore();
  app = Fastify();
});
afterEach(async () => {
  active.emit('close', 0);
  await app.close();
  fs.rmSync(directory, { recursive: true, force: true });
});
function register() {
  return registerTaraRoutes(app, {
    token: 'test-token',
    store,
    allowedHostnames: new Set(['127.0.0.1']),
    stateFile: path.join(directory, 'state.json'),
    executable: 'fake-codex',
    cwd: directory,
  });
}
function event(value: unknown) {
  active.stdout.write(JSON.stringify(value) + '\n');
}
function post(prompt = 'Inspect the project') {
  return app.inject({ method: 'POST', url: '/api/tara', headers, payload: { prompt } });
}

describe('Tara manager', () => {
  it('rejects missing tokens, untrusted hosts and foreign origins before starting work', async () => {
    register();
    for (const invalid of [
      { host: '127.0.0.1:3100' },
      { ...headers, host: 'evil.test' },
      { ...headers, origin: 'https://evil.test' },
    ]) {
      const response = await app.inject({
        method: 'POST',
        url: '/api/tara',
        headers: invalid,
        payload: { prompt: 'hello' },
      });
      expect([401, 403]).toContain(response.statusCode);
    }
    expect(spawnMock).not.toHaveBeenCalled();
  });

  it('creates one named avatar and rejects simultaneous tasks', async () => {
    const manager = register();
    expect(manager.ensureAvatar()).toBe(manager.ensureAvatar());
    expect(store.size).toBe(1);
    expect(store.get(manager.snapshot().agentId)?.agentName).toBe('Tara');
    expect((await post()).statusCode).toBe(202);
    expect((await post()).statusCode).toBe(409);
    expect(spawnMock).toHaveBeenCalledTimes(1);
    expect(store.get(manager.snapshot().agentId)?.turnActive).toBe(true);
    expect(spawnMock.mock.calls[0][1]).toEqual([
      '--sandbox',
      'read-only',
      '--ask-for-approval',
      'never',
      'exec',
      '--json',
      '--skip-git-repo-check',
      '-',
    ]);
  });

  it('captures answers, saves the thread, and applies the same policy to resume', async () => {
    const manager = register();
    await post('Remember the word violet');
    event({ type: 'thread.started', thread_id: 'thread-123' });
    event({ type: 'item.completed', item: { type: 'agent_message', text: 'Remembered violet.' } });
    event({ type: 'turn.completed' });
    active.emit('close', 0);
    expect(manager.snapshot().status).toBe('completed');
    expect(manager.snapshot().messages.at(-1)?.text).toBe('Remembered violet.');
    expect(store.get(manager.snapshot().agentId)?.turnActive).toBe(false);
    expect(JSON.parse(fs.readFileSync(path.join(directory, 'state.json'), 'utf8')).threadId).toBe(
      'thread-123',
    );
    active = fakeProcess();
    spawnMock.mockReturnValue(active);
    await post('Which word?');
    expect(spawnMock.mock.calls[1][1]).toEqual([
      '--sandbox',
      'read-only',
      '--ask-for-approval',
      'never',
      'exec',
      'resume',
      '--json',
      '--skip-git-repo-check',
      'thread-123',
      '-',
    ]);
  });

  it('does not report success for a failed or answerless process', async () => {
    const manager = register();
    await post();
    event({ type: 'turn.failed', error: { message: 'private account details' } });
    active.emit('close', 1);
    expect(manager.snapshot().status).toBe('failed');
    expect(manager.snapshot().error).not.toContain('private account details');
  });

  it('cancels the process and prevents a second task until the first exits', async () => {
    const manager = register();
    await post();
    const response = await app.inject({ method: 'DELETE', url: '/api/tara', headers });
    expect(response.json().status).toBe('cancelled');
    expect(active.kill).toHaveBeenCalledWith('SIGTERM');
    expect((await post()).statusCode).toBe(409);
    active.emit('close', 0);
    expect(manager.snapshot().status).toBe('cancelled');
  });

  it('restores an interrupted job as failed and ignores malformed saved data', () => {
    fs.writeFileSync(
      path.join(directory, 'state.json'),
      JSON.stringify({
        status: 'running',
        threadId: 'thread-old',
        messages: [{ role: 'user', text: 'old task' }],
      }),
    );
    const manager = register();
    expect(manager.snapshot().status).toBe('failed');
    expect(manager.snapshot().error).toContain('restarted');
    expect(spawnMock).not.toHaveBeenCalled();
  });

  it('rejects empty tasks without launching a process', async () => {
    register();
    expect((await post('   ')).statusCode).toBe(400);
    expect(spawnMock).not.toHaveBeenCalled();
  });
});
