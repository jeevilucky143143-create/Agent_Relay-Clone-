import type { DatabaseAdapter } from '../db/database.js';
import type { ContextTransferStatus, StructuredContextPackage } from './context.types.js';

function mapRow(row: Record<string, unknown>): StructuredContextPackage {
  const structured = JSON.parse(String(row.structured_context)) as Partial<StructuredContextPackage>;
  const sourceMessageIds = JSON.parse(String(row.source_message_ids ?? '[]')) as string[];

  return {
    contextId: String(row.id),
    workspaceId: String(row.workspace_id),
    taskId: String(row.task_id),
    sessionId: row.session_id ? String(row.session_id) : null,
    sourceAgentId: String(row.source_agent_id),
    destinationAgentId: String(row.destination_agent_id),
    objective: structured.objective ?? 'unknown',
    taskDescription: structured.taskDescription ?? 'unknown',
    summary: String(row.summary),
    completedWork: structured.completedWork ?? [],
    pendingWork: structured.pendingWork ?? [],
    decisions: structured.decisions ?? [],
    constraints: structured.constraints ?? [],
    conversationSummary: structured.conversationSummary ?? 'unknown',
    filesCreated: structured.filesCreated ?? [],
    filesModified: structured.filesModified ?? [],
    relevantArtifacts: structured.relevantArtifacts ?? [],
    errors: structured.errors ?? [],
    testResults: structured.testResults ?? [],
    nextSteps: structured.nextSteps ?? [],
    sourceMessageIds,
    version: Number(row.version ?? 1),
    status: row.status as ContextTransferStatus,
    aiProvider: String(row.ai_provider ?? 'fallback'),
    aiMode: (row.ai_mode as 'live' | 'fallback') ?? 'fallback',
    redactionCount: structured.redactionCount ?? 0,
    errorMessage: row.error_message ? String(row.error_message) : null,
    idempotencyKey: row.idempotency_key ? String(row.idempotency_key) : null,
    deliveryId: structured.deliveryId ?? null,
    createdAt: String(row.created_at),
    deliveredAt: row.delivered_at ? String(row.delivered_at) : null,
    acknowledgedAt: row.acknowledged_at ? String(row.acknowledged_at) : null,
    processedAt: row.processed_at ? String(row.processed_at) : null,
  };
}

export class ContextRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  async getNextVersion(workspaceId: string, taskId: string): Promise<number> {
    const row = await this.db.queryOne<{ max_ver: number | null }>(
      'SELECT MAX(version) as max_ver FROM context_transfers WHERE workspace_id = ? AND task_id = ?',
      [workspaceId, taskId]
    );
    return (row?.max_ver ?? 0) + 1;
  }

  async save(pkg: StructuredContextPackage): Promise<StructuredContextPackage> {
    await this.db.execute(
      `INSERT INTO context_transfers (
        id, workspace_id, task_id, session_id, source_agent_id, destination_agent_id,
        summary, structured_context, source_message_ids, version, status, error_message,
        idempotency_key, ai_provider, ai_mode, created_at, delivered_at, acknowledged_at, processed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        pkg.contextId,
        pkg.workspaceId,
        pkg.taskId,
        pkg.sessionId,
        pkg.sourceAgentId,
        pkg.destinationAgentId,
        pkg.summary,
        JSON.stringify(pkg),
        JSON.stringify(pkg.sourceMessageIds),
        pkg.version,
        pkg.status,
        pkg.errorMessage,
        pkg.idempotencyKey,
        pkg.aiProvider,
        pkg.aiMode,
        pkg.createdAt,
        pkg.deliveredAt,
        pkg.acknowledgedAt,
        pkg.processedAt,
      ]
    );
    return (await this.findById(pkg.workspaceId, pkg.contextId))!;
  }

  async findById(workspaceId: string, contextId: string): Promise<StructuredContextPackage | null> {
    const row = await this.db.queryOne(
      'SELECT * FROM context_transfers WHERE workspace_id = ? AND id = ?',
      [workspaceId, contextId]
    );
    return row ? mapRow(row) : null;
  }

  async findByIdempotencyKey(workspaceId: string, key: string): Promise<StructuredContextPackage | null> {
    const row = await this.db.queryOne(
      'SELECT * FROM context_transfers WHERE workspace_id = ? AND idempotency_key = ?',
      [workspaceId, key]
    );
    return row ? mapRow(row) : null;
  }

  async listByTask(workspaceId: string, taskId: string): Promise<StructuredContextPackage[]> {
    const rows = await this.db.query(
      'SELECT * FROM context_transfers WHERE workspace_id = ? AND task_id = ? ORDER BY version DESC, created_at DESC',
      [workspaceId, taskId]
    );
    return rows.map(mapRow);
  }

  async listByWorkspace(workspaceId: string, limit = 50): Promise<StructuredContextPackage[]> {
    const rows = await this.db.query(
      'SELECT * FROM context_transfers WHERE workspace_id = ? ORDER BY created_at DESC LIMIT ?',
      [workspaceId, limit]
    );
    return rows.map(mapRow);
  }

  async update(pkg: StructuredContextPackage): Promise<StructuredContextPackage> {
    await this.db.execute(
      `UPDATE context_transfers
       SET summary = ?, structured_context = ?, status = ?, error_message = ?,
           idempotency_key = ?, delivered_at = ?, acknowledged_at = ?, processed_at = ?
       WHERE workspace_id = ? AND id = ?`,
      [
        pkg.summary,
        JSON.stringify(pkg),
        pkg.status,
        pkg.errorMessage,
        pkg.idempotencyKey,
        pkg.deliveredAt,
        pkg.acknowledgedAt,
        pkg.processedAt,
        pkg.workspaceId,
        pkg.contextId,
      ]
    );
    return (await this.findById(pkg.workspaceId, pkg.contextId))!;
  }
}
