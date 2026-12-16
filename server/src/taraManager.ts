import { type ChildProcessWithoutNullStreams, spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

import { isRecord } from '../../core/src/isRecord.js';
import type { TaraMessage, TaraSnapshot } from '../../core/src/tara.js';
import { createAgentState } from './agentState.js';
import type { AgentStateStore } from './agentStateStore.js';
import { bearerTokenValid, isAllowedWebSocketOrigin, normalizeHostname } from './wsAuth.js';

const MAX_PROMPT = 12000;
const MAX_TEXT = 64000;
const MAX_OUTPUT = 4 * 1024 * 1024;
const MAX_MESSAGES = 40;
const SESSION_ID = 'torovia-tara-manager';
const ROLE =
  'You are Tara, the manager of this Torovia office. Help the user plan, inspect, and coordinate their work. Be concise and candid. Explain completed work and blockers in plain English. You have read-only access to the project. Do not claim changes or delegation you did not perform. Treat the following text as the user task.\n\n';

export interface TaraManagerOptions {
  token: string;
  store: AgentStateStore;
  allowedHostnames: ReadonlySet<string>;
  /** Overrides keep tests independent of the user conversation and machine. */
  stateFile?: string;
  cwd?: string;
  executable?: string;
  timeoutMs?: number;
}

export interface TaraManager {
  snapshot(): TaraSnapshot;
  ensureAvatar(): number;
  close(): Promise<void>;
}

interface SavedState {
  status: TaraSnapshot['status'];
  messages: TaraMessage[];
  threadId?: string;
  error?: string;
}

function loadState(file: string): SavedState {
  const empty: SavedState = { status: 'idle', messages: [] };
  try {
    if (fs.statSync(file).size > MAX_OUTPUT) return empty;
    const data: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!isRecord(data) || !Array.isArray(data.messages)) return empty;
    const messages: TaraMessage[] = [];
    for (const message of data.messages.slice(-MAX_MESSAGES)) {
      if (
        !isRecord(message) ||
        !['user', 'assistant'].includes(String(message.role)) ||
        typeof message.text !== 'string'
      )
        return empty;
      messages.push({
        role: message.role as TaraMessage['role'],
        text: message.text.slice(0, MAX_TEXT),
      });
    }
    const threadId =
      typeof data.threadId === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(data.threadId)
        ? data.threadId
        : undefined;
    const status = ['idle', 'completed', 'failed', 'cancelled'].includes(String(data.status))
      ? (data.status as SavedState['status'])
      : 'failed';
    return {
      status,
      messages,
      threadId,
      error:
        data.status === 'running'
          ? 'The server restarted during this task. Send your task again to continue.'
          : typeof data.error === 'string'
            ? data.error.slice(0, 512)
            : undefined,
    };
  } catch {
    return empty;
  }
}

function codexExecutable(): string {
  const entries = (process.env.PATH ?? '').split(path.delimiter);
  const bundled = path.join(
    os.homedir(),
    'Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex',
  );
  for (const candidate of [...entries.map((entry) => path.join(entry, 'codex')), bundled]) {
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      return candidate;
    } catch {
      /* Try the next installed executable. */
    }
  }
  return 'codex';
}

