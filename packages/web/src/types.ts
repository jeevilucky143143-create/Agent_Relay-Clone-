export interface WorkspaceSummary {
  id: string;
  name: string;
  sharingMode: 'new' | 'all' | 'selected';
  systemPrompt: string | null;
  settings: {
    autoActivate: boolean;
    directDelivery: boolean;
    allowSelfRegistration: boolean;
    demoMode: boolean;
  };
  workspaceKeyHint?: string;
}

export interface AgentCapabilityProfile {
  id: string;
  workspaceId: string;
  agentId: string;
  agentName: string;
  provider: string;
  model: string;
  status: 'online' | 'idle' | 'busy' | 'offline';
  receivesMessages: boolean;
  skills: string[];
  specializations: string[];
  supportedTools: string[];
  supportedLanguages: string[];
  supportedFrameworks: string[];
  supportedCategories: string[];
  permissions: string[];
  costTier: 'low' | 'standard' | 'premium';
  estimatedCostPerTask: number | null;
  currentWorkload: number;
  completedTasks: number;
  successRate: number | null;
  averageCompletionTime: number | null;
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
  status: 'online' | 'idle' | 'busy' | 'offline';
  liveness: 'live' | 'idle' | 'offline';
  receivesMessages: boolean;
  lastSeenAt: string;
  capabilities: AgentCapabilityProfile | null;
}

export interface ChannelRecord {
  id: string;
  workspaceId: string;
  name: string;
  topic: string | null;
  isArchived: boolean;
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
}

export interface SessionTurnRecord {
  id: string;
  sessionId: string;
  turnIndex: number;
  role: 'user' | 'assistant' | 'system' | 'tool';
  actorId: string;
  actorName: string;
  content: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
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
  createdAt: string;
}

export interface DeliveryRecord {
  id: string;
  messageId: string;
  recipientAgentId: string;
  status: 'queued' | 'delivered' | 'acknowledged' | 'processed' | 'failed' | 'deferred';
  attempts: number;
  errorMessage: string | null;
  deliveredAt: string | null;
  acknowledgedAt: string | null;
  processedAt: string | null;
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
  deliveryId: string | null;
  createdAt: string;
  deliveredAt: string | null;
  acknowledgedAt: string | null;
  processedAt: string | null;
}

export interface RankedAgentRecommendation {
  agentId: string;
  agentName: string;
  address: string;
  provider: string;
  model: string;
  status: 'online' | 'idle' | 'busy' | 'offline';
  suitabilityScore: number;
  matchingSkills: string[];
  missingSkills: string[];
  currentWorkload: number;
  completedTasks: number;
  successRate: number | null;
  reason: string;
  scoreBreakdown: {
    skillScore: number;
    specializationScore: number;
    availabilityScore: number;
    performanceScore: number | null;
    workloadScore: number;
    costScore: number | null;
  };
}

export interface RecommendationResult {
  recommendationId: string;
  workspaceId: string;
  taskId: string | null;
  taskDescription: string;
  taskCategory: string;
  requiredSkills: string[];
  requiredTools: string[];
  recommendations: RankedAgentRecommendation[];
  selectedAgentId: string | null;
  noSuitableAgentReason: string | null;
  scoringVersion: string;
  aiProvider: string;
  aiMode: 'live' | 'fallback';
  createdAt: string;
}

export interface SettingsPayload {
  workspace: WorkspaceSummary | null;
  ai: {
    configuredProvider: string;
    activeProvider: string;
    model: string;
    mode: 'live' | 'fallback';
    apiKeyConfigured: boolean;
    availableProviders: Array<{ name: string; configured: boolean; model: string }>;
  };
  features: {
    smartContextTransfer: boolean;
    smartAgentRecommendation: boolean;
    demoMode: boolean;
  };
}
