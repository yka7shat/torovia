export interface TaraMessage {
  role: 'user' | 'assistant';
  text: string;
}

export interface TaraSnapshot {
  status: 'idle' | 'running' | 'completed' | 'failed' | 'cancelled';
  agentId: number;
  messages: TaraMessage[];
  error?: string;
  activity?: string;
}