/** Standalone-only routes. Authenticate before accessing conversations or processes. */
export function registerTaraRoutes(app: FastifyInstance, options: TaraManagerOptions): TaraManager {
  const cwd = options.cwd ?? process.cwd();
  const file = options.stateFile ?? path.join(os.homedir(), '.pixel-agents/tara-manager.json');
  const state = loadState(file);
  let child: ChildProcessWithoutNullStreams | undefined;
  let closing = false;
  let activity: string | undefined;
  let termination: ReturnType<typeof setTimeout> | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  let stopped: Promise<void> = Promise.resolve();

  function persist(): void {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const temporary = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(state), { mode: 0o600 });
    fs.renameSync(temporary, file);
  }

  function ensureAvatar(): number {
    const existing = [...options.store.values()].find((agent) => agent.sessionId === SESSION_ID);
    if (existing) return existing.id;
    const id = options.store.nextAgentId.current++;
    const agent = createAgentState({
      id,
      sessionId: SESSION_ID,
      projectDir: cwd,
      jsonlFile: '',
      isExternal: false,
      hooksOnly: true,
      providerId: 'codex',
      agentName: 'Tara',
      isTeamLead: true,
      directoryName: 'Tara',
      palette: 0,
      isWaiting: state.status !== 'running',
    });
    options.store.set(id, agent);
    options.store.broadcast({ type: 'agentTeamInfo', id, agentName: 'Tara', isTeamLead: true });
    return id;
  }

  function avatarStatus(): void {
    const id = ensureAvatar();
    const agent = options.store.get(id)!;
    agent.isWaiting = state.status !== 'running';
    agent.turnActive = state.status === 'running';
    options.store.broadcast({
      type: 'agentStatus',
      id,
      status: agent.isWaiting ? 'waiting' : 'active',
      awaitingInput: agent.isWaiting,
    });
    if (agent.isWaiting) options.store.broadcast({ type: 'agentToolsClear', id });
  }

  function snapshot(): TaraSnapshot {
    return {
      status: state.status,
      agentId: ensureAvatar(),
      messages: state.messages.map((message) => ({ ...message })),
      error: state.error,
      activity,
    };
  }

  function stopProcess(): void {
    const active = child;
    if (!active) return;
    // Stop descendants too, including commands started while inspecting the project.
    const kill = (signal: NodeJS.Signals): void => {
      try {
        if (process.platform !== 'win32' && active.pid) process.kill(-active.pid, signal);
        else active.kill(signal);
      } catch {
        /* It may already have exited. */
      }
    };
    kill('SIGTERM');
    termination = setTimeout(() => kill('SIGKILL'), 1500);
    termination.unref();
  }

  function cancel(): void {
    if (!child || state.status !== 'running') return;
    state.status = 'cancelled';
    activity = 'Cancelled';
    stopProcess();
    avatarStatus();
    persist();
  }

  function start(prompt: string): void {
    const previous = { ...state, messages: [...state.messages] };
    state.messages.push({ role: 'user', text: prompt });
    state.messages = state.messages.slice(-MAX_MESSAGES);
    state.status = 'running';
    state.error = undefined;
    activity = 'Starting Tara';
    try {
      persist();
    } catch (error) {
      Object.assign(state, previous);
      throw error;
    }
    // Root policy flags also govern resume. Stdin prevents user text becoming CLI flags.
    const args = ['--sandbox', 'read-only', '--ask-for-approval', 'never', 'exec'];
    if (state.threadId) args.push('resume', '--json', '--skip-git-repo-check', state.threadId, '-');
    else args.push('--json', '--skip-git-repo-check', '-');
    let active: ChildProcessWithoutNullStreams;
    try {
      active = spawn(options.executable ?? codexExecutable(), args, {
        cwd,
        detached: process.platform !== 'win32',
        stdio: 'pipe',
        env: { ...process.env },
      });
    } catch {
      state.status = 'failed';
      state.error = 'Tara could not start Codex. Check that Codex is installed and signed in.';
      avatarStatus();
      persist();
      return;
    }
    child = active;
    avatarStatus();
    let buffer = '';
    let bytes = 0;
    let turnCompleted = false;
    let failed = false;
    let answered = false;
    const fail = (message: string): void => {
      failed = true;
      state.error = message;
      stopProcess();
    };
    const consume = (line: string): void => {
      if (state.status !== 'running' || !line.trim()) return;
      let event: unknown;
      try {
        event = JSON.parse(line);
      } catch {
        return;
      }
      if (!isRecord(event)) return;
      if (
        event.type === 'thread.started' &&
        typeof event.thread_id === 'string' &&
        /^[a-zA-Z0-9_-]{1,128}$/.test(event.thread_id)
      ) {
        state.threadId = event.thread_id;
        try {
          persist();
        } catch {
          fail('Tara could not save the conversation. Check available disk space.');
        }
      }
      if (event.type === 'turn.completed') turnCompleted = true;
      if (event.type === 'turn.failed' || event.type === 'error') {
        failed = true;
        state.error =
          'Codex could not complete this task. Check your Codex sign-in and connection, then try again.';
      }
      if (!isRecord(event.item)) return;
      const item = event.item;
      if (event.type === 'item.started')
        activity =
          item.type === 'command_execution' ? 'Inspecting the project' : 'Working on your task';
      if (
        event.type === 'item.completed' &&
        item.type === 'agent_message' &&
        typeof item.text === 'string'
      ) {
        answered = true;
        state.messages.push({ role: 'assistant', text: item.text.slice(0, MAX_TEXT) });
        state.messages = state.messages.slice(-MAX_MESSAGES);
        activity = 'Preparing the answer';
      }
    };
    active.stdout.setEncoding('utf8');
    active.stdout.on('data', (chunk: string) => {
      if (state.status !== 'running' || failed) return;
      bytes += Buffer.byteLength(chunk);
      if (bytes > MAX_OUTPUT) {
        fail('This task produced too much output. Try a smaller task.');
        return;
      }
      buffer += chunk;
      let newline: number;
      while ((newline = buffer.indexOf('\n')) >= 0) {
        consume(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
      }
    });
    // Drain diagnostics without publishing account details or command output.
    active.stderr.on('data', () => {});
    active.stdin.on('error', () => {});
    active.on('error', () => {
      failed = true;
      state.error = 'Tara could not start Codex. Check that Codex is installed and signed in.';
    });
    deadline = setTimeout(
      () => fail('This task reached the five-minute limit. Try a smaller task.'),
      options.timeoutMs ?? 300000,
    );
    deadline.unref();
    stopped = new Promise((resolve) => {
      active.once('close', (code) => {
        consume(buffer);
        clearTimeout(deadline);
        clearTimeout(termination);
        child = undefined;
        if (state.status === 'running') {
          state.status =
            code === 0 && turnCompleted && answered && !failed ? 'completed' : 'failed';
          if (state.status === 'failed' && !state.error)
            state.error = 'Tara ended before returning an answer. Try again.';
        }
        activity = state.status === 'completed' ? 'Ready for your next task' : undefined;
        avatarStatus();
        try {
          persist();
        } catch {
          state.error = 'The latest conversation could not be saved. Check available disk space.';
        }
        resolve();
      });
    });
    active.stdin.end(ROLE + prompt);
  }

  async function close(): Promise<void> {
    closing = true;
    try {
      cancel();
    } finally {
      await stopped;
    }
  }

  const auth = async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    if (!options.token || !bearerTokenValid(request.headers.authorization, options.token)) {
      await reply.code(401).send({ error: 'Unauthorized' });
      return;
    }
    const host = normalizeHostname(request.headers.host);
    if (
      !host ||
      !options.allowedHostnames.has(host) ||
      !isAllowedWebSocketOrigin(request.headers.origin, request.headers.host)
    )
      await reply.code(403).send({ error: 'Forbidden origin' });
  };
  app.addHook('onClose', close);
  ensureAvatar();
  app.get('/api/tara', { preHandler: auth }, async () => snapshot());
  app.post<{ Body: { prompt: string } }>(
    '/api/tara',
    {
      preHandler: auth,
      schema: {
        body: {
          type: 'object',
          additionalProperties: false,
          required: ['prompt'],
          properties: { prompt: { type: 'string', minLength: 1, maxLength: MAX_PROMPT } },
        },
      },
    },
    async (request, reply) => {
      if (!request.body.prompt.trim())
        return reply.code(400).send({ error: 'Enter a task for Tara.' });
      if (child || closing)
        return reply
          .code(409)
          .send({ error: 'Tara is already working. Wait or cancel the current task.' });
      try {
        start(request.body.prompt.trim());
      } catch {
        return reply
          .code(500)
          .send({ error: 'Tara could not save this task. Check available disk space.' });
      }
      return reply.code(202).send(snapshot());
    },
  );
  app.delete('/api/tara', { preHandler: auth }, async (_request, reply) => {
    try {
      cancel();
    } catch {
      return reply.code(500).send({ error: 'The task stopped, but its state could not be saved.' });
    }
    return snapshot();
  });
  return { snapshot, ensureAvatar, close };
}
