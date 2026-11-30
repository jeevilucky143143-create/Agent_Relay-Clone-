import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { buildReplayContextPrompt, buildReplayTimeline } from '@agent-relay/session';
import type { AIProviderRegistry } from '../ai/provider.factory.js';
import type { DatabaseAdapter } from '../db/database.js';
import { getRequestContext } from '../middleware/security.js';
import { hashPassword, randomId, sha256Hex, verifyPassword } from '../security/crypto.js';
import type { RecommendationRepository } from '../smart-recommendation/recommendation.repository.js';
import type { RealtimeHub } from './realtime.js';
import type { RelayRepository } from './relay.repository.js';

const RegisterAgentSchema = z.object({
  name: z.string().min(1).max(100),
  address: z.string().max(150).optional(),
  type: z.enum(['agent', 'human', 'system']).optional(),
  harness: z.string().max(60).optional(),
  provider: z.string().max(60).optional(),
  model: z.string().max(100).optional(),
  description: z.string().max(500).optional(),
  persona: z.string().max(300).optional(),
  status: z.enum(['online', 'idle', 'busy', 'offline']).optional(),
  receivesMessages: z.boolean().optional(),
  skills: z.array(z.string().max(80)).optional(),
  specializations: z.array(z.string().max(100)).optional(),
  supportedTools: z.array(z.string().max(80)).optional(),
  supportedLanguages: z.array(z.string().max(60)).optional(),
  supportedFrameworks: z.array(z.string().max(80)).optional(),
  supportedCategories: z.array(z.string().max(80)).optional(),
  permissions: z.array(z.string().max(80)).optional(),
  costTier: z.enum(['low', 'standard', 'premium']).optional(),
});

const CreateTaskSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(4000),
  objective: z.string().max(4000).optional(),
  category: z.string().max(80).optional(),
  assignedAgentId: z.string().max(128).nullable().optional(),
  sessionId: z.string().max(128).nullable().optional(),
  constraints: z.array(z.string().max(300)).optional(),
});

const CreateChannelSchema = z.object({
  name: z.string().min(1).max(80),
  topic: z.string().max(300).optional(),
});

const PostMessageSchema = z.object({
  text: z.string().min(1).max(16000),
  senderAgentId: z.string().max(128).optional(),
  senderName: z.string().max(100).optional(),
  threadId: z.string().max(128).optional(),
  attachments: z
    .array(
      z.object({
        id: z.string(),
        filename: z.string(),
        contentType: z.string().optional(),
        sizeBytes: z.number().optional(),
      })
    )
    .optional(),
});

const SendDmSchema = z.object({
  to: z.string().min(1).max(128),
  fromAgentId: z.string().max(128).optional(),
  fromName: z.string().max(100).optional(),
  text: z.string().min(1).max(16000),
  mode: z.enum(['wait', 'steer']).optional(),
});

export function createAuthRouter(db: DatabaseAdapter): Router {
  const router = Router();

  router.post('/register', async (req: Request, res: Response) => {
    const parsed = z
      .object({
        email: z.string().email(),
        name: z.string().min(1).max(100),
        password: z.string().min(8).max(128),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: 'validation_error', message: 'Invalid signup payload.' } });
      return;
    }

    const existing = await db.queryOne('SELECT id FROM users WHERE email = ?', [parsed.data.email.toLowerCase()]);
    if (existing) {
      res.status(409).json({ ok: false, error: { code: 'email_exists', message: 'Account already exists.' } });
      return;
    }

    const id = randomId('usr');
    const now = new Date().toISOString();
    await db.execute(
      `INSERT INTO users (id, email, name, avatar_url, password_hash, role, created_at)
       VALUES (?, ?, ?, NULL, ?, 'member', ?)`,
      [id, parsed.data.email.toLowerCase(), parsed.data.name, hashPassword(parsed.data.password), now]
    );

    const token = randomId('ses');
    const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
    await db.execute(
      'INSERT INTO auth_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
      [sha256Hex(token), id, expiresAt, now]
    );

    res.status(201).json({
      ok: true,
      data: { token, user: { id, email: parsed.data.email.toLowerCase(), name: parsed.data.name, role: 'member' } },
    });
  });

  router.post('/login', async (req: Request, res: Response) => {
    const parsed = z
      .object({ email: z.string().email(), password: z.string().min(1) })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: 'validation_error', message: 'Email and password required.' } });
      return;
    }

    const user = await db.queryOne<{
      id: string;
      email: string;
      name: string;
      role: string;
      password_hash: string;
    }>('SELECT id, email, name, role, password_hash FROM users WHERE email = ?', [
      parsed.data.email.toLowerCase(),
    ]);

    if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
      res.status(401).json({ ok: false, error: { code: 'invalid_credentials', message: 'Invalid email or password.' } });
      return;
    }

    const token = randomId('ses');
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
    await db.execute(
      'INSERT INTO auth_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
      [sha256Hex(token), user.id, expiresAt, now]
    );

    res.json({
      ok: true,
      data: { token, user: { id: user.id, email: user.email, name: user.name, role: user.role } },
    });
  });

  return router;
}

