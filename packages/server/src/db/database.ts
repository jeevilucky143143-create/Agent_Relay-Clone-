import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Pool } from 'pg';

export type SqlParam = string | number | boolean | null | Uint8Array;

export interface DatabaseAdapter {
  readonly dialect: 'sqlite' | 'postgres';
  query<T extends Record<string, unknown> = Record<string, unknown>>(
    sql: string,
    params?: readonly SqlParam[]
  ): Promise<T[]>;
  queryOne<T extends Record<string, unknown> = Record<string, unknown>>(
    sql: string,
    params?: readonly SqlParam[]
  ): Promise<T | null>;
  execute(sql: string, params?: readonly SqlParam[]): Promise<{ changes: number }>;
  execRaw(sql: string): Promise<void>;
  transaction<T>(fn: () => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/**
 * Convert positional `?` parameters into PostgreSQL `$1, $2, ...` placeholders
 * while leaving `?` characters inside single-quoted string literals untouched.
 */
export function toPostgresPlaceholders(sql: string): string {
  let out = '';
  let index = 1;
  let inSingleQuote = false;
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i]!;
    if (ch === "'" && sql[i - 1] !== '\\') {
      inSingleQuote = !inSingleQuote;
      out += ch;
      continue;
    }
    if (ch === '?' && !inSingleQuote) {
      out += `$${index}`;
      index += 1;
      continue;
    }
    out += ch;
  }
  return out;
}

function normalizeSqliteParams(params: readonly SqlParam[]): Array<string | number | null | Uint8Array> {
  return params.map((value) => {
    if (typeof value === 'boolean') return value ? 1 : 0;
    if (value === undefined) return null;
    return value;
  });
}

export class SqliteDatabaseAdapter implements DatabaseAdapter {
  readonly dialect = 'sqlite' as const;
  private readonly db: DatabaseSync;

  constructor(filename: string) {
    if (filename !== ':memory:') {
      fs.mkdirSync(path.dirname(path.resolve(filename)), { recursive: true });
    }
    this.db = new DatabaseSync(filename);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
  }

  async query<T extends Record<string, unknown> = Record<string, unknown>>(
    sql: string,
    params: readonly SqlParam[] = []
  ): Promise<T[]> {
    const stmt = this.db.prepare(sql);
    const rows = stmt.all(...normalizeSqliteParams(params)) as T[];
    return rows;
  }

  async queryOne<T extends Record<string, unknown> = Record<string, unknown>>(
    sql: string,
    params: readonly SqlParam[] = []
  ): Promise<T | null> {
    const stmt = this.db.prepare(sql);
    const row = stmt.get(...normalizeSqliteParams(params)) as T | undefined;
    return row ?? null;
  }

  async execute(sql: string, params: readonly SqlParam[] = []): Promise<{ changes: number }> {
    const stmt = this.db.prepare(sql);
    const result = stmt.run(...normalizeSqliteParams(params));
    return { changes: Number(result.changes ?? 0) };
  }

  async execRaw(sql: string): Promise<void> {
    this.db.exec(sql);
  }

  async transaction<T>(fn: () => Promise<T>): Promise<T> {
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const result = await fn();
      this.db.exec('COMMIT;');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK;');
      throw error;
    }
  }

  async close(): Promise<void> {
    this.db.close();
  }
}

export class PostgresDatabaseAdapter implements DatabaseAdapter {
  readonly dialect = 'postgres' as const;
  private readonly pool: Pool;

  constructor(connectionString: string) {
    this.pool = new Pool({ connectionString });
  }

  async query<T extends Record<string, unknown> = Record<string, unknown>>(
    sql: string,
    params: readonly SqlParam[] = []
  ): Promise<T[]> {
    const result = await this.pool.query(toPostgresPlaceholders(sql), [...params]);
    return result.rows as T[];
  }

  async queryOne<T extends Record<string, unknown> = Record<string, unknown>>(
    sql: string,
    params: readonly SqlParam[] = []
  ): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows[0] ?? null;
  }

  async execute(sql: string, params: readonly SqlParam[] = []): Promise<{ changes: number }> {
    const result = await this.pool.query(toPostgresPlaceholders(sql), [...params]);
    return { changes: result.rowCount ?? 0 };
  }

  async execRaw(sql: string): Promise<void> {
    await this.pool.query(sql);
  }

  async transaction<T>(fn: () => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn();
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

export function createDatabaseAdapter(options: { databaseUrl?: string; sqlitePath?: string } = {}): DatabaseAdapter {
  if (options.databaseUrl && (options.databaseUrl.startsWith('postgres://') || options.databaseUrl.startsWith('postgresql://'))) {
    return new PostgresDatabaseAdapter(options.databaseUrl);
  }
  if (options.sqlitePath) {
    return new SqliteDatabaseAdapter(options.sqlitePath);
  }
  const databaseUrl = (process.env.DATABASE_URL ?? '').trim();
  if (databaseUrl.startsWith('postgres://') || databaseUrl.startsWith('postgresql://')) {
    return new PostgresDatabaseAdapter(databaseUrl);
  }
  const sqlitePath = (process.env.SQLITE_PATH ?? './data/agent-relay.sqlite').trim();
  return new SqliteDatabaseAdapter(sqlitePath || './data/agent-relay.sqlite');
}
