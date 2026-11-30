import React, { useEffect, useState } from 'react';
import { Shield, KeyRound, Activity, CheckCircle2 } from 'lucide-react';
import { api } from '../api/client.ts';
import type { SettingsPayload } from '../types.ts';

interface Props {
  settings: SettingsPayload | null;
  onRefresh: () => void;
}

export const SettingsView: React.FC<Props> = ({ settings, onRefresh }) => {
  const [auditLogs, setAuditLogs] = useState<
    Array<{ id: string; action: string; targetType: string; targetId: string; createdAt: string }>
  >([]);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    void api.listActivity().then(setAuditLogs).catch(() => setAuditLogs([]));
  }, []);

  const updateSharing = async (sharingMode: 'new' | 'all' | 'selected') => {
    await api.updateSettings({ sharingMode });
    setSavedNotice(`Session sharing mode updated to "${sharingMode}".`);
    onRefresh();
  };

  const toggleSetting = async (key: 'autoActivate' | 'directDelivery' | 'allowSelfRegistration', val: boolean) => {
    await api.updateSettings({ settings: { [key]: val } });
    setSavedNotice(`Updated ${key}.`);
    onRefresh();
  };

  const ws = settings?.workspace;
  const ai = settings?.ai;

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div className="ar-page-header">
        <div>
          <h1 className="ar-page-title">Settings</h1>
          <p className="ar-page-subtitle">
            Session sharing policies, delivery controls, AI provider configuration status, and workspace audit logs.
          </p>
        </div>
      </div>

      {savedNotice && (
        <div className="ar-pill ar-pill-success" style={{ justifySelf: 'start' }}>
          <CheckCircle2 size={13} />
          <span>{savedNotice}</span>
        </div>
      )}

      <div className="ar-grid-2">
        {/* Session Sharing — matching official docs `New` / `All` / `Selected` */}
        <div className="ar-card" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Shield size={15} style={{ color: 'var(--primary)' }} />
            <strong style={{ fontSize: '0.92rem' }}>Session Sharing</strong>
          </div>
          <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--fg-muted)' }}>
            Controls which sessions upload transcripts to the workspace. A fresh install defaults to{' '}
            <strong>Only sessions I choose</strong> (<code className="mono">selected</code>).
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(['selected', 'new', 'all'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`ar-btn ar-btn-sm ${ws?.sharingMode === mode ? 'ar-btn-primary' : ''}`}
                onClick={() => updateSharing(mode)}
              >
                {mode === 'selected'
                  ? 'Only sessions I choose'
                  : mode === 'new'
                  ? 'New sessions'
                  : 'All sessions'}
              </button>
            ))}
          </div>

          <div style={{ display: 'grid', gap: 8, paddingTop: 8, borderTop: '1px solid var(--line)' }}>
            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.83rem' }}>
              <span>Auto-activate discovered sessions</span>
              <input
                type="checkbox"
                checked={ws?.settings.autoActivate ?? true}
                onChange={(e) => toggleSetting('autoActivate', e.target.checked)}
              />
            </label>
            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.83rem' }}>
              <span>Direct message delivery</span>
              <input
                type="checkbox"
                checked={ws?.settings.directDelivery ?? true}
                onChange={(e) => toggleSetting('directDelivery', e.target.checked)}
              />
            </label>
            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.83rem' }}>
              <span>Allow agent self-registration</span>
              <input
                type="checkbox"
                checked={ws?.settings.allowSelfRegistration ?? true}
                onChange={(e) => toggleSetting('allowSelfRegistration', e.target.checked)}
              />
            </label>
          </div>
        </div>

        {/* AI Provider Status — read-only, never exposes secrets */}
        <div className="ar-card" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <KeyRound size={15} style={{ color: 'var(--primary)' }} />
            <strong style={{ fontSize: '0.92rem' }}>AI Provider Configuration</strong>
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--fg-muted)' }}>
            Server-side API keys are configured via <span className="mono">.env</span> and are never exposed to browser code.
          </div>
          {ai && (
            <div style={{ display: 'grid', gap: 8 }}>
              <div className="ar-card-compact" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                    Active: <span className="mono">{ai.activeProvider}</span> ({ai.model})
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--fg-faint)' }}>
                    Configured preference: {ai.configuredProvider}
                  </div>
                </div>
                <span className={`ar-pill ${ai.mode === 'live' ? 'ar-pill-success' : 'ar-pill-warn'}`}>
                  {ai.mode === 'live' ? 'Live AI Active' : 'Fallback Mode (No Key)'}
                </span>
              </div>

              <div style={{ display: 'grid', gap: 4 }}>
                {ai.availableProviders.map((p) => (
                  <div key={p.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', padding: '4px 6px' }}>
                    <span className="mono">{p.name} ({p.model})</span>
                    <span className={`ar-pill ${p.configured ? 'ar-pill-success' : ''}`}>
                      {p.configured ? 'Configured' : 'Not configured'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Audit Log */}
      <div className="ar-card" style={{ display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Activity size={15} style={{ color: 'var(--primary)' }} />
          <strong style={{ fontSize: '0.92rem' }}>Workspace Audit Log</strong>
        </div>
        <div style={{ display: 'grid', gap: 6, maxHeight: 260, overflowY: 'auto' }}>
          {auditLogs.length === 0 ? (
            <div style={{ fontSize: '0.82rem', color: 'var(--fg-muted)' }}>No audit entries yet.</div>
          ) : (
            auditLogs.map((log) => (
              <div key={log.id} className="ar-card-compact" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                <span className="mono">
                  <strong>{log.action}</strong> · {log.targetType}:{log.targetId}
                </span>
                <span className="mono" style={{ color: 'var(--fg-faint)' }}>
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
