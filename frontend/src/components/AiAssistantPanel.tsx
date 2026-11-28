import React, { useState, useEffect } from 'react';
import { Bot, Plus, Send, ShieldCheck, CheckSquare, FileText, Check, Edit2, Languages, Cpu } from 'lucide-react';
import { AiConversation, AiMessage, Message } from '../types';
import { api } from '../services/api';

interface AiAssistantPanelProps {
  currentMessages: Message[];
  conversationTitle?: string;
}

export const AiAssistantPanel: React.FC<AiAssistantPanelProps> = ({
  currentMessages
}) => {
  const [sessions, setSessions] = useState<AiConversation[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [aiMessages, setAiMessages] = useState<AiMessage[]>([]);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);

  // Context Injection Consent State
  const [showContextModal, setShowContextModal] = useState(false);
  const [selectedSnippets, setSelectedSnippets] = useState<string[]>([]);
  const [explicitConsentGranted, setExplicitConsentGranted] = useState(false);

  // Summarize & Action Items states
  const [summaryResult, setSummaryResult] = useState<{ summary: string; keyPoints: string[] } | null>(null);
  const [actionItemsResult, setActionItemsResult] = useState<string[] | null>(null);

  useEffect(() => {
    loadSessions();
  }, []);

  useEffect(() => {
    if (activeSessionId) {
      loadMessages(activeSessionId);
    }
  }, [activeSessionId]);

  const loadSessions = async () => {
    try {
      const data = await api.getAiConversations();
      setSessions(data);
      if (data.length > 0 && !activeSessionId) {
        setActiveSessionId(data[0].id);
      } else if (data.length === 0) {
        // Create initial default session
        const created = await api.createAiConversation('General AI Session');
        setSessions([created]);
        setActiveSessionId(created.id);
      }
    } catch (e) {
      console.error('Failed to load AI sessions', e);
    }
  };

  const loadMessages = async (sessionId: string) => {
    try {
      const data = await api.getAiMessages(sessionId);
      setAiMessages(data);
    } catch (e) {
      console.error('Failed to load AI messages', e);
    }
  };

  const handleCreateSession = async () => {
    try {
      const created = await api.createAiConversation(`Session ${sessions.length + 1}`);
      setSessions((prev) => [created, ...prev]);
      setActiveSessionId(created.id);
      setAiMessages([]);
    } catch (e) {
      console.error('Failed to create AI session', e);
    }
  };

  const handleSendPrompt = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!prompt.trim() || !activeSessionId || loading) return;

    const userPrompt = prompt.trim();
    const authorizedContext = explicitConsentGranted ? selectedSnippets : [];
    const consent = explicitConsentGranted;

    setPrompt('');
    setSelectedSnippets([]);
    setExplicitConsentGranted(false);
    setLoading(true);

    // Optimistically add user turn
    const optUserMsg: AiMessage = {
      id: 'opt-' + Date.now(),
      aiConversationId: activeSessionId,
      ownerUserId: 'me',
      role: 'USER',
      content: userPrompt,
      createdAt: new Date().toISOString()
    };
    setAiMessages((prev) => [...prev, optUserMsg]);

    try {
      const assistantMsg = await api.sendAiPrompt(activeSessionId, userPrompt, authorizedContext, consent);
      setAiMessages((prev) => [...prev.filter((m) => m.id !== optUserMsg.id), optUserMsg, assistantMsg]);
    } catch (err) {
      console.error('AI prompt failed', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSummarizeChat = async () => {
    if (currentMessages.length === 0) return;
    setLoading(true);
    try {
      const res = await api.summarizeMessages(currentMessages.map((m) => `${m.senderName}: ${m.text}`));
      setSummaryResult(res);
    } catch (e) {
      console.error('Summarize failed', e);
    } finally {
      setLoading(false);
    }
  };

  const handleExtractActionItems = async () => {
    if (currentMessages.length === 0) return;
    setLoading(true);
    try {
      const res = await api.extractActionItems(currentMessages.map((m) => `${m.senderName}: ${m.text}`));
      setActionItemsResult(res.actionItems);
    } catch (e) {
      console.error('Extract action items failed', e);
    } finally {
      setLoading(false);
    }
  };

  const toggleSnippet = (text: string) => {
    setSelectedSnippets((prev) =>
      prev.includes(text) ? prev.filter((t) => t !== text) : [...prev, text]
    );
  };

  return (
    <div style={{
      flex: 1,
      height: '100vh',
      display: 'flex',
      background: 'var(--bg-canvas)'
    }}>
      {/* Sessions Left Drawer */}
      <div style={{
        width: '270px',
        borderRight: '1px solid var(--border-subtle)',
        background: 'var(--bg-surface-elevated)',
        display: 'flex',
        flexDirection: 'column'
      }}>
        <div style={{
          padding: '18px 16px',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <h3 style={{
            fontSize: '1rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            color: 'var(--text-primary)'
          }}>
            <Bot size={18} color="var(--color-primary-accent)" /> AI sessions
          </h3>
          <button onClick={handleCreateSession} className="btn-icon" title="New Session">
            <Plus size={18} />
          </button>
        </div>

        <div className="scroll-fade-mask" style={{ flex: 1, overflowY: 'auto', padding: '12px' }}>
          {sessions.map((sess) => (
            <div
              key={sess.id}
              onClick={() => setActiveSessionId(sess.id)}
              style={{
                padding: '9px 12px',
                borderRadius: '8px',
                marginBottom: '4px',
                cursor: 'pointer',
                background: sess.id === activeSessionId ? 'var(--bg-surface-active)' : 'transparent',
                border: sess.id === activeSessionId ? '1px solid var(--border-focus)' : '1px solid transparent',
                color: sess.id === activeSessionId ? 'var(--text-primary)' : 'var(--text-secondary)',
                fontSize: '0.88rem',
                fontWeight: sess.id === activeSessionId ? 600 : 400,
                transition: 'var(--transition-fast)'
              }}
            >
              {sess.title}
            </div>
          ))}
        </div>

        {/* Quick Tools */}
        <div style={{ padding: '14px', borderTop: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.04em' }}>QUICK ACTIONS</span>
          <button
            onClick={handleSummarizeChat}
            disabled={loading || currentMessages.length === 0}
            className="btn-secondary"
            style={{ fontSize: '0.8rem', justifyContent: 'flex-start' }}
          >
            <FileText size={15} /> Summarize chat
          </button>
          <button
            onClick={handleExtractActionItems}
            disabled={loading || currentMessages.length === 0}
            className="btn-secondary"
            style={{ fontSize: '0.8rem', justifyContent: 'flex-start' }}
          >
            <CheckSquare size={15} /> Extract action items
          </button>
        </div>
      </div>

      {/* Main Conversation & Intelligence Area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%' }}>
        {/* Header */}
        <div style={{
          padding: '16px 24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'var(--bg-surface-elevated)',
          borderBottom: '1px solid var(--border-subtle)'
        }}>
          <div>
            <h2 style={{
              fontSize: '1.15rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              color: 'var(--text-primary)'
            }}>
              <Bot size={20} color="var(--color-primary-accent)" /> Chatia AI assistant
            </h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Memory is strictly isolated to your account. Chat history is never accessed without explicit consent.
            </p>
          </div>
          <div className="badge badge-ai" style={{ padding: '4px 10px', fontSize: '0.74rem' }}>
            <ShieldCheck size={14} /> Zero data leakage guarantee
          </div>
        </div>

        {/* Summarize or Action Items Result Banner */}
        {summaryResult && (
          <div style={{
            margin: '16px 24px 0',
            padding: '14px 16px',
            borderRadius: '12px',
            background: 'var(--bg-surface-elevated)',
            border: '1px solid var(--border-subtle)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <h4 style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <FileText size={16} /> Conversation summary
              </h4>
              <button onClick={() => setSummaryResult(null)} className="btn-icon" style={{ padding: '2px' }}>✕</button>
            </div>
            <p style={{ fontSize: '0.88rem', marginBottom: '8px', color: 'var(--text-secondary)' }}>{summaryResult.summary}</p>
            <ul style={{ paddingLeft: '20px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              {summaryResult.keyPoints.map((pt, i) => <li key={i}>{pt}</li>)}
            </ul>
          </div>
        )}

        {actionItemsResult && (
          <div style={{
            margin: '16px 24px 0',
            padding: '14px 16px',
            borderRadius: '12px',
            background: 'var(--bg-surface-elevated)',
            border: '1px solid var(--border-subtle)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <h4 style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <CheckSquare size={16} color="var(--color-success)" /> Extracted action items
              </h4>
              <button onClick={() => setActionItemsResult(null)} className="btn-icon" style={{ padding: '2px' }}>✕</button>
            </div>
            <ul style={{ paddingLeft: '20px', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              {actionItemsResult.map((item, i) => (
                <li key={i} style={{ marginBottom: '6px' }}>
                  {item}
                  <button
                    onClick={async () => {
                      await api.createTask(item);
                      alert('Task created successfully in Tasks list!');
                    }}
                    className="btn-primary"
                    style={{ padding: '2px 8px', fontSize: '0.7rem', marginLeft: '8px' }}
                  >
                    + Add to tasks
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Chat Messages */}
        <div className="scroll-fade-mask" style={{ flex: 1, overflowY: 'auto', padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {aiMessages.length === 0 ? (
            <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--text-muted)', maxWidth: '440px' }}>
              <div style={{
                width: '48px',
                height: '48px',
                margin: '0 auto 16px',
                borderRadius: '12px',
                background: 'var(--bg-surface-active)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--color-primary-accent)'
              }}>
                <Bot size={26} />
              </div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>
                Chatia co-pilot ready
              </h3>
              <p style={{ fontSize: '0.88rem', lineHeight: '1.6', marginBottom: '22px' }}>
                Ask questions, draft replies, brainstorm ideas, or inject authorized snippets from your active conversations.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', textAlign: 'left' }}>
                {[
                  { icon: <FileText size={16} color="var(--color-primary-accent)" />, title: 'Summarize status', desc: 'Generate high-level sprint summary' },
                  { icon: <Edit2 size={16} color="var(--color-primary-accent)" />, title: 'Draft reply', desc: 'Craft polite stakeholder message' },
                  { icon: <Languages size={16} color="var(--color-primary-accent)" />, title: 'Translate content', desc: 'Convert dialogue into another language' },
                  { icon: <Cpu size={16} color="var(--color-primary-accent)" />, title: 'System architecture', desc: 'Real-time WebSocket scaling ideas' }
                ].map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPrompt(item.desc)}
                    style={{
                      padding: '12px 14px',
                      cursor: 'pointer',
                      textAlign: 'left',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '8px',
                      background: 'var(--bg-surface-card)',
                      transition: 'var(--transition-fast)'
                    }}
                  >
                    <div style={{ marginBottom: '6px' }}>{item.icon}</div>
                    <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-primary)' }}>{item.title}</div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{item.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            aiMessages.map((m) => {
              const isUser = m.role === 'USER';
              return (
                <div
                  key={m.id}
                  className="message-bubble-wrapper"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: isUser ? 'flex-end' : 'flex-start'
                  }}
                >
                  <div style={{
                    fontSize: '0.74rem',
                    color: 'var(--text-muted)',
                    marginBottom: '5px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}>
                    <span style={{ fontWeight: 600, color: isUser ? 'var(--text-primary)' : 'var(--color-primary-accent)' }}>
                      {isUser ? 'You' : 'Chatia AI'}
                    </span>
                    <span className="tabular-nums">{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <div
                    className={isUser ? 'bubble-outgoing' : 'bubble-incoming'}
                    style={{
                      maxWidth: '80%',
                      padding: '12px 16px',
                      fontSize: '0.92rem',
                      lineHeight: '1.5'
                    }}
                  >
                    {m.content}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Selected Context Bar (if any) */}
        {selectedSnippets.length > 0 && (
          <div style={{
            padding: '8px 20px',
            background: 'var(--bg-surface-elevated)',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.82rem',
            color: 'var(--text-secondary)'
          }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ShieldCheck size={14} color="var(--color-primary-accent)" /> <strong>{selectedSnippets.length}</strong> context message{selectedSnippets.length > 1 ? 's' : ''} attached to prompt.
            </span>
            <button onClick={() => setSelectedSnippets([])} className="btn-icon" style={{ padding: '2px' }}>✕</button>
          </div>
        )}

        {/* Prompt Input Bar */}
        <div style={{ padding: '16px 24px', background: 'var(--bg-surface-elevated)', borderTop: '1px solid var(--border-subtle)' }}>
          <form
            onSubmit={handleSendPrompt}
            style={{ display: 'flex', gap: '8px', alignItems: 'center' }}
          >
            {/* Inject Context Button */}
            <button
              type="button"
              onClick={() => setShowContextModal(true)}
              title="Inject authorized conversation snippets"
              className="btn-secondary"
              style={{ fontSize: '0.82rem', padding: '0 12px', height: '38px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <ShieldCheck size={15} color="var(--color-primary-accent)" /> Attach context
            </button>

            <input
              type="text"
              placeholder="Ask anything or enter instruction..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="input-field"
              style={{ flex: 1, height: '38px' }}
            />

            <button
              type="submit"
              disabled={!prompt.trim() || loading}
              className="btn-primary"
              style={{
                height: '38px',
                width: '38px',
                padding: 0,
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      </div>

      {/* Explicit Context Authorization Consent Modal */}
      {showContextModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.6)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 60
        }}>
          <div className="glass-panel" style={{ width: '480px', padding: '24px', background: 'var(--bg-surface-elevated)', borderRadius: '16px', border: '1px solid var(--border-subtle)' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={18} color="var(--color-primary-accent)" /> Explicit chat context consent
            </h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
              To protect privacy, ordinary chat history is never accessed implicitly. Select only the specific message snippets you wish to share with the AI:
            </p>

            <div style={{ maxHeight: '200px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '16px' }}>
              {currentMessages.length === 0 ? (
                <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', padding: '20px' }}>
                  No messages available in current chat.
                </div>
              ) : (
                currentMessages.slice(-10).map((m) => {
                  const isSelected = selectedSnippets.includes(`${m.senderName}: ${m.text}`);
                  return (
                    <div
                      key={m.id}
                      onClick={() => toggleSnippet(`${m.senderName}: ${m.text}`)}
                      style={{
                        padding: '8px 12px',
                        borderRadius: '6px',
                        background: isSelected ? 'var(--bg-surface-active)' : 'var(--bg-surface-card)',
                        border: isSelected ? '1px solid var(--border-focus)' : '1px solid var(--border-subtle)',
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between'
                      }}
                    >
                      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '380px' }}>
                        <strong>{m.senderName}:</strong> {m.text}
                      </div>
                      {isSelected && <Check size={16} color="var(--color-primary-accent)" />}
                    </div>
                  );
                })
              )}
            </div>

            {/* Mandatory Explicit Consent Checkbox */}
            <label style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px',
              fontSize: '0.82rem',
              color: 'var(--text-primary)',
              background: 'var(--bg-surface-card)',
              border: '1px solid var(--border-subtle)',
              padding: '10px 12px',
              borderRadius: '8px',
              marginBottom: '20px',
              cursor: 'pointer'
            }}>
              <input
                type="checkbox"
                checked={explicitConsentGranted}
                onChange={(e) => setExplicitConsentGranted(e.target.checked)}
                style={{ marginTop: '3px' }}
              />
              <span>
                I grant explicit authorization to transmit the {selectedSnippets.length} selected message(s) to the AI assistant solely for this prompt turn.
              </span>
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                onClick={() => { setShowContextModal(false); setSelectedSnippets([]); setExplicitConsentGranted(false); }}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={selectedSnippets.length > 0 && !explicitConsentGranted}
                onClick={() => setShowContextModal(false)}
                className="btn-primary"
              >
                Attach {selectedSnippets.length} snippet{selectedSnippets.length === 1 ? '' : 's'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
