import cors from 'cors';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { AIProviderRegistry } from './ai/provider.factory.js';
import { createDatabaseAdapter, type DatabaseAdapter } from './db/database.js';
import { runMigrations } from './db/migrations.js';
import { seedDemoWorkspace } from './db/seed.js';
import {
  createRateLimiter,
  createWorkspaceAuthMiddleware,
  getRequestContext,
  securityHeaders,
} from './middleware/security.js';
import { RealtimeHub } from './relay/realtime.js';
import { createAuthRouter, createRelayApiRouter } from './relay/relay.controller.js';
import { RelayRepository } from './relay/relay.repository.js';
import { createContextRouter } from './smart-context/context.controller.js';
import { ContextRepository } from './smart-context/context.repository.js';
import { SmartContextService } from './smart-context/context.service.js';
import { createRecommendationRouter } from './smart-recommendation/recommendation.controller.js';
import { RecommendationRepository } from './smart-recommendation/recommendation.repository.js';
import { SmartRecommendationService } from './smart-recommendation/recommendation.service.js';

export interface ServerContainer {
  app: Express;
  db: DatabaseAdapter;
  realtime: RealtimeHub;
  aiRegistry: AIProviderRegistry;
  relayRepo: RelayRepository;
  contextService: SmartContextService;
  recommendationService: SmartRecommendationService;
  recommendationRepo: RecommendationRepository;
  close(): Promise<void>;
}

export async function createAgentRelayServer(options: {
  databaseUrl?: string;
  sqlitePath?: string;
  aiRegistry?: AIProviderRegistry;
  seedDemo?: boolean;
  rateLimitMax?: number;
} = {}): Promise<ServerContainer> {
  const db = createDatabaseAdapter({
    databaseUrl: options.databaseUrl,
    sqlitePath: options.sqlitePath,
  });
  await runMigrations(db);

  if (options.seedDemo !== false) {
    await seedDemoWorkspace(db);
  }

  const aiRegistry = options.aiRegistry ?? new AIProviderRegistry();
  const realtime = new RealtimeHub(db);
  const relayRepo = new RelayRepository(db);
  const contextRepo = new ContextRepository(db);
  const recRepo = new RecommendationRepository(db);

  const contextService = new SmartContextService(contextRepo, relayRepo, aiRegistry, realtime);
  const recommendationService = new SmartRecommendationService(recRepo, relayRepo, aiRegistry, realtime);

  const app = express();
  app.use(securityHeaders);
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(createRateLimiter({ maxRequests: options.rateLimitMax ?? 1000 }));

  app.get('/health', (_req, res) => {
    res.json({
      ok: true,
      data: {
        status: 'healthy',
        service: 'agent-relay-workspace-server',
        dialect: db.dialect,
        ai: aiRegistry.getStatus(),
      },
    });
  });
  app.get('/v1/health', (_req, res) => {
    res.json({ ok: true, data: { status: 'ok', version: '18.17.0-replica' } });
  });

  app.use('/api/auth', createAuthRouter(db));

  const workspaceAuth = createWorkspaceAuthMiddleware(db);
  const resolveCtx = (req: Request) => {
    const ctx = getRequestContext(req);
    return { workspaceId: ctx.workspaceId, actorId: ctx.actorId };
  };

  // Core Relay API + Relaycast v1 aliases
  const relayRouter = createRelayApiRouter({ db, relayRepo, recRepo, realtime, aiRegistry });
  app.use('/api', workspaceAuth, relayRouter);
  app.use('/v1', workspaceAuth, relayRouter);

  // Smart Context Transfer API
  app.use('/api/context', workspaceAuth, createContextRouter(contextService, resolveCtx));

  // Smart Agent Recommendation API
  const { agentsRouter, recommendationsRouter } = createRecommendationRouter(
    recommendationService,
    recRepo,
    resolveCtx
  );
  app.use('/api/agents', workspaceAuth, agentsRouter);
  app.use('/api/recommendations', workspaceAuth, recommendationsRouter);

  // Serve built frontend static assets if present
  const webDist = path.resolve(import.meta.dirname, '../../web/dist');
  if (fs.existsSync(webDist)) {
    app.use(express.static(webDist, { redirect: false }));
    app.get(/^\/(?!api|v1|ws|health).*/, (_req, res) => {
      res.sendFile(path.join(webDist, 'index.html'));
    });
  }

  // Centralized error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error';
    res.status(500).json({ ok: false, error: { code: 'internal_error', message } });
  });

  return {
    app,
    db,
    realtime,
    aiRegistry,
    relayRepo,
    contextService,
    recommendationService,
    recommendationRepo: recRepo,
    async close() {
      await realtime.close();
      await db.close();
    },
  };
}
