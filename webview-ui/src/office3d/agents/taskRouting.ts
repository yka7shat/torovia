/**
 * Tara HQ round 11: which room an office agent should work in for a task.
 *
 * 1. A room named in the task wins ("go to the podcast room..."), forgiving
 *    small typos ("content dtudio").
 * 2. Otherwise the task's topic picks the kind of room: content and social
 *    work goes to a studio, recording to the podcast room, planning to a
 *    meeting room, code and files to ops, a break to the lounge. Rooms are
 *    matched by the words in their names, so renamed or new rooms still work.
 * 3. No match: the agent stays at its desk.
 *
 * Returns every fitting room, best first, so the caller can take the first
 * one with a free chair.
 */

interface Topic {
  /** Word beginnings that point to this kind of work. */
  cues: readonly string[];
  /** Words in a room's name that make it the place for it. */
  rooms: readonly string[];
}

const TOPICS: readonly Topic[] = [
  {
    cues: [
      'content',
      'idea',
      'trend',
      'viral',
      'niche',
      'post',
      'video',
      'youtub',
      'tiktok',
      'insta',
      'reel',
      'short',
      'social',
      'script',
      'thumbnail',
      'hook',
      'caption',
      'blog',
      'article',
      'newsletter',
      'copy',
      'brand',
      'market',
      'seo',
      'audience',
      'creator',
      'channel',
    ],
    rooms: ['content', 'studio', 'creative', 'marketing', 'media', 'design'],
  },
  {
    cues: ['podcast', 'episode', 'interview', 'audio', 'record', 'guest', 'mic', 'voice'],
    rooms: ['podcast', 'audio', 'recording', 'sound'],
  },
  {
    cues: [
      'meet',
      'plan',
      'brainstorm',
      'strategy',
      'agenda',
      'discuss',
      'roadmap',
      'decide',
      'decision',
      'goal',
      'okr',
    ],
    rooms: ['meeting', 'conference', 'board', 'huddle'],
  },
  {
    cues: [
      'code',
      'bug',
      'deploy',
      'server',
      'file',
      'data',
      'log',
      'fix',
      'test',
      'build',
      'database',
      'spreadsheet',
      'report',
      'invoice',
      'ops',
      'api',
    ],
    rooms: ['ops', 'files', 'engineering', 'dev', 'data', 'it'],
  },
  {
    cues: ['relax', 'break', 'coffee', 'chill', 'rest', 'lunch'],
    rooms: ['lounge', 'kitchen', 'cafe', 'break'],
  },
];

function words(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

/** Same word, allowing one typo in words of 4+ letters. */
export function nearly(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 4) return false;
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length] <= 1;
}

/** The rooms (by label) that fit a task, best first; empty when none does. */
export function roomsForTask(task: string, roomLabels: readonly string[]): string[] {
  const said = words(task);
  // 1. A room named in the task: all of its name's words appear.
  const named = roomLabels
    .map((label) => ({ label, parts: words(label) }))
    .filter(({ parts }) => parts.length && parts.every((p) => said.some((w) => nearly(w, p))))
    .sort((a, b) => b.parts.length - a.parts.length)
    .map(({ label }) => label);
  if (named.length) return named;
  // 2. The kind of work: the topic with the most cues in the task.
  let best: Topic | null = null;
  let bestHits = 0;
  for (const topic of TOPICS) {
    const hits = said.filter((w) => topic.cues.some((cue) => w.startsWith(cue))).length;
    if (hits > bestHits) {
      best = topic;
      bestHits = hits;
    }
  }
  if (!best) return [];
  const fit = best;
  return roomLabels.filter((label) => words(label).some((part) => fit.rooms.includes(part)));
}
