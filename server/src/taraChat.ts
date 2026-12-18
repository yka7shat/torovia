import { spawn } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

/**
 * Tara chat: answers a chat message with the Claude Code CLI already signed in
 * on this Mac (`claude -p`). Nothing else: no tools, no MCP servers, no saved
 * session, and it runs in an empty temporary folder, so a chat reply can read
 * or change nothing on disk. The conversation goes in through stdin, never as
 * command arguments, and no shell is used.
 */

export interface TaraChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export type TaraChatResult =
  | { ok: true; reply: string }
  | { ok: false; reason: 'not-installed' | 'not-signed-in' | 'busy' | 'failed'; detail?: string };

export const TARA_CHAT_TURNS_MAX = 40;
export const TARA_CHAT_TEXT_MAX = 12000;
/** Request body cap for the chat route: every turn at its longest, as JSON. */
export const TARA_CHAT_BODY_LIMIT = 1_048_576;
const TARA_CHAT_TIMEOUT_MS = 180_000;
const TARA_CHAT_CONCURRENT_MAX = 2;

const SYSTEM_PROMPT =
  'You are Tara, the assistant inside Torovia, an office where people watch and manage ' +
  'their AI agents. Answer the user directly and helpfully. Keep replies short unless ' +
  'asked for detail. You cannot run commands or read files from this chat.';

let running = 0;

/** The conversation as one prompt: earlier turns as a transcript, then the last message. */
export function taraPrompt(turns: TaraChatTurn[]): string {
  const last = turns[turns.length - 1];
  const earlier = turns.slice(0, -1);
  if (earlier.length === 0) return last.text;
  const transcript = earlier
    .map((turn) => `${turn.role === 'user' ? 'User' : 'Tara'}: ${turn.text}`)
    .join('\n\n');
  return `Conversation so far:\n\n${transcript}\n\nUser's new message:\n\n${last.text}`;
}

/** Valid turns from an untrusted request body, or null. */
export function parseTaraTurns(body: unknown): TaraChatTurn[] | null {
  if (!body || typeof body !== 'object') return null;
  const turns = (body as { turns?: unknown }).turns;
  if (!Array.isArray(turns) || turns.length === 0 || turns.length > TARA_CHAT_TURNS_MAX) {
    return null;
  }
  const parsed: TaraChatTurn[] = [];
  for (const turn of turns) {
    if (!turn || typeof turn !== 'object') return null;
    const { role, text } = turn as { role?: unknown; text?: unknown };
    if (role !== 'user' && role !== 'assistant') return null;
    if (typeof text !== 'string' || !text.trim() || text.length > TARA_CHAT_TEXT_MAX) return null;
    parsed.push({ role, text });
  }
  return parsed[parsed.length - 1].role === 'user' ? parsed : null;
}

/** What the CLI printed, as a result. Exported for tests. */
export function readClaudeOutput(
  code: number | null,
  stdout: string,
  stderr: string,
): TaraChatResult {
  try {
    const out = JSON.parse(stdout) as { is_error?: boolean; result?: unknown };
    if (!out.is_error && typeof out.result === 'string' && out.result.trim()) {
      return { ok: true, reply: out.result };
    }
    const message = typeof out.result === 'string' ? out.result : '';
    if (/log ?in|sign ?in|auth|api key/i.test(message)) {
      return { ok: false, reason: 'not-signed-in', detail: message };
    }
    return { ok: false, reason: 'failed', detail: message || `exit ${code}` };
  } catch {
    const text = `${stderr}\n${stdout}`.trim();
    if (/log ?in|sign ?in|auth|api key/i.test(text)) {
      return { ok: false, reason: 'not-signed-in', detail: text.slice(0, 300) };
    }
    return { ok: false, reason: 'failed', detail: text.slice(0, 300) || `exit ${code}` };
  }
}

export async function askTara(turns: TaraChatTurn[], command = 'claude'): Promise<TaraChatResult> {
  if (running >= TARA_CHAT_CONCURRENT_MAX) return { ok: false, reason: 'busy' };
  running++;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tara-chat-'));
  try {
    return await new Promise<TaraChatResult>((resolve) => {
      const child = spawn(
        command,
        [
          '-p',
          '--output-format',
          'json',
          '--tools',
          '',
          '--strict-mcp-config',
          '--no-session-persistence',
          '--system-prompt',
          SYSTEM_PROMPT,
        ],
        { cwd: dir, stdio: ['pipe', 'pipe', 'pipe'], timeout: TARA_CHAT_TIMEOUT_MS },
      );
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString()));
      child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString()));
      child.on('error', (err: NodeJS.ErrnoException) =>
        resolve(
          err.code === 'ENOENT'
            ? { ok: false, reason: 'not-installed' }
            : { ok: false, reason: 'failed', detail: err.message },
        ),
      );
      child.on('close', (code) => resolve(readClaudeOutput(code, stdout, stderr)));
      child.stdin.on('error', () => {});
      child.stdin.end(taraPrompt(turns));
    });
  } finally {
    running--;
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
