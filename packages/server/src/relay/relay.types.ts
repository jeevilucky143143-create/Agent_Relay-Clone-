export type RelayRealtimeEventType =
  | 'agent.connected'
  | 'agent.disconnected'
  | 'agent.status.changed'
  | 'task.assigned'
  | 'task.progress.updated'
  | 'task.completed'
  | 'context.generation.started'
  | 'context.generated'
  | 'context.transfer.started'
  | 'context.delivered'
  | 'context.acknowledged'
  | 'context.transfer.failed'
  | 'recommendation.generated'
  | 'message.created'
  | 'message.reacted'
  | 'message.read'
  | 'delivery.updated'
  | 'session.updated'
  | 'activity.logged';

export interface WorkspaceRecord {
  id: string;
  name: string;
  workspaceKey: string;
  systemPrompt: string | null;
  sharingMode: 'new' | 'all' | 'selected';
  settings: {
    autoActivate: boolean;
    directDelivery: boolean;
    allowSelfRegistration: boolean;
    demoMode: boolean;
  };
  createdBy: string | null;
  createdAt: string;
}

export interface AgentRecord {
  id: string;
  workspaceId: string;
  name: string;
  address: string;
  type: 'agent' | 'human' | 'system';
  harness: string;
  provider: string;
  model: string;
  description: string;
  persona: string | null;
  status: 'online' | 'idle' | 'busy' | 'offline';
  liveness: 'live' | 'idle' | 'offline';
  receivesMessages: boolean;
  metadata: Record<string, unknown>;
  lastSeenAt: string;
  createdAt: string;
}

export interface ChannelRecord {
  id: string;
  workspaceId: string;
  name: string;
  topic: string | null;
  isArchived: boolean;
  createdBy: string | null;
  createdAt: string;
  memberCount?: number;
}

export interface SessionRecord {
  id: string;
  workspaceId: string;
  agentId: string | null;
  title: string;
  project: string;
  directory: string;
  originCli: string;
  sharingMode: 'new' | 'all' | 'selected';
  receivesMessages: boolean;
  shared: boolean;
  live: boolean;
  updatedAt: string;
  createdAt: string;
}

export interface SessionTurnRecord {
  id: string;
  sessionId: string;
  workspaceId: string;
  turnIndex: number;
  role: 'user' | 'assistant' | 'system' | 'tool';
  actorId: string;
  actorName: string;
  content: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface TaskRecord {
  id: string;
  workspaceId: string;
  title: string;
  description: string;
  objective: string;
  category: string;
  status: 'pending' | 'in_progress' | 'handoff_ready' | 'completed' | 'failed';
  assignedAgentId: string | null;
  sessionId: string | null;
  filesCreated: string[];
  filesModified: string[];
  artifacts: string[];
  errors: string[];
  testResults: string[];
  constraints: string[];
  decisions: string[];
  createdAt: string;
  updatedAt: string;
}

export interface MessageRecord {
  id: string;
  workspaceId: string;
  kind: 'channel' | 'dm' | 'thread_reply' | 'context_handoff';
  channelId: string | null;
  conversationId: string | null;
  threadId: string | null;
  senderAgentId: string | null;
  senderName: string;
  recipientAgentId: string | null;
  recipientName: string | null;
  text: string;
  mode: 'wait' | 'steer';
  metadata: Record<string, unknown>;
  attachments: Array<{ id: string; filename: string; contentType?: string; sizeBytes?: number }>;
  reactions: Array<{ emoji: string; count: number; agents: string[] }>;
  idempotencyKey: string | null;
  createdAt: string;
}

export interface DeliveryRecord {
  id: string;
  workspaceId: string;
  messageId: string;
  recipientAgentId: string;
  status: 'queued' | 'delivered' | 'acknowledged' | 'processed' | 'failed' | 'deferred';
  attempts: number;
  errorMessage: string | null;
  deferUntil: string | null;
  deliveredAt: string | null;
  acknowledgedAt: string | null;
  processedAt: string | null;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  workspaceId: string;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  details: Record<string, unknown>;
  createdAt: string;
}
