import { Router, type Request, type Response } from 'express';
import {
  AcknowledgeContextRequestSchema,
  GenerateContextRequestSchema,
  TransferContextRequestSchema,
  UpdateContextRequestSchema,
} from './context.schema.js';
import { ContextTransferError, type SmartContextService } from './context.service.js';

export interface WorkspaceRequestContext {
  workspaceId: string;
  actorId: string;
}

export type ResolveWorkspaceFn = (req: Request) => WorkspaceRequestContext;

function handleError(res: Response, error: unknown): void {
  if (error instanceof ContextTransferError) {
    res.status(error.statusCode).json({
      ok: false,
      error: { code: error.code, message: error.message },
    });
    return;
  }
  const message = error instanceof Error ? error.message : 'Unexpected context transfer error';
  res.status(500).json({ ok: false, error: { code: 'internal_error', message } });
}

export function createContextRouter(
  service: SmartContextService,
  resolveCtx: ResolveWorkspaceFn
): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    try {
      const { workspaceId } = resolveCtx(req);
      const items = await service.listWorkspaceContexts(workspaceId);
      res.json({ ok: true, data: items });
    } catch (error) {
      handleError(res, error);
    }
  });

  router.post('/generate', async (req, res) => {
    try {
      const parsed = GenerateContextRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'validation_error', message: parsed.error.issues.map((i) => i.message).join('; ') },
        });
        return;
      }
      const { workspaceId, actorId } = resolveCtx(req);
      const result = await service.generateContext({
        workspaceId,
        actorId,
        ...parsed.data,
      });
      res.status(201).json({ ok: true, data: result });
    } catch (error) {
      handleError(res, error);
    }
  });

  router.post('/transfer', async (req, res) => {
    try {
      const parsed = TransferContextRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'validation_error', message: parsed.error.issues.map((i) => i.message).join('; ') },
        });
        return;
      }
      const { workspaceId, actorId } = resolveCtx(req);
      const headerIdem = req.header('Idempotency-Key') ?? undefined;
      const result = await service.transferContext({
        workspaceId,
        actorId,
        contextId: parsed.data.contextId,
        idempotencyKey: parsed.data.idempotencyKey ?? headerIdem,
      });
      res.json({ ok: true, data: result });
    } catch (error) {
      handleError(res, error);
    }
  });

  router.post('/:id/retry', async (req, res) => {
    try {
      const { workspaceId, actorId } = resolveCtx(req);
      const result = await service.retryTransfer(workspaceId, String(req.params.id), actorId);
      res.json({ ok: true, data: result });
    } catch (error) {
      handleError(res, error);
    }
  });

  router.post('/:id/acknowledge', async (req, res) => {
    try {
      const parsed = AcknowledgeContextRequestSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'validation_error', message: parsed.error.issues.map((i) => i.message).join('; ') },
        });
        return;
      }
      const { workspaceId, actorId } = resolveCtx(req);
      const result = await service.acknowledgeContext(
        workspaceId,
        String(req.params.id),
        parsed.data.state,
        parsed.data.agentId ?? actorId,
        parsed.data.note
      );
      res.json({ ok: true, data: result });
    } catch (error) {
      handleError(res, error);
    }
  });

  router.get('/history/:taskId', async (req, res) => {
    try {
      const { workspaceId } = resolveCtx(req);
      const history = await service.getHistoryForTask(workspaceId, String(req.params.taskId));
      res.json({ ok: true, data: history });
    } catch (error) {
      handleError(res, error);
    }
  });

  router.get('/:id', async (req, res) => {
    try {
      const { workspaceId } = resolveCtx(req);
      const ctx = await service.getContext(workspaceId, String(req.params.id));
      if (!ctx) {
        res.status(404).json({ ok: false, error: { code: 'not_found', message: 'Context package not found.' } });
        return;
      }
      res.json({ ok: true, data: ctx });
    } catch (error) {
      handleError(res, error);
    }
  });

  router.patch('/:id', async (req, res) => {
    try {
      const parsed = UpdateContextRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'validation_error', message: parsed.error.issues.map((i) => i.message).join('; ') },
        });
        return;
      }
      const { workspaceId, actorId } = resolveCtx(req);
      const result = await service.updateContext({
        workspaceId,
        actorId,
        contextId: String(req.params.id),
        ...parsed.data,
      });
      res.json({ ok: true, data: result });
    } catch (error) {
      handleError(res, error);
    }
  });

  return router;
}
