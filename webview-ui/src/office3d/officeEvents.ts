/**
 * Tara HQ: events between the 3D office and the workspace around it.
 * The office toolbar's Agents button asks the workspace to show the agent list.
 */
export const SHOW_AGENTS_EVENT = 'tarahq:show-agents';

/** Clicking an agent in the office: open its terminal (detail: the agent's id). */
export const OPEN_AGENT_EVENT = 'tarahq:open-agent';

/** The empty office's "Start your first agent" button: open the new-terminal menu. */
export const NEW_AGENT_EVENT = 'tarahq:new-agent';
