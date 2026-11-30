import type { NextFunction, Request, Response } from 'express';
import type { DatabaseAdapter } from '../db/database.js';
import { DEMO_WORKSPACE_ID } from '../db/seed.js';
import { sha256Hex } from '../security/crypto.js';

export interface AuthenticatedContext {
  workspaceId: string;
  actorId: string;
  authMode: 'workspace_key' | 'user_session' | 'demo';
}

export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
}

export function createRateLimiter(options: { windowMs?: number; maxRequests?: number } = {}) {
  const windowMs = options.windowMs ?? 60_000;
  const maxRequests = options.maxRequests ?? 600;
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip || 'local';
    const now = Date.now();
    const bucket = buckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    bucket.count += 1;
    if (bucket.count > maxRequests) {
      res.status(429).json({
        ok: false,
        error: { code: 'rate_limited', message: 'Too many requests; please wait before retrying.' },
      });
      return;
    }
    next();
  };
}

export function createWorkspaceAuthMiddleware(db: DatabaseAdapter) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.header('Authorization') ?? '';
      const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const headerWorkspaceId = req.header('X-Workspace-Id')?.trim();
      const headerWorkspaceKey = req.header('X-Workspace-Key')?.trim();
      const candidateKey = headerWorkspaceKey || bearer;

      if (candidateKey) {
        // Check workspace key first
        if (candidateKey.startsWith('ar_ws_') || candidateKey.startsWith('rk_live_')) {
          const ws = await db.queryOne<{ id: string }>(
            'SELECT id FROM workspaces WHERE workspace_key = ?',
            [candidateKey]
          );
          if (!ws) {
            res.status(401).json({
              ok: false,
              error: { code: 'unauthorized', message: 'Invalid workspace key.' },
            });
            return;
          }
          if (headerWorkspaceId && headerWorkspaceId !== ws.id) {
            res.status(403).json({
              ok: false,
              error: {
                code: 'workspace_forbidden',
                message: 'Workspace key does not grant access to the requested workspace.',
              },
            });
            return;
          }
          (req as Request & { relayCtx?: AuthenticatedContext }).relayCtx = {
            workspaceId: ws.id,
            actorId: `key:${ws.id}`,
            authMode: 'workspace_key',
          };
          next();
          return;
        }

        // Check user session token
        const session = await db.queryOne<{ user_id: string; expires_at: string }>(
          'SELECT user_id, expires_at FROM auth_sessions WHERE token_hash = ?',
          [sha256Hex(candidateKey)]
        );
        if (!session || Date.parse(session.expires_at) < Date.now()) {
          res.status(401).json({
            ok: false,
            error: { code: 'unauthorized', message: 'Session token is invalid or expired.' },
          });
          return;
        }

        const targetWs = headerWorkspaceId || DEMO_WORKSPACE_ID;
        const wsExists = await db.queryOne<{ id: string }>('SELECT id FROM workspaces WHERE id = ?', [
          targetWs,
        ]);
        if (!wsExists) {
          res.status(404).json({
            ok: false,
            error: { code: 'workspace_not_found', message: `Workspace "${targetWs}" not found.` },
          });
          return;
        }

        (req as Request & { relayCtx?: AuthenticatedContext }).relayCtx = {
          workspaceId: wsExists.id,
          actorId: session.user_id,
          authMode: 'user_session',
        };
        next();
        return;
      }

      // Demo mode fallback when enabled
      const demoEnabled = (process.env.ENABLE_DEMO_MODE ?? 'true').toLowerCase() !== 'false';
      if (!demoEnabled) {
        res.status(401).json({
          ok: false,
          error: { code: 'unauthorized', message: 'Authentication required.' },
        });
        return;
      }

      const targetWs = headerWorkspaceId || DEMO_WORKSPACE_ID;
      const wsExists = await db.queryOne<{ id: string }>('SELECT id FROM workspaces WHERE id = ?', [
        targetWs,
      ]);
      if (!wsExists) {
        res.status(404).json({
          ok: false,
          error: { code: 'workspace_not_found', message: `Workspace "${targetWs}" not found.` },
        });
        return;
      }

      (req as Request & { relayCtx?: AuthenticatedContext }).relayCtx = {
        workspaceId: wsExists.id,
        actorId: 'user_demo_admin',
        authMode: 'demo',
      };
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function getRequestContext(req: Request): AuthenticatedContext {
  const ctx = (req as Request & { relayCtx?: AuthenticatedContext }).relayCtx;
  if (!ctx) {
    throw new Error('Request workspace context missing');
  }
  return ctx;
}
