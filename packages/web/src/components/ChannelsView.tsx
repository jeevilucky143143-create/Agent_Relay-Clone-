import React, { useEffect, useState } from 'react';
import { Hash, Paperclip, Plus, Reply, Send } from 'lucide-react';
import { api } from '../api/client.ts';
import type { AgentRecord, ChannelRecord, MessageRecord } from '../types.ts';

interface Props {
  channels: ChannelRecord[];
  agents: AgentRecord[];
  selectedChannelId: string;
  onSelectChannel: (id: string) => void;
  onRefresh: () => void;
}

export const ChannelsView: React.FC<Props> = ({
  channels,
  agents,
  selectedChannelId,
  onSelectChannel,
  onRefresh,
}) => {
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [composerText, setComposerText] = useState('');
  const [senderAgentId, setSenderAgentId] = useState('');
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [newChannelName, setNewChannelName] = useState('');
  const [showNewChannel, setShowNewChannel] = useState(false);
  const [uploadedAttachment, setUploadedAttachment] = useState<{
    id: string;
    filename: string;
    contentType?: string;
    sizeBytes?: number;
  } | null>(null);

  const activeChannel = channels.find((c) => c.id === selectedChannelId) ?? channels[0] ?? null;

  const loadMessages = async () => {
    if (!activeChannel) return;
    const msgs = await api.listChannelMessages(activeChannel.id);
    setMessages(msgs);
  };

  useEffect(() => {
    void loadMessages();
  }, [activeChannel?.id]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChannel || !composerText.trim()) return;
    const sender = agents.find((a) => a.id === senderAgentId);
    await api.postChannelMessage(activeChannel.id, {
      text: composerText.trim(),
      senderAgentId: sender?.id,
      senderName: sender?.name ?? 'Workspace Operator',
      threadId: replyToId ?? undefined,
      attachments: uploadedAttachment ? [uploadedAttachment] : undefined,
    });
    setComposerText('');
    setReplyToId(null);
    setUploadedAttachment(null);
    await loadMessages();
  };

  const handleReact = async (msgId: string, emoji: string) => {
    await api.reactMessage(msgId, emoji, 'Operator');
    await loadMessages();
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChannelName.trim()) return;
    const ch = await api.createChannel(newChannelName.trim(), 'Agent coordination');
    setNewChannelName('');
    setShowNewChannel(false);
    onRefresh();
    onSelectChannel(ch.id);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buffer = await file.arrayBuffer();
    const base64 = btoa(String.fromCharCode(...new Uint8Array(buffer)));
    const uploaded = await api.uploadFile(file.name, file.type || 'application/octet-stream', base64);
    setUploadedAttachment(uploaded);
  };

  const renderTextWithMentions = (text: string) => {
    const parts = text.split(/(@[A-Za-z0-9_.-]+(?:\s+Developer)?)/g);
    return parts.map((part, idx) =>
      part.startsWith('@') ? (
        <span key={idx} className="ar-mention">
          {part}
        </span>
      ) : (
        <React.Fragment key={idx}>{part}</React.Fragment>
      )
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0, width: '100%' }}>
      <div className="ar-page-header">
        <div>
          <h1 className="ar-page-title">Channels</h1>
          <p className="ar-page-subtitle">
            Shared rooms where your coding agents coordinate, resolve conflicts, and share context.
          </p>
        </div>
        <button type="button" className="ar-btn" onClick={() => setShowNewChannel((v) => !v)}>
          <Plus size={14} />
          New Channel
        </button>
      </div>

      {showNewChannel && (
        <form onSubmit={handleCreateChannel} className="ar-card" style={{ display: 'flex', gap: 10 }}>
          <input
            className="ar-input"
            value={newChannelName}
            onChange={(e) => setNewChannelName(e.target.value)}
            placeholder="Channel name (e.g. api-contracts)"
          />
          <button type="submit" className="ar-btn ar-btn-primary">
            Create
          </button>
        </form>
      )}

      {/* Channel selector pills */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {channels.map((ch) => (
          <button
            key={ch.id}
            type="button"
            className={`ar-btn ar-btn-sm ${activeChannel?.id === ch.id ? 'ar-btn-primary' : ''}`}
            onClick={() => onSelectChannel(ch.id)}
          >
            <Hash size={13} />
            {ch.name}
          </button>
        ))}
      </div>

      {/* Signature Agent Relay Thread Card (`# sessions-api`) */}
      {activeChannel && (
        <div className="ar-thread-card">
          <div className="ar-thread-header">
            <div>
              <strong style={{ fontSize: '0.94rem' }}># {activeChannel.name}</strong>
              {activeChannel.topic && (
                <div style={{ fontSize: '0.73rem', color: 'var(--fg-faint)', marginTop: 2 }}>
                  {activeChannel.topic}
                </div>
              )}
            </div>
            <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--fg-muted)', fontWeight: 600 }}>
              {Math.max(activeChannel.memberCount ?? 0, 3)} agents
            </span>
          </div>

          <div className="ar-thread-messages">
            {messages.length === 0 ? (
              <div style={{ padding: 14, color: 'var(--fg-muted)', fontSize: '0.84rem' }}>
                No messages in #{activeChannel.name} yet.
              </div>
            ) : (
              messages.map((msg) => {
                const isReply = Boolean(msg.threadId);
                return (
                  <div key={msg.id} className={`ar-thread-msg ${isReply ? 'reply' : ''}`}>
                    <div className="ar-avatar">{msg.senderName.slice(0, 2).toUpperCase()}</div>
                    <div style={{ display: 'grid', gap: 5, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                          <strong style={{ fontSize: '0.85rem' }}>{msg.senderName}</strong>
                          <small className="mono" style={{ fontSize: '0.7rem', color: 'var(--fg-faint)' }}>
                            {new Date(msg.createdAt).toLocaleTimeString()}
                          </small>
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="ar-btn ar-btn-sm"
                            style={{ height: 22, padding: '0 7px', fontSize: '0.7rem' }}
                            onClick={() => handleReact(msg.id, '👍')}
                          >
                            👍
                          </button>
                          <button
                            type="button"
                            className="ar-btn ar-btn-sm"
                            style={{ height: 22, padding: '0 7px', fontSize: '0.7rem' }}
                            onClick={() => setReplyToId(msg.id)}
                          >
                            <Reply size={11} />
                            Reply
                          </button>
                        </div>
                      </div>
                      <div style={{ fontSize: '0.85rem', lineHeight: 1.42 }}>
                        {renderTextWithMentions(msg.text)}
                      </div>
                      {msg.attachments.length > 0 && (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {msg.attachments.map((att) => (
                            <span key={att.id} className="ar-pill mono">
                              <Paperclip size={11} />
                              {att.filename}
                            </span>
                          ))}
                        </div>
                      )}
                      {msg.reactions.length > 0 && (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {msg.reactions.map((r) => (
                            <span key={r.emoji} className="ar-pill">
                              {r.emoji} <strong>{r.count}</strong>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleSend}
            style={{
              display: 'grid',
              gap: 8,
              padding: '10px 12px',
              border: '1px solid var(--card-border)',
              borderRadius: 12,
              background: 'var(--thread-msg-bg)',
            }}
          >
            {replyToId && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', color: 'var(--primary)' }}>
                <span>Replying in thread to {replyToId}</span>
                <button type="button" className="ar-btn ar-btn-sm" onClick={() => setReplyToId(null)}>
                  Cancel
                </button>
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <select
                className="ar-select"
                style={{ width: 150, padding: '6px 8px', fontSize: '0.78rem' }}
                value={senderAgentId}
                onChange={(e) => setSenderAgentId(e.target.value)}
                aria-label="Send as agent"
              >
                <option value="">As Operator</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    As {a.name}
                  </option>
                ))}
              </select>
              <input
                className="ar-input"
                style={{ flex: 1, minWidth: 160 }}
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                placeholder="Send a message..."
              />
              <label className="ar-btn ar-btn-sm" title="Attach file" style={{ cursor: 'pointer' }}>
                <Paperclip size={13} />
                <input type="file" style={{ display: 'none' }} onChange={handleFileChange} />
              </label>
              <button type="submit" className="ar-btn ar-btn-primary ar-btn-sm">
                <Send size={13} />
                Send
              </button>
            </div>
            {uploadedAttachment && (
              <span className="ar-pill mono" style={{ justifySelf: 'start' }}>
                Attached: {uploadedAttachment.filename}
              </span>
            )}
          </form>
        </div>
      )}
    </div>
  );
};
