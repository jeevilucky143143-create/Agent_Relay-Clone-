import React, { useState } from 'react';
import { ArrowRightLeft, Play, Plus, Sparkles } from 'lucide-react';
import { api } from '../api/client.ts';
import type { AgentRecord, StructuredContextPackage, TaskRecord } from '../types.ts';
import { AgentRecommendationPanel } from './AgentRecommendationPanel.tsx';

interface Props {
  tasks: TaskRecord[];
  agents: AgentRecord[];
  contexts: StructuredContextPackage[];
  onRefresh: () => void;
  onOpenHandoff: (task: TaskRecord) => void;
}

const DEMO_SCENARIOS = [
  {
    title: 'Build a responsive React website',
    description: 'Create a responsive React website with TypeScript, login page, and CSS layout.',
  },
  {
    title: 'Build authentication APIs and database integration',
    description: 'Build authentication APIs with Express, Node.js, and PostgreSQL database integration.',
  },
  {
    title: 'Find errors in an existing codebase',
    description: 'Debug runtime errors and stack traces in existing TypeScript and React components.',
  },
  {
    title: 'Analyze and visualize a CSV dataset',
    description: 'Analyze and visualize a CSV dataset using Python, Pandas, and charts.',
  },
  {
    title: 'Test the completed application',
    description: 'Run Vitest integration tests and Playwright end-to-end tests on the completed application.',
  },
];

export const TasksView: React.FC<Props> = ({
  tasks,
  agents,
  contexts,
  onRefresh,
  onOpenHandoff,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [simNotice, setSimNotice] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setCreating(true);
    try {
      await api.createTask({
        title: title.trim(),
        description: description.trim(),
        objective: description.trim(),
        assignedAgentId: selectedAgentId || null,
      });
      setTitle('');
      setDescription('');
      setSelectedAgentId('');
      onRefresh();
    } finally {
      setCreating(false);
    }
  };

  const handleSimulateStep = async (task: TaskRecord) => {
    const res = await api.simulateTaskStep(task.id);
    setSimNotice(`${res.turnMessage} (Simulated Demo Mode)`);
    onRefresh();
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div className="ar-page-header">
        <div>
          <h1 className="ar-page-title">Tasks & Intelligent Handoffs</h1>
          <p className="ar-page-subtitle">
            Create tasks with Smart Agent Recommendation, track progress, and transfer context seamlessly between agents.
          </p>
        </div>
      </div>

      {/* Create Task + Smart Agent Recommendation */}
      <form onSubmit={handleCreateTask} className="ar-card" style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <strong style={{ fontSize: '0.94rem' }}>
            <Sparkles size={15} style={{ verticalAlign: 'middle', marginRight: 6, color: 'var(--primary)' }} />
            New Task & Agent Assignment
          </strong>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {DEMO_SCENARIOS.map((sc) => (
              <button
                key={sc.title}
                type="button"
                className="ar-btn ar-btn-sm"
                onClick={() => {
                  setTitle(sc.title);
                  setDescription(sc.description);
                }}
              >
                {sc.title.split(' ').slice(0, 3).join(' ')}…
              </button>
            ))}
          </div>
        </div>

        <input
          className="ar-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Task title (e.g. Create a responsive React website)"
          data-testid="new-task-title"
          required
        />
        <textarea
          className="ar-textarea"
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe technical requirements, frameworks, or goal..."
          data-testid="new-task-description"
          required
        />

        <AgentRecommendationPanel
          taskDescription={description || title}
          agents={agents}
          selectedAgentId={selectedAgentId}
          onSelectAgent={(id) => setSelectedAgentId(id)}
        />

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="submit"
            className="ar-btn ar-btn-primary"
            disabled={creating}
            data-testid="create-task-btn"
          >
            <Plus size={14} />
            {creating ? 'Creating…' : 'Create Task'}
          </button>
        </div>
      </form>

      {simNotice && (
        <div className="ar-pill ar-pill-warn" style={{ justifySelf: 'start' }}>
          {simNotice}
        </div>
      )}

      {/* Existing Tasks */}
      <div style={{ display: 'grid', gap: 12 }}>
        {tasks.map((task) => {
          const assigned = agents.find((a) => a.id === task.assignedAgentId);
          const taskContexts = contexts.filter((c) => c.taskId === task.id);
          const latestCtx = taskContexts[0];
          return (
            <div key={task.id} className="ar-card" style={{ display: 'grid', gap: 10 }} data-testid={`task-card-${task.id}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '0.96rem' }}>{task.title}</strong>
                    <span className="ar-pill mono">{task.status}</span>
                    <span className="ar-pill mono">{task.category}</span>
                    {latestCtx && (
                      <span className="ar-pill ar-pill-success mono">
                        Context v{latestCtx.version}: {latestCtx.status}
                      </span>
                    )}
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: '0.83rem', color: 'var(--fg-muted)' }}>
                    {task.description}
                  </p>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {task.assignedAgentId && (
                    <button
                      type="button"
                      className="ar-btn ar-btn-sm"
                      onClick={() => handleSimulateStep(task)}
                      title="Runs a clearly labeled simulated demo execution step"
                      data-testid={`simulate-step-${task.id}`}
                    >
                      <Play size={12} />
                      Simulate Agent Step
                    </button>
                  )}
                  <button
                    type="button"
                    className="ar-btn ar-btn-primary ar-btn-sm"
                    onClick={() => onOpenHandoff(task)}
                    data-testid={`handoff-btn-${task.id}`}
                  >
                    <ArrowRightLeft size={12} />
                    Smart Context Transfer
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: '0.76rem', color: 'var(--fg-faint)' }}>
                <span>
                  Assigned:{' '}
                  <strong style={{ color: 'var(--fg)' }}>
                    {assigned ? `${assigned.name} (${assigned.address})` : 'Unassigned'}
                  </strong>
                </span>
                <span className="mono">Files: {[...task.filesCreated, ...task.filesModified].join(', ') || 'none'}</span>
                {task.errors.length > 0 && (
                  <span style={{ color: '#ff8b85' }}>Errors: {task.errors.join('; ')}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
