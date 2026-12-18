export type ChatProvider = 'chatgpt' | 'claude';
export interface ChatFile {
  id: string;
  name: string;
  size: number;
  type: string;
  data: string;
}
export interface ChatMessage {
  id: string;
  text: string;
  files: ChatFile[];
  provider: ChatProvider;
  createdAt: number;
  /** 'assistant' for Tara's replies; absent for the user's own messages. */
  role?: 'assistant';
  /** Who wrote a reply when it isn't Tara (an office agent, such as 'Sonnet'). */
  author?: string;
}
export interface ChatThread {
  id: string;
  title: string;
  provider: ChatProvider;
  draft: string;
  files: ChatFile[];
  messages: ChatMessage[];
}
export interface ChatState {
  version: 1;
  activeId: string;
  threads: ChatThread[];
}
export const CHAT_STORAGE_KEY = 'tara-hq.chat.v1';
export const CHAT_FILE_LIMIT = 512000;
export const CHAT_FILE_COUNT = 4;
export const CHAT_MESSAGE_LIMIT = 12000;
/** Tara's replies may run longer than what the user types. */
export const CHAT_REPLY_LIMIT = 48000;

export function newThread(provider: ChatProvider = 'claude'): ChatThread {
  return {
    id: crypto.randomUUID(),
    title: 'New conversation',
    provider,
    draft: '',
    files: [],
    messages: [],
  };
}
export function initialChatState(): ChatState {
  const thread = newThread();
  return { version: 1, activeId: thread.id, threads: [thread] };
}
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function provider(value: unknown): value is ChatProvider {
  return value === 'chatgpt' || value === 'claude';
}
function files(value: unknown): value is ChatFile[] {
  return (
    Array.isArray(value) &&
    value.length <= CHAT_FILE_COUNT &&
    value.every(
      (file: unknown) =>
        record(file) &&
        typeof file.id === 'string' &&
        typeof file.name === 'string' &&
        typeof file.type === 'string' &&
        typeof file.size === 'number' &&
        file.size >= 0 &&
        file.size <= CHAT_FILE_LIMIT &&
        typeof file.data === 'string' &&
        file.data.length <= CHAT_FILE_LIMIT * 1.5 &&
        file.data.startsWith('data:'),
    )
  );
}
export function parseChatState(raw: string | null): ChatState | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (
      !record(value) ||
      value.version !== 1 ||
      typeof value.activeId !== 'string' ||
      !Array.isArray(value.threads) ||
      !value.threads.length ||
      value.threads.length > 30
    )
      return null;
    const valid = value.threads.every(
      (thread: unknown) =>
        record(thread) &&
        typeof thread.id === 'string' &&
        typeof thread.title === 'string' &&
        provider(thread.provider) &&
        typeof thread.draft === 'string' &&
        thread.draft.length <= CHAT_MESSAGE_LIMIT &&
        files(thread.files) &&
        Array.isArray(thread.messages) &&
        thread.messages.length <= 100 &&
        thread.messages.every(
          (message: unknown) =>
            record(message) &&
            typeof message.id === 'string' &&
            typeof message.text === 'string' &&
            (message.role === undefined || message.role === 'assistant') &&
            (message.author === undefined ||
              (typeof message.author === 'string' && message.author.length <= 40)) &&
            message.text.length <=
              (message.role === 'assistant' ? CHAT_REPLY_LIMIT : CHAT_MESSAGE_LIMIT) &&
            provider(message.provider) &&
            typeof message.createdAt === 'number' &&
            files(message.files),
        ),
    );
    if (
      !valid ||
      !value.threads.some((thread) => thread.id === value.activeId) ||
      new Set(value.threads.map((thread) => thread.id)).size !== value.threads.length
    )
      return null;
    return value as unknown as ChatState;
  } catch {
    return null;
  }
}
/** Saves an outgoing message locally; ChatPanel then asks Tara for a reply (chatApi.ts). */
export function saveOutgoing(thread: ChatThread): ChatThread {
  const text = thread.draft.trim();
  if ((!text && !thread.files.length) || thread.messages.length >= 100) return thread;
  return {
    ...thread,
    title: thread.messages.length ? thread.title : (text || thread.files[0].name).slice(0, 52),
    draft: '',
    files: [],
    messages: [
      ...thread.messages,
      {
        id: crypto.randomUUID(),
        text,
        files: thread.files,
        provider: thread.provider,
        createdAt: Date.now(),
      },
    ],
  };
}

/** Adds Tara's reply to a thread (trimmed to the stored limit). */
export function saveReply(thread: ChatThread, text: string, author?: string): ChatThread {
  if (thread.messages.length >= 100) return thread;
  return {
    ...thread,
    messages: [
      ...thread.messages,
      {
        id: crypto.randomUUID(),
        text: text.slice(0, CHAT_REPLY_LIMIT),
        files: [],
        provider: thread.provider,
        createdAt: Date.now(),
        role: 'assistant',
        ...(author ? { author } : {}),
      },
    ],
  };
}

/** The thread as the chat route takes it: text only, newest last, at most 40 turns. */
export function chatTurns(thread: ChatThread): Array<{ role: 'user' | 'assistant'; text: string }> {
  return thread.messages
    .filter((message) => message.text.trim())
    .map((message) => ({
      role: message.role === 'assistant' ? ('assistant' as const) : ('user' as const),
      text: message.text.slice(0, CHAT_MESSAGE_LIMIT),
    }))
    .slice(-40);
}

/**
 * Round 11: a message for Sonnet, the office's own agent ("@Sonnet ...",
 * "hey sonnet, ..."). Returns the task without the greeting, or null.
 */
export function sonnetTask(text: string): string | null {
  const match = /^\s*(?:(?:hey|hi|yo|ok|okay)[\s,]+)?@?sonnet\b[\s,:;.!-]*/i.exec(text);
  if (!match) return null;
  const task = text.slice(match[0].length).trim();
  return task || null;
}
