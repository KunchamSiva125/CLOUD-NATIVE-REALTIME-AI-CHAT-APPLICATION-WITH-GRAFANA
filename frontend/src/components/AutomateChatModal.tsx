import React, { useState, useEffect } from 'react';
import { X, Bot, CheckCircle2, Square } from 'lucide-react';
import { Conversation, AiAutomationConfig } from '../types';
import { api } from '../services/api';

interface AutomateChatModalProps {
  conversation: Conversation;
  isOpen: boolean;
  onClose: () => void;
}

export const AutomateChatModal: React.FC<AutomateChatModalProps> = ({
  conversation,
  isOpen,
  onClose
}) => {
  if (!isOpen) return null;

  const [config, setConfig] = useState<AiAutomationConfig | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState<'DRAFT_ONLY' | 'AUTO_REPLY' | 'DELEGATED'>('DRAFT_ONLY');
  const [availabilityMessage, setAvailabilityMessage] = useState(
    'I am currently away. My AI Assistant is managing this chat.'
  );
  const [tone, setTone] = useState('PROFESSIONAL');
  const [approvedScope, setApprovedScope] = useState('');
  const [approvedTopicsInput, setApprovedTopicsInput] = useState('');
  const [avoidTopicsInput, setAvoidTopicsInput] = useState('');
  const [messageBudget, setMessageBudget] = useState(20);
  const [durationMinutes, setDurationMinutes] = useState(1440); // 24 hours
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    loadExistingConfig();
  }, [conversation.id]);

  const loadExistingConfig = async () => {
    try {
      const existing = await api.getAutomationConfig(conversation.id);
      if (existing && existing.id) {
        setConfig(existing);
        setEnabled(existing.enabled);
        setMode(existing.mode);
        if (existing.availabilityMessage) setAvailabilityMessage(existing.availabilityMessage);
        if (existing.tone) setTone(existing.tone);
        if (existing.approvedScope) setApprovedScope(existing.approvedScope);
        if (existing.approvedTopics) setApprovedTopicsInput(existing.approvedTopics.join(', '));
        if (existing.avoidTopics) setAvoidTopicsInput(existing.avoidTopics.join(', '));
        if (existing.messageBudget) setMessageBudget(existing.messageBudget);
      }
    } catch (e) {
      console.warn('Failed to load automation config', e);
    }
  };

  const handleSaveAutomation = async () => {
    setLoading(true);
    setStatusMsg(null);
    try {
      const approvedTopics = approvedTopicsInput.split(',').map((s) => s.trim()).filter(Boolean);
      const avoidTopics = avoidTopicsInput.split(',').map((s) => s.trim()).filter(Boolean);

      const saved = await api.configureAutomation(conversation.id, {
        mode,
        enabled,
        approvedScope,
        approvedTopics,
        avoidTopics,
        availabilityMessage,
        tone,
        messageBudget,
        allowAnswerIncoming: true,
        allowInitiateNew: false,
        durationMinutes
      } as any);

      setConfig(saved);
      setStatusMsg(enabled ? 'AI Automation is active!' : 'Automation settings saved.');
      setTimeout(() => setStatusMsg(null), 2500);
    } catch (err: any) {
      alert(err.message || 'Failed to save automation configuration');
    } finally {
      setLoading(false);
    }
  };

  const handleStopAutomation = async () => {
    if (!config) return;
    setLoading(true);
    try {
      await api.stopAutomation(conversation.id, config.id);
      setEnabled(false);
      setConfig((prev) => prev ? { ...prev, enabled: false, stoppedAt: new Date().toISOString() } : null);
      setStatusMsg('AI Automation stopped immediately.');
    } catch (err: any) {
      alert(err.message || 'Failed to stop automation');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(7, 10, 20, 0.82)',
      backdropFilter: 'blur(10px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 85,
      padding: '16px'
    }}>
      <div className="glass-panel" style={{
        width: '620px',
        maxWidth: '96vw',
        maxHeight: '92vh',
        overflowY: 'auto',
        padding: '24px',
        background: 'var(--bg-cards)',
        borderRadius: 'var(--radius-xl)',
        border: '1px solid var(--border-subtle)',
        boxShadow: 'var(--shadow-elevation-3)'
      }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: '38px',
              height: '38px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--color-primary-accent)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Bot size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 600 }}>Automate chat</h3>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Target: {conversation.title}
              </span>
            </div>
          </div>
          <button onClick={onClose} className="btn-icon"><X size={16} /></button>
        </div>

        {statusMsg && (
          <div style={{
            background: 'rgba(34, 197, 94, 0.12)',
            border: '1px solid rgba(34, 197, 94, 0.3)',
            color: 'var(--color-online)',
            padding: '10px 14px',
            borderRadius: 'var(--radius-md)',
            fontSize: '0.84rem',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <CheckCircle2 size={16} />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* Master Automation Toggle */}
        <div style={{
          padding: '14px 16px',
          background: enabled ? 'var(--color-primary-subtle)' : 'var(--bg-surface)',
          border: enabled ? '1px solid var(--color-primary-accent)' : '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-md)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px'
        }}>
          <div>
            <div style={{ fontWeight: 600, fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: enabled ? 'var(--color-online)' : 'var(--text-muted)' }} />
              {enabled ? 'Automation active' : 'Automation paused'}
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Authorize AI agent to respond on your behalf during absence.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setEnabled(!enabled)}
            className={enabled ? 'btn-primary' : 'btn-secondary'}
            style={{ padding: '7px 14px', fontSize: '0.82rem' }}
          >
            {enabled ? 'Disable' : 'Enable automation'}
          </button>
        </div>

        {/* Section 6.1 — The 3 Modes */}
        <div style={{ marginBottom: '20px' }}>
          <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: '8px' }}>
            Automation Mode
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '8px' }}>
            {/* Mode A — Draft-only */}
            <div
              onClick={() => setMode('DRAFT_ONLY')}
              style={{
                padding: '12px 14px',
                borderRadius: '10px',
                cursor: 'pointer',
                border: mode === 'DRAFT_ONLY' ? '2px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                background: mode === 'DRAFT_ONLY' ? 'rgba(99, 102, 241, 0.08)' : 'var(--bg-surface)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>Mode A — Draft-Only (Recommended)</span>
                <span style={{ fontSize: '0.72rem', background: 'rgba(99, 102, 241, 0.15)', color: 'var(--accent-primary)', padding: '2px 6px', borderRadius: '4px' }}>Default</span>
              </div>
              <p style={{ margin: '4px 0 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Suggests replies for you to review and send. Never transmits messages automatically.
              </p>
            </div>

            {/* Mode B — Auto-reply */}
            <div
              onClick={() => setMode('AUTO_REPLY')}
              style={{
                padding: '12px 14px',
                borderRadius: '10px',
                cursor: 'pointer',
                border: mode === 'AUTO_REPLY' ? '2px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                background: mode === 'AUTO_REPLY' ? 'rgba(99, 102, 241, 0.08)' : 'var(--bg-surface)'
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>Mode B — Scoped Auto-Reply</div>
              <p style={{ margin: '4px 0 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Replies automatically with clear disclosure tag that AI is responding on your behalf.
              </p>
            </div>

            {/* Mode C — Delegated conversation */}
            <div
              onClick={() => setMode('DELEGATED')}
              style={{
                padding: '12px 14px',
                borderRadius: '10px',
                cursor: 'pointer',
                border: mode === 'DELEGATED' ? '2px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                background: mode === 'DELEGATED' ? 'rgba(99, 102, 241, 0.08)' : 'var(--bg-surface)'
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>Mode C — Delegated Conversation Agent</div>
              <p style={{ margin: '4px 0 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Conducts an ongoing conversation within approved boundary topics with emergency stop control.
              </p>
            </div>
          </div>
        </div>

        {/* Configuration Controls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '20px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>
              Availability Message / Disclosure Note
            </label>
            <input
              type="text"
              value={availabilityMessage}
              onChange={(e) => setAvailabilityMessage(e.target.value)}
              className="input"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>
                Preferred Tone
              </label>
              <select value={tone} onChange={(e) => setTone(e.target.value)} className="input">
                <option value="PROFESSIONAL">Professional</option>
                <option value="CASUAL">Casual</option>
                <option value="FRIENDLY">Friendly</option>
                <option value="CONCISE">Concise</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>
                Active Duration
              </label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="input"
              >
                <option value={60}>1 Hour</option>
                <option value={240}>4 Hours</option>
                <option value={480}>8 Hours (Workday)</option>
                <option value={1440}>24 Hours</option>
              </select>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>
              Approved Topics (Comma-separated)
            </label>
            <input
              type="text"
              placeholder="e.g. Project status, meeting schedule, documentation"
              value={approvedTopicsInput}
              onChange={(e) => setApprovedTopicsInput(e.target.value)}
              className="input"
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>
              Topics / Actions to Avoid
            </label>
            <input
              type="text"
              placeholder="e.g. Passwords, sensitive financials, contracts"
              value={avoidTopicsInput}
              onChange={(e) => setAvoidTopicsInput(e.target.value)}
              className="input"
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '4px' }}>
              Message Budget Limit ({messageBudget} Outgoing Messages Max)
            </label>
            <input
              type="range"
              min={5}
              max={50}
              step={5}
              value={messageBudget}
              onChange={(e) => setMessageBudget(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
            />
          </div>
        </div>

        {/* Action Controls & Emergency Stop */}
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'space-between', borderTop: '1px solid var(--border-subtle)', paddingTop: '16px' }}>
          {enabled && (
            <button
              type="button"
              onClick={handleStopAutomation}
              disabled={loading}
              className="btn-secondary"
              style={{ color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.4)' }}
            >
              <Square size={16} /> Emergency Stop
            </button>
          )}

          <div style={{ display: 'flex', gap: '10px', marginLeft: 'auto' }}>
            <button type="button" onClick={onClose} className="btn-secondary">
              Close
            </button>
            <button
              type="button"
              onClick={handleSaveAutomation}
              disabled={loading}
              className="btn-primary"
            >
              {loading ? 'Saving...' : 'Save Configuration'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
