import {
  VOXEL_STATUS_APPROVAL_COLOR,
  VOXEL_STATUS_DONE_COLOR,
  VOXEL_STATUS_WAITING_COLOR,
  VOXEL_STATUS_WORKING_COLOR,
} from '../../constants.js';
import type { Character } from '../../office/types.js';

/**
 * What an agent is up to: working (blue), waiting for you (yellow), stuck:
 * needs your approval (orange), done: turn finished (green), or idle.
 * Shared by the tags over the agents and the work card you get by clicking one.
 */
export type AgentStatus = 'working' | 'waiting' | 'stuck' | 'done' | 'idle';

export const STATUS_COLOR: Record<AgentStatus, string | null> = {
  working: VOXEL_STATUS_WORKING_COLOR,
  waiting: VOXEL_STATUS_WAITING_COLOR,
  stuck: VOXEL_STATUS_APPROVAL_COLOR,
  done: VOXEL_STATUS_DONE_COLOR,
  idle: null,
};

export const STATUS_WORDS: Record<AgentStatus, string> = {
  working: 'Working',
  waiting: 'Waiting for you',
  stuck: 'Needs approval',
  done: 'Done',
  idle: 'Idle',
};

export function statusOf(ch: Character, text: string, finished: boolean): AgentStatus {
  if (ch.bubbleType === 'permission' || text === 'Needs approval') return 'stuck';
  if (ch.bubbleType === 'waiting' && ch.waitingAwaitingInput) return 'waiting';
  if (ch.isActive) return 'working';
  if (ch.bubbleType === 'waiting' || finished) return 'done';
  return 'idle';
}

/** Statuses that need the user: loud tags, a pulse, and a row in the tray. */
export function needsYou(status: AgentStatus): status is 'stuck' | 'waiting' {
  return status === 'stuck' || status === 'waiting';
}