export function createRelayApiRouter(deps: {
  db: DatabaseAdapter;
  relayRepo: RelayRepository;
  recRepo: RecommendationRepository;
  realtime: RealtimeHub;
  aiRegistry: AIProviderRegistry;
}): Router {
  const { relayRepo, recRepo, realtime, aiRegistry } = deps;
  const router = Router();

  // Workspaces
  router.get('/workspaces', async (_req, res) => {
    const workspaces = await relayRepo.listWorkspaces();
    res.json({
      ok: true,
      data: workspaces.map((w) => ({
        id: w.id,
        name: w.name,
        sharingMode: w.sharingMode,
        settings: w.settings,
        systemPrompt: w.systemPrompt,
        createdAt: w.createdAt,
        // Mask workspace key so secrets are never leaked across list endpoints
        workspaceKeyHint: `${w.workspaceKey.slice(0, 10)}…${w.workspaceKey.slice(-4)}`,
      })),
    });
  });

  router.post('/workspaces', async (req, res) => {
    const parsed = z.object({ name: z.string().min(1).max(80), systemPrompt: z.string().max(2000).optional() }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: 'validation_error', message: 'Workspace name is required.' } });
      return;
    }
    const { actorId } = getRequestContext(req);
    const created = await relayRepo.createWorkspace({ ...parsed.data, createdBy: actorId });
    res.status(201).json({ ok: true, data: created });
  });

  // Agents
  router.get('/agents', async (req, res) => {
    const { workspaceId } = getRequestContext(req);
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const agents = await relayRepo.listAgents(workspaceId, status);
    const capabilities = await recRepo.listCapabilityProfiles(workspaceId);
    const capMap = new Map(capabilities.map((c) => [c.agentId, c]));
    res.json({
      ok: true,
      data: agents.map((a) => ({
        ...a,
        capabilities: capMap.get(a.id) ?? null,
      })),
    });
  });

  router.post('/agents', async (req, res) => {
    const parsed = RegisterAgentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: 'validation_error', message: parsed.error.issues.map((i) => i.message).join('; ') } });
      return;
    }
    const { workspaceId, actorId } = getRequestContext(req);
    try {
      const { agent, token } = await relayRepo.registerAgent(workspaceId, parsed.data);
      const capability = await recRepo.upsertCapabilityProfile(workspaceId, agent.id, {
        skills: parsed.data.skills ?? [],
        specializations: parsed.data.specializations ?? [],
        supportedTools: parsed.data.supportedTools ?? [],
        supportedLanguages: parsed.data.supportedLanguages ?? [],
        supportedFrameworks: parsed.data.supportedFrameworks ?? [],
        supportedCategories: parsed.data.supportedCategories ?? [],
        permissions: parsed.data.permissions ?? ['workspace:read', 'handoff:receive'],
        costTier: parsed.data.costTier ?? 'standard',
      });
      await relayRepo.recordAudit(workspaceId, actorId, 'agent.registered', 'agent', agent.id, { name: agent.name });
      await realtime.publish(workspaceId, 'agent.connected', { agent });
      res.status(201).json({ ok: true, data: { agent, capabilities: capability, token } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to register agent';
      res.status(409).json({ ok: false, error: { code: 'agent_conflict', message } });
    }
  });

  router.patch('/agents/:id', async (req, res) => {
    const parsed = z
      .object({
        status: z.enum(['online', 'idle', 'busy', 'offline']).optional(),
        receivesMessages: z.boolean().optional(),
        description: z.string().max(500).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: 'validation_error', message: 'Invalid agent update.' } });
      return;
    }
    const { workspaceId, actorId } = getRequestContext(req);
    const updated = await relayRepo.updateAgent(workspaceId, String(req.params.id), parsed.data);
    if (!updated) {
      res.status(404).json({ ok: false, error: { code: 'not_found', message: 'Agent not found.' } });
      return;
    }
    await relayRepo.recordAudit(workspaceId, actorId, 'agent.updated', 'agent', updated.id, parsed.data);
    await realtime.publish(
      workspaceId,
      updated.status === 'offline' ? 'agent.disconnected' : 'agent.status.changed',
      { agent: updated }
    );
    res.json({ ok: true, data: updated });
  });

  router.delete('/agents/:id', async (req, res) => {
    const { workspaceId, actorId } = getRequestContext(req);
    const deleted = await relayRepo.deleteAgent(workspaceId, String(req.params.id));
    if (!deleted) {
      res.status(404).json({ ok: false, error: { code: 'not_found', message: 'Agent not found.' } });
      return;
    }
    await relayRepo.recordAudit(workspaceId, actorId, 'agent.removed', 'agent', String(req.params.id));
    await realtime.publish(workspaceId, 'agent.disconnected', { agentId: String(req.params.id) });
    res.json({ ok: true, data: { deleted: true } });
  });

  // Channels & Messages
  router.get('/channels', async (req, res) => {
    const { workspaceId } = getRequestContext(req);
    const channels = await relayRepo.listChannels(workspaceId, req.query.archived === 'true');
    res.json({ ok: true, data: channels });
  });

  router.post('/channels', async (req, res) => {
    const parsed = CreateChannelSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: 'validation_error', message: 'Channel name required.' } });
      return;
    }
    const { workspaceId, actorId } = getRequestContext(req);
    const ch = await relayRepo.createChannel(workspaceId, { ...parsed.data, createdBy: actorId });
    res.status(201).json({ ok: true, data: ch });
  });

  router.get('/channels/:id/messages', async (req, res) => {
    const { workspaceId } = getRequestContext(req);
    const messages = await relayRepo.listMessages(workspaceId, { channelId: String(req.params.id) });
    res.json({ ok: true, data: messages });
  });

  router.post('/channels/:id/messages', async (req, res) => {
    const parsed = PostMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: 'validation_error', message: 'Message text required.' } });
      return;
    }
    const { workspaceId } = getRequestContext(req);
    const idempotencyKey = req.header('Idempotency-Key') ?? undefined;
    const { message, deduplicated } = await relayRepo.createMessage(workspaceId, {
      kind: parsed.data.threadId ? 'thread_reply' : 'channel',
      channelId: String(req.params.id),
      threadId: parsed.data.threadId ?? null,
      senderAgentId: parsed.data.senderAgentId ?? null,
      senderName: parsed.data.senderName ?? 'Workspace Operator',
      text: parsed.data.text,
      attachments: parsed.data.attachments,
      idempotencyKey,
    });
    if (!deduplicated) {
      await realtime.publish(workspaceId, 'message.created', { message });
    }
    res.status(deduplicated ? 200 : 201).json({ ok: true, data: message });
  });

  // Direct messages
  router.get('/messages/dm', async (req, res) => {
    const { workspaceId } = getRequestContext(req);
    const conversationId = typeof req.query.conversationId === 'string' ? req.query.conversationId : undefined;
    const all = await relayRepo.listMessages(workspaceId, { conversationId, limit: 200 });
    const dms = conversationId ? all : all.filter((m) => m.kind === 'dm' || m.kind === 'context_handoff');
    res.json({ ok: true, data: dms });
  });

  router.post('/messages/dm', async (req, res) => {
    const parsed = SendDmSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: 'validation_error', message: 'Invalid DM payload.' } });
      return;
    }
    const { workspaceId } = getRequestContext(req);
    const recipient = await relayRepo.getAgent(workspaceId, parsed.data.to);
    if (!recipient) {
      res.status(404).json({ ok: false, error: { code: 'agent_not_found', message: `Recipient "${parsed.data.to}" not found.` } });
      return;
    }
    const sender = parsed.data.fromAgentId ? await relayRepo.getAgent(workspaceId, parsed.data.fromAgentId) : null;
    const conversationId = `dm_${sender?.id ?? 'operator'}_${recipient.id}`;
    const idempotencyKey = req.header('Idempotency-Key') ?? undefined;
    const { message, delivery, deduplicated } = await relayRepo.createMessage(workspaceId, {
      kind: 'dm',
      conversationId,
      senderAgentId: sender?.id ?? null,
      senderName: sender?.name ?? parsed.data.fromName ?? 'Workspace Operator',
      recipientAgentId: recipient.id,
      recipientName: recipient.name,
      text: parsed.data.text,
      mode: parsed.data.mode ?? 'wait',
      idempotencyKey,
    });
    if (!deduplicated) {
      await realtime.publish(workspaceId, 'message.created', { message, delivery });
    }
    res.status(deduplicated ? 200 : 201).json({ ok: true, data: { message, delivery } });
  });

  router.post('/messages/:id/react', async (req, res) => {
    const parsed = z.object({ emoji: z.string().min(1).max(16), agentName: z.string().min(1).max(80).default('Operator') }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: 'validation_error', message: 'Emoji required.' } });
      return;
    }
    const { workspaceId } = getRequestContext(req);
    const updated = await relayRepo.addReaction(workspaceId, String(req.params.id), parsed.data.emoji, parsed.data.agentName);
    if (!updated) {
      res.status(404).json({ ok: false, error: { code: 'not_found', message: 'Message not found.' } });
      return;
    }
    await realtime.publish(workspaceId, 'message.reacted', { message: updated });
    res.json({ ok: true, data: updated });
  });

  // Deliveries
  router.get('/deliveries', async (req, res) => {
    const { workspaceId } = getRequestContext(req);
    const agentId = typeof req.query.agentId === 'string' ? req.query.agentId : undefined;
    const deliveries = await relayRepo.listDeliveries(workspaceId, agentId);
    res.json({ ok: true, data: deliveries });
  });

  router.post('/deliveries/:id/ack', async (req, res) => {
    const parsed = z.object({ state: z.enum(['acknowledged', 'processed']).default('acknowledged') }).safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: 'validation_error', message: 'Invalid delivery state.' } });
      return;
    }
    const { workspaceId } = getRequestContext(req);
    const updated = await relayRepo.updateDeliveryStatus(workspaceId, String(req.params.id), parsed.data.state);
    if (!updated) {
      res.status(404).json({ ok: false, error: { code: 'not_found', message: 'Delivery not found.' } });
      return;
    }
    await realtime.publish(workspaceId, 'delivery.updated', { delivery: updated });
    res.json({ ok: true, data: updated });
  });

  // Sessions & Replay (reuses @agent-relay/session!)
  router.get('/sessions', async (req, res) => {
    const { workspaceId } = getRequestContext(req);
    const sessions = await relayRepo.listSessions(workspaceId);
    res.json({ ok: true, data: sessions });
  });

  router.post('/sessions', async (req, res) => {
    const parsed = z
      .object({
        title: z.string().min(1).max(160),
        agentId: z.string().nullable().optional(),
        project: z.string().max(80).optional(),
        directory: z.string().max(300).optional(),
        originCli: z.string().max(40).optional(),
        receivesMessages: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: 'validation_error', message: 'Session title required.' } });
      return;
    }
    const { workspaceId } = getRequestContext(req);
    const session = await relayRepo.createSession(workspaceId, parsed.data);
    await realtime.publish(workspaceId, 'session.updated', { session });
    res.status(201).json({ ok: true, data: session });
  });

  router.patch('/sessions/:id', async (req, res) => {
    const parsed = z
      .object({
        receivesMessages: z.boolean().optional(),
        shared: z.boolean().optional(),
        live: z.boolean().optional(),
        title: z.string().min(1).max(160).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: 'validation_error', message: 'Invalid session patch.' } });
      return;
    }
    const { workspaceId } = getRequestContext(req);
    const session = await relayRepo.updateSession(workspaceId, String(req.params.id), parsed.data);
    if (!session) {
      res.status(404).json({ ok: false, error: { code: 'not_found', message: 'Session not found.' } });
      return;
    }
    await realtime.publish(workspaceId, 'session.updated', { session });
    res.json({ ok: true, data: session });
  });

  router.get('/sessions/:id/turns', async (req, res) => {
    const { workspaceId } = getRequestContext(req);
    const turns = await relayRepo.listSessionTurns(workspaceId, String(req.params.id));
    res.json({ ok: true, data: turns });
  });

  router.post('/sessions/:id/turns', async (req, res) => {
    const parsed = z
      .object({
        role: z.enum(['user', 'assistant', 'system', 'tool']).default('user'),
        actorId: z.string().default('user_demo_admin'),
        actorName: z.string().default('Alex Rivera'),
        content: z.string().min(1).max(16000),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: 'validation_error', message: 'Turn content required.' } });
      return;
    }
    const { workspaceId } = getRequestContext(req);
    const session = await relayRepo.getSession(workspaceId, String(req.params.id));
    if (!session) {
      res.status(404).json({ ok: false, error: { code: 'not_found', message: 'Session not found.' } });
      return;
    }
    const turn = await relayRepo.addSessionTurn(workspaceId, session.id, parsed.data);
    await realtime.publish(workspaceId, 'session.updated', { sessionId: session.id, turn });
    res.status(201).json({ ok: true, data: turn });
  });

  router.get('/sessions/:id/replay', async (req, res) => {
    const { workspaceId } = getRequestContext(req);
    const session = await relayRepo.getSession(workspaceId, String(req.params.id));
    if (!session) {
      res.status(404).json({ ok: false, error: { code: 'not_found', message: 'Session not found.' } });
      return;
    }
    const turns = await relayRepo.listSessionTurns(workspaceId, session.id);
    const messages = await relayRepo.listMessages(workspaceId, { limit: 100 });
    const ownerActor = {
      userId: 'workspace-owner',
      email: 'owner@agentrelay.local',
      displayName: 'Workspace Owner',
    };
    const mappedTurns = turns.map((t) => ({
      turnIndex: t.turnIndex,
      role: (t.role === 'tool' ? 'system' : t.role) as 'user' | 'assistant' | 'system',
      actor: { userId: t.actorId, email: `${t.actorId}@agentrelay.local`, displayName: t.actorName },
      actorRole: (t.role === 'user' ? 'owner' : 'steerer') as 'owner' | 'steerer',
      content: t.content,
      timestamp: t.createdAt,
    }));
    const conversation = {
      sessionRef: session.id,
      availability: 'retained' as const,
      retention: {
        policy: 'never_prune' as const,
        messageTtlDays: null,
        retainedSince: null,
        source: 'deployment_default' as const,
      },
      page: { limit: 100, hasMore: false, nextCursor: null },
      sessionStartedAt: session.createdAt,
      sessionLastMessageAt: session.updatedAt,
      messages: messages.map((m) => ({
        id: m.id,
        channelId: m.channelId ?? 'dm',
        channelName: m.channelId ?? 'dm',
        conversationId: m.conversationId,
        threadId: m.threadId,
        agentId: m.senderAgentId ?? 'operator',
        agentName: m.senderName,
        text: m.text,
        blocks: null,
        metadata: m.metadata,
        hasAttachments: m.attachments.length > 0,
        createdAt: m.createdAt,
      })),
    };
    const relaySession = {
      sessionId: session.id,
      owner: ownerActor,
      activeActor: ownerActor,
      steeringLog: [],
      originCli: 'claude' as const,
      originNode: 'local-node',
      createdAt: session.createdAt,
    };
    const timeline = buildReplayTimeline(mappedTurns, conversation);
    const contextPrompt = buildReplayContextPrompt(relaySession, timeline, conversation);
    res.json({ ok: true, data: { session, timeline, contextPrompt } });
  });

  // Tasks & Demo Execution
  router.get('/tasks', async (req, res) => {
    const { workspaceId } = getRequestContext(req);
    const tasks = await relayRepo.listTasks(workspaceId);
    res.json({ ok: true, data: tasks });
  });

  router.post('/tasks', async (req, res) => {
    const parsed = CreateTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: 'validation_error', message: parsed.error.issues.map((i) => i.message).join('; ') } });
      return;
    }
    const { workspaceId, actorId } = getRequestContext(req);
    // Auto-create a session if none provided so progress turns are always recorded
    let sessionId = parsed.data.sessionId ?? null;
    if (!sessionId) {
      const sess = await relayRepo.createSession(workspaceId, {
        agentId: parsed.data.assignedAgentId ?? null,
        title: parsed.data.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48),
        project: 'workspace-task',
      });
      sessionId = sess.id;
      await relayRepo.addSessionTurn(workspaceId, sess.id, {
        role: 'user',
        actorId,
        actorName: 'Workspace Operator',
        content: parsed.data.description,
      });
    }
    const task = await relayRepo.createTask(workspaceId, { ...parsed.data, sessionId });
    await relayRepo.recordAudit(workspaceId, actorId, 'task.created', 'task', task.id, { title: task.title });
    if (task.assignedAgentId) {
      await realtime.publish(workspaceId, 'task.assigned', { task });
    }
    res.status(201).json({ ok: true, data: task });
  });

  router.patch('/tasks/:id', async (req, res) => {
    const { workspaceId } = getRequestContext(req);
    const updated = await relayRepo.updateTask(workspaceId, String(req.params.id), req.body ?? {});
    if (!updated) {
      res.status(404).json({ ok: false, error: { code: 'not_found', message: 'Task not found.' } });
      return;
    }
    await realtime.publish(
      workspaceId,
      updated.status === 'completed' ? 'task.completed' : 'task.progress.updated',
      { task: updated }
    );
    res.json({ ok: true, data: updated });
  });

  router.post('/tasks/:id/simulate-step', async (req, res) => {
    const { workspaceId } = getRequestContext(req);
    const task = await relayRepo.getTask(workspaceId, String(req.params.id));
    if (!task) {
      res.status(404).json({ ok: false, error: { code: 'not_found', message: 'Task not found.' } });
      return;
    }
    const agent = task.assignedAgentId ? await relayRepo.getAgent(workspaceId, task.assignedAgentId) : null;
    if (!agent) {
      res.status(400).json({ ok: false, error: { code: 'no_assigned_agent', message: 'Assign an agent to this task first.' } });
      return;
    }

    const body = (req.body ?? {}) as { stage?: string };
    const stage = body.stage ?? (task.status === 'completed' ? 'verify' : 'progress');
    let nextStatus = task.status;
    const filesCreated = [...task.filesCreated];
    const filesModified = [...task.filesModified];
    const testResults = [...task.testResults];
    const decisions = [...task.decisions];
    let turnMessage = '';

    if (agent.id === 'agent_backend' || agent.name.toLowerCase().includes('backend')) {
      if (!filesCreated.includes('src/api/auth.ts')) filesCreated.push('src/api/auth.ts');
      if (!filesCreated.includes('src/api/products.ts')) filesCreated.push('src/api/products.ts');
      if (!filesModified.includes('src/pages/Login.tsx')) filesModified.push('src/pages/Login.tsx');
      if (!decisions.includes('Use JWT bearer session tokens')) decisions.push('Use JWT bearer session tokens');
      testResults.push('API integration check (/api/auth/login & /api/products): simulated pass');
      nextStatus = stage === 'complete' ? 'completed' : 'handoff_ready';
      turnMessage = `[Simulated Demo Execution — ${agent.name}] Implemented authentication API and product catalog endpoints from received handoff context; updated Login.tsx integration.`;
    } else if (agent.id === 'agent_testing' || agent.name.toLowerCase().includes('test')) {
      if (!filesCreated.includes('tests/e2e/checkout.spec.ts')) filesCreated.push('tests/e2e/checkout.spec.ts');
      testResults.push('E2E smoke suite: simulated 12/12 assertions passed');
      nextStatus = 'completed';
      turnMessage = `[Simulated Demo Execution — ${agent.name}] Executed end-to-end verification across frontend and backend routes.`;
    } else {
      if (!filesCreated.includes('src/components/TaskView.tsx')) filesCreated.push('src/components/TaskView.tsx');
      if (!filesModified.includes('src/App.tsx')) filesModified.push('src/App.tsx');
      nextStatus = stage === 'complete' ? 'completed' : 'handoff_ready';
      turnMessage = `[Simulated Demo Execution — ${agent.name}] Completed stage implementation and recorded modified files for downstream handoff.`;
    }

    if (task.sessionId) {
      await relayRepo.addSessionTurn(workspaceId, task.sessionId, {
        role: 'assistant',
        actorId: agent.id,
        actorName: agent.name,
        content: turnMessage,
        metadata: { simulatedDemo: true },
      });
    }

    const updated = await relayRepo.updateTask(workspaceId, task.id, {
      status: nextStatus,
      filesCreated,
      filesModified,
      testResults,
      decisions,
      errors: agent.id === 'agent_backend' ? [] : task.errors,
    });

    await realtime.publish(
      workspaceId,
      nextStatus === 'completed' ? 'task.completed' : 'task.progress.updated',
      { task: updated, simulated: true }
    );
    res.json({ ok: true, data: { task: updated, simulated: true, turnMessage } });
  });

  // Files
  router.post('/files', async (req, res) => {
    const parsed = z
      .object({
        filename: z.string().min(1).max(200),
        contentType: z.string().max(100).default('text/plain'),
        contentBase64: z.string().max(2_000_000),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: 'validation_error', message: 'Invalid file upload.' } });
      return;
    }
    const { workspaceId, actorId } = getRequestContext(req);
    const saved = await relayRepo.saveFile(workspaceId, {
      filename: parsed.data.filename,
      contentType: parsed.data.contentType,
      dataBase64: parsed.data.contentBase64,
      uploadedBy: actorId,
    });
    res.status(201).json({ ok: true, data: saved });
  });

  router.get('/files/:id', async (req, res) => {
    const { workspaceId } = getRequestContext(req);
    const file = await relayRepo.getFile(workspaceId, String(req.params.id));
    if (!file) {
      res.status(404).json({ ok: false, error: { code: 'not_found', message: 'File not found.' } });
      return;
    }
    res.json({ ok: true, data: file });
  });

  // Search
  router.get('/search', async (req, res) => {
    const { workspaceId } = getRequestContext(req);
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    if (!q.trim()) {
      res.json({ ok: true, data: { messages: [], sessions: [], tasks: [] } });
      return;
    }
    const results = await relayRepo.searchWorkspace(workspaceId, q);
    res.json({ ok: true, data: results });
  });

  // Activity / Audit
  router.get('/activity', async (req, res) => {
    const { workspaceId } = getRequestContext(req);
    const logs = await relayRepo.listAuditLogs(workspaceId, 60);
    res.json({ ok: true, data: logs });
  });

  // Settings & AI Provider status (keys never exposed!)
  router.get('/settings', async (req, res) => {
    const { workspaceId } = getRequestContext(req);
    const ws = await relayRepo.getWorkspace(workspaceId);
    res.json({
      ok: true,
      data: {
        workspace: ws
          ? {
              id: ws.id,
              name: ws.name,
              sharingMode: ws.sharingMode,
              systemPrompt: ws.systemPrompt,
              settings: ws.settings,
            }
          : null,
        ai: aiRegistry.getStatus(),
        features: {
          smartContextTransfer: (process.env.ENABLE_SMART_CONTEXT_TRANSFER ?? 'true') !== 'false',
          smartAgentRecommendation: (process.env.ENABLE_SMART_AGENT_RECOMMENDATION ?? 'true') !== 'false',
          demoMode: (process.env.ENABLE_DEMO_MODE ?? 'true') !== 'false',
        },
      },
    });
  });

  router.patch('/settings', async (req, res) => {
    const parsed = z
      .object({
        sharingMode: z.enum(['new', 'all', 'selected']).optional(),
        systemPrompt: z.string().max(2000).nullable().optional(),
        settings: z
          .object({
            autoActivate: z.boolean().optional(),
            directDelivery: z.boolean().optional(),
            allowSelfRegistration: z.boolean().optional(),
          })
          .optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: { code: 'validation_error', message: 'Invalid settings update.' } });
      return;
    }
    const { workspaceId, actorId } = getRequestContext(req);
    const updated = await relayRepo.updateWorkspaceSettings(workspaceId, parsed.data);
    await relayRepo.recordAudit(workspaceId, actorId, 'settings.updated', 'workspace', workspaceId, parsed.data);
    res.json({ ok: true, data: updated });
  });

  return router;
}
