import type { DatabaseAdapter } from '../db/database.js';
import { randomId } from '../security/crypto.js';
import type {
  AgentCapabilityProfile,
  AgentCostTier,
  RankedAgentRecommendation,
  RecommendationFeedbackRecord,
  RecommendationResult,
} from './recommendation.types.js';

function parseStringList(raw: unknown): string[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(String(raw));
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch {
    return [];
  }
}

export class RecommendationRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  async listCapabilityProfiles(workspaceId: string): Promise<Array<AgentCapabilityProfile & { address: string }>> {
    const rows = await this.db.query(
      `SELECT a.id as a_id, a.workspace_id as a_ws, a.name as a_name, a.address as a_address,
              a.provider as a_provider, a.model as a_model, a.description as a_description,
              a.status as a_status, a.receives_messages as a_receives, a.last_seen_at as a_last_seen,
              c.id as c_id, c.skills, c.specializations, c.supported_tools, c.supported_languages,
              c.supported_frameworks, c.supported_categories, c.permissions, c.cost_tier,
              c.estimated_cost_per_task, c.current_workload, c.completed_tasks,
              c.success_rate, c.average_completion_time, c.updated_at
       FROM agents a
       LEFT JOIN agent_capabilities c ON c.agent_id = a.id AND c.workspace_id = a.workspace_id
       WHERE a.workspace_id = ?
       ORDER BY a.created_at ASC`,
      [workspaceId]
    );

