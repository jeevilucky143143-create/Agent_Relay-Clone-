import type { AIProviderRegistry } from '../ai/provider.factory.js';
import type { RelayRepository } from '../relay/relay.repository.js';
import type { RealtimeHub } from '../relay/realtime.js';
import { randomId } from '../security/crypto.js';
import { redactSensitiveText, redactStringArray } from '../security/redaction.js';
import {
  buildChunkSummaryPrompt,
  buildContextSummarizationPrompt,
  CONTEXT_SYSTEM_PROMPT,
} from './context.prompts.js';
import type { ContextRepository } from './context.repository.js';
import { LlmContextOutputSchema } from './context.schema.js';
import type {
  GenerateContextInput,
  StructuredContextPackage,
  TransferContextInput,
  UpdateContextInput,
} from './context.types.js';

export class ContextTransferError extends Error {
  constructor(
    public readonly code: string,
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = 'ContextTransferError';
  }
}

export class SmartContextService {
  constructor(
    private readonly contextRepo: ContextRepository,
    private readonly relayRepo: RelayRepository,
    private readonly aiRegistry: AIProviderRegistry,
    private readonly realtime: RealtimeHub
  ) {}

  async generateContext(input: GenerateContextInput): Promise<StructuredContextPackage> {
    const task = await this.relayRepo.getTask(input.workspaceId, input.taskId);
    if (!task) {
      throw new ContextTransferError('task_not_found', 404, `Task "${input.taskId}" not found in workspace.`);
    }

    const sourceAgent = await this.relayRepo.getAgent(input.workspaceId, input.sourceAgentId);
    if (!sourceAgent) {
      throw new ContextTransferError(
        'source_agent_not_found',
        404,
        `Source agent "${input.sourceAgentId}" is not authorized in this workspace.`
      );
    }

    const destinationAgent = await this.relayRepo.getAgent(input.workspaceId, input.destinationAgentId);
    if (!destinationAgent) {
      throw new ContextTransferError(
        'destination_agent_not_found',
        404,
        `Destination agent "${input.destinationAgentId}" is not authorized in this workspace.`
      );
    }

    await this.realtime.publish(input.workspaceId, 'context.generation.started', {
      taskId: task.id,
      sourceAgentId: sourceAgent.id,
      destinationAgentId: destinationAgent.id,
    });

    const sessionId = input.sessionId ?? task.sessionId;
    const rawTurns = sessionId ? await this.relayRepo.listSessionTurns(input.workspaceId, sessionId) : [];
    const rawMessages = await this.relayRepo.listMessages(input.workspaceId, { limit: 200 });

    // Filter messages relevant to source/destination agents or task
    const relevantMessages = rawMessages.filter(
      (m) =>
        m.senderAgentId === sourceAgent.id ||
        m.recipientAgentId === sourceAgent.id ||
        m.recipientAgentId === destinationAgent.id ||
        (m.metadata?.taskId && m.metadata.taskId === task.id)
    );

    // Deduplicate identical messages/turns while preserving original message IDs
    const seenTexts = new Set<string>();
    const dedupedMessages: Array<{ id: string; sender: string; text: string }> = [];
    const sourceMessageIds: string[] = [];

    for (const msg of relevantMessages) {
      const normalized = `${msg.senderName}:${msg.text.trim()}`;
      if (seenTexts.has(normalized)) continue;
      seenTexts.add(normalized);
      sourceMessageIds.push(msg.id);
      dedupedMessages.push({ id: msg.id, sender: msg.senderName, text: msg.text });
    }

    const dedupedTurns: Array<{ id: string; actor: string; role: string; content: string }> = [];
    for (const turn of rawTurns) {
      const normalized = `${turn.actorName}:${turn.content.trim()}`;
      if (seenTexts.has(normalized)) continue;
      seenTexts.add(normalized);
      sourceMessageIds.push(turn.id);
      dedupedTurns.push({ id: turn.id, actor: turn.actorName, role: turn.role, content: turn.content });
    }

    // Redact sensitive secrets across every input before AI processing or persistence
    let totalRedactions = 0;
    const redactAndCount = (text: string): string => {
      const res = redactSensitiveText(text);
      totalRedactions += res.redactionCount;
      return res.redactedText;
    };
    const redactList = (list: string[]): string[] => {
      const res = redactStringArray(list);
      totalRedactions += res.redactionCount;
      return res.items;
    };

    const safeTurns = dedupedTurns.map((t) => ({ ...t, content: redactAndCount(t.content) }));
    const safeMessages = dedupedMessages.map((m) => ({ ...m, text: redactAndCount(m.text) }));
    const safeObjective = redactAndCount(task.objective || 'unknown');
    const safeDescription = redactAndCount(task.description || 'unknown');
    const safeNotes = input.additionalNotes ? redactAndCount(input.additionalNotes) : undefined;
    const safeFilesCreated = redactList(task.filesCreated);
    const safeFilesModified = redactList(task.filesModified);
    const safeArtifacts = redactList(task.artifacts);
    const safeErrors = redactList(task.errors);
    const safeTestResults = redactList(task.testResults);
    const safeConstraints = redactList(task.constraints);
    const safeDecisions = redactList(task.decisions);

    const maxChars = (input.maxInputTokens ?? Number(process.env.CONTEXT_MAX_INPUT_TOKENS ?? 12000)) * 4;
    const provider = this.aiRegistry.getActiveProvider();

    let structuredFields = this.buildDeterministicSummary({
      objective: safeObjective,
      taskDescription: safeDescription,
      sourceAgentName: sourceAgent.name,
      destinationAgentName: destinationAgent.name,
      turns: safeTurns,
      messages: safeMessages,
      filesCreated: safeFilesCreated,
      filesModified: safeFilesModified,
      artifacts: safeArtifacts,
      errors: safeErrors,
      testResults: safeTestResults,
      constraints: safeConstraints,
      decisions: safeDecisions,
      additionalNotes: safeNotes,
    });

    let usedProvider = provider.name;
    let usedMode: 'live' | 'fallback' = provider.mode;

    if (provider.mode === 'live') {
      try {
        // Incremental summarization for long conversations exceeding maxChars
        let turnsForPrompt = safeTurns;
        const estimatedChars = JSON.stringify(safeTurns).length + JSON.stringify(safeMessages).length;
        if (estimatedChars > maxChars && safeTurns.length > 6) {
          const splitAt = Math.floor(safeTurns.length / 2);
          const olderChunk = safeTurns.slice(0, splitAt);
          const recentChunk = safeTurns.slice(splitAt);
          const chunkResp = await provider.completeJson({
            systemPrompt: CONTEXT_SYSTEM_PROMPT,
            userPrompt: buildChunkSummaryPrompt(olderChunk),
            maxOutputTokens: 600,
          });
          const parsedChunk = JSON.parse(chunkResp.content) as { chunkSummary?: string };
          turnsForPrompt = [
            {
              id: 'incremental_chunk_summary',
              actor: 'Incremental Summarizer',
              role: 'system',
              content: parsedChunk.chunkSummary ?? 'Earlier turns condensed.',
            },
            ...recentChunk,
          ];
        }

        const prompt = buildContextSummarizationPrompt({
          taskTitle: task.title,
          taskDescription: safeDescription,
          objective: safeObjective,
          sourceAgentName: sourceAgent.name,
          destinationAgentName: destinationAgent.name,
          filesCreated: safeFilesCreated,
          filesModified: safeFilesModified,
          artifacts: safeArtifacts,
          errors: safeErrors,
          testResults: safeTestResults,
          constraints: safeConstraints,
          decisions: safeDecisions,
          turns: turnsForPrompt,
          messages: safeMessages.slice(-40),
          additionalNotes: safeNotes,
        });

        const completion = await provider.completeJson({
          systemPrompt: CONTEXT_SYSTEM_PROMPT,
          userPrompt: prompt,
          maxOutputTokens: 2048,
        });

        const parsedJson = JSON.parse(completion.content) as unknown;
        const validated = LlmContextOutputSchema.parse(parsedJson);

        // Ground against known source data and re-run secret redaction on model output
        structuredFields = {
          objective: redactAndCount(validated.objective || safeObjective || 'unknown'),
          summary: redactAndCount(validated.summary || structuredFields.summary),
          conversationSummary: redactAndCount(
            validated.conversationSummary || structuredFields.conversationSummary
          ),
          completedWork: redactList(
            validated.completedWork.length > 0 ? validated.completedWork : structuredFields.completedWork
          ),
          pendingWork: redactList(
            validated.pendingWork.length > 0 ? validated.pendingWork : structuredFields.pendingWork
          ),
          decisions: redactList(
            validated.decisions.length > 0 ? validated.decisions : safeDecisions
          ),
          constraints: redactList(
            validated.constraints.length > 0 ? validated.constraints : safeConstraints
          ),
          filesCreated: safeFilesCreated.length > 0 ? safeFilesCreated : redactList(validated.filesCreated),
          filesModified: safeFilesModified.length > 0 ? safeFilesModified : redactList(validated.filesModified),
          relevantArtifacts: safeArtifacts.length > 0 ? safeArtifacts : redactList(validated.relevantArtifacts),
          errors: safeErrors.length > 0 ? safeErrors : redactList(validated.errors),
          testResults: safeTestResults.length > 0 ? safeTestResults : redactList(validated.testResults),
          nextSteps: redactList(
            validated.nextSteps.length > 0 ? validated.nextSteps : structuredFields.nextSteps
          ),
        };
      } catch {
        // Fall back safely without failing the handoff if an external LLM request errors or returns invalid JSON
        usedProvider = 'fallback';
        usedMode = 'fallback';
      }
    }

    const version = await this.contextRepo.getNextVersion(input.workspaceId, task.id);
    const contextId = randomId('ctx');
    const now = new Date().toISOString();

    const pkg: StructuredContextPackage = {
      contextId,
      workspaceId: input.workspaceId,
      taskId: task.id,
      sessionId: sessionId ?? null,
      sourceAgentId: sourceAgent.id,
      destinationAgentId: destinationAgent.id,
      objective: structuredFields.objective || 'unknown',
      taskDescription: safeDescription || 'unknown',
      summary: structuredFields.summary || 'unknown',
      completedWork: structuredFields.completedWork,
      pendingWork: structuredFields.pendingWork,
      decisions: structuredFields.decisions,
      constraints: structuredFields.constraints,
      conversationSummary: structuredFields.conversationSummary || 'unknown',
      filesCreated: structuredFields.filesCreated,
      filesModified: structuredFields.filesModified,
      relevantArtifacts: structuredFields.relevantArtifacts,
      errors: structuredFields.errors,
      testResults: structuredFields.testResults,
      nextSteps: structuredFields.nextSteps,
      sourceMessageIds,
      version,
      status: 'generated',
      aiProvider: usedProvider,
      aiMode: usedMode,
      redactionCount: totalRedactions,
      errorMessage: null,
      idempotencyKey: null,
      deliveryId: null,
      createdAt: now,
      deliveredAt: null,
      acknowledgedAt: null,
      processedAt: null,
    };

    const saved = await this.contextRepo.save(pkg);
    await this.relayRepo.recordAudit(input.workspaceId, input.actorId, 'context.generated', 'context', saved.contextId, {
      taskId: task.id,
      sourceAgentId: sourceAgent.id,
      destinationAgentId: destinationAgent.id,
      version: saved.version,
      redactionCount: totalRedactions,
      aiMode: usedMode,
    });
    await this.realtime.publish(input.workspaceId, 'context.generated', {
      contextId: saved.contextId,
      taskId: saved.taskId,
      version: saved.version,
      status: saved.status,
      aiMode: saved.aiMode,
    });

    return saved;
  }

