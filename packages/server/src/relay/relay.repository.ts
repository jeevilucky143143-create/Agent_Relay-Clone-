import type { DatabaseAdapter } from '../db/database.js';
import { randomId, sha256Hex } from '../security/crypto.js';
import { sanitizeUntrustedText } from '../security/redaction.js';
import type {
  AgentRecord,
  AuditLogRecord,
  ChannelRecord,
  DeliveryRecord,
  MessageRecord,
  SessionRecord,
  SessionTurnRecord,
  TaskRecord,
  WorkspaceRecord,
} from './relay.types.js';

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapWorkspace(row: Record<string, unknown>): WorkspaceRecord {
  const settings = parseJson<{
    autoActivate?: boolean;
    directDelivery?: boolean;
    allowSelfRegistration?: boolean;
    demoMode?: boolean;
  }>(row.settings_json as string, {});
  return {
    id: String(row.id),
    name: String(row.name),
    workspaceKey: String(row.workspace_key),
    systemPrompt: row.system_prompt ? String(row.system_prompt) : null,
    sharingMode: (row.sharing_mode as WorkspaceRecord['sharingMode']) ?? 'selected',
    settings: {
      autoActivate: settings.autoActivate ?? true,
      directDelivery: settings.directDelivery ?? true,
      allowSelfRegistration: settings.allowSelfRegistration ?? true,
      demoMode: settings.demoMode ?? true,
    },
    createdBy: row.created_by ? String(row.created_by) : null,
    createdAt: String(row.created_at),
  };
}

function mapAgent(row: Record<string, unknown>): AgentRecord {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    name: String(row.name),
    address: String(row.address),
    type: (row.type as AgentRecord['type']) ?? 'agent',
    harness: String(row.harness ?? 'custom'),
    provider: String(row.provider ?? 'gemini'),
    model: String(row.model ?? 'unknown'),
    description: String(row.description ?? ''),
    persona: row.persona ? String(row.persona) : null,
    status: (row.status as AgentRecord['status']) ?? 'online',
    liveness: (row.liveness as AgentRecord['liveness']) ?? 'live',
    receivesMessages: Boolean(row.receives_messages),
    metadata: parseJson<Record<string, unknown>>(row.metadata_json as string, {}),
    lastSeenAt: String(row.last_seen_at),
    createdAt: String(row.created_at),
  };
}

function mapSession(row: Record<string, unknown>): SessionRecord {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    agentId: row.agent_id ? String(row.agent_id) : null,
    title: String(row.title),
    project: String(row.project),
    directory: String(row.directory),
    originCli: String(row.origin_cli),
    sharingMode: (row.sharing_mode as SessionRecord['sharingMode']) ?? 'selected',
    receivesMessages: Boolean(row.receives_messages),
    shared: Boolean(row.shared),
    live: Boolean(row.live),
    updatedAt: String(row.updated_at),
    createdAt: String(row.created_at),
  };
}

function mapTurn(row: Record<string, unknown>): SessionTurnRecord {
  return {
    id: String(row.id),
    sessionId: String(row.session_id),
    workspaceId: String(row.workspace_id),
    turnIndex: Number(row.turn_index),
    role: row.role as SessionTurnRecord['role'],
    actorId: String(row.actor_id),
    actorName: String(row.actor_name),
    content: String(row.content),
    metadata: parseJson<Record<string, unknown>>(row.metadata_json as string, {}),
    createdAt: String(row.created_at),
  };
}

