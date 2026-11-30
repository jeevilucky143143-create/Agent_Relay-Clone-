import React, { useState } from 'react';
import { Sparkles, Check, AlertCircle, UserCheck } from 'lucide-react';
import { api } from '../api/client.ts';
import type { AgentRecord, RecommendationResult } from '../types.ts';

interface Props {
  taskId?: string;
  taskDescription: string;
  agents: AgentRecord[];
  selectedAgentId: string;
  onSelectAgent: (agentId: string, recommendation?: RecommendationResult) => void;
  compact?: boolean;
}

export const AgentRecommendationPanel: React.FC<Props> = ({
  taskId,
  taskDescription,
  agents,
  selectedAgentId,
  onSelectAgent,
  compact = false,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RecommendationResult | null>(null);
  const [confirmedId, setConfirmedId] = useState<string | null>(null);

  const handleRecommend = async () => {
    if (!taskDescription.trim() || taskDescription.trim().length < 3) {
      setError('Enter a task description (at least 3 characters) to recommend an agent.');
      return;
    }
    setLoading(true);
    setError(null);
    setConfirmedId(null);
    try {
      const rec = await api.recommendAgents({ taskId, taskDescription });
      setResult(rec);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate recommendation');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmSelect = async (agentId: string) => {
    if (!result) return;
    setLoading(true);
    setError(null);
    try {
      const updated = await api.selectRecommendation(result.recommendationId, agentId, Boolean(taskId));
      setResult(updated);
      setConfirmedId(agentId);
      onSelectAgent(agentId, updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to confirm selection');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ar-card-compact" style={{ display: 'grid', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={15} style={{ color: 'var(--primary)' }} />
          <strong style={{ fontSize: '0.84rem' }}>Smart Agent Recommendation</strong>
          {result && (
            <span className="ar-pill mono" title="AI classification mode">
              {result.aiMode === 'live' ? `${result.aiProvider} (live)` : 'deterministic fallback'}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="ar-btn ar-btn-primary ar-btn-sm"
            onClick={handleRecommend}
            disabled={loading}
            data-testid="recommend-agent-btn"
          >
            <Sparkles size={13} />
            {loading ? 'Analyzing…' : 'Recommend Agent'}
          </button>
        </div>
      </div>

      {error && (
        <div className="ar-pill ar-pill-danger" style={{ justifySelf: 'start' }}>
          <AlertCircle size={13} />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontSize: '0.76rem', color: 'var(--fg-muted)' }}>
            <span>Category:</span>
            <span className="ar-pill mono">{result.taskCategory}</span>
            {result.requiredSkills.length > 0 && (
              <>
                <span style={{ marginLeft: 4 }}>Required skills:</span>
                {result.requiredSkills.map((sk) => (
                  <span key={sk} className="ar-pill">
                    {sk}
                  </span>
                ))}
              </>
            )}
          </div>

          {result.noSuitableAgentReason ? (
            <div
              className="ar-card-compact"
              style={{ borderColor: 'rgba(254, 188, 46, 0.4)', color: 'var(--fg-muted)', fontSize: '0.82rem' }}
              data-testid="no-suitable-agent-msg"
            >
              {result.noSuitableAgentReason}
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {result.recommendations.map((rec, idx) => {
                const isTop = idx === 0;
                const isChosen = confirmedId === rec.agentId || selectedAgentId === rec.agentId;
                return (
                  <div
                    key={rec.agentId}
                    data-testid={`recommendation-card-${rec.agentId}`}
                    style={{
                      display: 'grid',
                      gap: 6,
                      padding: compact ? '9px 11px' : '11px 13px',
                      borderRadius: 10,
                      border: isTop
                        ? '1px solid rgba(116, 184, 226, 0.45)'
                        : '1px solid var(--card-border)',
                      background: isTop ? 'rgba(116, 184, 226, 0.07)' : 'var(--terminal-bg)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className={`ar-orb ${rec.status}`} />
                        <strong style={{ fontSize: '0.86rem' }}>{rec.agentName}</strong>
                        {isTop && (
                          <span className="ar-pill" style={{ borderColor: 'rgba(116, 184, 226, 0.5)', color: 'var(--primary)' }}>
                            Recommended
                          </span>
                        )}
                        <span className="mono" style={{ fontSize: '0.73rem', color: 'var(--fg-faint)' }}>
                          {rec.address}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          className="ar-pill mono"
                          title="Suitability score (weighted skill, specialization, availability, workload, and measured performance)"
                        >
                          Suitability: {rec.suitabilityScore}/100
                        </span>
                        <button
                          type="button"
                          className={`ar-btn ar-btn-sm ${isChosen ? 'ar-btn-primary' : ''}`}
                          onClick={() => handleConfirmSelect(rec.agentId)}
                          disabled={loading}
                          data-testid={`select-recommended-${rec.agentId}`}
                        >
                          {isChosen ? <Check size={13} /> : <UserCheck size={13} />}
                          {isChosen ? 'Selected' : 'Select Agent'}
                        </button>
                      </div>
                    </div>
                    <div style={{ fontSize: '0.79rem', color: 'var(--fg-muted)' }}>{rec.reason}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center', fontSize: '0.72rem' }}>
                      {rec.matchingSkills.map((sk) => (
                        <span key={sk} className="ar-pill ar-pill-success">
                          {sk}
                        </span>
                      ))}
                      <span className="mono" style={{ color: 'var(--fg-faint)', marginLeft: 4 }}>
                        workload={rec.currentWorkload} · completed={rec.completedTasks} · success=
                        {rec.successRate !== null ? `${Math.round(rec.successRate * 100)}%` : 'unknown'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Manual selection override — never force the user */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem' }}>
        <label htmlFor="manual-agent-select" style={{ color: 'var(--fg-muted)', whiteSpace: 'nowrap' }}>
          Manual selection:
        </label>
        <select
          id="manual-agent-select"
          className="ar-select"
          style={{ maxWidth: 280, padding: '5px 8px', fontSize: '0.79rem' }}
          value={selectedAgentId}
          onChange={(e) => onSelectAgent(e.target.value)}
        >
          <option value="">Choose an agent manually…</option>
          {agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} ({a.status}) — {a.address}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};
