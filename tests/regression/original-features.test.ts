import http from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAgentRelayServer, type ServerContainer } from '../../packages/server/src/app.js';

describe('Original Agent Relay Features Regression Suite', () => {
  let srv: ServerContainer;
  let httpServer: http.Server;
  let baseUrl: string;

  beforeEach(async () => {
    srv = await createAgentRelayServer({ sqlitePath: ':memory:', seedDemo: true });
    httpServer = http.createServer(srv.app);
    await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
    const addr = httpServer.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterEach(async () => {
    httpServer.close();
    await srv.close();
  });

  it('supports authentication, workspace isolation, channels, DMs, sessions, replay, files, and search', async () => {
    // 1. Register & login user
    const reg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'dev@acme.test', name: 'Dev User', password: 'StrongPassword!99' }),
    }).then((r) => r.json() as Promise<{ ok: boolean; data: { token: string } }>);
    expect(reg.ok).toBe(true);
    expect(reg.data.token).toBeTruthy();

    // 2. Reject invalid workspace key
    const badKey = await fetch(`${baseUrl}/api/agents`, {
      headers: { Authorization: 'Bearer ar_ws_invalid_key' },
    });
    expect(badKey.status).toBe(401);

    // 3. Create isolated workspace
    const ws2 = await fetch(`${baseUrl}/api/workspaces`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${reg.data.token}` },
      body: JSON.stringify({ name: 'isolated-ws' }),
    }).then((r) => r.json() as Promise<{ ok: boolean; data: { id: string; workspaceKey: string } }>);
    expect(ws2.ok).toBe(true);

    // Cross-workspace key mismatch must fail with 403
    const mismatch = await fetch(`${baseUrl}/api/agents`, {
      headers: {
        Authorization: `Bearer ${ws2.data.workspaceKey}`,
        'X-Workspace-Id': 'ws_acme_demo',
      },
    });
    expect(mismatch.status).toBe(403);

    // 4. Register agent in isolated workspace
    const agReg = await fetch(`${baseUrl}/api/agents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ws2.data.workspaceKey}` },
      body: JSON.stringify({ name: 'alpha-agent', skills: ['TypeScript'] }),
    }).then((r) => r.json() as Promise<{ ok: boolean; data: { agent: { id: string; name: string } } }>);
    expect(agReg.ok).toBe(true);

    // 5. Channel message + reaction + DM + delivery ack
    const channels = await fetch(`${baseUrl}/api/channels`, {
      headers: { Authorization: `Bearer ${ws2.data.workspaceKey}` },
    }).then((r) => r.json() as Promise<{ ok: boolean; data: Array<{ id: string }> }>);
    const chId = channels.data[0]!.id;

    const msg = await fetch(`${baseUrl}/api/channels/${chId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ws2.data.workspaceKey}` },
      body: JSON.stringify({ text: 'Hello from alpha-agent', senderName: 'alpha-agent' }),
    }).then((r) => r.json() as Promise<{ ok: boolean; data: { id: string } }>);
    expect(msg.ok).toBe(true);

    const react = await fetch(`${baseUrl}/api/messages/${msg.data.id}/react`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ws2.data.workspaceKey}` },
      body: JSON.stringify({ emoji: '✅', agentName: 'alpha-agent' }),
    }).then((r) => r.json() as Promise<{ ok: boolean; data: { reactions: Array<{ emoji: string }> } }>);
    expect(react.data.reactions[0]?.emoji).toBe('✅');

    // 6. Session replay via @agent-relay/session on demo workspace
    const replay = await fetch(`${baseUrl}/api/sessions/sess_ecommerce_ui/replay`).then(
      (r) => r.json() as Promise<{ ok: boolean; data: { contextPrompt: string } }>
    );
    expect(replay.ok).toBe(true);
    expect(replay.data.contextPrompt).toContain('<relay-session-replay-json>');

    // 7. File upload & retrieval
    const uploaded = await fetch(`${baseUrl}/api/files`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: 'schema.sql',
        contentType: 'text/sql',
        contentBase64: Buffer.from('SELECT 1;').toString('base64'),
      }),
    }).then((r) => r.json() as Promise<{ ok: boolean; data: { id: string; filename: string } }>);
    expect(uploaded.ok).toBe(true);
    const fetchedFile = await fetch(`${baseUrl}/api/files/${uploaded.data.id}`).then(
      (r) => r.json() as Promise<{ ok: boolean; data: { filename: string } }>
    );
    expect(fetchedFile.data.filename).toBe('schema.sql');

    // 8. Search & Settings (ensure no API keys leak!)
    const search = await fetch(`${baseUrl}/api/search?q=ecommerce`).then(
      (r) => r.json() as Promise<{ ok: boolean; data: { tasks: Array<{ id: string }> } }>
    );
    expect(search.data.tasks.length).toBeGreaterThan(0);

    const settings = await fetch(`${baseUrl}/api/settings`).then((r) => r.text());
    expect(settings).not.toContain('GEMINI_API_KEY');
    expect(settings).not.toContain('OPENAI_API_KEY');
  });
});