function mapTask(row: Record<string, unknown>): TaskRecord {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    title: String(row.title),
    description: String(row.description),
    objective: String(row.objective),
    category: String(row.category),
    status: row.status as TaskRecord['status'],
    assignedAgentId: row.assigned_agent_id ? String(row.assigned_agent_id) : null,
    sessionId: row.session_id ? String(row.session_id) : null,
    filesCreated: parseJson<string[]>(row.files_created_json as string, []),
    filesModified: parseJson<string[]>(row.files_modified_json as string, []),
    artifacts: parseJson<string[]>(row.artifacts_json as string, []),
    errors: parseJson<string[]>(row.errors_json as string, []),
    testResults: parseJson<string[]>(row.test_results_json as string, []),
    constraints: parseJson<string[]>(row.constraints_json as string, []),
    decisions: parseJson<string[]>(row.decisions_json as string, []),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapMessage(row: Record<string, unknown>): MessageRecord {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    kind: row.kind as MessageRecord['kind'],
    channelId: row.channel_id ? String(row.channel_id) : null,
    conversationId: row.conversation_id ? String(row.conversation_id) : null,
    threadId: row.thread_id ? String(row.thread_id) : null,
    senderAgentId: row.sender_agent_id ? String(row.sender_agent_id) : null,
    senderName: String(row.sender_name),
    recipientAgentId: row.recipient_agent_id ? String(row.recipient_agent_id) : null,
    recipientName: row.recipient_name ? String(row.recipient_name) : null,
    text: String(row.text),
    mode: (row.mode as MessageRecord['mode']) ?? 'wait',
    metadata: parseJson<Record<string, unknown>>(row.metadata_json as string, {}),
    attachments: parseJson(row.attachments_json as string, []),
    reactions: parseJson(row.reactions_json as string, []),
    idempotencyKey: row.idempotency_key ? String(row.idempotency_key) : null,
    createdAt: String(row.created_at),
  };
}

function mapDelivery(row: Record<string, unknown>): DeliveryRecord {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    messageId: String(row.message_id),
    recipientAgentId: String(row.recipient_agent_id),
    status: row.status as DeliveryRecord['status'],
    attempts: Number(row.attempts ?? 0),
    errorMessage: row.error_message ? String(row.error_message) : null,
    deferUntil: row.defer_until ? String(row.defer_until) : null,
    deliveredAt: row.delivered_at ? String(row.delivered_at) : null,
    acknowledgedAt: row.acknowledged_at ? String(row.acknowledged_at) : null,
    processedAt: row.processed_at ? String(row.processed_at) : null,
    createdAt: String(row.created_at),
  };
}