    return rows.map((row) => ({
      id: row.c_id ? String(row.c_id) : `cap_default_${String(row.a_id)}`,
      workspaceId: String(row.a_ws),
      agentId: String(row.a_id),
      agentName: String(row.a_name),
      address: String(row.a_address),
      provider: String(row.a_provider),
      model: String(row.a_model),
      description: String(row.a_description ?? ''),
      status: (row.a_status as AgentCapabilityProfile['status']) ?? 'online',
      receivesMessages: Boolean(row.a_receives),
      skills: parseStringList(row.skills),
      specializations: parseStringList(row.specializations),
      supportedTools: parseStringList(row.supported_tools),
      supportedLanguages: parseStringList(row.supported_languages),
      supportedFrameworks: parseStringList(row.supported_frameworks),
      supportedCategories: parseStringList(row.supported_categories),
      permissions: parseStringList(row.permissions),
      costTier: (row.cost_tier as AgentCostTier) ?? 'standard',
      estimatedCostPerTask:
        row.estimated_cost_per_task !== null && row.estimated_cost_per_task !== undefined
          ? Number(row.estimated_cost_per_task)
          : null,
      currentWorkload: Number(row.current_workload ?? 0),
      completedTasks: Number(row.completed_tasks ?? 0),
      successRate:
        row.success_rate !== null && row.success_rate !== undefined ? Number(row.success_rate) : null,
      averageCompletionTime:
        row.average_completion_time !== null && row.average_completion_time !== undefined
          ? Number(row.average_completion_time)
          : null,
      lastActiveAt: String(row.a_last_seen),
      updatedAt: String(row.updated_at ?? row.a_last_seen),
    }));
  }

  async getCapabilityProfile(
    workspaceId: string,
    agentId: string
  ): Promise<(AgentCapabilityProfile & { address: string }) | null> {
    const all = await this.listCapabilityProfiles(workspaceId);
    return all.find((p) => p.agentId === agentId || p.agentName === agentId) ?? null;
  }

  async upsertCapabilityProfile(
    workspaceId: string,
    agentId: string,
    patch: {
      skills?: string[];
      specializations?: string[];
      supportedTools?: string[];
      supportedLanguages?: string[];
      supportedFrameworks?: string[];
      supportedCategories?: string[];
      permissions?: string[];
      costTier?: AgentCostTier;
      estimatedCostPerTask?: number | null;
      currentWorkload?: number;
      completedTasks?: number;
      successRate?: number | null;
      averageCompletionTime?: number | null;
    }
  ): Promise<AgentCapabilityProfile & { address: string }> {
    const current = await this.getCapabilityProfile(workspaceId, agentId);
    if (!current) {
      throw new Error(`Agent "${agentId}" not found in workspace "${workspaceId}"`);
    }

    const now = new Date().toISOString();
    const existingCap = await this.db.queryOne<{ id: string }>(
      'SELECT id FROM agent_capabilities WHERE workspace_id = ? AND agent_id = ?',
      [workspaceId, current.agentId]
    );

    const next = {
      skills: patch.skills ?? current.skills,
      specializations: patch.specializations ?? current.specializations,
      supportedTools: patch.supportedTools ?? current.supportedTools,
      supportedLanguages: patch.supportedLanguages ?? current.supportedLanguages,
      supportedFrameworks: patch.supportedFrameworks ?? current.supportedFrameworks,
      supportedCategories: patch.supportedCategories ?? current.supportedCategories,
      permissions: patch.permissions ?? current.permissions,
      costTier: patch.costTier ?? current.costTier,
      estimatedCostPerTask:
        patch.estimatedCostPerTask !== undefined ? patch.estimatedCostPerTask : current.estimatedCostPerTask,
      currentWorkload: patch.currentWorkload ?? current.currentWorkload,
      completedTasks: patch.completedTasks ?? current.completedTasks,
      successRate: patch.successRate !== undefined ? patch.successRate : current.successRate,
      averageCompletionTime:
        patch.averageCompletionTime !== undefined ? patch.averageCompletionTime : current.averageCompletionTime,
    };

    if (existingCap) {
      await this.db.execute(
        `UPDATE agent_capabilities
         SET skills = ?, specializations = ?, supported_tools = ?, supported_languages = ?,
             supported_frameworks = ?, supported_categories = ?, permissions = ?, cost_tier = ?,
             estimated_cost_per_task = ?, current_workload = ?, completed_tasks = ?,
             success_rate = ?, average_completion_time = ?, updated_at = ?
         WHERE workspace_id = ? AND agent_id = ?`,
        [
          JSON.stringify(next.skills),
          JSON.stringify(next.specializations),
          JSON.stringify(next.supportedTools),
          JSON.stringify(next.supportedLanguages),
          JSON.stringify(next.supportedFrameworks),
          JSON.stringify(next.supportedCategories),
          JSON.stringify(next.permissions),
          next.costTier,
          next.estimatedCostPerTask,
          next.currentWorkload,
          next.completedTasks,
          next.successRate,
          next.averageCompletionTime,
          now,
          workspaceId,
          current.agentId,
        ]
      );
    } else {
      await this.db.execute(
        `INSERT INTO agent_capabilities (
          id, workspace_id, agent_id, skills, specializations, supported_tools, supported_languages,
          supported_frameworks, supported_categories, permissions, cost_tier, estimated_cost_per_task,
          current_workload, completed_tasks, success_rate, average_completion_time, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          randomId('cap'),
          workspaceId,
          current.agentId,
          JSON.stringify(next.skills),
          JSON.stringify(next.specializations),
          JSON.stringify(next.supportedTools),
          JSON.stringify(next.supportedLanguages),
          JSON.stringify(next.supportedFrameworks),
          JSON.stringify(next.supportedCategories),
          JSON.stringify(next.permissions),
          next.costTier,
          next.estimatedCostPerTask,
          next.currentWorkload,
          next.completedTasks,
          next.successRate,
          next.averageCompletionTime,
          now,
        ]
      );
    }

    return (await this.getCapabilityProfile(workspaceId, current.agentId))!;
  }

  async saveRecommendation(rec: RecommendationResult): Promise<RecommendationResult> {
    await this.db.execute(
      `INSERT INTO agent_recommendations (
        id, workspace_id, task_id, task_description, detected_category, required_skills,
        recommendation_results, selected_agent_id, scoring_version, ai_provider, ai_mode, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        rec.recommendationId,
        rec.workspaceId,
        rec.taskId,
        rec.taskDescription,
        rec.taskCategory,
        JSON.stringify(rec.requiredSkills),
        JSON.stringify({
          recommendations: rec.recommendations,
          requiredTools: rec.requiredTools,
          noSuitableAgentReason: rec.noSuitableAgentReason,
        }),
        rec.selectedAgentId,
        rec.scoringVersion,
        rec.aiProvider,
        rec.aiMode,
        rec.createdAt,
      ]
    );
    return rec;
  }

  async getRecommendationById(workspaceId: string, recommendationId: string): Promise<RecommendationResult | null> {
    const row = await this.db.queryOne(
      'SELECT * FROM agent_recommendations WHERE workspace_id = ? AND id = ?',
      [workspaceId, recommendationId]
    );
    return row ? this.mapRecommendationRow(row) : null;
  }

  async listRecommendationsByTask(workspaceId: string, taskId: string): Promise<RecommendationResult[]> {
    const rows = await this.db.query(
      'SELECT * FROM agent_recommendations WHERE workspace_id = ? AND task_id = ? ORDER BY created_at DESC',
      [workspaceId, taskId]
    );
    return rows.map((r) => this.mapRecommendationRow(r));
  }

  async markSelectedAgent(workspaceId: string, recommendationId: string, agentId: string): Promise<RecommendationResult | null> {
    await this.db.execute(
      'UPDATE agent_recommendations SET selected_agent_id = ? WHERE workspace_id = ? AND id = ?',
      [agentId, workspaceId, recommendationId]
    );
    return this.getRecommendationById(workspaceId, recommendationId);
  }

  async saveFeedback(input: {
    recommendationId: string;
    workspaceId: string;
    selectedAgentId: string;
    feedback: RecommendationFeedbackRecord['feedback'];
    taskOutcome: RecommendationFeedbackRecord['taskOutcome'];
  }): Promise<RecommendationFeedbackRecord> {
    const id = randomId('fb');
    const createdAt = new Date().toISOString();
    await this.db.execute(
      `INSERT INTO recommendation_feedback (id, recommendation_id, workspace_id, selected_agent_id, feedback, task_outcome, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.recommendationId,
        input.workspaceId,
        input.selectedAgentId,
        input.feedback,
        input.taskOutcome,
        createdAt,
      ]
    );
    return {
      id,
      recommendationId: input.recommendationId,
      workspaceId: input.workspaceId,
      selectedAgentId: input.selectedAgentId,
      feedback: input.feedback,
      taskOutcome: input.taskOutcome,
      createdAt,
    };
  }

  private mapRecommendationRow(row: Record<string, unknown>): RecommendationResult {
    const payload = JSON.parse(String(row.recommendation_results ?? '{}')) as {
      recommendations?: RankedAgentRecommendation[];
      requiredTools?: string[];
      noSuitableAgentReason?: string | null;
    };
    return {
      recommendationId: String(row.id),
      workspaceId: String(row.workspace_id),
      taskId: row.task_id ? String(row.task_id) : null,
      taskDescription: String(row.task_description),
      taskCategory: String(row.detected_category),
      requiredSkills: parseStringList(row.required_skills),
      requiredTools: payload.requiredTools ?? [],
      recommendations: payload.recommendations ?? [],
      selectedAgentId: row.selected_agent_id ? String(row.selected_agent_id) : null,
      noSuitableAgentReason: payload.noSuitableAgentReason ?? null,
      scoringVersion: String(row.scoring_version ?? 'hybrid-v1'),
      aiProvider: String(row.ai_provider ?? 'fallback'),
      aiMode: (row.ai_mode as 'live' | 'fallback') ?? 'fallback',
      createdAt: String(row.created_at),
    };
  }
}
