import { Router, type Request, type Response } from 'express';
import type { ResolveWorkspaceFn } from '../smart-context/context.controller.js';
import type { RecommendationRepository } from './recommendation.repository.js';
import {
  RecommendAgentRequestSchema,
  RecommendationFeedbackRequestSchema,
  SelectRecommendationRequestSchema,
  UpdateCapabilitiesRequestSchema,
} from './recommendation.schema.js';
import { RecommendationError, type SmartRecommendationService } from './recommendation.service.js';

function handleError(res: Response, error: unknown): void {
  if (error instanceof RecommendationError) {
    res.status(error.statusCode).json({
      ok: false,
      error: { code: error.code, message: error.message },
    });
    return;
  }
  const message = error instanceof Error ? error.message : 'Unexpected recommendation error';
  res.status(500).json({ ok: false, error: { code: 'internal_error', message } });
}

export function createRecommendationRouter(
  service: SmartRecommendationService,
  recRepo: RecommendationRepository,
  resolveCtx: ResolveWorkspaceFn
): { agentsRouter: Router; recommendationsRouter: Router } {
  const agentsRouter = Router();
  const recommendationsRouter = Router();

  agentsRouter.post('/recommend', async (req: Request, res: Response) => {
    try {
      const parsed = RecommendAgentRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'validation_error', message: parsed.error.issues.map((i) => i.message).join('; ') },
        });
        return;
      }
      const { workspaceId, actorId } = resolveCtx(req);
      const result = await service.recommendAgents({
        workspaceId,
        actorId,
        ...parsed.data,
      });
      res.json({ ok: true, data: result });
    } catch (error) {
      handleError(res, error);
    }
  });

  agentsRouter.get('/:id/capabilities', async (req: Request, res: Response) => {
    try {
      const { workspaceId } = resolveCtx(req);
      const profile = await recRepo.getCapabilityProfile(workspaceId, String(req.params.id));
      if (!profile) {
        res.status(404).json({ ok: false, error: { code: 'not_found', message: 'Agent not found in workspace.' } });
        return;
      }
      res.json({ ok: true, data: profile });
    } catch (error) {
      handleError(res, error);
    }
  });

  agentsRouter.put('/:id/capabilities', async (req: Request, res: Response) => {
    try {
      const parsed = UpdateCapabilitiesRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'validation_error', message: parsed.error.issues.map((i) => i.message).join('; ') },
        });
        return;
      }
      const { workspaceId } = resolveCtx(req);
      const existing = await recRepo.getCapabilityProfile(workspaceId, String(req.params.id));
      if (!existing) {
        res.status(404).json({ ok: false, error: { code: 'not_found', message: 'Agent not found in workspace.' } });
        return;
      }
      const updated = await recRepo.upsertCapabilityProfile(workspaceId, existing.agentId, parsed.data);
      res.json({ ok: true, data: updated });
    } catch (error) {
      handleError(res, error);
    }
  });

  recommendationsRouter.get('/:taskId', async (req: Request, res: Response) => {
    try {
      const { workspaceId } = resolveCtx(req);
      const items = await recRepo.listRecommendationsByTask(workspaceId, String(req.params.taskId));
      res.json({ ok: true, data: items });
    } catch (error) {
      handleError(res, error);
    }
  });

  recommendationsRouter.post('/:id/select', async (req: Request, res: Response) => {
    try {
      const parsed = SelectRecommendationRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'validation_error', message: parsed.error.issues.map((i) => i.message).join('; ') },
        });
        return;
      }
      const { workspaceId, actorId } = resolveCtx(req);
      const updated = await service.selectRecommendedAgent({
        workspaceId,
        actorId,
        recommendationId: String(req.params.id),
        agentId: parsed.data.agentId,
        assignTask: parsed.data.assignTask,
      });
      res.json({ ok: true, data: updated });
    } catch (error) {
      handleError(res, error);
    }
  });

  recommendationsRouter.post('/:id/feedback', async (req: Request, res: Response) => {
    try {
      const parsed = RecommendationFeedbackRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: { code: 'validation_error', message: parsed.error.issues.map((i) => i.message).join('; ') },
        });
        return;
      }
      const { workspaceId, actorId } = resolveCtx(req);
      const fb = await service.submitFeedback({
        workspaceId,
        actorId,
        recommendationId: String(req.params.id),
        selectedAgentId: parsed.data.selectedAgentId,
        feedback: parsed.data.feedback,
        taskOutcome: parsed.data.taskOutcome ?? null,
        completionTimeSeconds: parsed.data.completionTimeSeconds,
      });
      res.status(201).json({ ok: true, data: fb });
    } catch (error) {
      handleError(res, error);
    }
  });

  return { agentsRouter, recommendationsRouter };
}
