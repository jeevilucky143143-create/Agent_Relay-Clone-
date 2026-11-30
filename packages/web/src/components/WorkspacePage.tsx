import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Bookmark,
  Bot,
  Hash,
  Moon,
  PanelRight,
  Search,
  Settings,
  Sun,
  Terminal,
  X,
} from 'lucide-react';
import { api, setApiContext } from '../api/client.ts';
import { AgentsView } from './AgentsView.tsx';
import { ChannelsView } from './ChannelsView.tsx';
import { RelayLogoIcon, RelayLogoWordmark } from './OfficialSvgs.tsx';
import { SessionsView } from './SessionsView.tsx';
import { SettingsView } from './SettingsView.tsx';
import { SmartContextTransferModal } from './SmartContextTransferModal.tsx';
import { TasksView } from './TasksView.tsx';
import type {
  AgentRecord,
  ChannelRecord,
  DeliveryRecord,
  MessageRecord,
  SessionRecord,
  SettingsPayload,
  StructuredContextPackage,
  TaskRecord,
  WorkspaceSummary,
} from '../types.ts';

type NavTab = 'sessions' | 'channels' | 'agents' | 'tasks' | 'settings';

interface WorkspacePageProps {
  onNavigate: (path: string) => void;
}

export const WorkspacePage: React.FC<WorkspacePageProps> = ({ onNavigate }) => {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [activeTab, setActiveTab] = useState<NavTab>('sessions');
  const [wsConnected, setWsConnected] = useState(false);

  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [workspaceId, setWorkspaceId] = useState('ws_acme_demo');
  const [agents, setAgents] = useState<AgentRecord[]>([]);
  const [channels, setChannels] = useState<ChannelRecord[]>([]);
  const [selectedChannelId, setSelectedChannelId] = useState('ch_sessions_api');
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [dms, setDms] = useState<MessageRecord[]>([]);
  const [deliveries, setDeliveries] = useState<DeliveryRecord[]>([]);
  const [contexts, setContexts] = useState<StructuredContextPackage[]>([]);
  const [settings, setSettings] = useState<SettingsPayload | null>(null);

  // Desktop UI controls matching RelayDesktop
  const [sessionSearch, setSessionSearch] = useState('');
  const [onlySharedFilter, setOnlySharedFilter] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const [handoffTask, setHandoffTask] = useState<TaskRecord | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{
    messages: MessageRecord[];
    sessions: SessionRecord[];
    tasks: TaskRecord[];
  } | null>(null);

  const [loginOpen, setLoginOpen] = useState(false);
  const [loginEmail, setLoginEmail] = useState('demo@agentrelay.local');
  const [loginPassword, setLoginPassword] = useState('DemoUser!2026');
  const [currentUser, setCurrentUser] = useState<string>('J');
  const [loginError, setLoginError] = useState<string | null>(null);

  const lastSeqRef = useRef(0);
  const sessionFilterRef = useRef<HTMLInputElement | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [wsList, agList, chList, sessList, taskList, dmList, delList, ctxList, sett] =
        await Promise.all([
          api.listWorkspaces(),
          api.listAgents(),
          api.listChannels(),
          api.listSessions(),
          api.listTasks(),
          api.listDms(),
          api.listDeliveries(),
          api.listContexts(),
          api.getSettings(),
        ]);
      setWorkspaces(wsList);
      setAgents(agList);
      setChannels(chList);
      if (chList.length > 0 && !chList.some((c) => c.id === selectedChannelId)) {
        setSelectedChannelId(chList[0]!.id);
      }
      setSessions(sessList);
      setTasks(taskList);
      setDms(dmList);
      setDeliveries(delList);
      setContexts(ctxList);
      setSettings(sett);
    } catch (err) {
      console.error('Failed loading workspace state:', err);
    }
  }, [selectedChannelId]);

  useEffect(() => {
    setApiContext({ workspaceId });
    void loadAll();
  }, [workspaceId, loadAll]);

  useEffect(() => {
    let closed = false;
    let attempt = 0;
    let socket: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (closed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws?workspaceId=${encodeURIComponent(
        workspaceId
      )}&since=${lastSeqRef.current}`;
      socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        attempt = 0;
        setWsConnected(true);
      };

      socket.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data as string) as { type?: string; event?: { seq?: number } };
          if (msg.type === 'event' && msg.event) {
            if (typeof msg.event.seq === 'number' && msg.event.seq > lastSeqRef.current) {
              lastSeqRef.current = msg.event.seq;
            }
            void loadAll();
          }
        } catch {
          // Ignore malformed WS frames
        }
      };

      socket.onclose = () => {
        setWsConnected(false);
        if (!closed) {
          const delay = Math.min(10_000, 500 * Math.pow(2, attempt));
          attempt += 1;
          retryTimer = setTimeout(connect, delay);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (retryTimer) clearTimeout(retryTimer);
      socket?.close();
    };
  }, [workspaceId, loadAll]);

  // '/' focuses session search bar (matching official desktop app), Cmd/Ctrl+K opens full search modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === '/' && !typing && activeTab === 'sessions') {
        e.preventDefault();
        sessionFilterRef.current?.focus();
      } else if (e.key === 'Escape') {
        setAccountOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab]);

  const handleSearch = async (q: string) => {
    setSearchQuery(q);
    if (!q.trim()) {
      setSearchResults(null);
      return;
    }
    const res = await api.search(q);
    setSearchResults(res);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    try {
      const res = await api.login(loginEmail, loginPassword);
      setApiContext({ token: res.token });
      setCurrentUser((res.user.name[0] || 'J').toUpperCase());
      setLoginOpen(false);
      await loadAll();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Sign-in failed');
    }
  };

  const liveAgentsCount = agents.filter((a) => a.status === 'online').length;
  const aiStatus = settings?.ai;

  return (
    <div className="ar-workspace-root" data-ws-theme={theme}>
      <div className="ar-desktop-shell">
        {/* Official Desktop Window Chrome Header */}
        <header className="ar-desktop-chrome">
          <div className="ar-chrome-left">
            <span className="ar-traffic-lights" aria-hidden="true">
              <i style={{ background: '#ff5f57' }} />
              <i style={{ background: '#febc2e' }} />
              <i style={{ background: '#28c840' }} />
            </span>
            <a
              href="/"
              className="ar-brand-link"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
              }}
              title="Back to Agent Relay home"
            >
              <RelayLogoIcon className="site-nav_logoIcon__MnKjw" />
              <RelayLogoWordmark className="site-nav_logoWordmark__YIa0i" />
            </a>
          </div>

          <div className="ar-chrome-search">
            <Search size={14} />
            <input
              ref={sessionFilterRef}
              value={sessionSearch}
              onChange={(e) => {
                setSessionSearch(e.target.value);
                if (activeTab !== 'sessions') setActiveTab('sessions');
              }}
              placeholder="Search or filter sessions..."
              aria-label="Search or filter sessions"
            />
            <span className="ar-slash-key">/</span>
          </div>

          <div className="ar-chrome-right">
            <button
              type="button"
              className="ar-icon-btn"
              data-active={onlySharedFilter ? 'true' : 'false'}
              onClick={() => {
                setActiveTab('sessions');
                setOnlySharedFilter((v) => !v);
              }}
              title="Filter shared/bookmarked sessions"
              aria-label="Filter shared sessions"
            >
              <Bookmark size={16} />
            </button>

            <button
              type="button"
              className="ar-icon-btn"
              data-active={inspectorOpen ? 'true' : 'false'}
              data-testid="toggle-inspector-btn"
              onClick={() => {
                if (activeTab !== 'sessions') setActiveTab('sessions');
                setInspectorOpen((v) => !v);
              }}
              title="Toggle session inspector & Smart Context Transfer pane"
              aria-label="Toggle session inspector"
            >
              <PanelRight size={16} />
            </button>

            <button
              type="button"
              className="ar-user-avatar"
              onClick={() => setAccountOpen((v) => !v)}
              aria-label="Workspace & account menu"
              data-testid="account-menu-btn"
            >
              <span>{currentUser}</span>
              <span
                className="ar-user-avatar-dot"
                style={{ background: wsConnected ? '#34d399' : '#febc2e' }}
              />
            </button>
          </div>
        </header>

        {/* Compact Sub-navigation Bar connecting all Workspace features + Smart AI tools */}
        <div className="ar-desktop-subbar">
          <nav className="ar-subbar-tabs" aria-label="Workspace views">
            <button
              type="button"
              className={`ar-subbar-tab ${activeTab === 'sessions' ? 'active' : ''}`}
              onClick={() => setActiveTab('sessions')}
              data-testid="nav-sessions"
            >
              <Terminal size={13} />
              <span>Sessions</span>
              <span className="ar-subbar-count">{sessions.length}</span>
            </button>

            <button
              type="button"
              className={`ar-subbar-tab ${activeTab === 'channels' ? 'active' : ''}`}
              onClick={() => setActiveTab('channels')}
              data-testid="nav-channels"
            >
              <Hash size={13} />
              <span>Channels</span>
              <span className="ar-subbar-count">{channels.length}</span>
            </button>

            <button
              type="button"
              className={`ar-subbar-tab ${activeTab === 'agents' ? 'active' : ''}`}
              onClick={() => setActiveTab('agents')}
              data-testid="nav-agents"
            >
              <Bot size={13} />
              <span>Agents &amp; DMs</span>
              <span className="ar-subbar-count">{agents.length}</span>
            </button>

            <button
              type="button"
              className={`ar-subbar-tab ${activeTab === 'tasks' ? 'active' : ''}`}
              onClick={() => setActiveTab('tasks')}
              data-testid="nav-tasks"
            >
              <ArrowRightLeft size={13} />
              <span>Tasks &amp; Handoffs</span>
              <span className="ar-subbar-count">{tasks.length}</span>
            </button>

            <button
              type="button"
              className={`ar-subbar-tab ${activeTab === 'settings' ? 'active' : ''}`}
              onClick={() => setActiveTab('settings')}
              data-testid="nav-settings"
            >
              <Settings size={13} />
              <span>Settings</span>
            </button>
          </nav>

          <div className="ar-subbar-actions">
            <select
              className="ar-select ar-hide-mobile"
              style={{ width: 175, padding: '3px 8px', height: 27, fontSize: 12 }}
              value={workspaceId}
              onChange={(e) => setWorkspaceId(e.target.value)}
              aria-label="Workspace selector"
            >
              {workspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>

            {aiStatus && (
              <span
                className={`ar-pill ar-hide-mobile ${aiStatus.mode === 'live' ? 'ar-pill-success' : 'ar-pill-warn'}`}
                title="AI execution mode"
              >
                {aiStatus.mode === 'live'
                  ? `AI: ${aiStatus.activeProvider}`
                  : 'AI: Local Fallback'}
              </span>
            )}

            <button
              type="button"
              className="ar-btn ar-btn-sm"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label="Toggle theme"
              title="Switch light/dark theme"
            >
              {theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
            </button>
          </div>
        </div>

        {/* Account & Workspace Popover Menu */}
        {accountOpen && (
          <div className="ar-popover" role="dialog" aria-label="Account and workspace controls">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 13 }}>Workspace Replica</strong>
              <span className={`ar-pill ${wsConnected ? 'ar-pill-success' : 'ar-pill-warn'}`}>
                {wsConnected ? 'Relay Live' : 'Offline'}
              </span>
            </div>
            <label style={{ display: 'grid', gap: 4, fontSize: 11.5, color: 'var(--fg-muted)' }}>
              <span>Active Workspace</span>
              <select
                className="ar-select"
                value={workspaceId}
                onChange={(e) => setWorkspaceId(e.target.value)}
              >
                {workspaces.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="ar-btn ar-btn-sm"
                style={{ flex: 1 }}
                onClick={() => {
                  setAccountOpen(false);
                  setSearchOpen(true);
                }}
              >
                <Search size={12} />
                Global Search
              </button>
              <button
                type="button"
                className="ar-btn ar-btn-sm"
                onClick={() => {
                  setAccountOpen(false);
                  setLoginOpen(true);
                }}
              >
                Sign in
              </button>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="ar-btn ar-btn-sm"
                style={{ flex: 1 }}
                onClick={() => {
                  setAccountOpen(false);
                  onNavigate('/docs/getting-started');
                }}
              >
                Docs
              </button>
              <button
                type="button"
                className="ar-btn ar-btn-sm"
                style={{ flex: 1 }}
                onClick={() => {
                  setAccountOpen(false);
                  onNavigate('/');
                }}
              >
                Home
              </button>
            </div>
          </div>
        )}

        {/* Main Workspace Canvas */}
        <main className="ar-desktop-main">
          {activeTab === 'sessions' && (
            <SessionsView
              sessions={sessions}
              agents={agents}
              tasks={tasks}
              searchQuery={sessionSearch}
              onlySharedFilter={onlySharedFilter}
              inspectorOpen={inspectorOpen}
              onToggleInspector={setInspectorOpen}
              onRefresh={loadAll}
              onOpenHandoff={(task) => setHandoffTask(task)}
              onOpenRecommend={() => setActiveTab('tasks')}
            />
          )}

          {activeTab === 'channels' && (
            <div className="ar-subview-pad">
              <ChannelsView
                channels={channels}
                agents={agents}
                selectedChannelId={selectedChannelId}
                onSelectChannel={setSelectedChannelId}
                onRefresh={loadAll}
              />
            </div>
          )}

          {activeTab === 'agents' && (
            <div className="ar-subview-pad">
              <AgentsView
                agents={agents}
                dms={dms}
                deliveries={deliveries}
                onRefresh={loadAll}
              />
            </div>
          )}

          {activeTab === 'tasks' && (
            <div className="ar-subview-pad">
              <TasksView
                tasks={tasks}
                agents={agents}
                contexts={contexts}
                onRefresh={loadAll}
                onOpenHandoff={(task) => setHandoffTask(task)}
              />
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="ar-subview-pad">
              <SettingsView settings={settings} onRefresh={loadAll} />
            </div>
          )}
        </main>

        {/* Bottom Status Bar matching official desktop screenshot */}
        <footer className="ar-status-bar">
          <span>{sessions.length} sessions on this machine</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span
              className={`ar-orb ${liveAgentsCount > 0 ? 'live' : 'offline'}`}
              style={{ width: 6, height: 6 }}
            />
            Live Agents on Relay: {liveAgentsCount}
          </span>
        </footer>

        {/* Smart Context Transfer Modal */}
        {handoffTask && (
          <SmartContextTransferModal
            task={handoffTask}
            agents={agents}
            onClose={() => setHandoffTask(null)}
            onTransferred={() => {
              void loadAll();
            }}
          />
        )}

        {/* Global Search Modal (⌘K) */}
        {searchOpen && (
          <div className="ar-modal-backdrop" onClick={() => setSearchOpen(false)}>
            <div className="ar-modal" onClick={(e) => e.stopPropagation()} style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <Search size={16} style={{ color: 'var(--primary)' }} />
                <input
                  className="ar-input"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => void handleSearch(e.target.value)}
                  placeholder="Search messages, sessions, and tasks..."
                />
                <button type="button" className="ar-btn ar-btn-sm" onClick={() => setSearchOpen(false)}>
                  <X size={14} />
                </button>
              </div>
              {searchResults && (
                <div style={{ display: 'grid', gap: 10, maxHeight: 340, overflowY: 'auto', fontSize: '0.82rem' }}>
                  <div>
                    <strong style={{ color: 'var(--fg-muted)', fontSize: '0.73rem' }}>
                      TASKS ({searchResults.tasks.length})
                    </strong>
                    {searchResults.tasks.map((t) => (
                      <div
                        key={t.id}
                        className="ar-subbar-tab"
                        style={{ width: '100%', justifyContent: 'space-between', marginTop: 4 }}
                        onClick={() => {
                          setActiveTab('tasks');
                          setSearchOpen(false);
                        }}
                      >
                        <span>{t.title}</span>
                        <span className="ar-pill mono">{t.status}</span>
                      </div>
                    ))}
                  </div>
                  <div>
                    <strong style={{ color: 'var(--fg-muted)', fontSize: '0.73rem' }}>
                      SESSIONS ({searchResults.sessions.length})
                    </strong>
                    {searchResults.sessions.map((s) => (
                      <div
                        key={s.id}
                        className="ar-subbar-tab"
                        style={{ width: '100%', justifyContent: 'space-between', marginTop: 4 }}
                        onClick={() => {
                          setActiveTab('sessions');
                          setInspectorOpen(true);
                          setSearchOpen(false);
                        }}
                      >
                        <span className="mono">{s.title}</span>
                        <span className="ar-pill">{s.project || '—'}</span>
                      </div>
                    ))}
                  </div>
                  <div>
                    <strong style={{ color: 'var(--fg-muted)', fontSize: '0.73rem' }}>
                      MESSAGES ({searchResults.messages.length})
                    </strong>
                    {searchResults.messages.map((m) => (
                      <div key={m.id} className="ar-card-compact" style={{ marginTop: 4 }}>
                        <strong>{m.senderName}:</strong> {m.text}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Local Sign-In Modal */}
        {loginOpen && (
          <div className="ar-modal-backdrop" onClick={() => setLoginOpen(false)}>
            <div className="ar-modal" style={{ width: 'min(420px, 100%)', display: 'grid', gap: 14 }} onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <RelayLogoIcon className="site-nav_logoIcon__MnKjw" />
                  <RelayLogoWordmark className="site-nav_logoWordmark__YIa0i" />
                </span>
                <button type="button" className="ar-btn ar-btn-sm" onClick={() => setLoginOpen(false)}>
                  <X size={14} />
                </button>
              </div>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--fg-muted)' }}>
                Sign in with local workspace credentials. Production Google/Microsoft OAuth is hosted on Agent Relay Cloud.
              </p>
              {loginError && <div className="ar-pill ar-pill-danger">{loginError}</div>}
              <form onSubmit={handleLoginSubmit} style={{ display: 'grid', gap: 10 }}>
                <input
                  className="ar-input"
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Email"
                  required
                />
                <input
                  className="ar-input"
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Password"
                  required
                />
                <button type="submit" className="ar-btn ar-btn-primary">
                  Sign in
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
