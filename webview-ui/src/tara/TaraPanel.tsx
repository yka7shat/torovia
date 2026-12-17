import './tara.css';

import { useEffect, useRef, useState } from 'react';

import type { TaraSnapshot } from '../../../core/src/tara.js';
import { Button } from '../components/ui/Button.js';
import type { OfficeState } from '../office/engine/officeState.js';
import { serverToken } from '../transport/serverToken.js';

const statusText = {
  idle: 'Ready for your task',
  running: 'Working',
  completed: 'Task complete',
  failed: 'Task failed',
  cancelled: 'Task stopped',
};

async function request(method = 'GET', body?: { prompt: string }): Promise<TaraSnapshot> {
  const response = await fetch('/api/tara', {
    method,
    headers: {
      Authorization: `Bearer ${serverToken ?? ''}`,
      'Content-Type': 'application/json',
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error('Open your private office link to give Tara tasks.');
    }
    const detail = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(detail?.error ?? 'Could not reach Tara. Try again.');
  }
  return response.json() as Promise<TaraSnapshot>;
}

export function TaraPanel({
  officeState,
  initiallyOpen = true,
}: {
  officeState: OfficeState;
  initiallyOpen?: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const [snapshot, setSnapshot] = useState<TaraSnapshot | null>(null);
  const [prompt, setPrompt] = useState('');
  const [error, setError] = useState('');
  const [connectionError, setConnectionError] = useState('');
  const [sending, setSending] = useState(false);
  const requestVersion = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  const busy = sending || snapshot?.status === 'running';

  useEffect(() => {
    if (!serverToken) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const version = requestVersion.current;
        const next = await request();
        if (disposed) return;
        if (version !== requestVersion.current) {
          timer = setTimeout(() => void refresh(), 1200);
          return;
        }
        setSnapshot(next);
        setConnectionError('');
        officeState.setTeamInfo(next.agentId, undefined, 'Tara', true, undefined, undefined);
      } catch (reason) {
        if (!disposed)
          setConnectionError(reason instanceof Error ? reason.message : 'Connection failed.');
      }
      if (!disposed) timer = setTimeout(() => void refresh(), 1200);
    }
    void refresh();
    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, [officeState]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [snapshot?.messages.length, snapshot?.status, open]);

  async function submit() {
    if (!prompt.trim() || busy) return;
    requestVersion.current++;
    setSending(true);
    setError('');
    try {
      const next = await request('POST', { prompt: prompt.trim() });
      requestVersion.current++;
      setSnapshot(next);
      setPrompt('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not send task.');
    } finally {
      setSending(false);
    }
  }

  async function stop() {
    requestVersion.current++;
    setSending(true);
    try {
      const next = await request('DELETE');
      requestVersion.current++;
      setSnapshot(next);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not stop task.');
    } finally {
      setSending(false);
    }
  }

  if (!open) {
    return (
      <Button className="tara-launcher" onClick={() => setOpen(true)}>
        Tara · Manager
      </Button>
    );
  }

  return (
    <section className="tara-panel" aria-label="Tara manager">
      <header className="tara-header">
        <div>
          <strong>Tara</strong>
          <span>Manager</span>
        </div>
        <Button size="sm" aria-label="Minimize Tara" onClick={() => setOpen(false)}>
          −
        </Button>
      </header>
      <div className="tara-status" role="status">
        <i className={busy ? 'tara-dot tara-dot-working' : 'tara-dot'} />
        {!serverToken
          ? 'Private link required'
          : snapshot
            ? statusText[snapshot.status]
            : 'Connecting'}
      </div>
      <div className="tara-messages" role="log" aria-label="Conversation with Tara">
        {!snapshot?.messages.length && (
          <div className="tara-welcome">
            <p>
              Give me a goal. I’ll help you break it into tasks, review your project, and decide
              what comes next.
            </p>
            <p className="tara-note">
              Connected through your ChatGPT account. This first version can read and plan.
            </p>
            <Button
              size="sm"
              disabled={!serverToken}
              onClick={() =>
                setPrompt(
                  'Introduce yourself as Tara, my manager, and suggest three useful tasks you can help me with. Keep it short.',
                )
              }
            >
              Introduce yourself
            </Button>
          </div>
        )}
        {snapshot?.messages.map((message, index) => (
          <article key={index} className={`tara-message tara-message-${message.role}`}>
            <span>{message.role === 'user' ? 'You' : 'Tara'}</span>
            <p>{message.text}</p>
          </article>
        ))}
        {busy && (
          <p className="tara-activity">{snapshot?.activity || 'Tara is working on your task…'}</p>
        )}
        <div ref={endRef} />
      </div>
      {(error || connectionError || snapshot?.error) && (
        <p className="tara-error" role="alert">
          {error || connectionError || snapshot?.error}
        </p>
      )}
      {!serverToken && (
        <p className="tara-error">Open your private office link to give Tara tasks.</p>
      )}
      <form
        className="tara-compose"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <label htmlFor="tara-task">Give Tara a task</label>
        <textarea
          id="tara-task"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="What should we work on?"
          maxLength={12000}
          rows={3}
          disabled={!serverToken || busy}
        />
        <div className="tara-actions">
          <span>ChatGPT connection</span>
          {snapshot?.status === 'running' ? (
            <Button size="sm" disabled={sending} onClick={() => void stop()} type="button">
              Stop task
            </Button>
          ) : (
            <Button
              variant="accent"
              size="sm"
              type="submit"
              disabled={!serverToken || busy || !prompt.trim()}
            >
              Send task
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}
