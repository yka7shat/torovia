import { describe, expect, it } from 'vitest';

import { messageParts } from '../src/chat/messageParts.js';

describe('message code presentation', () => {
  it('preserves ordinary message text verbatim', () => {
    expect(messageParts('A <script> tag stays text.')).toEqual([
      { text: 'A <script> tag stays text.' },
    ]);
  });
  it('separates fenced code without losing surrounding prose', () => {
    expect(messageParts('Before\n```ts\nconst x = 1;\n```\nAfter')).toEqual([
      { text: 'Before\n' },
      { language: 'ts', text: 'const x = 1;\n' },
      { text: '\nAfter' },
    ]);
  });
  it('keeps an unfinished code fence visible as text', () => {
    expect(messageParts('```js\nunfinished')).toEqual([{ text: '```js\nunfinished' }]);
  });
  it('handles multiple blocks and unlabeled code', () => {
    expect(messageParts('```\none\n```\n```py\ntwo\n```')).toEqual([
      { language: 'code', text: 'one\n' },
      { text: '\n' },
      { language: 'py', text: 'two\n' },
    ]);
  });
});
