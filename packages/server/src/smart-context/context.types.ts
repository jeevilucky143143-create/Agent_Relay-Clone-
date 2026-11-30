export type ContextTransferStatus =
  | 'generated'
  | 'transferring'
  | 'delivered'
  | 'acknowledged'
  | 'processed'
  | 'failed';

export interface StructuredContextPackage {
  contextId: string;
  workspaceId: string;
  taskId: string;
  sessionId: string | null;
  sourceAgentId: string;
  destinationAgentId: string;
  objective: string;
  taskDescription: string;
  summary: string;
  completedWork: string[];
  pendingWork: string[];
  decisions: string[];
  constraints: string[];
  conversationSummary: string;
  filesCreated: string[];
  filesModified: string[];
  relevantArtifacts: string[];
  errors: string[];
  testResults: string[];
  nextSteps: string[];
  sourceMessageIds: string[];
  version: number;
  status: ContextTransferStatus;
  aiProvider: string;
  aiMode: 'live' | 'fallback';
  redactionCount: number;
  errorMessage: string | null;
  idempotencyKey: string | null;
  deliveryId: string | null;
  createdAt: string;
  deliveredAt: string | null;
  acknowledgedAt: string | null;
  processedAt: string | null;
}

export interface GenerateContextInput {
  workspaceId: string;
  taskId: string;
  sessionId?: string | null;
  sourceAgentId: string;
  destinationAgentId: string;
  additionalNotes?: string;
  maxInputTokens?: number;
  actorId: string;
}

export interface TransferContextInput {
  workspaceId: string;
  contextId: string;
  idempotencyKey?: string;
  actorId: string;
}

export interface UpdateContextInput {
  workspaceId: string;
  contextId: string;
  summary?: string;
  completedWork?: string[];
  pendingWork?: string[];
  decisions?: string[];
  constraints?: string[];
  nextSteps?: string[];
  actorId: string;
}
