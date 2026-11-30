import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Edit3,
  History,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  X,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../api/client.ts';
import type { AgentRecord, StructuredContextPackage, TaskRecord } from '../types.ts';
import { AgentRecommendationPanel } from './AgentRecommendationPanel.tsx';

interface Props {
  task: TaskRecord;
  agents: AgentRecord[];
  onClose: () => void;
  onTransferred: () => void;
}

export const SmartContextTransferModal: React.FC<Props> = ({
  task,
  agents,
  onClose,
  onTransferred,
}) => {
  const [sourceAgentId, setSourceAgentId] = useState<string>(
    task.assignedAgentId || agents[0]?.id || ''
  );
  const [destinationAgentId, setDestinationAgentId] = useState<string>(() => {
    const other = agents.find((a) => a.id !== (task.assignedAgentId || agents[0]?.id));
    return other?.id || '';
  });
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [nextStagePrompt, setNextStagePrompt] = useState(
    'Implement authentication API, connect product database, and integrate frontend with backend'
  );
  const [showRecommender, setShowRecommender] = useState(false);

  const [ctxPkg, setCtxPkg] = useState<StructuredContextPackage | null>(null);
  const [history, setHistory] = useState<StructuredContextPackage[]>([]);
  const [editing, setEditing] = useState(false);
  const [editSummary, setEditSummary] = useState('');
  const [editCompleted, setEditCompleted] = useState('');
  const [editPending, setEditPending] = useState('');
  const [editNextSteps, setEditNextSteps] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const loadHistory = async () => {
    try {
      const items = await api.getContextHistory(task.id);
      setHistory(items);
      if (items.length > 0 && !ctxPkg) {
        hydratePackage(items[0]!);
      }
    } catch {
      // Ignore history load errors initially
    }
  };

  useEffect(() => {
    void loadHistory();
  }, [task.id]);

  const hydratePackage = (pkg: StructuredContextPackage) => {
    setCtxPkg(pkg);
    setEditSummary(pkg.summary);
    setEditCompleted(pkg.completedWork.join('\n'));
    setEditPending(pkg.pendingWork.join('\n'));
    setEditNextSteps(pkg.nextSteps.join('\n'));
  };

  const handleGenerate = async () => {
    if (!sourceAgentId || !destinationAgentId) {
      setError('Select both source and destination agents.');
      return;
    }
    setLoading(true);
    setError(null);
    setStatusNotice(null);
    try {
      const generated = await api.generateContext({
        taskId: task.id,
        sessionId: task.sessionId,
        sourceAgentId,
        destinationAgentId,
        additionalNotes: additionalNotes.trim() || undefined,
      });
      hydratePackage(generated);
      setEditing(false);
      await loadHistory();
      setStatusNotice(`Generated Smart Context package v${generated.version} (${generated.contextId}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate context');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEdits = async () => {
    if (!ctxPkg) return;
    setLoading(true);
    setError(null);
    try {
      const splitLines = (s: string) =>
        s
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);
      const updated = await api.updateContext(ctxPkg.contextId, {
        summary: editSummary,
        completedWork: splitLines(editCompleted),
        pendingWork: splitLines(editPending),
        nextSteps: splitLines(editNextSteps),
      });
      hydratePackage(updated);
      setEditing(false);
      await loadHistory();
      setStatusNotice('Saved context edits before transfer.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save edits');
    } finally {
      setLoading(false);
    }
  };

  const handleTransfer = async () => {
    if (!ctxPkg) return;
    setLoading(true);
    setError(null);
    setStatusNotice(null);
    try {
      const transferred = await api.transferContext(ctxPkg.contextId);
      hydratePackage(transferred);
      await loadHistory();
      onTransferred();
      if (transferred.status === 'failed') {
        setError(transferred.errorMessage || 'Transfer failed.');
      } else {
        setStatusNotice(
          `Context delivered to destination queue (status: ${transferred.status}). Awaiting destination agent acknowledgement.`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to transfer context');
    } finally {
      setLoading(false);
    }
  };

  const handleRetry = async () => {
    if (!ctxPkg) return;
    setLoading(true);
    setError(null);
    try {
      const retried = await api.retryContextTransfer(ctxPkg.contextId);
      hydratePackage(retried);
      await loadHistory();
      onTransferred();
      if (retried.status === 'failed') {
        setError(retried.errorMessage || 'Retry failed.');
      } else {
        setStatusNotice(`Retry succeeded — context delivered (status: ${retried.status}).`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Retry failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSimulateAck = async (state: 'acknowledged' | 'processed') => {
    if (!ctxPkg) return;
    setLoading(true);
    setError(null);
    try {
      const updated = await api.acknowledgeContext(
        ctxPkg.contextId,
        state,
        state === 'processed'
          ? `[Simulated Demo Agent] Processed context ${ctxPkg.contextId} and began continuing ${task.title}.`
          : undefined
      );
      hydratePackage(updated);
      await loadHistory();
      onTransferred();
      setStatusNotice(`Destination agent marked context as "${updated.status}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update acknowledgement state');
    } finally {
      setLoading(false);
    }
  };

  const statusPillClass = (status: StructuredContextPackage['status']) => {
    if (status === 'processed' || status === 'acknowledged') return 'ar-pill ar-pill-success';
    if (status === 'delivered') return 'ar-pill';
    if (status === 'failed') return 'ar-pill ar-pill-danger';
    return 'ar-pill ar-pill-warn';
  };

  return (
    <div className="ar-modal-backdrop" role="dialog" aria-modal="true" aria-label="Smart Context Transfer">
      <div className="ar-modal" style={{ display: 'grid', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 className="heading" style={{ margin: 0, fontSize: '1.12rem' }}>
              Smart Context Transfer
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--fg-muted)' }}>
              Task: <span className="mono">{task.id}</span> — {task.title}
            </p>
          </div>
          <button type="button" className="ar-btn ar-btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={15} />
          </button>
        </div>

        {/* Source -> Destination selector */}
        <div
          className="ar-card-compact"
          style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 10, alignItems: 'end' }}
        >
          <div>
            <label style={{ display: 'block', fontSize: '0.73rem', color: 'var(--fg-muted)', marginBottom: 4 }}>
              Source Agent
            </label>
            <select
              className="ar-select"
              value={sourceAgentId}
              onChange={(e) => setSourceAgentId(e.target.value)}
              data-testid="ctx-source-agent"
            >
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.status})
                </option>
              ))}
            </select>
          </div>
          <ArrowRight size={18} style={{ color: 'var(--primary)', marginBottom: 8 }} />
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <label style={{ fontSize: '0.73rem', color: 'var(--fg-muted)' }}>Destination Agent</label>
              <button
                type="button"
                className="ar-btn ar-btn-sm"
                style={{ height: 22, padding: '0 7px', fontSize: '0.7rem' }}
                onClick={() => setShowRecommender((v) => !v)}
              >
                {showRecommender ? 'Hide Recommender' : 'Recommend Next Agent'}
              </button>
            </div>
            <select
              className="ar-select"
              value={destinationAgentId}
              onChange={(e) => setDestinationAgentId(e.target.value)}
              data-testid="ctx-dest-agent"
            >
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.status})
                </option>
              ))}
            </select>
          </div>
        </div>

        {showRecommender && (
          <div style={{ display: 'grid', gap: 8 }}>
            <input
              className="ar-input"
              value={nextStagePrompt}
              onChange={(e) => setNextStagePrompt(e.target.value)}
              placeholder="Describe the next stage of work to recommend a destination agent..."
            />
            <AgentRecommendationPanel
              compact
              agents={agents}
              taskDescription={nextStagePrompt}
              selectedAgentId={destinationAgentId}
              onSelectAgent={(id) => setDestinationAgentId(id)}
            />
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            className="ar-input"
            style={{ flex: 1, minWidth: 220 }}
            value={additionalNotes}
            onChange={(e) => setAdditionalNotes(e.target.value)}
            placeholder="Optional handoff note for destination agent..."
          />
          <button
            type="button"
            className="ar-btn ar-btn-primary"
            onClick={handleGenerate}
            disabled={loading}
            data-testid="generate-context-btn"
          >
            <RefreshCw size={14} />
            {ctxPkg ? 'Regenerate Context' : 'Generate Context'}
          </button>
        </div>

        {error && (
          <div className="ar-pill ar-pill-danger" style={{ justifySelf: 'start' }} data-testid="ctx-error-banner">
            <AlertTriangle size={13} />
            <span>{error}</span>
          </div>
        )}
        {statusNotice && (
          <div className="ar-pill ar-pill-success" style={{ justifySelf: 'start' }} data-testid="ctx-status-notice">
            <CheckCircle2 size={13} />
            <span>{statusNotice}</span>
          </div>
        )}

        {/* Generated Context Preview / Editor */}
        {ctxPkg && (
          <div className="ar-card" style={{ display: 'grid', gap: 12, padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="mono" style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                  {ctxPkg.contextId} · v{ctxPkg.version}
                </span>
                <span className={statusPillClass(ctxPkg.status)} data-testid="ctx-transfer-status">
                  status: {ctxPkg.status}
                </span>
                <span className="ar-pill mono">
                  AI: {ctxPkg.aiMode === 'live' ? `${ctxPkg.aiProvider} (live)` : 'fallback'}
                </span>
                {ctxPkg.redactionCount > 0 && (
                  <span className="ar-pill ar-pill-warn">
                    <ShieldCheck size={12} />
                    {ctxPkg.redactionCount} secret(s) redacted
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', gap: 6 }}>
                {ctxPkg.status === 'generated' && (
                  <button
                    type="button"
                    className="ar-btn ar-btn-sm"
                    onClick={() => setEditing((v) => !v)}
                    data-testid="edit-context-btn"
                  >
                    <Edit3 size={12} />
                    {editing ? 'Cancel Edit' : 'Edit Context'}
                  </button>
                )}
                {ctxPkg.status === 'failed' ? (
                  <button
                    type="button"
                    className="ar-btn ar-btn-warm ar-btn-sm"
                    onClick={handleRetry}
                    disabled={loading}
                    data-testid="retry-transfer-btn"
                  >
                    <RotateCcw size={12} />
                    Retry Transfer
                  </button>
                ) : (
                  <button
                    type="button"
                    className="ar-btn ar-btn-primary ar-btn-sm"
                    onClick={handleTransfer}
                    disabled={loading || ctxPkg.status === 'delivered' || ctxPkg.status === 'acknowledged' || ctxPkg.status === 'processed'}
                    data-testid="transfer-context-btn"
                  >
                    <Send size={12} />
                    {ctxPkg.status === 'generated' ? 'Transfer Context' : `Status: ${ctxPkg.status}`}
                  </button>
                )}
              </div>
            </div>

            {editing ? (
              <div style={{ display: 'grid', gap: 10 }}>
                <div>
                  <label style={{ fontSize: '0.74rem', color: 'var(--fg-muted)' }}>Summary</label>
                  <textarea
                    className="ar-textarea"
                    rows={3}
                    value={editSummary}
                    onChange={(e) => setEditSummary(e.target.value)}
                  />
                </div>
                <div className="ar-grid-2">
                  <div>
                    <label style={{ fontSize: '0.74rem', color: 'var(--fg-muted)' }}>Completed Work (one per line)</label>
                    <textarea
                      className="ar-textarea"
                      rows={3}
                      value={editCompleted}
                      onChange={(e) => setEditCompleted(e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.74rem', color: 'var(--fg-muted)' }}>Pending Work (one per line)</label>
                    <textarea
                      className="ar-textarea"
                      rows={3}
                      value={editPending}
                      onChange={(e) => setEditPending(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <label style={{ fontSize: '0.74rem', color: 'var(--fg-muted)' }}>Next Steps (one per line)</label>
                  <textarea
                    className="ar-textarea"
                    rows={2}
                    value={editNextSteps}
                    onChange={(e) => setEditNextSteps(e.target.value)}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="button" className="ar-btn ar-btn-primary ar-btn-sm" onClick={handleSaveEdits}>
                    Save Changes
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 10, fontSize: '0.82rem' }}>
                <div>
                  <strong style={{ color: 'var(--fg-muted)', fontSize: '0.74rem' }}>OBJECTIVE</strong>
                  <div>{ctxPkg.objective}</div>
                </div>
                <div>
                  <strong style={{ color: 'var(--fg-muted)', fontSize: '0.74rem' }}>SUMMARY</strong>
                  <div>{ctxPkg.summary}</div>
                </div>
                <div className="ar-grid-2">
                  <div>
                    <strong style={{ color: 'var(--fg-muted)', fontSize: '0.74rem' }}>COMPLETED WORK</strong>
                    <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                      {ctxPkg.completedWork.length > 0 ? (
                        ctxPkg.completedWork.map((item, i) => <li key={i}>{item}</li>)
                      ) : (
                        <li>unknown</li>
                      )}
                    </ul>
                  </div>
                  <div>
                    <strong style={{ color: 'var(--fg-muted)', fontSize: '0.74rem' }}>PENDING WORK</strong>
                    <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                      {ctxPkg.pendingWork.length > 0 ? (
                        ctxPkg.pendingWork.map((item, i) => <li key={i}>{item}</li>)
                      ) : (
                        <li>unknown</li>
                      )}
                    </ul>
                  </div>
                </div>
                <div className="ar-grid-2">
                  <div>
                    <strong style={{ color: 'var(--fg-muted)', fontSize: '0.74rem' }}>MODIFIED / CREATED FILES</strong>
                    <div className="mono" style={{ fontSize: '0.75rem', marginTop: 4 }}>
                      {[...ctxPkg.filesCreated, ...ctxPkg.filesModified].join(', ') || 'none recorded'}
                    </div>
                  </div>
                  <div>
                    <strong style={{ color: 'var(--fg-muted)', fontSize: '0.74rem' }}>ERRORS & DECISIONS</strong>
                    <div style={{ fontSize: '0.77rem', marginTop: 4 }}>
                      <div>Decisions: {ctxPkg.decisions.join('; ') || 'none'}</div>
                      <div style={{ color: ctxPkg.errors.length > 0 ? '#ff8b85' : 'var(--fg-muted)' }}>
                        Errors: {ctxPkg.errors.join('; ') || 'none'}
                      </div>
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, paddingTop: 6, borderTop: '1px solid var(--line)' }}>
                  <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--fg-faint)' }}>
                    Source messages: {ctxPkg.sourceMessageIds.join(', ') || 'none'}
                  </span>
                  {(ctxPkg.status === 'delivered' || ctxPkg.status === 'acknowledged') && (
                    <div style={{ display: 'flex', gap: 6 }}>
                      {ctxPkg.status === 'delivered' && (
                        <button
                          type="button"
                          className="ar-btn ar-btn-sm"
                          onClick={() => handleSimulateAck('acknowledged')}
                          data-testid="ack-context-btn"
                        >
                          Simulate Agent Acknowledge
                        </button>
                      )}
                      <button
                        type="button"
                        className="ar-btn ar-btn-primary ar-btn-sm"
                        onClick={() => handleSimulateAck('processed')}
                        data-testid="process-context-btn"
                      >
                        Simulate Agent Processed
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Context History */}
        {history.length > 0 && (
          <div className="ar-card-compact" style={{ display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 600 }}>
              <History size={14} />
              <span>Context History ({history.length})</span>
            </div>
            <div style={{ display: 'grid', gap: 6 }}>
              {history.map((item) => (
                <button
                  key={item.contextId}
                  type="button"
                  onClick={() => hydratePackage(item)}
                  className="ar-nav-item"
                  style={{
                    padding: '6px 10px',
                    borderColor: ctxPkg?.contextId === item.contextId ? 'var(--primary)' : 'var(--line)',
                  }}
                >
                  <span className="mono" style={{ fontSize: '0.75rem' }}>
                    v{item.version} · {item.contextId}
                  </span>
                  <span className={statusPillClass(item.status)}>{item.status}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
