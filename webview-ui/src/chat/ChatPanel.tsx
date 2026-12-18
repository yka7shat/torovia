import './chat.css';

import { useEffect, useRef, useState } from 'react';

import { UiIcon } from '../hq/UiIcon.js';
import { useOnlyPopup } from '../hq/useOnlyPopup.js';
import { usePopoverDismiss } from '../hq/usePopoverDismiss.js';
import {
  AGENT_REPLY_EVENT,
  AGENT_TASK_EVENT,
  type AgentReplyDetail,
  type AgentTaskDetail,
} from '../office3d/officeEvents.js';
import { askTara, replyProblem } from './chatApi.js';
import {
  CHAT_FILE_COUNT,
  CHAT_FILE_LIMIT,
  CHAT_MESSAGE_LIMIT,
  CHAT_STORAGE_KEY,
  type ChatFile,
  type ChatState,
  type ChatThread,
  chatTurns,
  initialChatState,
  newThread,
  parseChatState,
  saveOutgoing,
  saveReply,
  sonnetTask,
} from './chatState.js';
import { MessageText } from './MessageText.js';

const providerName = { chatgpt: 'ChatGPT', claude: 'Claude' };

/** Starting points on an empty chat: a click fills the message box. */
/** Round 11: a few short starters, shown as chips under a plain greeting. */
const SUGGESTIONS = [
  { title: 'Plan my day', prompt: 'Plan my day from my open tasks.' },
  { title: 'Fix a bug', prompt: 'Find and fix the bug where ' },
  { title: "Review today's code", prompt: "Review today's code changes and list any problems." },
];

/** A greeting by the time of day. */
function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return 'Working late?';
  if (hour < 12) return 'Good morning.';
  if (hour < 18) return 'Good afternoon.';
  return 'Good evening.';
}

function readState(): ChatState {
  try {
    return parseChatState(localStorage.getItem(CHAT_STORAGE_KEY)) ?? initialChatState();
  } catch {
    return initialChatState();
  }
}
function readFile(file: File): Promise<ChatFile> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () =>
      reject(new Error(`Could not read ${file.name}. Try attaching it again.`));
    reader.onload = () =>
      resolve({
        id: crypto.randomUUID(),
        name: file.name,
        size: file.size,
        type: file.type,
        data: String(reader.result),
      });
    reader.readAsDataURL(file);
  });
}
function FileChip({ file, onRemove }: { file: ChatFile; onRemove?: () => void }) {
  return (
    <div className="chat-file">
      <span aria-hidden="true">▤</span>
      <span>
        <strong>{file.name}</strong>
        <small>{Math.max(1, Math.round(file.size / 1024))} KB · on this device</small>
      </span>
      {onRemove && (
        <button type="button" aria-label={`Remove ${file.name}`} onClick={onRemove}>
          ×
        </button>
      )}
    </div>
  );
}