export class RelayRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  async listWorkspaces(): Promise<WorkspaceRecord[]> {
    const rows = await this.db.query('SELECT * FROM workspaces ORDER BY created_at ASC');
    return rows.map(mapWorkspace);
  }

  async getWorkspace(workspaceId: string): Promise<WorkspaceRecord | null> {
    const row = await this.db.queryOne('SELECT * FROM workspaces WHERE id = ?', [workspaceId]);
    return row ? mapWorkspace(row) : null;
  }

  async getWorkspaceByKey(workspaceKey: string): Promise<WorkspaceRecord | null> {
    const row = await this.db.queryOne('SELECT * FROM workspaces WHERE workspace_key = ?', [workspaceKey]);
    return row ? mapWorkspace(row) : null;
  }

  async createWorkspace(input: {
    name: string;
    systemPrompt?: string;
    createdBy?: string;
    sharingMode?: WorkspaceRecord['sharingMode'];
  }): Promise<WorkspaceRecord> {
    const existing = await this.db.queryOne('SELECT * FROM workspaces WHERE name = ?', [input.name]);
    if (existing) {
      return mapWorkspace(existing);
    }
    const id = randomId('ws');
    const workspaceKey = `ar_ws_${randomId('key').slice(4)}`;
    const now = new Date().toISOString();
    const settings = {
      autoActivate: true,
      directDelivery: true,
      allowSelfRegistration: true,
      demoMode: false,
    };
    await this.db.execute(
      `INSERT INTO workspaces (id, name, workspace_key, system_prompt, sharing_mode, settings_json, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.name,
        workspaceKey,
        input.systemPrompt ?? null,
        input.sharingMode ?? 'selected',
        JSON.stringify(settings),
        input.createdBy ?? null,
        now,
      ]
    );
    // Create default #general channel
    await this.createChannel(id, { name: 'general', topic: 'Workspace coordination', createdBy: input.createdBy });
    return (await this.getWorkspace(id))!;
  }

  async updateWorkspaceSettings(
    workspaceId: string,
    patch: {
      sharingMode?: WorkspaceRecord['sharingMode'];
      systemPrompt?: string | null;
      settings?: Partial<WorkspaceRecord['settings']>;
    }
  ): Promise<WorkspaceRecord | null> {
    const current = await this.getWorkspace(workspaceId);
    if (!current) return null;
    const nextSettings = { ...current.settings, ...patch.settings };
    const nextSharing = patch.sharingMode ?? current.sharingMode;
    const nextPrompt = patch.systemPrompt !== undefined ? patch.systemPrompt : current.systemPrompt;
    await this.db.execute(
      `UPDATE workspaces SET sharing_mode = ?, system_prompt = ?, settings_json = ? WHERE id = ?`,
      [nextSharing, nextPrompt, JSON.stringify(nextSettings), workspaceId]
    );
    return this.getWorkspace(workspaceId);
  }

  async listAgents(workspaceId: string, status?: string): Promise<AgentRecord[]> {
    const sql = status
      ? 'SELECT * FROM agents WHERE workspace_id = ? AND status = ? ORDER BY created_at ASC'
      : 'SELECT * FROM agents WHERE workspace_id = ? ORDER BY created_at ASC';
    const rows = await this.db.query(sql, status ? [workspaceId, status] : [workspaceId]);
    return rows.map(mapAgent);
  }

  async getAgent(workspaceId: string, idOrName: string): Promise<AgentRecord | null> {
    const row = await this.db.queryOne(
      'SELECT * FROM agents WHERE workspace_id = ? AND (id = ? OR name = ?)',
      [workspaceId, idOrName, idOrName]
    );
    return row ? mapAgent(row) : null;
  }

  async registerAgent(
    workspaceId: string,
    input: {
      id?: string;
      name: string;
      address?: string;
      type?: AgentRecord['type'];
      harness?: string;
      provider?: string;
      model?: string;
      description?: string;
      persona?: string;
      status?: AgentRecord['status'];
      receivesMessages?: boolean;
      metadata?: Record<string, unknown>;
    }
  ): Promise<{ agent: AgentRecord; token: string }> {
    const existing = await this.getAgent(workspaceId, input.name);
    if (existing) {
      throw new Error(`Agent "${input.name}" already exists in this workspace`);
    }
    const id = input.id ?? randomId('agent');
    const token = `ar_ag_${randomId('tok').slice(4)}`;
    const now = new Date().toISOString();
    const status = input.status ?? 'online';
    const liveness = status === 'offline' ? 'offline' : status === 'idle' ? 'idle' : 'live';
    const address = input.address ?? `${input.name.toLowerCase().replace(/[^a-z0-9_-]/g, '-')}@local-node`;

    await this.db.execute(
      `INSERT INTO agents (
        id, workspace_id, name, address, type, harness, provider, model, description,
        persona, status, liveness, token_hash, receives_messages, metadata_json, last_seen_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        workspaceId,
        input.name,
        address,
        input.type ?? 'agent',
        input.harness ?? 'custom',
        input.provider ?? 'gemini',
        input.model ?? 'gemini-2.5-flash',
        input.description ?? '',
        input.persona ?? null,
        status,
        liveness,
        sha256Hex(token),
        input.receivesMessages !== false ? 1 : 0,
        JSON.stringify(input.metadata ?? {}),
        now,
        now,
      ]
    );

    return { agent: (await this.getAgent(workspaceId, id))!, token };
  }

  async updateAgent(
    workspaceId: string,
    agentId: string,
    patch: {
      status?: AgentRecord['status'];
      receivesMessages?: boolean;
      description?: string;
      model?: string;
      provider?: string;
    }
  ): Promise<AgentRecord | null> {
    const current = await this.getAgent(workspaceId, agentId);
    if (!current) return null;
    const status = patch.status ?? current.status;
    const liveness = status === 'offline' ? 'offline' : status === 'idle' ? 'idle' : 'live';
    await this.db.execute(
      `UPDATE agents
       SET status = ?, liveness = ?, receives_messages = ?, description = ?, model = ?, provider = ?, last_seen_at = ?
       WHERE workspace_id = ? AND id = ?`,
      [
        status,
        liveness,
        patch.receivesMessages !== undefined ? (patch.receivesMessages ? 1 : 0) : current.receivesMessages ? 1 : 0,
        patch.description ?? current.description,
        patch.model ?? current.model,
        patch.provider ?? current.provider,
        new Date().toISOString(),
        workspaceId,
        current.id,
      ]
    );
    return this.getAgent(workspaceId, current.id);
  }

  async deleteAgent(workspaceId: string, agentId: string): Promise<boolean> {
    const res = await this.db.execute('DELETE FROM agents WHERE workspace_id = ? AND id = ?', [
      workspaceId,
      agentId,
    ]);
    return res.changes > 0;
  }

  async listChannels(workspaceId: string, includeArchived = false): Promise<ChannelRecord[]> {
    const sql = includeArchived
      ? `SELECT c.*, (SELECT COUNT(*) FROM channel_members cm WHERE cm.channel_id = c.id) as member_count
         FROM channels c WHERE c.workspace_id = ? ORDER BY c.created_at ASC`
      : `SELECT c.*, (SELECT COUNT(*) FROM channel_members cm WHERE cm.channel_id = c.id) as member_count
         FROM channels c WHERE c.workspace_id = ? AND c.is_archived = 0 ORDER BY c.created_at ASC`;
    const rows = await this.db.query(sql, [workspaceId]);
    return rows.map((row) => ({
      id: String(row.id),
      workspaceId: String(row.workspace_id),
      name: String(row.name),
      topic: row.topic ? String(row.topic) : null,
      isArchived: Boolean(row.is_archived),
      createdBy: row.created_by ? String(row.created_by) : null,
      createdAt: String(row.created_at),
      memberCount: Number(row.member_count ?? 0),
    }));
  }

  async createChannel(
    workspaceId: string,
    input: { id?: string; name: string; topic?: string; createdBy?: string }
  ): Promise<ChannelRecord> {
    const normalizedName = input.name.replace(/^#/, '').trim();
    const existing = await this.db.queryOne(
      'SELECT * FROM channels WHERE workspace_id = ? AND name = ?',
      [workspaceId, normalizedName]
    );
    if (existing) {
      return {
        id: String(existing.id),
        workspaceId: String(existing.workspace_id),
        name: String(existing.name),
        topic: existing.topic ? String(existing.topic) : null,
        isArchived: Boolean(existing.is_archived),
        createdBy: existing.created_by ? String(existing.created_by) : null,
        createdAt: String(existing.created_at),
      };
    }
    const id = input.id ?? randomId('ch');
    const now = new Date().toISOString();
    await this.db.execute(
      `INSERT INTO channels (id, workspace_id, name, topic, is_archived, created_by, created_at)
       VALUES (?, ?, ?, ?, 0, ?, ?)`,
      [id, workspaceId, normalizedName, input.topic ?? null, input.createdBy ?? null, now]
    );
    return {
      id,
      workspaceId,
      name: normalizedName,
      topic: input.topic ?? null,
      isArchived: false,
      createdBy: input.createdBy ?? null,
      createdAt: now,
      memberCount: 0,
    };
  }

  async joinChannel(channelId: string, agentId: string, role = 'member'): Promise<void> {
    await this.db.execute(
      `INSERT INTO channel_members (channel_id, agent_id, role, muted, joined_at)
       VALUES (?, ?, ?, 0, ?)
       ON CONFLICT(channel_id, agent_id) DO NOTHING`,
      [channelId, agentId, role, new Date().toISOString()]
    );
  }

  async listSessions(workspaceId: string): Promise<SessionRecord[]> {
    const rows = await this.db.query(
      'SELECT * FROM sessions WHERE workspace_id = ? ORDER BY updated_at DESC',
      [workspaceId]
    );
    return rows.map(mapSession);
  }

  async getSession(workspaceId: string, sessionId: string): Promise<SessionRecord | null> {
    const row = await this.db.queryOne('SELECT * FROM sessions WHERE workspace_id = ? AND id = ?', [
      workspaceId,
      sessionId,
    ]);
    return row ? mapSession(row) : null;
  }

  async createSession(
    workspaceId: string,
    input: {
      id?: string;
      agentId?: string | null;
      title: string;
      project?: string;
      directory?: string;
      originCli?: string;
      sharingMode?: SessionRecord['sharingMode'];
      receivesMessages?: boolean;
      shared?: boolean;
    }
  ): Promise<SessionRecord> {
    const id = input.id ?? randomId('sess');
    const now = new Date().toISOString();
    const receives = input.receivesMessages ?? true;
    const shared = receives ? true : (input.shared ?? false);
    await this.db.execute(
      `INSERT INTO sessions (
        id, workspace_id, agent_id, title, project, directory, origin_cli,
        sharing_mode, receives_messages, shared, live, updated_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [
        id,
        workspaceId,
        input.agentId ?? null,
        input.title,
        input.project ?? 'default',
        input.directory ?? '.',
        input.originCli ?? 'claude',
        input.sharingMode ?? 'selected',
        receives ? 1 : 0,
        shared ? 1 : 0,
        now,
        now,
      ]
    );
    return (await this.getSession(workspaceId, id))!;
  }

  async updateSession(
    workspaceId: string,
    sessionId: string,
    patch: { receivesMessages?: boolean; shared?: boolean; live?: boolean; title?: string }
  ): Promise<SessionRecord | null> {
    const current = await this.getSession(workspaceId, sessionId);
    if (!current) return null;
    const receivesMessages = patch.receivesMessages ?? current.receivesMessages;
    // Mirror verified Agent Relay rule: enabling Receives messages also enables sharing/upload.
    const shared = receivesMessages ? true : (patch.shared ?? current.shared);
    await this.db.execute(
      `UPDATE sessions
       SET receives_messages = ?, shared = ?, live = ?, title = ?, updated_at = ?
       WHERE workspace_id = ? AND id = ?`,
      [
        receivesMessages ? 1 : 0,
        shared ? 1 : 0,
        (patch.live ?? current.live) ? 1 : 0,
        patch.title ?? current.title,
        new Date().toISOString(),
        workspaceId,
        sessionId,
      ]
    );
    return this.getSession(workspaceId, sessionId);
  }

  async listSessionTurns(workspaceId: string, sessionId: string): Promise<SessionTurnRecord[]> {
    const rows = await this.db.query(
      'SELECT * FROM session_turns WHERE workspace_id = ? AND session_id = ? ORDER BY turn_index ASC',
      [workspaceId, sessionId]
    );
    return rows.map(mapTurn);
  }

  async addSessionTurn(
    workspaceId: string,
    sessionId: string,
    input: {
      role: SessionTurnRecord['role'];
      actorId: string;
      actorName: string;
      content: string;
      metadata?: Record<string, unknown>;
    }
  ): Promise<SessionTurnRecord> {
    const maxRow = await this.db.queryOne<{ max_idx: number | null }>(
      'SELECT MAX(turn_index) as max_idx FROM session_turns WHERE session_id = ?',
      [sessionId]
    );
    const turnIndex = (maxRow?.max_idx ?? -1) + 1;
    const id = randomId('turn');
    const now = new Date().toISOString();
    await this.db.execute(
      `INSERT INTO session_turns (id, session_id, workspace_id, turn_index, role, actor_id, actor_name, content, metadata_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        sessionId,
        workspaceId,
        turnIndex,
        input.role,
        input.actorId,
        input.actorName,
        input.content,
        JSON.stringify(input.metadata ?? {}),
        now,
      ]
    );
    await this.db.execute('UPDATE sessions SET updated_at = ? WHERE id = ?', [now, sessionId]);
    const row = await this.db.queryOne('SELECT * FROM session_turns WHERE id = ?', [id]);
    return mapTurn(row!);
  }

  async listTasks(workspaceId: string): Promise<TaskRecord[]> {
    const rows = await this.db.query(
      'SELECT * FROM tasks WHERE workspace_id = ? ORDER BY updated_at DESC',
      [workspaceId]
    );
    return rows.map(mapTask);
  }

  async getTask(workspaceId: string, taskId: string): Promise<TaskRecord | null> {
    const row = await this.db.queryOne('SELECT * FROM tasks WHERE workspace_id = ? AND id = ?', [
      workspaceId,
      taskId,
    ]);
    return row ? mapTask(row) : null;
  }

  async createTask(
    workspaceId: string,
    input: {
      id?: string;
      title: string;
      description: string;
      objective?: string;
      category?: string;
      assignedAgentId?: string | null;
      sessionId?: string | null;
      constraints?: string[];
    }
  ): Promise<TaskRecord> {
    const id = input.id ?? randomId('task');
    const now = new Date().toISOString();
    await this.db.execute(
      `INSERT INTO tasks (
        id, workspace_id, title, description, objective, category, status,
        assigned_agent_id, session_id, constraints_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        workspaceId,
        input.title,
        input.description,
        input.objective ?? input.description,
        input.category ?? 'general',
        input.assignedAgentId ? 'in_progress' : 'pending',
        input.assignedAgentId ?? null,
        input.sessionId ?? null,
        JSON.stringify(input.constraints ?? []),
        now,
        now,
      ]
    );
    return (await this.getTask(workspaceId, id))!;
  }

  async updateTask(
    workspaceId: string,
    taskId: string,
    patch: Partial<
      Pick<
        TaskRecord,
        | 'status'
        | 'assignedAgentId'
        | 'sessionId'
        | 'category'
        | 'filesCreated'
        | 'filesModified'
        | 'artifacts'
        | 'errors'
        | 'testResults'
        | 'constraints'
        | 'decisions'
      >
    >
  ): Promise<TaskRecord | null> {
    const current = await this.getTask(workspaceId, taskId);
    if (!current) return null;
    const now = new Date().toISOString();
    await this.db.execute(
      `UPDATE tasks
       SET status = ?, assigned_agent_id = ?, session_id = ?, category = ?,
           files_created_json = ?, files_modified_json = ?, artifacts_json = ?,
           errors_json = ?, test_results_json = ?, constraints_json = ?, decisions_json = ?, updated_at = ?
       WHERE workspace_id = ? AND id = ?`,
      [
        patch.status ?? current.status,
        patch.assignedAgentId !== undefined ? patch.assignedAgentId : current.assignedAgentId,
        patch.sessionId !== undefined ? patch.sessionId : current.sessionId,
        patch.category ?? current.category,
        JSON.stringify(patch.filesCreated ?? current.filesCreated),
        JSON.stringify(patch.filesModified ?? current.filesModified),
        JSON.stringify(patch.artifacts ?? current.artifacts),
        JSON.stringify(patch.errors ?? current.errors),
        JSON.stringify(patch.testResults ?? current.testResults),
        JSON.stringify(patch.constraints ?? current.constraints),
        JSON.stringify(patch.decisions ?? current.decisions),
        now,
        workspaceId,
        taskId,
      ]
    );
    return this.getTask(workspaceId, taskId);
  }

  async createMessage(
    workspaceId: string,
    input: {
      kind: MessageRecord['kind'];
      channelId?: string | null;
      conversationId?: string | null;
      threadId?: string | null;
      senderAgentId?: string | null;
      senderName: string;
      recipientAgentId?: string | null;
      recipientName?: string | null;
      text: string;
      mode?: MessageRecord['mode'];
      metadata?: Record<string, unknown>;
      attachments?: MessageRecord['attachments'];
      idempotencyKey?: string | null;
    }
  ): Promise<{ message: MessageRecord; delivery: DeliveryRecord | null; deduplicated: boolean }> {
    if (input.idempotencyKey) {
      const existing = await this.db.queryOne(
        'SELECT * FROM messages WHERE workspace_id = ? AND idempotency_key = ?',
        [workspaceId, input.idempotencyKey]
      );
      if (existing) {
        const msg = mapMessage(existing);
        const delRow = await this.db.queryOne('SELECT * FROM deliveries WHERE message_id = ?', [msg.id]);
        return { message: msg, delivery: delRow ? mapDelivery(delRow) : null, deduplicated: true };
      }
    }

    const id = randomId('msg');
    const now = new Date().toISOString();
    await this.db.execute(
      `INSERT INTO messages (
        id, workspace_id, kind, channel_id, conversation_id, thread_id,
        sender_agent_id, sender_name, recipient_agent_id, recipient_name,
        text, mode, metadata_json, attachments_json, reactions_json, idempotency_key, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?)`,
      [
        id,
        workspaceId,
        input.kind,
        input.channelId ?? null,
        input.conversationId ?? null,
        input.threadId ?? null,
        input.senderAgentId ?? null,
        sanitizeUntrustedText(input.senderName),
        input.recipientAgentId ?? null,
        input.recipientName ?? null,
        input.text,
        input.mode ?? 'wait',
        JSON.stringify(input.metadata ?? {}),
        JSON.stringify(input.attachments ?? []),
        input.idempotencyKey ?? null,
        now,
      ]
    );

    let delivery: DeliveryRecord | null = null;
    if (input.recipientAgentId) {
      const recipient = await this.getAgent(workspaceId, input.recipientAgentId);
      const delId = randomId('del');
      // Only mark delivered immediately if recipient is online and accepts messages; otherwise stay queued or failed
      const canDeliverNow = Boolean(recipient && recipient.receivesMessages && recipient.status !== 'offline');
      const status: DeliveryRecord['status'] = canDeliverNow ? 'delivered' : 'queued';
      await this.db.execute(
        `INSERT INTO deliveries (
          id, workspace_id, message_id, recipient_agent_id, status, attempts, delivered_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [delId, workspaceId, id, input.recipientAgentId, status, canDeliverNow ? 1 : 0, canDeliverNow ? now : null, now]
      );
      const delRow = await this.db.queryOne('SELECT * FROM deliveries WHERE id = ?', [delId]);
      delivery = delRow ? mapDelivery(delRow) : null;
    }

    const msgRow = await this.db.queryOne('SELECT * FROM messages WHERE id = ?', [id]);
    return { message: mapMessage(msgRow!), delivery, deduplicated: false };
  }

  async listMessages(
    workspaceId: string,
    filter: { channelId?: string; conversationId?: string; limit?: number } = {}
  ): Promise<MessageRecord[]> {
    const limit = Math.min(Math.max(filter.limit ?? 100, 1), 500);
    if (filter.channelId) {
      const rows = await this.db.query(
        'SELECT * FROM messages WHERE workspace_id = ? AND channel_id = ? ORDER BY created_at ASC LIMIT ?',
        [workspaceId, filter.channelId, limit]
      );
      return rows.map(mapMessage);
    }
    if (filter.conversationId) {
      const rows = await this.db.query(
        'SELECT * FROM messages WHERE workspace_id = ? AND conversation_id = ? ORDER BY created_at ASC LIMIT ?',
        [workspaceId, filter.conversationId, limit]
      );
      return rows.map(mapMessage);
    }
    const rows = await this.db.query(
      'SELECT * FROM messages WHERE workspace_id = ? ORDER BY created_at ASC LIMIT ?',
      [workspaceId, limit]
    );
    return rows.map(mapMessage);
  }

  async searchWorkspace(workspaceId: string, q: string): Promise<{
    messages: MessageRecord[];
    sessions: SessionRecord[];
    tasks: TaskRecord[];
  }> {
    const pattern = `%${q.trim()}%`;
    const [msgRows, sessRows, taskRows] = await Promise.all([
      this.db.query(
        'SELECT * FROM messages WHERE workspace_id = ? AND (text LIKE ? OR sender_name LIKE ?) ORDER BY created_at DESC LIMIT 50',
        [workspaceId, pattern, pattern]
      ),
      this.db.query(
        'SELECT * FROM sessions WHERE workspace_id = ? AND (title LIKE ? OR project LIKE ?) ORDER BY updated_at DESC LIMIT 30',
        [workspaceId, pattern, pattern]
      ),
      this.db.query(
        'SELECT * FROM tasks WHERE workspace_id = ? AND (title LIKE ? OR description LIKE ?) ORDER BY updated_at DESC LIMIT 30',
        [workspaceId, pattern, pattern]
      ),
    ]);
    return {
      messages: msgRows.map(mapMessage),
      sessions: sessRows.map(mapSession),
      tasks: taskRows.map(mapTask),
    };
  }

  async addReaction(workspaceId: string, messageId: string, emoji: string, agentName: string): Promise<MessageRecord | null> {
    const row = await this.db.queryOne('SELECT * FROM messages WHERE workspace_id = ? AND id = ?', [
      workspaceId,
      messageId,
    ]);
    if (!row) return null;
    const msg = mapMessage(row);
    const existing = msg.reactions.find((r) => r.emoji === emoji);
    if (existing) {
      if (!existing.agents.includes(agentName)) {
        existing.agents.push(agentName);
        existing.count = existing.agents.length;
      }
    } else {
      msg.reactions.push({ emoji, count: 1, agents: [agentName] });
    }
    await this.db.execute('UPDATE messages SET reactions_json = ? WHERE id = ?', [
      JSON.stringify(msg.reactions),
      messageId,
    ]);
    return msg;
  }

  async listDeliveries(workspaceId: string, recipientAgentId?: string): Promise<DeliveryRecord[]> {
    const sql = recipientAgentId
      ? 'SELECT * FROM deliveries WHERE workspace_id = ? AND recipient_agent_id = ? ORDER BY created_at DESC'
      : 'SELECT * FROM deliveries WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 100';
    const rows = await this.db.query(sql, recipientAgentId ? [workspaceId, recipientAgentId] : [workspaceId]);
    return rows.map(mapDelivery);
  }

  async updateDeliveryStatus(
    workspaceId: string,
    deliveryId: string,
    status: DeliveryRecord['status'],
    errorMessage?: string | null
  ): Promise<DeliveryRecord | null> {
    const now = new Date().toISOString();
    const row = await this.db.queryOne('SELECT * FROM deliveries WHERE workspace_id = ? AND id = ?', [
      workspaceId,
      deliveryId,
    ]);
    if (!row) return null;
    const current = mapDelivery(row);
    await this.db.execute(
      `UPDATE deliveries
       SET status = ?,
           attempts = ?,
           error_message = ?,
           delivered_at = ?,
           acknowledged_at = ?,
           processed_at = ?
       WHERE workspace_id = ? AND id = ?`,
      [
        status,
        status === 'delivered' ? current.attempts + 1 : current.attempts,
        errorMessage ?? null,
        status === 'delivered' ? (current.deliveredAt ?? now) : current.deliveredAt,
        status === 'acknowledged' || status === 'processed' ? (current.acknowledgedAt ?? now) : current.acknowledgedAt,
        status === 'processed' ? now : current.processedAt,
        workspaceId,
        deliveryId,
      ]
    );
    const updated = await this.db.queryOne('SELECT * FROM deliveries WHERE id = ?', [deliveryId]);
    return updated ? mapDelivery(updated) : null;
  }

  async saveFile(
    workspaceId: string,
    input: { filename: string; contentType: string; dataBase64: string; uploadedBy?: string }
  ): Promise<{ id: string; filename: string; contentType: string; sizeBytes: number; createdAt: string }> {
    const id = randomId('file');
    const sizeBytes = Buffer.from(input.dataBase64, 'base64').byteLength;
    const now = new Date().toISOString();
    await this.db.execute(
      `INSERT INTO files (id, workspace_id, filename, content_type, size_bytes, content_base64, uploaded_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, workspaceId, input.filename, input.contentType, sizeBytes, input.dataBase64, input.uploadedBy ?? null, now]
    );
    return { id, filename: input.filename, contentType: input.contentType, sizeBytes, createdAt: now };
  }

  async getFile(workspaceId: string, fileId: string): Promise<{
    id: string;
    filename: string;
    contentType: string;
    sizeBytes: number;
    contentBase64: string;
    createdAt: string;
  } | null> {
    const row = await this.db.queryOne('SELECT * FROM files WHERE workspace_id = ? AND id = ?', [
      workspaceId,
      fileId,
    ]);
    if (!row) return null;
    return {
      id: String(row.id),
      filename: String(row.filename),
      contentType: String(row.content_type),
      sizeBytes: Number(row.size_bytes),
      contentBase64: String(row.content_base64),
      createdAt: String(row.created_at),
    };
  }

  async recordAudit(
    workspaceId: string,
    actorId: string,
    action: string,
    targetType: string,
    targetId: string,
    details: Record<string, unknown> = {}
  ): Promise<void> {
    await this.db.execute(
      `INSERT INTO audit_logs (id, workspace_id, actor_id, action, target_type, target_id, details_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [randomId('aud'), workspaceId, actorId, action, targetType, targetId, JSON.stringify(details), new Date().toISOString()]
    );
  }

  async listAuditLogs(workspaceId: string, limit = 50): Promise<AuditLogRecord[]> {
    const rows = await this.db.query(
      'SELECT * FROM audit_logs WHERE workspace_id = ? ORDER BY created_at DESC LIMIT ?',
      [workspaceId, limit]
    );
    return rows.map((r) => ({
      id: String(r.id),
      workspaceId: String(r.workspace_id),
      actorId: String(r.actor_id),
      action: String(r.action),
      targetType: String(r.target_type),
      targetId: String(r.target_id),
      details: parseJson(r.details_json as string, {}),
      createdAt: String(r.created_at),
    }));
  }
}
