import React, { useState, useEffect } from 'react';
import { Calendar, Plus, Clock, Trash2 } from 'lucide-react';
import { ScheduledMessage, Conversation } from '../types';
import { api } from '../services/api';

interface ScheduledMessagesDrawerProps {
  conversations: Conversation[];
}

export const ScheduledMessagesDrawer: React.FC<ScheduledMessagesDrawerProps> = ({ conversations }) => {
  const [scheduledList, setScheduledList] = useState<ScheduledMessage[]>([]);
  const [selectedConvId, setSelectedConvId] = useState('');
  const [text, setText] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadScheduled();
    if (conversations.length > 0 && !selectedConvId) {
      setSelectedConvId(conversations[0].id);
    }
  }, [conversations]);

  const loadScheduled = async () => {
    try {
      const data = await api.getScheduledMessages();
      setScheduledList(data);
    } catch (e) {
      console.error('Failed to load scheduled messages', e);
    }
  };

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !selectedConvId || !scheduledAt) return;

    // Convert local datetime to ISO string
    const isoTime = new Date(scheduledAt).toISOString();
    setIsSubmitting(true);
    try {
      const created = await api.scheduleMessage(selectedConvId, text.trim(), isoTime);
      setScheduledList((prev) => [created, ...prev]);
      setText('');
      setScheduledAt('');
    } catch (e) {
      console.error('Failed to schedule message', e);
      alert('Could not schedule message. Ensure the scheduled time is in the future.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = async (id: string) => {
    try {
      await api.cancelScheduledMessage(id);
      setScheduledList((prev) => prev.filter((m) => m.id !== id));
    } catch (e) {
      console.error('Failed to cancel scheduled message', e);
    }
  };

  return (
    <div style={{ flex: 1, padding: '24px 32px', overflowY: 'auto', background: 'var(--bg-canvas)' }}>
      <div style={{ maxWidth: '720px', margin: '0 auto' }}>
        <div style={{ marginBottom: '24px' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-primary)' }}>
            <Calendar size={22} color="var(--color-primary-accent)" /> Scheduled messages
          </h2>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Compose messages to be delivered at an exact future time. The backend periodic engine dispatches them automatically.
          </p>
        </div>

        {/* Schedule New Message Form */}
        <form
          onSubmit={handleSchedule}
          style={{
            padding: '18px 20px',
            marginBottom: '24px',
            background: 'var(--bg-surface-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '12px'
          }}
        >
          <h3 style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '14px', color: 'var(--text-primary)' }}>Schedule a new message</h3>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                Target conversation
              </label>
              <select
                value={selectedConvId}
                onChange={(e) => setSelectedConvId(e.target.value)}
                className="input-field"
                style={{ height: '38px' }}
              >
                {conversations.map((c) => (
                  <option key={c.id} value={c.id} style={{ background: '#10121a' }}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                Delivery time
              </label>
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="input-field"
                style={{ height: '38px' }}
                required
              />
            </div>
          </div>

          <div style={{ marginBottom: '14px' }}>
            <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Message text
            </label>
            <textarea
              rows={3}
              placeholder="Type message to be sent later..."
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="input-field"
              style={{ resize: 'none' }}
              required
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="submit"
              disabled={isSubmitting || !text.trim() || !scheduledAt}
              className="btn-primary"
              style={{ height: '38px' }}
            >
              <Plus size={16} /> {isSubmitting ? 'Scheduling...' : 'Schedule message'}
            </button>
          </div>
        </form>

        {/* Existing Scheduled Messages */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h3 style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Upcoming queue</h3>
          {scheduledList.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              No messages currently scheduled.
            </div>
          ) : (
            scheduledList.map((item) => (
              <div
                key={item.id}
                style={{
                  padding: '14px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: 'var(--bg-surface-card)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '8px'
                }}
              >
                <div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--text-primary)', marginBottom: '4px' }}>
                    "{item.text}"
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Clock size={13} /> Scheduled for: {new Date(item.scheduledAt).toLocaleString()}
                    </span>
                    <span>• Status: <strong style={{ color: item.status === 'SENT' ? 'var(--color-success)' : 'var(--color-warning)' }}>{item.status.toLowerCase()}</strong></span>
                  </div>
                </div>

                {item.status === 'SCHEDULED' && (
                  <button
                    onClick={() => handleCancel(item.id)}
                    className="btn-icon"
                    title="Cancel scheduled message"
                    style={{ color: '#ef4444' }}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
