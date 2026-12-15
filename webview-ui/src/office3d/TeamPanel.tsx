import { useEffect, useState } from 'react';

import {
  VOXEL_STATUS_APPROVAL_COLOR,
  VOXEL_STATUS_WAITING_COLOR,
  VOXEL_STATUS_WORKING_COLOR,
} from '../constants.js';
import type { OfficeState } from '../office/engine/officeState.js';
import type { Character } from '../office/types.js';

type Status = 'working' | 'waiting' | 'approval' | 'idle';

interface Member {
  id: number;
  name: string;
  status: Status;
  helper: boolean;
}

const STATUS_COLOR: Record<Status, string | undefined> = {
  working: VOXEL_STATUS_WORKING_COLOR,
  waiting: VOXEL_STATUS_WAITING_COLOR,
  approval: VOXEL_STATUS_APPROVAL_COLOR,
  idle: undefined,
};

const STATUS_TEXT: Record<Status, string> = {
  working: 'Working',
  waiting: 'Waiting for you',
  approval: 'Needs approval',
  idle: 'Idle',
};

/** How often the panel re-reads the office (it doesn't need every frame). */
const REFRESH_MS = 500;

function statusOf(ch: Character): Status {
  if (ch.bubbleType === 'permission') return 'approval';
  if (ch.waitingAwaitingInput || ch.bubbleType === 'waiting') return 'waiting';
  if (ch.isActive) return 'working';
  return 'idle';
}

function readTeam(officeState: OfficeState): Member[] {
  return [...officeState.characters.values()]
    .filter((ch) => !ch.isGreeter)
    .map((ch) => ({
      id: ch.id,
      name: ch.agentName ?? (ch.isSubagent ? `Helper ${ch.id}` : `Agent ${ch.id}`),
      status: statusOf(ch),
      helper: ch.isSubagent,
    }))
    .sort((a, b) => Number(a.helper) - Number(b.helper) || a.id - b.id);
}

/**
 * Torovia: the team at a glance, bottom-left of the 3D office: how many agents
 * are working, waiting or need approval, and each agent with a status dot.
 * Click an agent and the camera follows them; click again to stop.
 */
export function TeamPanel({
  officeState,
  followId,
  onFollow,
}: {
  officeState: OfficeState;
  followId: number | null;
  onFollow: (id: number | null) => void;
}) {
  const [team, setTeam] = useState<Member[]>(() => readTeam(officeState));
  useEffect(() => {
    const timer = window.setInterval(() => setTeam(readTeam(officeState)), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [officeState]);

  // Stop following someone who has left the office.
  useEffect(() => {
    if (followId !== null && !team.some((member) => member.id === followId)) onFollow(null);
  }, [team, followId, onFollow]);

  if (team.length === 0) return null;
  const count = (status: Status) => team.filter((member) => member.status === status).length;
  const counts: Array<[Status, number]> = [
    ['working', count('working')],
    ['waiting', count('waiting')],
    ['approval', count('approval')],
  ];

  return (
    <div
      className="absolute left-8 bottom-[84px] w-[168px] bg-bg/90 border-2 border-border shadow-pixel p-4 text-sm"
      data-testid="voxel-team-panel"
    >
      <div className="flex items-center justify-between px-4 pb-2 text-text-muted">
        <span>Team</span>
        <span className="flex gap-6">
          {counts.map(([status, n]) => (
            <span key={status} className="flex items-center gap-2" title={STATUS_TEXT[status]}>
              <span className="inline-block w-6 h-6" style={{ background: STATUS_COLOR[status] }} />
              {n}
            </span>
          ))}
        </span>
      </div>
      <div className="flex flex-col gap-1 max-h-[180px] overflow-y-auto">
        {team.map((member) => {
          const active = member.id === followId;
          return (
            <button
              key={member.id}
              type="button"
              title={`${STATUS_TEXT[member.status]}. ${active ? 'Stop following' : 'Follow with the camera'}`}
              onClick={() => onFollow(active ? null : member.id)}
              className={`flex items-center gap-6 w-full text-left px-6 py-1 border-2 rounded-none cursor-pointer ${
                active
                  ? 'bg-active-bg border-accent text-text-solid'
                  : 'bg-transparent border-transparent text-text-muted hover:text-text hover:bg-btn-bg'
              } ${member.helper ? 'pl-16' : ''}`}
            >
              <span
                className="inline-block w-8 h-8 shrink-0"
                style={{
                  background: STATUS_COLOR[member.status] ?? 'transparent',
                  outline: STATUS_COLOR[member.status] ? 'none' : '1px solid currentColor',
                }}
              />
              <span className="truncate">{member.name}</span>
              {active && <span className="ml-auto">◉</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
