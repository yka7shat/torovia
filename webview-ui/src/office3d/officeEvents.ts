/**
 * Tara HQ: events between the 3D office and the workspace around it.
 * The office toolbar's Agents button asks the workspace to show the agent list.
 */
export const SHOW_AGENTS_EVENT = 'tarahq:show-agents';

/** Clicking an agent in the office: open its terminal (detail: the agent's id). */
export const OPEN_AGENT_EVENT = 'tarahq:open-agent';

/** The empty office's "Start your first agent" button: open the new-terminal menu. */
export const NEW_AGENT_EVENT = 'tarahq:new-agent';

/**
 * Round 11: the chat gives Sonnet, the office's own agent, a task. Detail: AgentTaskDetail.
 * The office sets `accepted` while handling it, so the chat knows the bot is there.
 */
export const AGENT_TASK_EVENT = 'tarahq:agent-task';
export interface AgentTaskDetail {
  task: string;
  accepted: boolean;
  /** Where the bot is heading (a room's name), set by the office. */
  room: string | null;
  /** 0 when it starts now, otherwise its place in the queue. */
  queued: number;
}

/** Round 11: the bot posts news to the chat. Detail: AgentReplyDetail. */
export const AGENT_REPLY_EVENT = 'tarahq:agent-reply';
export interface AgentReplyDetail {
  author: string;
  text: string;
}
