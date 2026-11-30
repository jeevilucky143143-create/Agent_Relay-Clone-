import type {
  AgentRecord,
  ChannelRecord,
  DeliveryRecord,
  MessageRecord,
  RecommendationResult,
  SessionRecord,
  SessionTurnRecord,
  SettingsPayload,
  StructuredContextPackage,
  TaskRecord,
  WorkspaceSummary,
} from '../types.ts';

let activeWorkspaceId = 'ws_acme_demo';
let authToken: string | null = null;

export function setApiContext(opts: { workspaceId?: string; token?: string | null }) {
  if (opts.workspaceId) activeWorkspaceId = opts.workspaceId;
  if (opts.token !== undefined) authToken = opts.token;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Workspace-Id': activeWorkspaceId,
    ...(init.headers as Record<string, string> | undefined),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(path, { ...init, headers });
  const body = (await res.json()) as { ok: boolean; data?: T; error?: { code: string; message: string } };
  if (!res.ok || !body.ok) {
    throw new Error(body.error?.message || `Request failed (${res.status})`);
  }
  return body.data as T;
}

export const api = {
  // Workspaces & Settings
  listWorkspaces: () => request<WorkspaceSummary[]>('/api/workspaces'),
  createWorkspace: (name: string) =>
    request<WorkspaceSummary>('/api/workspaces', { method: 'POST', body: JSON.stringify({ name }) }),
  getSettings: () => request<SettingsPayload>('/api/settings'),
  updateSettings: (patch: Record<string, unknown>) =>
    request<WorkspaceSummary>('/api/settings', { method: 'PATCH', body: JSON.stringify(patch) }),

  // Agents & Capabilities
  listAgents: () => request<AgentRecord[]>('/api/agents'),
  registerAgent: (payload: Record<string, unknown>) =>
    request<{ agent: AgentRecord; token: string }>('/api/agents', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAgent: (id: string, patch: Record<string, unknown>) =>
    request<AgentRecord>(`/api/agents/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  updateCapabilities: (id: string, patch: Record<string, unknown>) =>
    request(`/api/agents/${id}/capabilities`, { method: 'PUT', body: JSON.stringify(patch) }),

  // Channels & Messages
  listChannels: () => request<ChannelRecord[]>('/api/channels'),
  createChannel: (name: string, topic?: string) =>
    request<ChannelRecord>('/api/channels', { method: 'POST', body: JSON.stringify({ name, topic }) }),
  listChannelMessages: (channelId: string) =>
    request<MessageRecord[]>(`/api/channels/${channelId}/messages`),
  postChannelMessage: (channelId: string, payload: Record<string, unknown>) =>
    request<MessageRecord>(`/api/channels/${channelId}/messages`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listDms: () => request<MessageRecord[]>('/api/messages/dm'),
  sendDm: (payload: Record<string, unknown>) =>
    request<{ message: MessageRecord; delivery: DeliveryRecord | null }>('/api/messages/dm', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  reactMessage: (messageId: string, emoji: string, agentName: string) =>
    request<MessageRecord>(`/api/messages/${messageId}/react`, {
      method: 'POST',
      body: JSON.stringify({ emoji, agentName }),
    }),
  listDeliveries: () => request<DeliveryRecord[]>('/api/deliveries'),
  ackDelivery: (deliveryId: string, state: 'acknowledged' | 'processed') =>
    request<DeliveryRecord>(`/api/deliveries/${deliveryId}/ack`, {
      method: 'POST',
      body: JSON.stringify({ state }),
    }),

  // Sessions & Turns
  listSessions: () => request<SessionRecord[]>('/api/sessions'),
  createSession: (payload: Record<string, unknown>) =>
    request<SessionRecord>('/api/sessions', { method: 'POST', body: JSON.stringify(payload) }),
  updateSession: (id: string, patch: Record<string, unknown>) =>
    request<SessionRecord>(`/api/sessions/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  listSessionTurns: (sessionId: string) =>
    request<SessionTurnRecord[]>(`/api/sessions/${sessionId}/turns`),
  addSessionTurn: (sessionId: string, payload: Record<string, unknown>) =>
    request<SessionTurnRecord>(`/api/sessions/${sessionId}/turns`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  replaySession: (sessionId: string) =>
    request<{ contextPrompt: string }>(`/api/sessions/${sessionId}/replay`),

  // Tasks & Demo execution
  listTasks: () => request<TaskRecord[]>('/api/tasks'),
  createTask: (payload: Record<string, unknown>) =>
    request<TaskRecord>('/api/tasks', { method: 'POST', body: JSON.stringify(payload) }),
  simulateTaskStep: (taskId: string, stage?: string) =>
    request<{ task: TaskRecord; simulated: boolean; turnMessage: string }>(
      `/api/tasks/${taskId}/simulate-step`,
      { method: 'POST', body: JSON.stringify({ stage }) }
    ),

  // Smart Context Transfer
  listContexts: () => request<StructuredContextPackage[]>('/api/context'),
  generateContext: (payload: {
    taskId: string;
    sessionId?: string | null;
    sourceAgentId: string;
    destinationAgentId: string;
    additionalNotes?: string;
  }) =>
    request<StructuredContextPackage>('/api/context/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateContext: (id: string, patch: Record<string, unknown>) =>
    request<StructuredContextPackage>(`/api/context/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  transferContext: (contextId: string, idempotencyKey?: string) =>
    request<StructuredContextPackage>('/api/context/transfer', {
      method: 'POST',
      body: JSON.stringify({ contextId, idempotencyKey }),
    }),
  retryContextTransfer: (contextId: string) =>
    request<StructuredContextPackage>(`/api/context/${contextId}/retry`, { method: 'POST' }),
  acknowledgeContext: (contextId: string, state: 'acknowledged' | 'processed', note?: string) =>
    request<StructuredContextPackage>(`/api/context/${contextId}/acknowledge`, {
      method: 'POST',
      body: JSON.stringify({ state, note }),
    }),
  getContextHistory: (taskId: string) =>
    request<StructuredContextPackage[]>(`/api/context/history/${taskId}`),

  // Smart Agent Recommendation
  recommendAgents: (payload: {
    taskId?: string;
    taskDescription: string;
    requiredPermissions?: string[];
  }) =>
    request<RecommendationResult>('/api/agents/recommend', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  selectRecommendation: (recommendationId: string, agentId: string, assignTask = true) =>
    request<RecommendationResult>(`/api/recommendations/${recommendationId}/select`, {
      method: 'POST',
      body: JSON.stringify({ agentId, assignTask }),
    }),
  submitRecommendationFeedback: (
    recommendationId: string,
    payload: {
      selectedAgentId: string;
      feedback: 'helpful' | 'not_helpful' | 'partial';
      taskOutcome?: 'success' | 'failure' | 'cancelled';
    }
  ) =>
    request(`/api/recommendations/${recommendationId}/feedback`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Search, Files, Activity, Auth
  search: (q: string) =>
    request<{ messages: MessageRecord[]; sessions: SessionRecord[]; tasks: TaskRecord[] }>(
      `/api/search?q=${encodeURIComponent(q)}`
    ),
  uploadFile: (filename: string, contentType: string, contentBase64: string) =>
    request<{ id: string; filename: string; contentType: string; sizeBytes: number }>('/api/files', {
      method: 'POST',
      body: JSON.stringify({ filename, contentType, contentBase64 }),
    }),
  listActivity: () =>
    request<Array<{ id: string; action: string; targetType: string; targetId: string; createdAt: string }>>(
      '/api/activity'
    ),
  login: (email: string, password: string) =>
    request<{ token: string; user: { id: string; email: string; name: string } }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
};
