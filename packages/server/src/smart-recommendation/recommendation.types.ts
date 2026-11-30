export type AgentCostTier = 'low' | 'standard' | 'premium';

export interface AgentCapabilityProfile {
  id: string;
  workspaceId: string;
  agentId: string;
  agentName: string;
  provider: string;
  model: string;
  description: string;
  status: 'online' | 'idle' | 'busy' | 'offline';
  receivesMessages: boolean;
  skills: string[];
  specializations: string[];
  supportedTools: string[];
  supportedLanguages: string[];
  supportedFrameworks: string[];
  supportedCategories: string[];
  permissions: string[];
  costTier: AgentCostTier;
  estimatedCostPerTask: number | null;
  currentWorkload: number;
  completedTasks: number;
  successRate: number | null;
  averageCompletionTime: number | null;
  lastActiveAt: string;
  updatedAt: string;
}

export interface ScoringWeights {
  skillMatch: number;
  specialization: number;
  availability: number;
  historicalPerformance: number;
  workload: number;
  costSuitability: number;
}

export const DEFAULT_SCORING_WEIGHTS: ScoringWeights = {
  skillMatch: 0.4,
  specialization: 0.25,
  availability: 0.15,
  historicalPerformance: 0.1,
  workload: 0.05,
  costSuitability: 0.05,
};

export interface TaskRequirementsAnalysis {
  taskCategory: string;
  requiredSkills: string[];
  requiredTools: string[];
  requiredPermissions: string[];
  preferredCostTier?: AgentCostTier;
}

export interface RankedAgentRecommendation {
  agentId: string;
  agentName: string;
  address: string;
  provider: string;
  model: string;
  status: AgentCapabilityProfile['status'];
  suitabilityScore: number;
  matchingSkills: string[];
  missingSkills: string[];
  currentWorkload: number;
  completedTasks: number;
  successRate: number | null;
  reason: string;
  scoreBreakdown: {
    skillScore: number;
    specializationScore: number;
    availabilityScore: number;
    performanceScore: number | null;
    workloadScore: number;
    costScore: number | null;
  };
}

export interface RecommendationResult {
  recommendationId: string;
  workspaceId: string;
  taskId: string | null;
  taskDescription: string;
  taskCategory: string;
  requiredSkills: string[];
  requiredTools: string[];
  recommendations: RankedAgentRecommendation[];
  selectedAgentId: string | null;
  noSuitableAgentReason: string | null;
  scoringVersion: string;
  aiProvider: string;
  aiMode: 'live' | 'fallback';
  createdAt: string;
}

export interface RecommendationFeedbackRecord {
  id: string;
  recommendationId: string;
  workspaceId: string;
  selectedAgentId: string;
  feedback: 'helpful' | 'not_helpful' | 'partial';
  taskOutcome: 'success' | 'failure' | 'cancelled' | null;
  createdAt: string;
}
