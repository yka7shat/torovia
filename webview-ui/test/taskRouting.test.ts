import { describe, expect, it } from 'vitest';

import { roomsForTask } from '../src/office3d/agents/taskRouting.js';

const ROOMS = [
  'Content Studio',
  'Podcast',
  'Meeting West',
  'Meeting East',
  'Ops & Files',
  'Lobby',
  'Lounge',
];

describe('roomsForTask', () => {
  it('goes to a room named in the task, even with a typo', () => {
    expect(roomsForTask('go to content dtudio and find 3 trends', ROOMS)[0]).toBe(
      'Content Studio',
    );
    expect(roomsForTask('head to the lounge', ROOMS)).toEqual(['Lounge']);
  });
  it('picks the room from what the work is about', () => {
    expect(roomsForTask('for my content find me ideas for my tech niche', ROOMS)).toEqual([
      'Content Studio',
    ]);
    expect(roomsForTask('write youtube video hooks', ROOMS)).toEqual(['Content Studio']);
    expect(roomsForTask('plan a podcast episode with a guest', ROOMS)).toEqual(['Podcast']);
    expect(roomsForTask('plan the roadmap for next quarter', ROOMS)).toEqual([
      'Meeting West',
      'Meeting East',
    ]);
    expect(roomsForTask('fix the login bug', ROOMS)).toEqual(['Ops & Files']);
  });
  it('stays put when nothing fits', () => {
    expect(roomsForTask('what is 2 + 2', ROOMS)).toEqual([]);
    expect(roomsForTask('find me content ideas', [])).toEqual([]);
  });
  it('works with renamed rooms', () => {
    expect(roomsForTask('tiktok trends this week', ['Creative Lab', 'Kitchen'])).toEqual([
      'Creative Lab',
    ]);
  });
});

describe('sonnetTask', () => {
  it('reads a task addressed to Sonnet', async () => {
    const { sonnetTask } = await import('../src/chat/chatState.js');
    expect(sonnetTask('@Sonnet find me content ideas')).toBe('find me content ideas');
    expect(sonnetTask('hey sonnet, for my content find me ideas')).toBe(
      'for my content find me ideas',
    );
    expect(sonnetTask('Sonnet: go to content studio')).toBe('go to content studio');
    expect(sonnetTask('what can sonnet do?')).toBeNull();
    expect(sonnetTask('@Sonnet')).toBeNull();
  });
});
