import React, { useState } from 'react';
import { Search, Users } from 'lucide-react';
import { api } from '../services/api';
import { Conversation, Message } from '../types';

interface GlobalSearchPanelProps {
  onSelectConversation: (id: string) => void;
}

export const GlobalSearchPanel: React.FC<GlobalSearchPanelProps> = ({ onSelectConversation }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ conversations: Conversation[]; messages: Message[] }>({ conversations: [], messages: [] });
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    try {
      const data = await api.globalSearch(query.trim());
      setResults(data);
    } catch (e) {
      console.error('Search failed', e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ flex: 1, padding: '24px 32px', overflowY: 'auto', background: 'var(--bg-canvas)' }}>
      <div style={{ maxWidth: '720px', margin: '0 auto' }}>
        <div style={{ marginBottom: '24px' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-primary)' }}>
            <Search size={22} color="var(--color-primary-accent)" /> Global search
          </h2>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Search conversations and messages within your authorized channels.
          </p>
        </div>

        <form onSubmit={handleSearch} style={{ display: 'flex', gap: '8px', marginBottom: '24px' }}>
          <input
            type="text"
            placeholder="Search keywords, topics, decisions..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="input-field"
            style={{ height: '40px', flex: 1 }}
          />
          <button type="submit" disabled={!query.trim() || loading} className="btn-primary" style={{ padding: '0 20px', height: '40px' }}>
            {loading ? 'Searching...' : 'Search'}
          </button>
        </form>

        {/* Results */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Matching Conversations */}
          {results.conversations.length > 0 && (
            <div>
              <h3 style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '8px', color: 'var(--text-secondary)' }}>
                Conversations ({results.conversations.length})
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {results.conversations.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => onSelectConversation(c.id)}
                    style={{
                      padding: '12px 14px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      cursor: 'pointer',
                      background: 'var(--bg-surface-card)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '8px',
                      transition: 'var(--transition-fast)'
                    }}
                  >
                    <div style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '8px',
                      background: 'var(--bg-surface-active)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--text-secondary)'
                    }}>
                      <Users size={18} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{c.title}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{c.memberIds.length} members</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Matching Messages */}
          {results.messages.length > 0 && (
            <div>
              <h3 style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '8px', color: 'var(--text-secondary)' }}>
                Messages ({results.messages.length})
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {results.messages.map((m) => (
                  <div
                    key={m.id}
                    onClick={() => onSelectConversation(m.conversationId)}
                    style={{
                      padding: '12px 14px',
                      cursor: 'pointer',
                      background: 'var(--bg-surface-card)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '8px',
                      transition: 'var(--transition-fast)'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: '4px' }}>
                      <span style={{ fontWeight: 600, color: 'var(--color-primary-accent)' }}>{m.senderName}</span>
                      <span className="tabular-nums">{new Date(m.createdAt).toLocaleDateString()}</span>
                    </div>
                    <div style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                      {m.text}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {query && !loading && results.conversations.length === 0 && results.messages.length === 0 && (
            <div style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              No messages or conversations match "{query}".
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
