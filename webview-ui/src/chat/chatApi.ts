import { serverToken } from '../transport/serverToken.js';

/**
 * Asks the office server for Tara's reply. The server runs the Claude Code CLI
 * that is signed in on this Mac (server/src/taraChat.ts); this page only sends
 * the conversation's text with the token it was opened with.
 */

export type TaraReply =
  | { ok: true; reply: string }
  | {
      ok: false;
      reason: 'not-installed' | 'not-signed-in' | 'busy' | 'failed' | 'no-server';
      detail?: string;
    };

export async function askTara(
  turns: Array<{ role: 'user' | 'assistant'; text: string }>,
): Promise<TaraReply> {
  if (!serverToken) return { ok: false, reason: 'no-server' };
  try {
    const res = await fetch('/api/tara/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${serverToken}` },
      body: JSON.stringify({ turns }),
    });
    if (res.status === 401) return { ok: false, reason: 'no-server' };
    if (res.status === 404) return { ok: false, reason: 'no-server' };
    return (await res.json()) as TaraReply;
  } catch (err) {
    return {
      ok: false,
      reason: 'failed',
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Round 11: an office agent does a task (Sonnet with web search, on the server). */
export async function runAgentTask(task: string): Promise<TaraReply> {
  if (!serverToken) return { ok: false, reason: 'no-server' };
  try {
    const res = await fetch('/api/tara/task', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${serverToken}` },
      body: JSON.stringify({ task }),
    });
    if (res.status === 401 || res.status === 404) return { ok: false, reason: 'no-server' };
    return (await res.json()) as TaraReply;
  } catch (err) {
    return {
      ok: false,
      reason: 'failed',
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

/** What to tell the user when no reply came, in plain words. */
export function replyProblem(result: Exclude<TaraReply, { ok: true }>): string {
  switch (result.reason) {
    case 'not-installed':
      return 'Claude Code is not installed on this Mac. Install it, sign in once in Terminal with "claude", then send again.';
    case 'not-signed-in':
      return 'Claude Code is not signed in. Open Terminal, run "claude", sign in, then send again.';
    case 'busy':
      return 'Tara is still answering two other messages. Try again in a moment.';
    case 'no-server':
      return 'This page is not connected to your Tara HQ office. Open it from the Tara HQ launcher.';
    default:
      return `Tara could not answer${result.detail ? `: ${result.detail}` : '.'}`;
  }
}
