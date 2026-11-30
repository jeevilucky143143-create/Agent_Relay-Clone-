import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAgentRelayServer, type ServerContainer } from '../../packages/server/src/app.js';
import { DEMO_WORKSPACE_ID } from '../../packages/server/src/db/seed.js';

describe('Smart Agent Recommendation', () => {
  let srv: ServerContainer;

  beforeEach(async () => {
    srv = await createAgentRelayServer({ sqlitePath: ':memory:', seedDemo: true });
  });

  afterEach(async () => {
    await srv.close();
  });

  it('recommends the matching agent across all 5 canonical engineering scenarios', async () => {
    const scenarios = [
      { desc: 'Create a responsive React website with TypeScript and CSS', expected: 'agent_frontend', cat: 'frontend_development' },
      { desc: 'Build authentication APIs and PostgreSQL database integration', expected: 'agent_backend', cat: 'backend_development' },
      { desc: 'Find errors in an existing codebase and debug stack traces', expected: 'agent_debugging', cat: 'debugging' },
      { desc: 'Analyze and visualize a CSV dataset with Python and charts', expected: 'agent_data', cat: 'data_analysis' },
      { desc: 'Test the completed application with Vitest and Playwright E2E', expected: 'agent_testing', cat: 'testing' },
    ];

    for (const sc of scenarios) {
      const res = await srv.recommendationService.recommendAgents({
        workspaceId: DEMO_WORKSPACE_ID,
        taskDescription: sc.desc,
        actorId: 'tester',
      });
      expect(res.taskCategory).toBe(sc.cat);
      expect(res.recommendations.length).toBeGreaterThan(0);
      expect(res.recommendations.length).toBeLessThanOrEqual(3);
      expect(res.recommendations[0]!.agentId).toBe(sc.expected);
    }
  });

  it('excludes offline agents, filters permissions, and handles unknown performance data fairly', async () => {
    // Documentation Agent & Data Analysis Agent have null successRate and 0 completedTasks
    const dataRec = await srv.recommendationService.recommendAgents({
      workspaceId: DEMO_WORKSPACE_ID,
      taskDescription: 'Analyze and visualize a CSV dataset',
      actorId: 'tester',
    });
    expect(dataRec.recommendations[0]!.agentId).toBe('agent_data');
    expect(dataRec.recommendations[0]!.successRate).toBeNull();
    expect(dataRec.recommendations[0]!.scoreBreakdown.performanceScore).toBeNull();
    expect(dataRec.recommendations[0]!.suitabilityScore).toBeGreaterThan(70);

    // Take Frontend Developer offline — should not be recommended
    await srv.relayRepo.updateAgent(DEMO_WORKSPACE_ID, 'agent_frontend', { status: 'offline' });
    const recAfterOffline = await srv.recommendationService.recommendAgents({
      workspaceId: DEMO_WORKSPACE_ID,
      taskDescription: 'Build a React UI component',
      actorId: 'tester',
    });
    expect(recAfterOffline.recommendations.some((r) => r.agentId === 'agent_frontend')).toBe(false);

    // Filter by permission `db:migrate` (only Backend Developer & Database Agent have it)
    const permRec = await srv.recommendationService.recommendAgents({
      workspaceId: DEMO_WORKSPACE_ID,
      taskDescription: 'Build REST API and database migrations',
      requiredPermissions: ['db:migrate'],
      actorId: 'tester',
    });
    for (const r of permRec.recommendations) {
      expect(['agent_backend', 'agent_database']).toContain(r.agentId);
    }
  });

  it('returns clear empty-state message when no suitable agent exists', async () => {
    const res = await srv.recommendationService.recommendAgents({
      workspaceId: DEMO_WORKSPACE_ID,
      taskDescription: 'Synthesize quantum FPGA VHDL firmware for satellite telemetry',
      requiredPermissions: ['hardware:flash'],
      actorId: 'tester',
    });
    expect(res.recommendations).toEqual([]);
    expect(res.noSuitableAgentReason).toMatch(/No available registered agent/i);
  });

  it('supports manual selection override and updates measured metrics on feedback', async () => {
    const rec = await srv.recommendationService.recommendAgents({
      workspaceId: DEMO_WORKSPACE_ID,
      taskId: 'task_ecommerce_001',
      taskDescription: 'Analyze CSV sales metrics',
      actorId: 'tester',
    });

    // User manually selects Data Analysis Agent (starts with 0 completedTasks, null successRate)
    const selected = await srv.recommendationService.selectRecommendedAgent({
      workspaceId: DEMO_WORKSPACE_ID,
      recommendationId: rec.recommendationId,
      agentId: 'agent_data',
      assignTask: true,
      actorId: 'tester',
    });
    expect(selected.selectedAgentId).toBe('agent_data');

    await srv.recommendationService.submitFeedback({
      workspaceId: DEMO_WORKSPACE_ID,
      recommendationId: rec.recommendationId,
      selectedAgentId: 'agent_data',
      feedback: 'helpful',
      taskOutcome: 'success',
      completionTimeSeconds: 180,
      actorId: 'tester',
    });

    const updatedCap = await srv.recommendationRepo.getCapabilityProfile(DEMO_WORKSPACE_ID, 'agent_data');
    expect(updatedCap?.completedTasks).toBe(1);
    expect(updatedCap?.successRate).toBe(1);
    expect(updatedCap?.averageCompletionTime).toBe(180);
  });

  it('uses configured Gemini live provider when available and preserves deterministic fallback when it fails', async () => {
    const { AIProviderRegistry } = await import('../../packages/server/src/ai/provider.factory.js');
    const liveRegistry = new AIProviderRegistry({
      gemini: {
        name: 'gemini',
        model: 'gemini-2.5-flash',
        mode: 'live',
        isConfigured: () => true,
        async completeJson() {
          return {
            content: JSON.stringify({
              taskCategory: 'backend_development',
              requiredSkills: ['Node.js', 'REST API', 'PostgreSQL'],
              requiredTools: ['vitest'],
              requiredPermissions: ['db:migrate'],
            }),
            provider: 'gemini',
            model: 'gemini-2.5-flash',
            mode: 'live',
          };
        },
      },
    });
    const liveServer = await createAgentRelayServer({ sqlitePath: ':memory:', seedDemo: true, aiRegistry: liveRegistry });
    try {
      const liveRec = await liveServer.recommendationService.recommendAgents({
        workspaceId: DEMO_WORKSPACE_ID,
        taskDescription: 'Build backend API service with migrations',
        actorId: 'tester',
      });
      expect(liveRec.aiProvider).toBe('gemini');
      expect(liveRec.aiMode).toBe('live');
      expect(liveRec.recommendations[0]?.agentId).toBe('agent_backend');
    } finally {
      await liveServer.close();
    }

    const failingRegistry = new AIProviderRegistry({
      gemini: {
        name: 'gemini',
        model: 'gemini-2.5-flash',
        mode: 'live',
        isConfigured: () => true,
        async completeJson() {
          throw new Error('Simulated offline network failure');
        },
      },
    });
    const fallbackServer = await createAgentRelayServer({
      sqlitePath: ':memory:',
      seedDemo: true,
      aiRegistry: failingRegistry,
    });
    try {
      const fbRec = await fallbackServer.recommendationService.recommendAgents({
        workspaceId: DEMO_WORKSPACE_ID,
        taskDescription: 'Build Express authentication REST API and PostgreSQL schema',
        actorId: 'tester',
      });
      expect(fbRec.aiMode).toBe('fallback');
      expect(fbRec.recommendations[0]?.agentId).toBe('agent_backend');
    } finally {
      await fallbackServer.close();
    }
  });
});
