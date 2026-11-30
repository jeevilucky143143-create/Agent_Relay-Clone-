import { z } from 'zod';

export const RecommendAgentRequestSchema = z.object({
  taskId: z.string().min(1).max(128).optional(),
  taskDescription: z.string().min(3).max(8000),
  requiredPermissions: z.array(z.string().max(100)).max(20).optional(),
  preferredCostTier: z.enum(['low', 'standard', 'premium']).optional(),
  includeOffline: z.boolean().optional(),
});

export const UpdateCapabilitiesRequestSchema = z.object({
  skills: z.array(z.string().min(1).max(80)).max(50).optional(),
  specializations: z.array(z.string().min(1).max(100)).max(30).optional(),
  supportedTools: z.array(z.string().min(1).max(80)).max(40).optional(),
  supportedLanguages: z.array(z.string().min(1).max(60)).max(30).optional(),
  supportedFrameworks: z.array(z.string().min(1).max(80)).max(30).optional(),
  supportedCategories: z.array(z.string().min(1).max(80)).max(20).optional(),
  permissions: z.array(z.string().min(1).max(80)).max(30).optional(),
  costTier: z.enum(['low', 'standard', 'premium']).optional(),
  estimatedCostPerTask: z.number().min(0).max(1000).nullable().optional(),
  currentWorkload: z.number().int().min(0).max(100).optional(),
});

export const SelectRecommendationRequestSchema = z.object({
  agentId: z.string().min(1).max(128),
  assignTask: z.boolean().default(true),
});

export const RecommendationFeedbackRequestSchema = z.object({
  selectedAgentId: z.string().min(1).max(128),
  feedback: z.enum(['helpful', 'not_helpful', 'partial']),
  taskOutcome: z.enum(['success', 'failure', 'cancelled']).nullable().optional(),
  completionTimeSeconds: z.number().min(1).max(86400).optional(),
});

export const LlmTaskAnalysisSchema = z.object({
  taskCategory: z.string().min(1),
  requiredSkills: z.array(z.string()).default([]),
  requiredTools: z.array(z.string()).default([]),
  requiredPermissions: z.array(z.string()).default([]),
});
