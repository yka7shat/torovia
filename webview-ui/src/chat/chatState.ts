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

export function newThread(provider: ChatProvider = 'chatgpt'): ChatThread {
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
            message.text.length <= CHAT_MESSAGE_LIMIT &&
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
/** Saves an outgoing message locally. Provider transport is deliberately not connected yet. */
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
