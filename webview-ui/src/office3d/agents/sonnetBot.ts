import { useEffect, useState } from 'react';

import { replyProblem, runAgentTask } from '../../chat/chatApi.js';
import type { OfficeState } from '../../office/engine/officeState.js';
import { CharacterState } from '../../office/types.js';
import {
  AGENT_REPLY_EVENT,
  AGENT_TASK_EVENT,
  type AgentReplyDetail,
  type AgentTaskDetail,
} from '../officeEvents.js';
import { officeRooms } from '../world/rooms.js';
import { roomsForTask } from './taskRouting.js';

/**
 * Tara HQ round 11: Sonnet, the office's own agent. It always has a desk.
 *
 * Give it a task from the chat ("@Sonnet find me content ideas for my tech
 * niche"). It picks the room that fits the work (taskRouting.ts: a room you
 * name, or the kind of work), stands up, walks there and sits at a free
 * chair, then does the task with Claude Sonnet and web search on the Tara HQ
 * server (/api/tara/task) and posts the answer in the chat. Tasks given while
 * it is busy wait their turn. It stays where it last worked.
 *
 * While no task has come in and no real agent is connected, it steps through
 * the statuses every few seconds, so a new office shows what each one looks
 * like. It is marked `isDemo`, so agent lists and counts skip it.
 */

export const SONNET_NAME = 'Sonnet';
const BOT_ID = -9101;
const STEP_SECONDS = 7;
/** How often to check whether the bot has reached its chair. */
const ARRIVAL_CHECK_MS = 300;
/** Give up waiting for the walk after this long and start anyway. */
const ARRIVAL_TIMEOUT_MS = 30_000;

type BotStatus = 'working' | 'waiting' | 'stuck' | 'done';
const SHOWCASE: ReadonlyArray<[BotStatus, string]> = [
  ['working', 'Fixing the login bug'],
  ['waiting', 'Merge the fix to main?'],
  ['stuck', 'Needs approval to run tests'],
  ['done', 'Login bug fixed'],
];

function hasRealAgents(office: OfficeState): boolean {
  for (const ch of office.characters.values()) if (!ch.isDemo) return true;
  return false;
}

function applyStatus(office: OfficeState, status: BotStatus, text: string): void {
  const ch = office.characters.get(BOT_ID);
  if (!ch) return;
  ch.demoText = text;
  office.clearPermissionBubble(BOT_ID);
  ch.bubbleType = null;
  ch.waitingAwaitingInput = false;
  office.setAgentActive(BOT_ID, status === 'working');
  if (status === 'stuck') office.showPermissionBubble(BOT_ID);
  if (status === 'waiting') office.showWaitingBubble(BOT_ID, true);
  if (status === 'done') office.showWaitingBubble(BOT_ID, false);
  // Keep the bubble up for a while (a real "done" fades after 2 s).
  ch.bubbleTimer = STEP_SECONDS + 1;
}

/** A free chair in the first fitting room that has one: [room, seat id]. */
function seatForTask(office: OfficeState, task: string): [string, string] | null {
  const layout = office.getLayout();
  const rooms = roomsForTask(
    task,
    officeRooms(layout).map((room) => room.label),
  );
  const current = office.characters.get(BOT_ID)?.seatId ?? null;
  const mine = current ? office.seats.get(current) : undefined;
  for (const room of rooms) {
    const inRoom = (row: number, col: number) =>
      layout.areaTiles?.[row * layout.cols + col] === room;
    // Already sitting in that room: stay put.
    if (current && mine && inRoom(mine.seatRow, mine.seatCol)) return [room, current];
    for (const [id, seat] of office.seats) {
      if (!seat.assigned && inRoom(seat.seatRow, seat.seatCol)) return [room, id];
    }
  }
  return null;
}

/**
 * Keeps Sonnet in the office and runs the tasks the chat gives it.
 * Returns whether the office has only Sonnet (for the "your agents will
 * appear here" note).
 */
export function useSonnetBot(office: OfficeState, enabled: boolean): boolean {
  const [alone, setAlone] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let step = 0;
    let worked = false;
    let busy = false;
    const queue: string[] = [];
    let arrival: number | undefined;

    const say = (text: string) =>
      window.dispatchEvent(
        new CustomEvent<AgentReplyDetail>(AGENT_REPLY_EVENT, {
          detail: { author: SONNET_NAME, text },
        }),
      );

    const work = (task: string) => {
      applyStatus(office, 'working', task);
      void runAgentTask(task).then((result) => {
        if (!office.characters.has(BOT_ID)) return;
        if (result.ok) {
          applyStatus(office, 'done', 'Task done');
          say(result.reply);
        } else {
          applyStatus(office, 'stuck', 'Could not finish the task');
          say(replyProblem(result).replace(/^Tara could not answer/, 'I could not finish this'));
        }
        busy = false;
        const next = queue.shift();
        if (next) start(next);
      });
    };

    const start = (task: string) => {
      busy = true;
      worked = true;
      const target = seatForTask(office, task);
      const ch = office.characters.get(BOT_ID);
      if (!target || !ch || target[1] === ch.seatId) {
        work(task);
        return;
      }
      const [room, seat] = target;
      applyStatus(office, 'working', `Walking to ${room}`);
      office.reassignSeat(BOT_ID, seat);
      const began = Date.now();
      window.clearInterval(arrival);
      arrival = window.setInterval(() => {
        const bot = office.characters.get(BOT_ID);
        const walking = bot && (bot.state === CharacterState.WALK || bot.path.length > 0);
        if (walking && Date.now() - began < ARRIVAL_TIMEOUT_MS) return;
        window.clearInterval(arrival);
        work(task);
      }, ARRIVAL_CHECK_MS);
    };

    const onTask = (event: Event) => {
      const detail = (event as CustomEvent<AgentTaskDetail>).detail;
      if (!office.characters.has(BOT_ID)) return;
      detail.accepted = true;
      detail.room = seatForTask(office, detail.task)?.[0] ?? null;
      detail.queued = busy ? queue.length + 1 : 0;
      if (busy) queue.push(detail.task);
      else start(detail.task);
    };
    window.addEventListener(AGENT_TASK_EVENT, onTask);

    const tick = () => {
      if (!office.characters.has(BOT_ID)) {
        office.addAgent(BOT_ID, 0, 0, undefined, true);
        const ch = office.characters.get(BOT_ID);
        if (!ch) return;
        ch.isDemo = true;
        ch.agentName = SONNET_NAME;
        ch.providerId = 'claude';
        ch.demoText = 'Ready for a task';
      }
      const onlyBot = !hasRealAgents(office);
      setAlone(onlyBot);
      // The status showcase runs only in an empty office before any task.
      if (!onlyBot || worked || busy) return;
      const [status, text] = SHOWCASE[step % SHOWCASE.length];
      applyStatus(office, status, text);
      step++;
    };
    // Wait a moment first, so real agents that are reconnecting settle first.
    const first = window.setTimeout(tick, 1500);
    const timer = window.setInterval(tick, STEP_SECONDS * 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      window.clearInterval(arrival);
      window.removeEventListener(AGENT_TASK_EVENT, onTask);
      if (office.characters.get(BOT_ID)?.isDemo) office.removeAgent(BOT_ID);
      setAlone(false);
    };
  }, [office, enabled]);
  return alone;
}