export function ChatPanel({ onClose }: { onClose?: () => void }) {
  const [state, setState] = useState<ChatState>(readState);
  // Round 11: the conversation Sonnet's answers go to (the last one that gave it a task).
  const sonnetThread = useRef<string | null>(null);
  useEffect(() => {
    const onReply = (event: Event) => {
      const { author, text } = (event as CustomEvent<AgentReplyDetail>).detail;
      setState((current) => {
        const target = current.threads.some((item) => item.id === sonnetThread.current)
          ? sonnetThread.current
          : current.activeId;
        return {
          ...current,
          threads: current.threads.map((item) =>
            item.id === target ? saveReply(item, text, author) : item,
          ),
        };
      });
    };
    window.addEventListener(AGENT_REPLY_EVENT, onReply);
    return () => window.removeEventListener(AGENT_REPLY_EVENT, onReply);
  }, []);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [connectionOpen, setConnectionOpen] = useState(false);
  const [popup, setPopup] = useState<'tools' | 'models' | null>(null);
  const popupRoot = useRef<HTMLDivElement>(null);
  const toolsTrigger = useRef<HTMLButtonElement>(null);
  const modelTrigger = useRef<HTMLButtonElement>(null);
  usePopoverDismiss(
    popup !== null,
    popupRoot,
    () => setPopup(null),
    popup === 'tools' ? toolsTrigger : modelTrigger,
  );
  const historyPanel = useRef<HTMLDivElement>(null);
  const historyTrigger = useRef<HTMLButtonElement>(null);
  const connectionPanel = useRef<HTMLElement>(null);
  const connectionTrigger = useRef<HTMLButtonElement>(null);
  usePopoverDismiss(historyOpen, historyPanel, () => setHistoryOpen(false), historyTrigger);
  useOnlyPopup(popup !== null, () => setPopup(null));
  useOnlyPopup(historyOpen, () => setHistoryOpen(false));
  useOnlyPopup(connectionOpen, () => setConnectionOpen(false));
  usePopoverDismiss(
    connectionOpen,
    connectionPanel,
    () => setConnectionOpen(false),
    connectionTrigger,
  );
  const [error, setError] = useState('');
  const [storageError, setStorageError] = useState('');
  const [notice, setNotice] = useState('');
  const [attaching, setAttaching] = useState(false);
  // The conversation Tara is answering right now (null: none).
  const [waitingFor, setWaitingFor] = useState<string | null>(null);
  // How the last request to Claude went, for the Model connections panel.
  const [claudeStatus, setClaudeStatus] = useState<'unknown' | 'ok' | 'problem'>('unknown');
  const input = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const thread = state.threads.find((item) => item.id === state.activeId)!;

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(state));
      setStorageError('');
    } catch {
      setStorageError(
        'Device storage is full or unavailable. This chat is only in memory; export it before leaving.',
      );
    }
  }, [state]);
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key !== CHAT_STORAGE_KEY) return;
      const next = parseChatState(event.newValue);
      if (next) setState(next);
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  useEffect(() => {
    if (thread.messages.length) end.current?.scrollIntoView({ block: 'nearest' });
    else if (transcript.current) transcript.current.scrollTop = 0;
  }, [thread.id, thread.messages.length]);
  useEffect(() => {
    if (!input.current) return;
    input.current.style.height = 'auto';
    input.current.style.height = `${Math.min(190, Math.max(72, input.current.scrollHeight))}px`;
  }, [thread.draft, thread.id]);

  function patch(update: Partial<ChatThread>) {
    setState((current) => ({
      ...current,
      threads: current.threads.map((item) =>
        item.id === thread.id ? { ...item, ...update } : item,
      ),
    }));
  }
  function startChat() {
    if (state.threads.length >= 30) {
      setError('Local history is full. Continue in an existing conversation or export your work.');
      return;
    }
    const next = newThread(thread.provider);
    setState((current) => ({ ...current, activeId: next.id, threads: [next, ...current.threads] }));
    setHistoryOpen(false);
    setNotice('');
    setError('');
    input.current?.focus();
  }
  function submit() {
    if (attaching || waitingFor || (!thread.draft.trim() && !thread.files.length)) return;
    if (thread.messages.length >= 99) {
      setError('This conversation has 100 messages. Start a new chat to continue.');
      return;
    }
    const sent = saveOutgoing(thread);
    setState((current) => ({
      ...current,
      threads: current.threads.map((item) => (item.id === thread.id ? sent : item)),
    }));
    setError('');
    input.current?.focus();
    // Round 11: "@Sonnet ..." is a task for the office's own agent.
    const task = sonnetTask(thread.draft);
    if (task) {
      const detail: AgentTaskDetail = { task, accepted: false, room: null, queued: 0 };
      window.dispatchEvent(new CustomEvent(AGENT_TASK_EVENT, { detail }));
      if (!detail.accepted) {
        setNotice('Sonnet is in the 3D office. Open the office to give it tasks.');
        return;
      }
      sonnetThread.current = sent.id;
      const where = detail.room ? `Heading to ${detail.room}, then I'll get on it.` : 'On it.';
      const note = detail.queued
        ? `Got it. I'll start this after ${detail.queued === 1 ? 'my current task' : `${detail.queued} other tasks`}.`
        : where;
      setState((current) => ({
        ...current,
        threads: current.threads.map((item) =>
          item.id === sent.id ? saveReply(item, note, 'Sonnet') : item,
        ),
      }));
      return;
    }
    if (thread.provider !== 'claude') {
      setNotice('ChatGPT is not connected yet. Choose Claude in the model menu to get a reply.');
      return;
    }
    const turns = chatTurns(sent);
    if (!turns.length) {
      setNotice('Tara reads text only for now; files stay on this device.');
      return;
    }
    setNotice(thread.files.length ? 'Files stay on this device; Tara reads the text only.' : '');
    setWaitingFor(thread.id);
    void askTara(turns).then((result) => {
      setWaitingFor(null);
      if (result.ok) {
        setClaudeStatus('ok');
        setState((current) => ({
          ...current,
          threads: current.threads.map((item) =>
            item.id === sent.id ? saveReply(item, result.reply) : item,
          ),
        }));
      } else {
        setClaudeStatus('problem');
        setError(replyProblem(result));
      }
    });
  }
  async function attach(files: FileList | File[]) {
    const incoming = Array.from(files);
    if (!incoming.length) return;
    if (incoming.length + thread.files.length > CHAT_FILE_COUNT) {
      setError('Attach up to 4 files per message.');
      return;
    }
    if (incoming.some((file) => file.size > CHAT_FILE_LIMIT)) {
      setError('For this local preview, each file must be 500 KB or smaller.');
      return;
    }
    setAttaching(true);
    setError('');
    const targetId = thread.id;
    try {
      const added = await Promise.all(incoming.map(readFile));
      setState((current) => ({
        ...current,
        threads: current.threads.map((item) =>
          item.id === targetId
            ? { ...item, files: [...item.files, ...added].slice(0, CHAT_FILE_COUNT) }
            : item,
        ),
      }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not attach these files.');
    } finally {
      setAttaching(false);
    }
  }
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice('Message copied.');
    } catch {
      setError('Could not copy. Select the message text and copy it manually.');
    }
  }
  function exportChat() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(thread, null, 2)], { type: 'application/json' }),
    );
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'tara-hq-conversation.json';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className="chat-panel" aria-label="AI chat">
      <header className="chat-toolbar">
        <button
          ref={historyTrigger}
          className="chat-history-button"
          aria-label="Conversation history"
          aria-expanded={historyOpen}
          onClick={() => setHistoryOpen(!historyOpen)}
        >
          <UiIcon name="history" />
        </button>
        <div className="chat-title">
          <strong>{thread.title}</strong>
        </div>
        <button onClick={startChat} aria-label="New chat" title="New chat">
          <UiIcon name="newChat" />
        </button>
        {onClose && (
          <button aria-label="Close chat" onClick={onClose}>
            <UiIcon name="close" />
          </button>
        )}
      </header>
      {historyOpen && (
        <div ref={historyPanel} className="chat-history" aria-label="Saved conversations">
          <header>
            <strong>Your conversations</strong>
            <small>Saved on this device</small>
            <button onClick={exportChat}>Export current chat</button>
          </header>
          {state.threads.map((item) => (
            <button
              key={item.id}
              aria-current={item.id === thread.id ? 'true' : undefined}
              onClick={() => {
                setState((current) => ({ ...current, activeId: item.id }));
                setHistoryOpen(false);
                setNotice('');
                setError('');
              }}
            >
              <strong>{item.title}</strong>
              <span>
                {providerName[item.provider]} · {item.messages.length} messages
                {item.draft ? ' · draft' : ''}
              </span>
            </button>
          ))}
        </div>
      )}
      <div ref={transcript} className="chat-transcript" role="log" aria-label="Chat messages">
        {!thread.messages.length ? (
          <div className="chat-welcome">
            <h2>{greeting()}</h2>
            <p>What should the team work on?</p>
            <div className="chat-suggestions">
              {SUGGESTIONS.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => {
                    patch({ draft: item.prompt });
                    input.current?.focus();
                  }}
                >
                  {item.title}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="chat-messages">
            {thread.messages.map((message) =>
              message.role === 'assistant' ? (
                <article className="chat-assistant-row" key={message.id}>
                  <span className="chat-avatar" aria-hidden="true">
                    {(message.author ?? 'Tara').charAt(0)}
                  </span>
                  <div className="chat-reply">
                    <MessageText text={message.text} onCopy={(text) => void copy(text)} />
                    <footer className="chat-message-actions">
                      <span>
                        {message.author ?? 'Tara'} ·{' '}
                        {message.author ? 'Sonnet with web search' : providerName[message.provider]}
                      </span>
                      <button
                        onClick={() => void copy(message.text)}
                        aria-label="Copy reply"
                        title="Copy"
                      >
                        <UiIcon name="copy" size={15} />
                      </button>
                    </footer>
                  </div>
                </article>
              ) : (
                <article className="chat-message chat-message-user" key={message.id}>
                  <div className="chat-bubble">
                    {message.text && (
                      <MessageText text={message.text} onCopy={(text) => void copy(text)} />
                    )}
                    {message.files.map((file) => (
                      <FileChip key={file.id} file={file} />
                    ))}
                  </div>
                  <footer className="chat-message-actions">
                    <span>You · {providerName[message.provider]}</span>
                    <button
                      onClick={() => void copy(message.text)}
                      disabled={!message.text}
                      aria-label="Copy message"
                      title="Copy"
                    >
                      <UiIcon name="copy" size={15} />
                    </button>
                    <button
                      onClick={() => {
                        patch({ draft: message.text, files: message.files });
                        input.current?.focus();
                      }}
                      aria-label="Reuse message"
                      title="Edit and resend"
                    >
                      <UiIcon name="edit" size={15} />
                    </button>
                  </footer>
                </article>
              ),
            )}
            {waitingFor === thread.id && (
              <div className="chat-assistant-row" role="status">
                <span className="chat-avatar" aria-hidden="true">
                  T
                </span>
                <p>Tara is thinking…</p>
              </div>
            )}
          </div>
        )}
        <div ref={end} />
      </div>
      {connectionOpen && (
        <aside ref={connectionPanel} className="chat-connection" aria-label="Model connections">
          <header>
            <strong>Model connections</strong>
            <button aria-label="Close model connections" onClick={() => setConnectionOpen(false)}>
              <UiIcon name="close" />
            </button>
          </header>
          <p>
            Tara answers with Claude Code, signed in on this Mac. To set it up once: open Terminal,
            type <code>claude</code>, press Return and sign in. Chats are saved on this device; only
            the text is sent to Claude.
          </p>
          <div>
            <span>Claude (Claude Code on this Mac)</span>
            <small>
              {claudeStatus === 'ok'
                ? 'Connected'
                : claudeStatus === 'problem'
                  ? 'Needs setup'
                  : 'Ready when you send'}
            </small>
          </div>
          <div>
            <span>ChatGPT</span>
            <small>Not connected yet</small>
          </div>
        </aside>
      )}
      <div className="chat-bottom">
        {(error || storageError) && (
          <p className="chat-error" role="alert">
            {error || storageError}
          </p>
        )}
        <p className="chat-notice" role="status">
          {notice}
        </p>
        <form
          className="chat-composer"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            if (!attaching) void attach(event.dataTransfer.files);
          }}
        >
          {thread.files.length > 0 && (
            <div className="chat-draft-files">
              {thread.files.map((file) => (
                <FileChip
                  key={file.id}
                  file={file}
                  onRemove={() =>
                    patch({ files: thread.files.filter((item) => item.id !== file.id) })
                  }
                />
              ))}
            </div>
          )}
          <label className="chat-sr-only" htmlFor="hq-chat-message">
            Message
          </label>
          <textarea
            id="hq-chat-message"
            ref={input}
            value={thread.draft}
            maxLength={CHAT_MESSAGE_LIMIT}
            placeholder="Message Tara, or @Sonnet for a task…"
            onChange={(event) => patch({ draft: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                submit();
              }
            }}
          />
          <div ref={popupRoot} className="chat-composer-actions">
            <input
              ref={fileInput}
              type="file"
              multiple
              hidden
              aria-label="Attach files"
              onChange={(event) => {
                if (event.target.files) void attach(event.target.files);
                event.target.value = '';
              }}
            />
            <button
              ref={toolsTrigger}
              type="button"
              className="chat-attach"
              onClick={() => setPopup(popup === 'tools' ? null : 'tools')}
              disabled={attaching}
              aria-label="Add files and tools"
              aria-haspopup="dialog"
              aria-expanded={popup === 'tools'}
            >
              <UiIcon name="plus" size={21} />
            </button>
            {popup === 'tools' && (
              <div
                className="chat-tools-menu ui-popover"
                role="dialog"
                aria-label="Files and tools"
              >
                <button
                  type="button"
                  onClick={() => {
                    setPopup(null);
                    fileInput.current?.click();
                  }}
                >
                  <UiIcon name="file" />
                  <span>
                    Add files<small>Up to 4 files, 500 KB each</small>
                  </span>
                </button>
                <button type="button" disabled>
                  <UiIcon name="skills" />
                  <span>Skills</span>
                  <small>Coming later</small>
                </button>
                <div className="ui-menu-separator" />
                <button
                  type="button"
                  onClick={() => {
                    setPopup(null);
                    setConnectionOpen(true);
                  }}
                >
                  <UiIcon name="dots" />
                  <span>Model connections</span>
                </button>
              </div>
            )}
            <button
              ref={modelTrigger}
              type="button"
              className="chat-model-button"
              aria-label="Choose model"
              title={`Tara, using ${providerName[thread.provider]}`}
              aria-haspopup="dialog"
              aria-expanded={popup === 'models'}
              onClick={() => setPopup(popup === 'models' ? null : 'models')}
            >
              {/* Tara HQ: one name in the composer; the engine is in the menu. */}
              Tara
              <UiIcon name="chevron" size={15} />
            </button>
            {popup === 'models' && (
              <div
                className="chat-model-menu ui-popover"
                role="dialog"
                aria-label="Choose chat model"
              >
                <p>Tara runs on</p>
                {(['chatgpt', 'claude'] as const).map((id) => (
                  <button
                    type="button"
                    key={id}
                    aria-pressed={thread.provider === id}
                    onClick={() => {
                      patch({ provider: id });
                      setPopup(null);
                      modelTrigger.current?.focus();
                    }}
                  >
                    <span>
                      {providerName[id]}
                      <small>
                        {id === 'claude' ? 'Claude Code on this Mac' : 'Not connected yet'}
                      </small>
                    </span>
                    {thread.provider === id && <UiIcon name="check" size={17} />}
                  </button>
                ))}
              </div>
            )}
            <button
              className="chat-send"
              type="submit"
              aria-label="Send message"
              title="Send to Tara"
              disabled={!!waitingFor || attaching || (!thread.draft.trim() && !thread.files.length)}
            >
              <UiIcon name="arrow" size={19} />
            </button>
          </div>
        </form>
        <div className="chat-composer-hint">
          <span>
            Runs on this Mac.{' '}
            <button
              ref={connectionTrigger}
              type="button"
              onClick={() => setConnectionOpen(!connectionOpen)}
            >
              Connections
            </button>
          </span>
        </div>
      </div>
    </section>
  );
}

export function MobileChat() {
  const [open, setOpen] = useState(false);
  return open ? (
    <div className="chat-mobile">
      <ChatPanel onClose={() => setOpen(false)} />
    </div>
  ) : (
    <button className="chat-mobile-launcher" onClick={() => setOpen(true)}>
      <UiIcon name="newChat" size={18} /> Chat with Tara
    </button>
  );
}
