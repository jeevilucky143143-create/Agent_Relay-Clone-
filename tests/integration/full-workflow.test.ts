import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createAgentRelayServer, type ServerContainer } from '../../packages/server/src/app.js';

describe('Full Integrated E2E Workflow & Persistence (HTTP + WebSocket + SQLite)', () => {
  let srv: ServerContainer;
  let httpServer: http.Server;
  let baseUrl: string;
  let dbFile: string;

  beforeEach(async () => {
    dbFile = path.join(os.tmpdir(), `agent-relay-int-${Date.now()}.sqlite`);
    srv = await createAgentRelayServer({ sqlitePath: dbFile, seedDemo: true });
    httpServer = http.createServer(srv.app);
    srv.realtime.attach(httpServer);
    await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
    const addr = httpServer.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterEach(async () => {
    httpServer.close();
    await srv.close();
    fs.rmSync(dbFile, { force: true });
  });

  it('runs the complete Recommendation -> Execution -> Context Transfer -> Continuation flow with WebSocket events & restart persistence', async () => {
    // Connect WebSocket client
    const wsEvents: string[] = [];
    const ws = new WebSocket(`${baseUrl.replace('http', 'ws')}/ws?workspaceId=ws_acme_demo`);
    await new Promise<void>((resolve) => ws.once('open', () => resolve()));
    ws.on('message', (data) => {
      const msg = JSON.parse(data.toString()) as { type?: string; event?: { type?: string } };
      if (msg.type === 'event' && msg.event?.type) {
        wsEvents.push(msg.event.type);
      }
    });

    // 1. Recommend agent for frontend task
    const recRes = await fetch(`${baseUrl}/api/agents/recommend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskDescription: 'Create a responsive React website with login page' }),
    }).then((r) => r.json() as Promise<{ ok: boolean; data: { recommendationId: string; recommendations: Array<{ agentId: string }> } }>);
    expect(recRes.ok).toBe(true);
    expect(recRes.data.recommendations[0]!.agentId).toBe('agent_frontend');

    // 2. Create task assigned to Frontend Developer
    const taskRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Responsive React Storefront',
        description: 'Build Login and Catalog pages in React',
        assignedAgentId: 'agent_frontend',
      }),
    }).then((r) => r.json() as Promise<{ ok: boolean; data: { id: string; sessionId: string } }>);
    expect(taskRes.ok).toBe(true);
    const taskId = taskRes.data.id;

    // 3. Simulate frontend execution step
    const simRes = await fetch(`${baseUrl}/api/tasks/${taskId}/simulate-step`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }).then((r) => r.json() as Promise<{ ok: boolean; data: { simulated: boolean } }>);
    expect(simRes.ok).toBe(true);
    expect(simRes.data.simulated).toBe(true);

    // 4. Recommend next agent for backend integration
    const nextRec = await fetch(`${baseUrl}/api/agents/recommend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        taskId,
        taskDescription: 'Implement Express authentication API and PostgreSQL database',
      }),
    }).then((r) => r.json() as Promise<{ ok: boolean; data: { recommendations: Array<{ agentId: string }> } }>);
    expect(nextRec.data.recommendations[0]!.agentId).toBe('agent_backend');

    // 5. Generate Smart Context Transfer package
    const genCtx = await fetch(`${baseUrl}/api/context/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        taskId,
        sessionId: taskRes.data.sessionId,
        sourceAgentId: 'agent_frontend',
        destinationAgentId: 'agent_backend',
      }),
    }).then((r) => r.json() as Promise<{ ok: boolean; data: { contextId: string; status: string } }>);
    expect(genCtx.ok).toBe(true);
    expect(genCtx.data.status).toBe('generated');

    // 6. Transfer context
    const transferRes = await fetch(`${baseUrl}/api/context/transfer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contextId: genCtx.data.contextId }),
    }).then((r) => r.json() as Promise<{ ok: boolean; data: { status: string } }>);
    expect(transferRes.data.status).toBe('delivered');

    // 7. Acknowledge/process by destination agent
    const ackRes = await fetch(`${baseUrl}/api/context/${genCtx.data.contextId}/acknowledge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state: 'processed' }),
    }).then((r) => r.json() as Promise<{ ok: boolean; data: { status: string } }>);
    expect(ackRes.data.status).toBe('processed');

    // 8. Simulate backend continuation step
    const sim2 = await fetch(`${baseUrl}/api/tasks/${taskId}/simulate-step`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stage: 'complete' }),
    }).then((r) => r.json() as Promise<{ ok: boolean; data: { task: { status: string } } }>);
    expect(sim2.data.task.status).toBe('completed');

    // Give WS a brief moment to flush
    await new Promise((r) => setTimeout(r, 80));
    ws.close();
    expect(wsEvents).toContain('recommendation.generated');
    expect(wsEvents).toContain('context.generated');
    expect(wsEvents).toContain('context.delivered');
    expect(wsEvents).toContain('context.acknowledged');
    expect(wsEvents).toContain('task.completed');

    // 9. Restart server on the same SQLite file and verify persistence
    httpServer.close();
    await srv.close();

    srv = await createAgentRelayServer({ sqlitePath: dbFile, seedDemo: true });
    httpServer = http.createServer(srv.app);
    await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
    const addr2 = httpServer.address() as { port: number };
    const baseUrl2 = `http://127.0.0.1:${addr2.port}`;

    const persistedHistory = await fetch(`${baseUrl2}/api/context/history/${taskId}`).then(
      (r) => r.json() as Promise<{ ok: boolean; data: Array<{ contextId: string; status: string }> }>
    );
    expect(persistedHistory.ok).toBe(true);
    expect(persistedHistory.data[0]?.contextId).toBe(genCtx.data.contextId);
    expect(persistedHistory.data[0]?.status).toBe('processed');
  });
});
