import type { AgentStatus } from './agentStatus.js';

/** An agent that needs you but is off screen: where its edge arrow goes. */
export interface EdgeItem {
  id: number;
  name: string;
  status: AgentStatus;
  /** Arrow position in canvas pixels, already pulled in from the edge. */
  x: number;
  y: number;
  /** Direction to the agent, in radians (0 points right). */
  angle: number;
}

/**
 * Tara HQ: written every frame by AgentCharacters (inside the canvas) and
 * read every frame by EdgeArrows (outside it). A plain shared object, so the
 * per-frame update never goes through React state.
 */
export const edgeState: { items: EdgeItem[]; key: string } = { items: [], key: '' };
