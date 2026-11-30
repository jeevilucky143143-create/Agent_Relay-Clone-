import {
  DEFAULT_SCORING_WEIGHTS,
  type AgentCapabilityProfile,
  type RankedAgentRecommendation,
  type ScoringWeights,
  type TaskRequirementsAnalysis,
} from './recommendation.types.js';

function normalizeToken(value: string): string {
  return value.trim().toLowerCase().replace(/[_-]+/g, ' ');
}

function tokenSet(items: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const item of items) {
    const norm = normalizeToken(item);
    if (!norm) continue;
    out.add(norm);
    for (const part of norm.split(/\s+/)) {
      if (part.length >= 2) out.add(part);
    }
  }
  return out;
}

const AVAILABILITY_SCORES: Record<AgentCapabilityProfile['status'], number> = {
  online: 1.0,
  idle: 0.85,
  busy: 0.45,
  offline: 0,
};

const COST_TIER_VALUES: Record<AgentCapabilityProfile['costTier'], number> = {
  low: 1.0,
  standard: 0.75,
  premium: 0.45,
};

export interface ScoreCandidateResult {
  eligible: boolean;
  ineligibleReason?: string;
  recommendation?: RankedAgentRecommendation;
}

export function scoreAgentForTask(
  profile: AgentCapabilityProfile,
  address: string,
  analysis: TaskRequirementsAnalysis,
  weights: ScoringWeights = DEFAULT_SCORING_WEIGHTS
): ScoreCandidateResult {
  // 1. Permission check
  if (analysis.requiredPermissions.length > 0) {
    const agentPerms = new Set(profile.permissions.map((p) => p.toLowerCase()));
    const missingPerms = analysis.requiredPermissions.filter((p) => !agentPerms.has(p.toLowerCase()));
    if (missingPerms.length > 0) {
      return {
        eligible: false,
        ineligibleReason: `Missing required permissions: ${missingPerms.join(', ')}`,
      };
    }
  }

  // 2. Availability / messaging eligibility check
  if (profile.status === 'offline' || !profile.receivesMessages) {
    return {
      eligible: false,
      ineligibleReason:
        profile.status === 'offline'
          ? 'Agent is currently offline'
          : 'Agent does not accept incoming messages',
    };
  }

  // 3. Skill matching (skills + languages + frameworks + tools)
  const agentCapabilities = [
    ...profile.skills,
    ...profile.supportedLanguages,
    ...profile.supportedFrameworks,
    ...profile.supportedTools,
  ];
  const agentTokens = tokenSet(agentCapabilities);

  const matchingSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const reqSkill of analysis.requiredSkills) {
    const normReq = normalizeToken(reqSkill);
    const matched =
      agentTokens.has(normReq) ||
      agentCapabilities.some((cap) => {
        const normCap = normalizeToken(cap);
        return normCap.includes(normReq) || normReq.includes(normCap);
      });
    if (matched) {
      matchingSkills.push(reqSkill);
    } else {
      missingSkills.push(reqSkill);
    }
  }

  const skillScore =
    analysis.requiredSkills.length > 0 ? matchingSkills.length / analysis.requiredSkills.length : 0.5;

  // 4. Specialization & category match
  const categoryNorm = normalizeToken(analysis.taskCategory);
  const categoryMatch = profile.supportedCategories.some((c) => {
    const nc = normalizeToken(c);
    return nc === categoryNorm || nc.includes(categoryNorm) || categoryNorm.includes(nc);
  });
  const specMatch = profile.specializations.some((s) => {
    const ns = normalizeToken(s);
    return (
      ns.includes(categoryNorm) ||
      categoryNorm.includes(ns) ||
      analysis.requiredSkills.some((sk) => ns.includes(normalizeToken(sk)))
    );
  });
  const specializationScore = categoryMatch && specMatch ? 1.0 : categoryMatch || specMatch ? 0.75 : 0.1;

  // Filter out completely incompatible agents when concrete technical skills were requested
  if (analysis.requiredSkills.length > 0 && skillScore === 0 && !categoryMatch && !specMatch) {
    return {
      eligible: false,
      ineligibleReason: 'No matching technical skills or task specialization',
    };
  }

  // 5. Availability & workload
  const availabilityScore = AVAILABILITY_SCORES[profile.status] ?? 0;
  const workloadScore = Math.max(0, 1 - Math.min(profile.currentWorkload, 5) / 5);

  // 6. Optional/nullable historical performance & cost — normalize remaining weights when unknown!
  const performanceScore =
    profile.completedTasks > 0 && profile.successRate !== null
      ? Math.max(0, Math.min(1, profile.successRate))
      : null;

  let costScore: number | null = null;
  if (profile.estimatedCostPerTask !== null || profile.costTier) {
    if (analysis.preferredCostTier) {
      costScore = profile.costTier === analysis.preferredCostTier ? 1.0 : 0.55;
    } else {
      costScore = COST_TIER_VALUES[profile.costTier] ?? 0.7;
    }
  }

  const weightedTerms: Array<{ weight: number; score: number }> = [
    { weight: weights.skillMatch, score: skillScore },
    { weight: weights.specialization, score: specializationScore },
    { weight: weights.availability, score: availabilityScore },
    { weight: weights.workload, score: workloadScore },
  ];
  if (performanceScore !== null) {
    weightedTerms.push({ weight: weights.historicalPerformance, score: performanceScore });
  }
  if (costScore !== null) {
    weightedTerms.push({ weight: weights.costSuitability, score: costScore });
  }

  const activeWeightSum = weightedTerms.reduce((acc, term) => acc + term.weight, 0);
  const rawNormalized =
    activeWeightSum > 0
      ? weightedTerms.reduce((acc, term) => acc + (term.weight / activeWeightSum) * term.score, 0)
      : 0;

  const suitabilityScore = Math.round(rawNormalized * 100);

  const reasonParts: string[] = [];
  if (matchingSkills.length > 0) {
    reasonParts.push(`Matches ${matchingSkills.join(', ')}`);
  }
  if (categoryMatch) {
    reasonParts.push(`specializes in ${analysis.taskCategory.replace(/_/g, ' ')}`);
  }
  if (profile.status === 'online' && profile.currentWorkload === 0) {
    reasonParts.push('currently available with 0 active tasks');
  } else if (profile.status === 'busy' || profile.currentWorkload > 0) {
    reasonParts.push(`currently ${profile.status} (workload: ${profile.currentWorkload})`);
  }
  if (performanceScore === null) {
    reasonParts.push('no prior completed tasks recorded yet (weights normalized)');
  } else {
    reasonParts.push(`${Math.round(performanceScore * 100)}% measured success across ${profile.completedTasks} tasks`);
  }

  return {
    eligible: true,
    recommendation: {
      agentId: profile.agentId,
      agentName: profile.agentName,
      address,
      provider: profile.provider,
      model: profile.model,
      status: profile.status,
      suitabilityScore,
      matchingSkills,
      missingSkills,
      currentWorkload: profile.currentWorkload,
      completedTasks: profile.completedTasks,
      successRate: profile.successRate,
      reason: `${reasonParts.join('; ')}.`,
      scoreBreakdown: {
        skillScore: Math.round(skillScore * 100),
        specializationScore: Math.round(specializationScore * 100),
        availabilityScore: Math.round(availabilityScore * 100),
        performanceScore: performanceScore !== null ? Math.round(performanceScore * 100) : null,
        workloadScore: Math.round(workloadScore * 100),
        costScore: costScore !== null ? Math.round(costScore * 100) : null,
      },
    },
  };
}
