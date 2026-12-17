import './chat.css';

import { useEffect, useRef, useState } from 'react';

import {
  CHAT_FILE_COUNT,
  CHAT_FILE_LIMIT,
  CHAT_MESSAGE_LIMIT,
  CHAT_STORAGE_KEY,
  type ChatFile,
  type ChatProvider,
  type ChatState,
  type ChatThread,
  initialChatState,
  newThread,
  parseChatState,
  saveOutgoing,
} from './chatState.js';

const providerName = { chatgpt: 'ChatGPT', claude: 'Claude' };
const ideas = [
  ['Plan a project', 'Help me turn this project idea into a clear, practical plan:\n'],
  ['Think it through', 'Help me think through this idea and its tradeoffs:\n'],
  ['Write a first draft', 'Help me write a first draft of:\n'],
] as const;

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
  const [historyOpen, setHistoryOpen] = useState(false);
  const [connectionOpen, setConnectionOpen] = useState(false);
  const [error, setError] = useState('');
  const [storageError, setStorageError] = useState('');
  const [notice, setNotice] = useState('');
  const [attaching, setAttaching] = useState(false);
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
    if (attaching || (!thread.draft.trim() && !thread.files.length)) return;
    if (thread.messages.length >= 100) {
      setError('This conversation has 100 messages. Start a new chat to continue.');
      return;
    }
    setState((current) => ({
      ...current,
      threads: current.threads.map((item) => (item.id === thread.id ? saveOutgoing(item) : item)),
    }));
    setNotice('Message added to this preview. Connect a model to receive an AI reply.');
    setError('');
    input.current?.focus();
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
          className="chat-history-button"
          aria-label="Conversation history"
          aria-expanded={historyOpen}
          onClick={() => setHistoryOpen(!historyOpen)}
        >
          <span aria-hidden="true">☷</span>
        </button>
        <div>
          <strong>{thread.title}</strong>
          <span>{providerName[thread.provider]} · local preview</span>
        </div>
        <button onClick={startChat} aria-label="New chat" title="New chat">
          ＋
        </button>
        {onClose && (
          <button aria-label="Close chat" onClick={onClose}>
            ×
          </button>
        )}
      </header>
      {historyOpen && (
        <div className="chat-history" aria-label="Saved conversations">
          <header>
            <strong>Your conversations</strong>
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
            <span className="chat-emblem" aria-hidden="true">
              ✳
            </span>
            <h2>
              What are we
              <br />
              working on?
            </h2>
            <p>
              One conversation. Your choice of model.
              <br />A little room to think, right beside your office.
            </p>
            <div className="chat-starters">
              {ideas.map(([label, draft]) => (
                <button
                  key={label}
                  onClick={() => {
                    patch({ draft });
                    input.current?.focus();
                  }}
                >
                  {label}
                  <span aria-hidden="true">↗</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="chat-messages">
            {thread.messages.map((message) => (
              <article className="chat-message" key={message.id}>
                <header>
                  <span>You</span>
                  <small>{providerName[message.provider]}</small>
                </header>
                {message.text && <p>{message.text}</p>}
                {message.files.map((file) => (
                  <FileChip key={file.id} file={file} />
                ))}
                <footer>
                  <span>Saved locally · not sent</span>
                  <button
                    onClick={() => void copy(message.text)}
                    disabled={!message.text}
                    aria-label="Copy message"
                  >
                    Copy
                  </button>
                  <button
                    onClick={() => {
                      patch({ draft: message.text, files: message.files });
                      input.current?.focus();
                    }}
                    aria-label="Reuse message"
                  >
                    Reuse
                  </button>
                </footer>
              </article>
            ))}
            <div className="chat-connect-prompt">
              <span aria-hidden="true">◇</span>
              <div>
                <strong>Ready for a model connection</strong>
                <p>
                  Your messages are here. AI replies will appear in this conversation once a
                  provider is connected.
                </p>
              </div>
            </div>
          </div>
        )}
        <div ref={end} />
      </div>
      {connectionOpen && (
        <aside className="chat-connection" aria-label="Model connections">
          <header>
            <strong>Model connections</strong>
            <button aria-label="Close model connections" onClick={() => setConnectionOpen(false)}>
              ×
            </button>
          </header>
          <p>
            ChatGPT and Claude connections are the next step. This preview saves chats and
            attachments on this device without contacting either provider.
          </p>
          <div>
            <span>ChatGPT</span>
            <small>Not connected</small>
          </div>
          <div>
            <span>Claude</span>
            <small>Not connected</small>
          </div>
        </aside>
      )}
      <div className="chat-bottom">
        <div className="chat-preview-note">
          <span className="chat-hollow-dot" />
          <span>Local preview</span>
          <button onClick={() => setConnectionOpen(!connectionOpen)}>Model connections</button>
        </div>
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
            placeholder={`Message ${providerName[thread.provider]}…`}
            onChange={(event) => patch({ draft: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                submit();
              }
            }}
          />
          <div className="chat-composer-actions">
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
              type="button"
              className="chat-attach"
              onClick={() => fileInput.current?.click()}
              disabled={attaching}
              aria-label="Add files"
              title="Add up to 4 files, 500 KB each"
            >
              {attaching ? '…' : '+'}
            </button>
            <label className="chat-model">
              <span className="chat-sr-only">Chat model</span>
              <span
                className={`chat-provider-mark chat-provider-${thread.provider}`}
                aria-hidden="true"
              >
                {thread.provider === 'chatgpt' ? '◉' : '✳'}
              </span>
              <select
                aria-label="Chat model"
                value={thread.provider}
                onChange={(event) => patch({ provider: event.target.value as ChatProvider })}
              >
                <option value="chatgpt">ChatGPT</option>
                <option value="claude">Claude</option>
              </select>
            </label>
            <button
              className="chat-send"
              type="submit"
              aria-label="Send message"
              title="Save message in this local preview"
              disabled={attaching || (!thread.draft.trim() && !thread.files.length)}
            >
              <span aria-hidden="true">↑</span>
            </button>
          </div>
        </form>
        <div className="chat-composer-hint">
          <span>Enter to send · Shift + Enter for a new line</span>
          <span>Not connected</span>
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
      Chat <span aria-hidden="true">↗</span>
    </button>
  );
}
