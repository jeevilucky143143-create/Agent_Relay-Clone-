import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRightLeft, FileText, Monitor, Play, Plus, Sparkles } from 'lucide-react';
import { api } from '../api/client.ts';
import type { AgentRecord, SessionRecord, SessionTurnRecord, TaskRecord } from '../types.ts';
import {
  ClaudeCodeGlyph,
  CodexBadgeGlyph,
  CursorGlyph,
  GrokGlyph,
  OpenCodeGlyph,
} from './OfficialSvgs.tsx';

interface Props {
  sessions: SessionRecord[];
  agents: AgentRecord[];
  tasks: TaskRecord[];
  searchQuery: string;
  onlySharedFilter: boolean;
  inspectorOpen: boolean;
  onToggleInspector: (open: boolean) => void;
  onRefresh: () => void;
  onOpenHandoff: (task: TaskRecord) => void;
  onOpenRecommend?: () => void;
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min} minute${min === 1 ? '' : 's'} ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hour${hr === 1 ? '' : 's'} ago`;
  const days = Math.floor(hr / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 4) return `${weeks} week${weeks === 1 ? '' : 's'} ago`;
  const months = Math.floor(days / 30);
  return `${Math.max(1, months)} month${months === 1 ? '' : 's'} ago`;
}

function harnessLabel(originCli: string): string {
  const c = originCli.toLowerCase();
  if (c.includes('claude')) return 'Claude Code';
  if (c.includes('codex')) return 'Codex';
  if (c.includes('opencode')) return 'OpenCode';
  if (c.includes('cursor')) return 'Cursor';
  if (c.includes('grok')) return 'Grok';
  if (c.includes('antigravity')) return 'Antigravity';
  return originCli || 'Agent';
}

const HarnessIcon: React.FC<{ originCli: string }> = ({ originCli }) => {
  const c = originCli.toLowerCase();
  if (c.includes('claude')) return <ClaudeCodeGlyph color="#9fb2c5" />;
  if (c.includes('codex')) return <CodexBadgeGlyph gradId={`row-codex-${originCli}`} />;
  if (c.includes('opencode')) return <OpenCodeGlyph />;
  if (c.includes('cursor')) return <CursorGlyph />;
  if (c.includes('grok')) return <GrokGlyph />;
  return <img src="/logos/antigravity.svg" alt="" width={16} height={16} style={{ opacity: 0.78 }} />;
};

export const SessionsView: React.FC<Props> = ({
  sessions,
  agents,
  tasks,
  searchQuery,
  onlySharedFilter,
  inspectorOpen,
  onToggleInspector,
  onRefresh,
  onOpenHandoff,
  onOpenRecommend,
}) => {
  const [selectedId, setSelectedId] = useState<string>(sessions[0]?.id ?? '');
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [sortDesc, setSortDesc] = useState(true);
  const [turns, setTurns] = useState<SessionTurnRecord[]>([]);
  const [replayPrompt, setReplayPrompt] = useState<string | null>(null);
  const [turnInput, setTurnInput] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [creating, setCreating] = useState(false);

  const visibleSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = sessions.filter((s) => {
      if (onlySharedFilter && !s.shared && !s.receivesMessages) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.project.toLowerCase().includes(q) ||
        s.originCli.toLowerCase().includes(q)
      );
    });
    return [...filtered].sort((a, b) => {
      const ta = new Date(a.updatedAt).getTime();
      const tb = new Date(b.updatedAt).getTime();
      return sortDesc ? tb - ta : ta - tb;
    });
  }, [sessions, searchQuery, onlySharedFilter, sortDesc]);

  const selectedSession =
    visibleSessions.find((s) => s.id === selectedId) ?? visibleSessions[0] ?? null;

  useEffect(() => {
    if (!selectedSession) return;
    setSelectedId(selectedSession.id);
    setReplayPrompt(null);
    void api.listSessionTurns(selectedSession.id).then(setTurns).catch(() => setTurns([]));
  }, [selectedSession?.id]);

  const toggleReceivesMessages = async (session: SessionRecord) => {
    await api.updateSession(session.id, { receivesMessages: !session.receivesMessages });
    onRefresh();
  };

  const toggleUploadShared = async (session: SessionRecord) => {
    await api.updateSession(session.id, { shared: !session.shared });
    onRefresh();
  };

  const handleAddTurn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSession || !turnInput.trim()) return;
    await api.addSessionTurn(selectedSession.id, {
      role: 'user',
      actorId: 'user_demo_admin',
      actorName: 'Alex Rivera',
      content: turnInput.trim(),
    });
    setTurnInput('');
    const nextTurns = await api.listSessionTurns(selectedSession.id);
    setTurns(nextTurns);
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const created = await api.createSession({
      title: newTitle.trim(),
      agentId: agents[0]?.id ?? null,
      project: 'acme-shop',
      originCli: 'claude',
      receivesMessages: true,
    });
    setNewTitle('');
    setCreating(false);
    setSelectedId(created.id);
    onToggleInspector(true);
    onRefresh();
  };

  const handleReplay = async () => {
    if (!selectedSession) return;
    const res = await api.replaySession(selectedSession.id);
    setReplayPrompt(res.contextPrompt);
  };

  const linkedTask =
    tasks.find((t) => t.sessionId === selectedSession?.id) ?? tasks[0] ?? null;

  const allChecked =
    visibleSessions.length > 0 && visibleSessions.every((s) => checkedIds[s.id]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      {creating && (
        <form
          onSubmit={handleCreateSession}
          style={{
            display: 'flex',
            gap: 8,
            padding: '10px 16px',
            background: 'var(--bg-subbar)',
            borderBottom: '1px solid var(--line)',
          }}
        >
          <input
            className="ar-input"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="New session title (e.g. checkout-payments)"
            autoFocus
          />
          <button type="submit" className="ar-btn ar-btn-primary">
            Create
          </button>
          <button type="button" className="ar-btn" onClick={() => setCreating(false)}>
            Cancel
          </button>
        </form>
      )}

      <div className={`ar-sessions-layout ${inspectorOpen ? 'with-inspector' : ''}`}>
        {/* Official 7-Column Desktop Sessions Table */}
        <div className="ar-table-wrap">
          <div className="ar-session-table-head">
            <div className="ar-th-plain">
              <input
                type="checkbox"
                className="ar-checkbox"
                aria-label="Select all sessions"
                checked={allChecked}
                onChange={(e) => {
                  const next: Record<string, boolean> = {};
                  if (e.target.checked) {
                    visibleSessions.forEach((s) => {
                      next[s.id] = true;
                    });
                  }
                  setCheckedIds(next);
                }}
              />
            </div>
            <div className="ar-th-plain" />
            <div className="ar-th">
              <span>Session</span>
              <button
                type="button"
                className="ar-btn ar-btn-sm"
                style={{ marginLeft: 'auto', height: 22, padding: '0 8px', fontSize: 11 }}
                onClick={() => setCreating((v) => !v)}
              >
                <Plus size={11} />
                New
              </button>
            </div>
            <div className="ar-th ar-col-hide-sm">Status</div>
            <div className="ar-th ar-col-hide-sm">Project</div>
            <div className="ar-th ar-col-hide-sm">
              <button
                type="button"
                className="ar-th-btn"
                onClick={() => setSortDesc((v) => !v)}
              >
                Updated {sortDesc ? '↓' : '↑'}
              </button>
            </div>
            <div className="ar-th">Messages</div>
            <div className="ar-th">Upload</div>
          </div>

          {visibleSessions.length === 0 ? (
            <div style={{ padding: 32, textAlign: 'center', color: 'var(--fg-muted)', fontSize: 13 }}>
              No sessions match your filter.
            </div>
          ) : (
            visibleSessions.map((s) => {
              const isSelected = selectedSession?.id === s.id;
              const agent = agents.find((a) => a.id === s.agentId);
              const statusText = s.live ? 'Active' : 'Finished';

              return (
                <div
                  key={s.id}
                  className={`ar-session-row ${isSelected ? 'selected' : ''}`}
                  data-testid={`session-row-${s.id}`}
                  onClick={() => {
                    setSelectedId(s.id);
                    onToggleInspector(true);
                  }}
                >
                  <div className="ar-th-plain" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      className="ar-checkbox"
                      aria-label={`Select ${s.title}`}
                      checked={!!checkedIds[s.id]}
                      onChange={(e) =>
                        setCheckedIds((prev) => ({ ...prev, [s.id]: e.target.checked }))
                      }
                    />
                  </div>

                  <div className="ar-th-plain">
                    <HarnessIcon originCli={s.originCli} />
                  </div>

                  <div className="ar-td">
                    <div className="ar-session-title">{s.title}</div>
                    <div className="ar-session-sub">
                      {harnessLabel(s.originCli)}
                      {agent ? ` · ${agent.address}` : ''}
                    </div>
                    <div className="ar-session-mobile-meta">
                      {statusText} · {s.project || '—'} · {formatRelativeTime(s.updatedAt)}
                    </div>
                  </div>

                  <div className="ar-td ar-col-hide-sm">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      {s.live && <span className="ar-orb live" />}
                      <span style={{ color: s.live ? 'var(--fg)' : 'var(--fg-muted)' }}>
                        {statusText}
                      </span>
                    </span>
                  </div>

                  <div className="ar-td ar-col-hide-sm">
                    {s.project || '—'}
                  </div>

                  <div className="ar-td ar-col-hide-sm">
                    {formatRelativeTime(s.updatedAt)}
                  </div>

                  <div className="ar-td-center" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="ar-msg-pill"
                      data-on={s.receivesMessages ? 'true' : 'false'}
                      data-testid={`session-msg-toggle-${s.id}`}
                      onClick={() => void toggleReceivesMessages(s)}
                      title="Toggle receives messages on relay"
                    >
                      <span className="ar-msg-dot" />
                      <span>{s.receivesMessages ? 'On' : 'Off'}</span>
                    </button>
                  </div>

                  <div className="ar-td-center" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="ar-upload-cell"
                      data-shared={s.shared ? 'true' : 'false'}
                      onClick={() => void toggleUploadShared(s)}
                      title="Toggle transcript upload sharing"
                    >
                      <Monitor size={14} />
                      <span>{s.shared ? 'Shared' : 'Local only'}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Split-Pane Inspector (Toggled via row click or [◫] button) */}
        {inspectorOpen && (
          <aside className="ar-inspector-pane" data-testid="session-inspector-pane">
            {selectedSession ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, paddingBottom: 10, borderBottom: '1px solid var(--line)' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <HarnessIcon originCli={selectedSession.originCli} />
                      <strong className="mono" style={{ fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {selectedSession.title}
                      </strong>
                    </div>
                    <div className="mono" style={{ fontSize: 11.5, color: 'var(--fg-faint)', marginTop: 4 }}>
                      {selectedSession.project || '—'} · {selectedSession.directory} · cli={selectedSession.originCli}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="ar-btn ar-btn-sm"
                    onClick={() => onToggleInspector(false)}
                    aria-label="Close inspector"
                  >
                    Hide
                  </button>
                </div>

                {/* Integrated Smart Feature Triggers inside Session Inspector */}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {linkedTask && (
                    <button
                      type="button"
                      className="ar-btn ar-btn-primary ar-btn-sm"
                      onClick={() => onOpenHandoff(linkedTask)}
                      data-testid="session-smart-handoff-btn"
                    >
                      <ArrowRightLeft size={13} />
                      Smart Context Transfer
                    </button>
                  )}
                  {onOpenRecommend && (
                    <button
                      type="button"
                      className="ar-btn ar-btn-sm"
                      onClick={onOpenRecommend}
                      data-testid="session-recommend-agent-btn"
                    >
                      <Sparkles size={13} style={{ color: 'var(--primary)' }} />
                      Recommend Agent
                    </button>
                  )}
                  <button type="button" className="ar-btn ar-btn-sm" onClick={handleReplay}>
                    <Play size={12} />
                    Portable Replay
                  </button>
                </div>

                {replayPrompt && (
                  <div className="ar-card-compact" style={{ display: 'grid', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 12 }}>
                        <FileText size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                        Replay Prompt (@agent-relay/session)
                      </strong>
                      <button type="button" className="ar-btn ar-btn-sm" onClick={() => setReplayPrompt(null)}>
                        Close
                      </button>
                    </div>
                    <pre className="mono" style={{ margin: 0, fontSize: 11, whiteSpace: 'pre-wrap', maxHeight: 160, overflowY: 'auto', color: 'var(--fg-muted)' }}>
                      {replayPrompt}
                    </pre>
                  </div>
                )}

                <div style={{ display: 'grid', gap: 8, flex: 1 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--fg-faint)' }}>
                    Session Transcript ({turns.length})
                  </div>
                  {turns.length === 0 ? (
                    <div style={{ color: 'var(--fg-muted)', fontSize: 12.5 }}>
                      No turns recorded in this session yet. Add a turn below.
                    </div>
                  ) : (
                    turns.map((turn) => (
                      <div
                        key={turn.id}
                        style={{
                          padding: '9px 11px',
                          borderRadius: 9,
                          border: '1px solid var(--card-border)',
                          background: 'var(--terminal-bg)',
                          display: 'grid',
                          gap: 4,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                          <span>
                            <strong style={{ color: 'var(--primary)' }}>{turn.actorName}</strong>{' '}
                            <span className="ar-pill mono">{turn.role}</span>
                          </span>
                          <span className="mono" style={{ color: 'var(--fg-faint)' }}>
                            #{turn.turnIndex + 1}
                          </span>
                        </div>
                        <div style={{ fontSize: 12.5, lineHeight: 1.45, color: 'var(--fg)' }}>{turn.content}</div>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleAddTurn} style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="ar-input"
                    value={turnInput}
                    onChange={(e) => setTurnInput(e.target.value)}
                    placeholder="Append prompt or turn note..."
                  />
                  <button type="submit" className="ar-btn ar-btn-primary ar-btn-sm">
                    Append Turn
                  </button>
                </form>
              </>
            ) : (
              <div style={{ color: 'var(--fg-muted)', fontSize: 13 }}>
                Select a session row to inspect its transcript and hand off context.
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
};
