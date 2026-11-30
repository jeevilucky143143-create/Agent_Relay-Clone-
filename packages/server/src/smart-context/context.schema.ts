import { z } from 'zod';

export const GenerateContextRequestSchema = z.object({
  taskId: z.string().min(1).max(128),
  sessionId: z.string().min(1).max(128).nullable().optional(),
  sourceAgentId: z.string().min(1).max(128),
  destinationAgentId: z.string().min(1).max(128),
  additionalNotes: z.string().max(4000).optional(),
  maxInputTokens: z.number().int().min(500).max(50000).optional(),
});

export const UpdateContextRequestSchema = z.object({
  summary: z.string().min(1).max(8000).optional(),
  completedWork: z.array(z.string().max(500)).max(50).optional(),
  pendingWork: z.array(z.string().max(500)).max(50).optional(),
  decisions: z.array(z.string().max(500)).max(50).optional(),
  constraints: z.array(z.string().max(500)).max(50).optional(),
  nextSteps: z.array(z.string().max(500)).max(50).optional(),
});

export const TransferContextRequestSchema = z.object({
  contextId: z.string().min(1).max(128),
  idempotencyKey: z.string().min(4).max(128).optional(),
});

export const AcknowledgeContextRequestSchema = z.object({
  state: z.enum(['acknowledged', 'processed']).default('acknowledged'),
  agentId: z.string().min(1).max(128).optional(),
  note: z.string().max(1000).optional(),
});

export const LlmContextOutputSchema = z.object({
  objective: z.string().min(1).default('unknown'),
  summary: z.string().min(1).default('unknown'),
  conversationSummary: z.string().min(1).default('unknown'),
  completedWork: z.array(z.string()).default([]),
  pendingWork: z.array(z.string()).default([]),
  decisions: z.array(z.string()).default([]),
  constraints: z.array(z.string()).default([]),
  filesCreated: z.array(z.string()).default([]),
  filesModified: z.array(z.string()).default([]),
  relevantArtifacts: z.array(z.string()).default([]),
  errors: z.array(z.string()).default([]),
  testResults: z.array(z.string()).default([]),
  nextSteps: z.array(z.string()).default([]),
});
