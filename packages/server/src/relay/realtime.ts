import { WebSocketServer, WebSocket } from 'ws';
import type { Server as HttpServer } from 'node:http';
import type { DatabaseAdapter } from '../db/database.js';
import { randomId } from '../security/crypto.js';
import type { RelayRealtimeEventType } from './relay.types.js';

export interface RealtimeEnvelope {
  seq: number;
  id: string;
  workspaceId: string;
  type: RelayRealtimeEventType;
  payload: Record<string, unknown>;
  createdAt: string;
}

interface ClientSubscription {
  ws: WebSocket;
  workspaceId: string;
  agentId?: string;
}

export class RealtimeHub {
  private wss: WebSocketServer | null = null;
  private readonly clients = new Set<ClientSubscription>();

  constructor(private readonly db: DatabaseAdapter) {}

  attach(server: HttpServer): void {
    this.wss = new WebSocketServer({ noServer: true });

    server.on('upgrade', (request, socket, head) => {
      const reqUrl = new URL(request.url ?? '/', 'http://localhost');
      if (reqUrl.pathname !== '/ws' && reqUrl.pathname !== '/v1/ws' && reqUrl.pathname !== '/v1/node/ws') {
        socket.destroy();
        return;
      }

      this.wss!.handleUpgrade(request, socket, head, (ws) => {
        const workspaceId = reqUrl.searchParams.get('workspaceId') || 'ws_acme_demo';
        const agentId = reqUrl.searchParams.get('agentId') || undefined;
        const sinceRaw = reqUrl.searchParams.get('since');
        const sinceSeq = sinceRaw ? Number.parseInt(sinceRaw, 10) : 0;

        const sub: ClientSubscription = { ws, workspaceId, agentId };
        this.clients.add(sub);

        ws.send(
          JSON.stringify({
            type: 'connected',
            workspaceId,
            agentId: agentId ?? null,
            ts: new Date().toISOString(),
          })
        );

        if (Number.isFinite(sinceSeq) && sinceSeq > 0) {
          void this.replayEvents(sub, sinceSeq);
        }

        ws.on('message', (raw) => {
          try {
            const msg = JSON.parse(raw.toString('utf8')) as { type?: string };
            if (msg.type === 'ping') {
              ws.send(JSON.stringify({ type: 'pong', ts: new Date().toISOString() }));
            }
          } catch {
            // Ignore malformed client frames
          }
        });

        ws.on('close', () => {
          this.clients.delete(sub);
        });
      });
    });
  }

  private async replayEvents(sub: ClientSubscription, sinceSeq: number): Promise<void> {
    const rows = await this.db.query<{
      seq: number;
      id: string;
      workspace_id: string;
      event_type: RelayRealtimeEventType;
      payload_json: string;
      created_at: string;
    }>(
      `SELECT seq, id, workspace_id, event_type, payload_json, created_at
       FROM workspace_events
       WHERE workspace_id = ? AND seq > ?
       ORDER BY seq ASC
       LIMIT 200`,
      [sub.workspaceId, sinceSeq]
    );

    for (const row of rows) {
      if (sub.ws.readyState !== WebSocket.OPEN) break;
      const envelope: RealtimeEnvelope = {
        seq: row.seq,
        id: row.id,
        workspaceId: row.workspace_id,
        type: row.event_type,
        payload: JSON.parse(row.payload_json) as Record<string, unknown>,
        createdAt: row.created_at,
      };
      sub.ws.send(JSON.stringify({ type: 'event', event: envelope }));
    }
  }

  async publish(
    workspaceId: string,
    type: RelayRealtimeEventType,
    payload: Record<string, unknown>
  ): Promise<RealtimeEnvelope> {
    const id = randomId('evt');
    const createdAt = new Date().toISOString();
    const payloadJson = JSON.stringify(payload);

    await this.db.execute(
      `INSERT INTO workspace_events (id, workspace_id, event_type, payload_json, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [id, workspaceId, type, payloadJson, createdAt]
    );

    const row = await this.db.queryOne<{ seq: number }>(
      `SELECT seq FROM workspace_events WHERE id = ?`,
      [id]
    );

    const envelope: RealtimeEnvelope = {
      seq: Number(row?.seq ?? 0),
      id,
      workspaceId,
      type,
      payload,
      createdAt,
    };

    const frame = JSON.stringify({ type: 'event', event: envelope });
    for (const client of this.clients) {
      if (client.workspaceId === workspaceId && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(frame);
      }
    }

    return envelope;
  }

  async close(): Promise<void> {
    for (const client of this.clients) {
      client.ws.close();
    }
    this.clients.clear();
    if (this.wss) {
      await new Promise<void>((resolve) => this.wss!.close(() => resolve()));
      this.wss = null;
    }
  }
}
