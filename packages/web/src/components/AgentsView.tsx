import React, { useState } from 'react';
import { Check, Cpu, Plus, Send, Wrench } from 'lucide-react';
import { api } from '../api/client.ts';
import type { AgentRecord, DeliveryRecord, MessageRecord } from '../types.ts';

interface Props {
  agents: AgentRecord[];
  dms: MessageRecord[];
  deliveries: DeliveryRecord[];
  onRefresh: () => void;
}

export const AgentsView: React.FC<Props> = ({ agents, dms, deliveries, onRefresh }) => {
  const [showRegister, setShowRegister] = useState(false);
  const [name, setName] = useState('');
  const [harness, setHarness] = useState('claude-code');
  const [provider, setProvider] = useState('gemini');
  const [model, setModel] = useState('gemini-2.5-flash');
  const [description, setDescription] = useState('');
  const [skillsText, setSkillsText] = useState('React, TypeScript');
  const [specsText, setSpecsText] = useState('Frontend development');
  const [error, setError] = useState<string | null>(null);
  const [dmTarget, setDmTarget] = useState('');
  const [dmText, setDmText] = useState('');
  const [dmNotice, setDmNotice] = useState<string | null>(null);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.registerAgent({
        name: name.trim(),
        harness,
        provider,
        model,
        description: description.trim(),
        skills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        specializations: specsText.split(',').map((s) => s.trim()).filter(Boolean),
        supportedCategories: specsText.toLowerCase().includes('front')
          ? ['frontend_development']
          : specsText.toLowerCase().includes('back')
          ? ['backend_development']
          : ['general'],
      });
      setName('');
      setDescription('');
      setShowRegister(false);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register agent');
    }
  };

  const handleToggleStatus = async (agent: AgentRecord, nextStatus: AgentRecord['status']) => {
    await api.updateAgent(agent.id, { status: nextStatus });
    onRefresh();
  };

  const handleToggleReceives = async (agent: AgentRecord) => {
    await api.updateAgent(agent.id, { receivesMessages: !agent.receivesMessages });
    onRefresh();
  };

  const handleSendDm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dmTarget || !dmText.trim()) return;
    const res = await api.sendDm({ to: dmTarget, text: dmText.trim() });
    setDmText('');
    setDmNotice(
      `Message ${res.message.id} ${res.delivery ? `(${res.delivery.status})` : 'sent'}.`
    );
    onRefresh();
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div className="ar-page-header">
        <div>
          <h1 className="ar-page-title">Agents & Direct Messages</h1>
          <p className="ar-page-subtitle">
            Manage registered agents, availability orbs, capability profiles, and direct message delivery tracking.
          </p>
        </div>
        <button
          type="button"
          className="ar-btn ar-btn-primary"
          onClick={() => setShowRegister((v) => !v)}
          data-testid="open-register-agent-btn"
        >
          <Plus size={14} />
          Register Agent
        </button>
      </div>

      {showRegister && (
        <form onSubmit={handleRegister} className="ar-card" style={{ display: 'grid', gap: 12 }}>
          <strong style={{ fontSize: '0.92rem' }}>Register New Agent & Capability Profile</strong>
          {error && <div className="ar-pill ar-pill-danger">{error}</div>}
          <div className="ar-grid-3">
            <input
              className="ar-input"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Agent name (e.g. Security Auditor)"
            />
            <select className="ar-select" value={harness} onChange={(e) => setHarness(e.target.value)}>
              <option value="claude-code">Claude Code</option>
              <option value="codex">Codex</option>
              <option value="opencode">OpenCode</option>
              <option value="grok-build">Grok Build</option>
              <option value="pi">Pi</option>
              <option value="cursor">Cursor</option>
              <option value="antigravity">Antigravity</option>
              <option value="custom">Custom</option>
            </select>
            <select className="ar-select" value={provider} onChange={(e) => setProvider(e.target.value)}>
              <option value="gemini">Gemini</option>
              <option value="openai">OpenAI</option>
              <option value="anthropic">Anthropic</option>
              <option value="ollama">Ollama</option>
            </select>
          </div>
          <div className="ar-grid-2">
            <input
              className="ar-input"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="Skills (comma-separated)"
            />
            <input
              className="ar-input"
              value={specsText}
              onChange={(e) => setSpecsText(e.target.value)}
              placeholder="Specializations (comma-separated)"
            />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="ar-input"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="Model name"
            />
            <input
              className="ar-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description"
            />
            <button type="submit" className="ar-btn ar-btn-primary">
              Register
            </button>
          </div>
        </form>
      )}

      {/* Agent Cards Grid */}
      <div className="ar-grid-3">
        {agents.map((agent) => {
          const cap = agent.capabilities;
          return (
            <div key={agent.id} className="ar-card" style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className={`ar-orb ${agent.status}`} />
                    <strong style={{ fontSize: '0.92rem' }}>{agent.name}</strong>
                  </div>
                  <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--fg-faint)', marginTop: 2 }}>
                    {agent.address}
                  </div>
                </div>
                <button
                  type="button"
                  className="ar-switch"
                  data-on={agent.receivesMessages ? 'true' : 'false'}
                  onClick={() => handleToggleReceives(agent)}
                >
                  <span className="ar-switch-dot" />
                  <span>{agent.receivesMessages ? 'Receives' : 'Muted'}</span>
                </button>
              </div>

              <div style={{ fontSize: '0.8rem', color: 'var(--fg-muted)', minHeight: 34 }}>
                {agent.description || 'Registered workspace agent.'}
              </div>

              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                <span className="ar-pill mono">
                  <Cpu size={11} />
                  {agent.harness} · {agent.provider}
                </span>
                {cap?.skills.slice(0, 4).map((sk) => (
                  <span key={sk} className="ar-pill">
                    {sk}
                  </span>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.73rem', color: 'var(--fg-faint)', paddingTop: 6, borderTop: '1px solid var(--line)' }}>
                <span className="mono">
                  <Wrench size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  tasks={cap?.completedTasks ?? 0} · success=
                  {cap?.successRate !== null && cap?.successRate !== undefined
                    ? `${Math.round(cap.successRate * 100)}%`
                    : 'unknown'}
                </span>
                <select
                  className="ar-select"
                  style={{ width: 98, padding: '3px 6px', fontSize: '0.73rem' }}
                  value={agent.status}
                  onChange={(e) => handleToggleStatus(agent, e.target.value as AgentRecord['status'])}
                  aria-label={`Status for ${agent.name}`}
                >
                  <option value="online">online</option>
                  <option value="idle">idle</option>
                  <option value="busy">busy</option>
                  <option value="offline">offline</option>
                </select>
              </div>
            </div>
          );
        })}
      </div>

      {/* Direct Messaging & Delivery Ledger */}
      <div className="ar-grid-2">
        <div className="ar-card" style={{ display: 'grid', gap: 10 }}>
          <strong style={{ fontSize: '0.9rem' }}>Send Direct Message</strong>
          <form onSubmit={handleSendDm} style={{ display: 'grid', gap: 8 }}>
            <select
              className="ar-select"
              value={dmTarget}
              onChange={(e) => setDmTarget(e.target.value)}
            >
              <option value="">Select recipient agent…</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.address}) — {a.status}
                </option>
              ))}
            </select>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="ar-input"
                value={dmText}
                onChange={(e) => setDmText(e.target.value)}
                placeholder="Direct message text..."
              />
              <button type="submit" className="ar-btn ar-btn-primary">
                <Send size={13} />
                Send DM
              </button>
            </div>
            {dmNotice && <div className="ar-pill ar-pill-success">{dmNotice}</div>}
          </form>

          <div style={{ display: 'grid', gap: 6, maxHeight: 220, overflowY: 'auto' }}>
            {dms.slice(-8).map((m) => (
              <div key={m.id} className="ar-card-compact" style={{ fontSize: '0.8rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                  <strong>
                    {m.senderName} → {m.recipientName ?? 'agent'}
                  </strong>
                  <span className="ar-pill mono">{m.kind}</span>
                </div>
                <div style={{ color: 'var(--fg-muted)', whiteSpace: 'pre-wrap' }}>{m.text}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="ar-card" style={{ display: 'grid', gap: 10 }}>
          <strong style={{ fontSize: '0.9rem' }}>Message Delivery Tracking ({deliveries.length})</strong>
          <div style={{ display: 'grid', gap: 6, maxHeight: 300, overflowY: 'auto' }}>
            {deliveries.length === 0 ? (
              <div style={{ fontSize: '0.82rem', color: 'var(--fg-muted)' }}>
                No tracked direct deliveries yet. Send a DM or Context Transfer to see delivery states.
              </div>
            ) : (
              deliveries.map((d) => (
                <div key={d.id} className="ar-card-compact" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ fontSize: '0.78rem' }}>
                    <div className="mono">{d.id} → {d.recipientAgentId}</div>
                    <div style={{ color: 'var(--fg-faint)', fontSize: '0.72rem' }}>
                      status: <strong>{d.status}</strong> · attempts: {d.attempts}
                    </div>
                  </div>
                  {d.status === 'delivered' && (
                    <button
                      type="button"
                      className="ar-btn ar-btn-sm"
                      onClick={async () => {
                        await api.ackDelivery(d.id, 'acknowledged');
                        onRefresh();
                      }}
                    >
                      <Check size={12} />
                      Ack
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