  async updateContext(input: UpdateContextInput): Promise<StructuredContextPackage> {
    const existing = await this.contextRepo.findById(input.workspaceId, input.contextId);
    if (!existing) {
      throw new ContextTransferError('context_not_found', 404, `Context "${input.contextId}" not found.`);
    }

    const redactList = (items: string[] | undefined, current: string[]) =>
      items ? redactStringArray(items).items : current;

    const updated: StructuredContextPackage = {
      ...existing,
      summary: input.summary !== undefined ? redactSensitiveText(input.summary).redactedText : existing.summary,
      completedWork: redactList(input.completedWork, existing.completedWork),
      pendingWork: redactList(input.pendingWork, existing.pendingWork),
      decisions: redactList(input.decisions, existing.decisions),
      constraints: redactList(input.constraints, existing.constraints),
      nextSteps: redactList(input.nextSteps, existing.nextSteps),
    };

    const saved = await this.contextRepo.update(updated);
    await this.relayRepo.recordAudit(input.workspaceId, input.actorId, 'context.edited', 'context', saved.contextId);
    return saved;
  }

  async transferContext(input: TransferContextInput): Promise<StructuredContextPackage> {
    const existing = await this.contextRepo.findById(input.workspaceId, input.contextId);
    if (!existing) {
      throw new ContextTransferError('context_not_found', 404, `Context "${input.contextId}" not found.`);
    }

    // Prevent duplicate transfers by idempotency key or if already delivered/acknowledged/processed
    if (input.idempotencyKey) {
      const dup = await this.contextRepo.findByIdempotencyKey(input.workspaceId, input.idempotencyKey);
      if (dup) {
        return dup;
      }
    }
    if (existing.status === 'delivered' || existing.status === 'acknowledged' || existing.status === 'processed') {
      return existing;
    }

    const sourceAgent = await this.relayRepo.getAgent(input.workspaceId, existing.sourceAgentId);
    const destAgent = await this.relayRepo.getAgent(input.workspaceId, existing.destinationAgentId);

    if (!sourceAgent || !destAgent) {
      throw new ContextTransferError(
        'agent_not_found',
        404,
        'Source or destination agent is no longer registered in this workspace.'
      );
    }

    // Security check: cross-workspace isolation
    if (sourceAgent.workspaceId !== input.workspaceId || destAgent.workspaceId !== input.workspaceId) {
      throw new ContextTransferError(
        'cross_workspace_forbidden',
        403,
        'Cross-workspace context transfers are forbidden.'
      );
    }

    const idempotencyKey = input.idempotencyKey ?? `handoff_${existing.contextId}_v${existing.version}`;

    await this.realtime.publish(input.workspaceId, 'context.transfer.started', {
      contextId: existing.contextId,
      taskId: existing.taskId,
      sourceAgentId: sourceAgent.id,
      destinationAgentId: destAgent.id,
    });

    // Check if destination agent is reachable right now
    if (destAgent.status === 'offline' || !destAgent.receivesMessages) {
      const reason =
        destAgent.status === 'offline'
          ? `Destination agent "${destAgent.name}" is offline.`
          : `Destination agent "${destAgent.name}" has "Receives messages" turned off.`;

      const failed = await this.contextRepo.update({
        ...existing,
        status: 'failed',
        errorMessage: reason,
        idempotencyKey,
      });

      await this.realtime.publish(input.workspaceId, 'context.transfer.failed', {
        contextId: failed.contextId,
        taskId: failed.taskId,
        errorMessage: reason,
      });

      return failed;
    }

    // Transfer through the existing Agent Relay messaging infrastructure
    const handoffText = [
      `[Smart Context Transfer v${existing.version} | Task ${existing.taskId}]`,
      `Objective: ${existing.objective}`,
      `Summary: ${existing.summary}`,
      existing.completedWork.length > 0 ? `Completed: ${existing.completedWork.join('; ')}` : '',
      existing.pendingWork.length > 0 ? `Pending: ${existing.pendingWork.join('; ')}` : '',
      existing.nextSteps.length > 0 ? `Next steps: ${existing.nextSteps.join('; ')}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const { message, delivery } = await this.relayRepo.createMessage(input.workspaceId, {
      kind: 'context_handoff',
      conversationId: `dm_${sourceAgent.id}_${destAgent.id}`,
      senderAgentId: sourceAgent.id,
      senderName: sourceAgent.name,
      recipientAgentId: destAgent.id,
      recipientName: destAgent.name,
      text: handoffText,
      mode: 'wait',
      idempotencyKey,
      metadata: {
        contextId: existing.contextId,
        taskId: existing.taskId,
        version: existing.version,
        structuredContext: existing,
      },
    });

    // Also record in the task's session history if linked
    if (existing.sessionId) {
      await this.relayRepo.addSessionTurn(input.workspaceId, existing.sessionId, {
        role: 'system',
        actorId: sourceAgent.id,
        actorName: sourceAgent.name,
        content: `Transferred Smart Context v${existing.version} (${existing.contextId}) to ${destAgent.name}: ${existing.summary}`,
        metadata: { contextId: existing.contextId, destinationAgentId: destAgent.id, messageId: message.id },
      });
    }

    // Reassign task to destination agent (preserving status as in_progress for continuation)
    await this.relayRepo.updateTask(input.workspaceId, existing.taskId, {
      assignedAgentId: destAgent.id,
      status: 'in_progress',
    });

    const deliveredAt = new Date().toISOString();
    // Crucial requirement: transfer sets status to 'delivered' ONLY (never 'processed' prematurely!)
    const updated = await this.contextRepo.update({
      ...existing,
      status: 'delivered',
      errorMessage: null,
      idempotencyKey,
      deliveryId: delivery?.id ?? null,
      deliveredAt,
    });

    await this.relayRepo.recordAudit(input.workspaceId, input.actorId, 'context.delivered', 'context', updated.contextId, {
      destinationAgentId: destAgent.id,
      deliveryId: delivery?.id ?? null,
    });

    await this.realtime.publish(input.workspaceId, 'message.created', { message });
    await this.realtime.publish(input.workspaceId, 'context.delivered', {
      contextId: updated.contextId,
      taskId: updated.taskId,
      destinationAgentId: destAgent.id,
      deliveredAt,
    });

    return updated;
  }

  async retryTransfer(workspaceId: string, contextId: string, actorId: string): Promise<StructuredContextPackage> {
    const existing = await this.contextRepo.findById(workspaceId, contextId);
    if (!existing) {
      throw new ContextTransferError('context_not_found', 404, `Context "${contextId}" not found.`);
    }
    if (existing.status !== 'failed' && existing.status !== 'generated') {
      return existing;
    }
    // Reset idempotencyKey only if it failed previously without creating a message
    const reset = await this.contextRepo.update({
      ...existing,
      status: 'generated',
      errorMessage: null,
      idempotencyKey: null,
    });
    return this.transferContext({ workspaceId, contextId: reset.contextId, actorId });
  }

  async acknowledgeContext(
    workspaceId: string,
    contextId: string,
    state: 'acknowledged' | 'processed',
    actorId: string,
    note?: string
  ): Promise<StructuredContextPackage> {
    const existing = await this.contextRepo.findById(workspaceId, contextId);
    if (!existing) {
      throw new ContextTransferError('context_not_found', 404, `Context "${contextId}" not found.`);
    }
    if (existing.status === 'generated' || existing.status === 'failed') {
      throw new ContextTransferError(
        'not_yet_delivered',
        409,
        'Context cannot be acknowledged before it has been delivered to the destination agent.'
      );
    }

    const now = new Date().toISOString();
    const updated = await this.contextRepo.update({
      ...existing,
      status: state,
      acknowledgedAt: existing.acknowledgedAt ?? now,
      processedAt: state === 'processed' ? now : existing.processedAt,
    });

    if (existing.deliveryId) {
      await this.relayRepo.updateDeliveryStatus(workspaceId, existing.deliveryId, state);
    }

    if (existing.sessionId) {
      const destAgent = await this.relayRepo.getAgent(workspaceId, existing.destinationAgentId);
      await this.relayRepo.addSessionTurn(workspaceId, existing.sessionId, {
        role: 'assistant',
        actorId: existing.destinationAgentId,
        actorName: destAgent?.name ?? existing.destinationAgentId,
        content:
          note ??
          (state === 'processed'
            ? `Processed context package ${existing.contextId} and began continuing the task.`
            : `Acknowledged receipt of context package ${existing.contextId}.`),
        metadata: { contextId: existing.contextId, ackState: state },
      });
    }

    await this.relayRepo.recordAudit(workspaceId, actorId, `context.${state}`, 'context', updated.contextId);
    await this.realtime.publish(workspaceId, 'context.acknowledged', {
      contextId: updated.contextId,
      taskId: updated.taskId,
      status: updated.status,
      acknowledgedAt: updated.acknowledgedAt,
      processedAt: updated.processedAt,
    });

    return updated;
  }

  async getContext(workspaceId: string, contextId: string): Promise<StructuredContextPackage | null> {
    return this.contextRepo.findById(workspaceId, contextId);
  }

  async getHistoryForTask(workspaceId: string, taskId: string): Promise<StructuredContextPackage[]> {
    return this.contextRepo.listByTask(workspaceId, taskId);
  }

  async listWorkspaceContexts(workspaceId: string): Promise<StructuredContextPackage[]> {
    return this.contextRepo.listByWorkspace(workspaceId);
  }

  private buildDeterministicSummary(data: {
    objective: string;
    taskDescription: string;
    sourceAgentName: string;
    destinationAgentName: string;
    turns: Array<{ id: string; actor: string; role: string; content: string }>;
    messages: Array<{ id: string; sender: string; text: string }>;
    filesCreated: string[];
    filesModified: string[];
    artifacts: string[];
    errors: string[];
    testResults: string[];
    constraints: string[];
    decisions: string[];
    additionalNotes?: string;
  }) {
    const completedWork: string[] = [];
    const pendingWork: string[] = [];
    const extractedDecisions = [...data.decisions];

    const allText = [
      ...data.turns.map((t) => t.content),
      ...data.messages.map((m) => m.text),
      data.taskDescription,
      data.additionalNotes ?? '',
    ].filter(Boolean);

    const truncateCleanly = (text: string, max = 260) => {
      if (text.length <= max) return text;
      const slice = text.slice(0, max);
      const lastSpace = slice.lastIndexOf(' ');
      return `${(lastSpace > 80 ? slice.slice(0, lastSpace) : slice).trim()}…`;
    };

    for (const line of allText) {
      const lower = line.toLowerCase();
      if (lower.includes('created ') || lower.includes('implemented ') || lower.includes('built ')) {
        completedWork.push(truncateCleanly(line));
      }
      if (lower.includes('pending') || lower.includes('todo') || lower.includes('not yet') || lower.includes('404')) {
        pendingWork.push(truncateCleanly(line));
      }
      if (lower.includes('decision:') && !extractedDecisions.some((d) => line.includes(d))) {
        extractedDecisions.push(truncateCleanly(line));
      }
    }

    if (completedWork.length === 0 && (data.filesCreated.length > 0 || data.filesModified.length > 0)) {
      completedWork.push(`Updated ${[...data.filesCreated, ...data.filesModified].join(', ')}`);
    }

    const summary =
      allText.length > 0
        ? `Handoff from ${data.sourceAgentName} to ${data.destinationAgentName}: ${data.taskDescription}${
            data.errors.length > 0 ? ` (${data.errors.length} open error/blocker)` : ''
          }.`
        : 'unknown';

    const conversationSummary =
      data.turns.length > 0 || data.messages.length > 0
        ? `Captured ${data.turns.length} session turn(s) and ${data.messages.length} relay message(s) from ${data.sourceAgentName}.`
        : 'unknown';

    const nextSteps: string[] = [];
    if (data.errors.length > 0) {
      nextSteps.push(`Resolve open error(s): ${data.errors[0]}`);
    }
    if (pendingWork.length > 0) {
      nextSteps.push(`Complete pending work identified by ${data.sourceAgentName}`);
    }
    if (nextSteps.length === 0) {
      nextSteps.push(`Review context and continue objective as ${data.destinationAgentName}`);
    }

    return {
      objective: data.objective || 'unknown',
      summary,
      conversationSummary,
      completedWork: Array.from(new Set(completedWork)).slice(0, 10),
      pendingWork: Array.from(new Set(pendingWork)).slice(0, 10),
      decisions: Array.from(new Set(extractedDecisions)).slice(0, 10),
      constraints: data.constraints,
      filesCreated: data.filesCreated,
      filesModified: data.filesModified,
      relevantArtifacts: data.artifacts,
      errors: data.errors,
      testResults: data.testResults,
      nextSteps,
    };
  }
}
