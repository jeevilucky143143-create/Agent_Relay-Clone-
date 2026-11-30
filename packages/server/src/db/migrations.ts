import type { DatabaseAdapter } from './database.js';

interface Migration {
  id: string;
  statements: string[];
}

const MIGRATIONS: Migration[] = [
  {
    id: '001_core_agent_relay_schema',
    statements: [
      `CREATE TABLE IF NOT EXISTS schema_migrations (
        id TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        avatar_url TEXT,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'member',
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS auth_sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS workspaces (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        workspace_key TEXT NOT NULL UNIQUE,
        system_prompt TEXT,
        sharing_mode TEXT NOT NULL DEFAULT 'selected',
        settings_json TEXT NOT NULL,
        created_by TEXT,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS agents (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        address TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'agent',
        harness TEXT NOT NULL DEFAULT 'custom',
        provider TEXT NOT NULL DEFAULT 'gemini',
        model TEXT NOT NULL DEFAULT 'unknown',
        description TEXT NOT NULL DEFAULT '',
        persona TEXT,
        status TEXT NOT NULL DEFAULT 'online',
        liveness TEXT NOT NULL DEFAULT 'live',
        token_hash TEXT,
        receives_messages INTEGER NOT NULL DEFAULT 1,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        last_seen_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE (workspace_id, name)
      )`,
      `CREATE INDEX IF NOT EXISTS idx_agents_workspace ON agents(workspace_id)`,
      `CREATE TABLE IF NOT EXISTS channels (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        topic TEXT,
        is_archived INTEGER NOT NULL DEFAULT 0,
        created_by TEXT,
        created_at TEXT NOT NULL,
        UNIQUE (workspace_id, name)
      )`,
      `CREATE TABLE IF NOT EXISTS channel_members (
        channel_id TEXT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
        agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
        role TEXT NOT NULL DEFAULT 'member',
        muted INTEGER NOT NULL DEFAULT 0,
        joined_at TEXT NOT NULL,
        PRIMARY KEY (channel_id, agent_id)
      )`,
      `CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL,
        title TEXT NOT NULL,
        project TEXT NOT NULL DEFAULT 'default',
        directory TEXT NOT NULL DEFAULT '.',
        origin_cli TEXT NOT NULL DEFAULT 'claude',
        sharing_mode TEXT NOT NULL DEFAULT 'selected',
        receives_messages INTEGER NOT NULL DEFAULT 1,
        shared INTEGER NOT NULL DEFAULT 1,
        live INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_sessions_workspace ON sessions(workspace_id)`,
      `CREATE TABLE IF NOT EXISTS session_turns (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        turn_index INTEGER NOT NULL,
        role TEXT NOT NULL,
        actor_id TEXT NOT NULL,
        actor_name TEXT NOT NULL,
        content TEXT NOT NULL,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_turns_session ON session_turns(session_id, turn_index)`,
      `CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        objective TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'general',
        status TEXT NOT NULL DEFAULT 'pending',
        assigned_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL,
        session_id TEXT REFERENCES sessions(id) ON DELETE SET NULL,
        files_created_json TEXT NOT NULL DEFAULT '[]',
        files_modified_json TEXT NOT NULL DEFAULT '[]',
        artifacts_json TEXT NOT NULL DEFAULT '[]',
        errors_json TEXT NOT NULL DEFAULT '[]',
        test_results_json TEXT NOT NULL DEFAULT '[]',
        constraints_json TEXT NOT NULL DEFAULT '[]',
        decisions_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_tasks_workspace ON tasks(workspace_id)`,
      `CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        kind TEXT NOT NULL,
        channel_id TEXT REFERENCES channels(id) ON DELETE CASCADE,
        conversation_id TEXT,
        thread_id TEXT,
        sender_agent_id TEXT,
        sender_name TEXT NOT NULL,
        recipient_agent_id TEXT,
        recipient_name TEXT,
        text TEXT NOT NULL,
        mode TEXT NOT NULL DEFAULT 'wait',
        metadata_json TEXT NOT NULL DEFAULT '{}',
        attachments_json TEXT NOT NULL DEFAULT '[]',
        reactions_json TEXT NOT NULL DEFAULT '[]',
        idempotency_key TEXT,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_messages_workspace ON messages(workspace_id, created_at)`,
      `CREATE INDEX IF NOT EXISTS idx_messages_channel ON messages(channel_id, created_at)`,
      `CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at)`,
      `CREATE TABLE IF NOT EXISTS deliveries (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
        recipient_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
        status TEXT NOT NULL DEFAULT 'queued',
        attempts INTEGER NOT NULL DEFAULT 0,
        error_message TEXT,
        defer_until TEXT,
        delivered_at TEXT,
        acknowledged_at TEXT,
        processed_at TEXT,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_deliveries_recipient ON deliveries(recipient_agent_id, status)`,
      `CREATE TABLE IF NOT EXISTS files (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        filename TEXT NOT NULL,
        content_type TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        content_base64 TEXT NOT NULL,
        uploaded_by TEXT,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        actor_id TEXT NOT NULL,
        action TEXT NOT NULL,
        target_type TEXT NOT NULL,
        target_id TEXT NOT NULL,
        details_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_audit_workspace ON audit_logs(workspace_id, created_at)`,
      `CREATE TABLE IF NOT EXISTS workspace_events (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        id TEXT NOT NULL UNIQUE,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        event_type TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
    ],
  },
  {
    id: '002_smart_context_and_recommendation_tables',
    statements: [
      `CREATE TABLE IF NOT EXISTS agent_capabilities (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
        skills TEXT NOT NULL DEFAULT '[]',
        specializations TEXT NOT NULL DEFAULT '[]',
        supported_tools TEXT NOT NULL DEFAULT '[]',
        supported_languages TEXT NOT NULL DEFAULT '[]',
        supported_frameworks TEXT NOT NULL DEFAULT '[]',
        supported_categories TEXT NOT NULL DEFAULT '[]',
        permissions TEXT NOT NULL DEFAULT '[]',
        cost_tier TEXT NOT NULL DEFAULT 'standard',
        estimated_cost_per_task REAL,
        current_workload INTEGER NOT NULL DEFAULT 0,
        completed_tasks INTEGER NOT NULL DEFAULT 0,
        success_rate REAL,
        average_completion_time REAL,
        updated_at TEXT NOT NULL,
        UNIQUE (workspace_id, agent_id)
      )`,
      `CREATE INDEX IF NOT EXISTS idx_agent_capabilities_ws ON agent_capabilities(workspace_id, agent_id)`,
      `CREATE TABLE IF NOT EXISTS context_transfers (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
        session_id TEXT REFERENCES sessions(id) ON DELETE SET NULL,
        source_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
        destination_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
        summary TEXT NOT NULL,
        structured_context TEXT NOT NULL,
        source_message_ids TEXT NOT NULL DEFAULT '[]',
        version INTEGER NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'generated',
        error_message TEXT,
        idempotency_key TEXT,
        ai_provider TEXT NOT NULL DEFAULT 'fallback',
        ai_mode TEXT NOT NULL DEFAULT 'fallback',
        created_at TEXT NOT NULL,
        delivered_at TEXT,
        acknowledged_at TEXT,
        processed_at TEXT
      )`,
      `CREATE INDEX IF NOT EXISTS idx_context_transfers_ws_task ON context_transfers(workspace_id, task_id, version)`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_context_transfers_idemp ON context_transfers(workspace_id, idempotency_key) WHERE idempotency_key IS NOT NULL`,
      `CREATE TABLE IF NOT EXISTS agent_recommendations (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        task_id TEXT,
        task_description TEXT NOT NULL,
        detected_category TEXT NOT NULL,
        required_skills TEXT NOT NULL DEFAULT '[]',
        recommendation_results TEXT NOT NULL,
        selected_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL,
        scoring_version TEXT NOT NULL DEFAULT 'hybrid-v1',
        ai_provider TEXT NOT NULL DEFAULT 'fallback',
        ai_mode TEXT NOT NULL DEFAULT 'fallback',
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_agent_recommendations_ws ON agent_recommendations(workspace_id, created_at)`,
      `CREATE TABLE IF NOT EXISTS recommendation_feedback (
        id TEXT PRIMARY KEY,
        recommendation_id TEXT NOT NULL REFERENCES agent_recommendations(id) ON DELETE CASCADE,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        selected_agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
        feedback TEXT NOT NULL,
        task_outcome TEXT,
        created_at TEXT NOT NULL
      )`,
    ],
  },
];

function adaptStatementForDialect(statement: string, dialect: 'sqlite' | 'postgres'): string {
  if (dialect === 'sqlite') {
    return statement;
  }
  return statement
    .replace('seq INTEGER PRIMARY KEY AUTOINCREMENT', 'seq BIGSERIAL PRIMARY KEY')
    .replace(/\bINTEGER\b/g, 'INTEGER')
    .replace(/\bREAL\b/g, 'DOUBLE PRECISION');
}

export async function runMigrations(db: DatabaseAdapter): Promise<void> {
  await db.execRaw(
    `CREATE TABLE IF NOT EXISTS schema_migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)`
  );

  for (const migration of MIGRATIONS) {
    const existing = await db.queryOne<{ id: string }>(
      'SELECT id FROM schema_migrations WHERE id = ?',
      [migration.id]
    );
    if (existing) continue;

    await db.transaction(async () => {
      for (const stmt of migration.statements) {
        await db.execRaw(adaptStatementForDialect(stmt, db.dialect));
      }
      await db.execute('INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)', [
        migration.id,
        new Date().toISOString(),
      ]);
    });
  }
}
