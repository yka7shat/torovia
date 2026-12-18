import { describe, expect, it } from 'vitest';

import {
  initialChatState,
  newThread,
  parseChatState,
  saveOutgoing,
} from '../src/chat/chatState.js';

describe('local chat preview', () => {
  it('round-trips a draft and selected provider', () => {
    const state = initialChatState();
    state.threads[0].provider = 'claude';
    state.threads[0].draft = 'Keep this unfinished thought';
    expect(parseChatState(JSON.stringify(state))).toEqual(state);
  });
  it('rejects corrupt storage and unsupported providers', () => {
    expect(parseChatState('{broken')).toBeNull();
    const state = initialChatState();
    expect(parseChatState(JSON.stringify({ ...state, activeId: 'missing' }))).toBeNull();
    expect(
      parseChatState(
        JSON.stringify({ ...state, threads: [{ ...state.threads[0], provider: 'unknown' }] }),
      ),
    ).toBeNull();
  });
  it('does not create messages for whitespace', () => {
    const thread = newThread();
    thread.draft = '  \n  ';
    expect(saveOutgoing(thread)).toBe(thread);
  });
  it('records the provider and clears the draft without fabricating a reply', () => {
    const thread = newThread('claude');
    thread.draft = '  Plan my launch  ';
    const result = saveOutgoing(thread);
    expect(result.title).toBe('Plan my launch');
    expect(result.draft).toBe('');
    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]).toMatchObject({ text: 'Plan my launch', provider: 'claude' });
    expect(thread.messages).toHaveLength(0);
  });
  it('retains actual file data for attachment-only messages', () => {
    const thread = newThread();
    thread.files = [
      {
        id: 'file',
        name: 'notes.txt',
        size: 5,
        type: 'text/plain',
        data: 'data:text/plain;base64,aGVsbG8=',
      },
    ];
    const result = saveOutgoing(thread);
    expect(result.messages[0].files[0].data).toBe(thread.files[0].data);
    expect(result.files).toEqual([]);
    const state = { version: 1, activeId: result.id, threads: [result] };
    expect(parseChatState(JSON.stringify(state))).toEqual(state);
  });
  it('rejects oversized message storage and duplicate thread ids', () => {
    const state = initialChatState();
    state.threads[0].draft = 'x'.repeat(12001);
    expect(parseChatState(JSON.stringify(state))).toBeNull();
    const duplicate = initialChatState();
    duplicate.threads.push(duplicate.threads[0]);
    expect(parseChatState(JSON.stringify(duplicate))).toBeNull();
  });
});

describe('Tara replies', () => {
  it('starts new chats on Claude, the connected model', () => {
    expect(newThread().provider).toBe('claude');
  });
  it('stores a reply, survives a reload and becomes an assistant turn', async () => {
    const { saveReply, chatTurns } = await import('../src/chat/chatState.js');
    const sent = saveOutgoing({ ...newThread(), draft: 'Hello Tara' });
    const answered = saveReply(sent, 'Hi! How can I help?');
    expect(answered.messages[1]).toMatchObject({ role: 'assistant', text: 'Hi! How can I help?' });
    const state = { version: 1 as const, activeId: answered.id, threads: [answered] };
    expect(parseChatState(JSON.stringify(state))).toEqual(state);
    expect(chatTurns(answered)).toEqual([
      { role: 'user', text: 'Hello Tara' },
      { role: 'assistant', text: 'Hi! How can I help?' },
    ]);
  });
  it('rejects an unknown message role', () => {
    const thread = saveOutgoing({ ...newThread(), draft: 'x' });
    const bad = { ...thread, messages: [{ ...thread.messages[0], role: 'system' }] };
    expect(
      parseChatState(JSON.stringify({ version: 1, activeId: bad.id, threads: [bad] })),
    ).toBeNull();
  });
});
