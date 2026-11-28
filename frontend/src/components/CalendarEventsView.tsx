import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Plus,
  Trash2,
  Download,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Send,
  Users
} from 'lucide-react';
import { CalendarEvent, Conversation, ScheduledMessage } from '../types';
import { calendarService } from '../services/calendarService';
import { api } from '../services/api';

interface CalendarEventsViewProps {
  conversations: Conversation[];
  onOpenConversation?: (conversationId: string) => void;
}

export const CalendarEventsView: React.FC<CalendarEventsViewProps> = ({
  conversations,
  onOpenConversation
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'events' | 'scheduled'>('events');
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [selectedDateFilter, setSelectedDateFilter] = useState<string | null>(null);

  // Calendar Month Navigation
  const [currentMonth, setCurrentMonth] = useState<Date>(() => {
    // Default to current date (or November 2026 based on sample messages)
    return new Date();
  });

  // Scheduled Messages State
  const [scheduledList, setScheduledList] = useState<ScheduledMessage[]>([]);
  const [selectedConvId, setSelectedConvId] = useState('');
  const [schedText, setSchedText] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [isSubmittingSched, setIsSubmittingSched] = useState(false);

  // Manual Event Creation Modal
  const [showAddEventModal, setShowAddEventModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');
  const [newVenue, setNewVenue] = useState('');
  const [newNotes, setNewNotes] = useState('');

  // Subscribe to live calendarService events
  useEffect(() => {
    const unsubscribe = calendarService.subscribe((updatedEvents) => {
      setEvents(updatedEvents);
    });
    return () => unsubscribe();
  }, []);

  // Load Scheduled Messages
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

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedText.trim() || !selectedConvId || !scheduledAt) return;

    const isoTime = new Date(scheduledAt).toISOString();
    setIsSubmittingSched(true);
    try {
      const created = await api.scheduleMessage(selectedConvId, schedText.trim(), isoTime);
      setScheduledList((prev) => [created, ...prev]);
      setSchedText('');
      setScheduledAt('');
    } catch (e) {
      console.error('Failed to schedule message', e);
      alert('Could not schedule message. Please verify scheduled date/time is in the future.');
    } finally {
      setIsSubmittingSched(false);
    }
  };

  const handleCancelScheduled = async (id: string) => {
    try {
      await api.cancelScheduledMessage(id);
      setScheduledList((prev) => prev.filter((m) => m.id !== id));
    } catch (e) {
      console.error('Failed to cancel scheduled message', e);
    }
  };

  const handleAddCustomEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDate) return;

    const parsed = new Date(newDate);
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayName = !isNaN(parsed.getTime()) ? dayNames[parsed.getDay()] : 'Event Day';

    const event: CalendarEvent = {
      id: `evt-custom-${Date.now()}`,
      title: newTitle.trim(),
      description: newNotes.trim() || undefined,
      startDate: newDate,
      dateDisplay: newDate,
      day: dayName,
      time: newTime.trim() || 'All Day',
      venue: newVenue.trim() || undefined,
      createdAt: new Date().toISOString(),
      isDismissed: false
    };

    calendarService.addEvent(event);
    setShowAddEventModal(false);
    setNewTitle('');
    setNewDate('');
    setNewTime('');
    setNewVenue('');
    setNewNotes('');
  };

  // Calendar Grid Calculations
  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const days: Array<{ dayNum: number; dateStr: string; hasEvents: boolean; eventsCount: number }> = [];

    // Blank slots for previous month padding
    for (let i = 0; i < firstDayIndex; i++) {
      days.push({ dayNum: 0, dateStr: '', hasEvents: false, eventsCount: 0 });
    }

    // Days of current month
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const matching = events.filter((e) => e.startDate && e.startDate.startsWith(dateStr));
      days.push({
        dayNum: d,
        dateStr,
        hasEvents: matching.length > 0,
        eventsCount: matching.length
      });
    }

    return days;
  }, [currentMonth, events]);

  const filteredEvents = useMemo(() => {
    if (!selectedDateFilter) return events;
    return events.filter((e) => e.startDate && e.startDate.startsWith(selectedDateFilter));
  }, [events, selectedDateFilter]);

  const handlePrevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  const monthYearLabel = currentMonth.toLocaleString('default', { month: 'long', year: 'numeric' });

  return (
    <div style={{ flex: 1, height: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-canvas)', overflowY: 'auto' }}>
      {/* Top Header */}
      <div style={{ padding: '24px 32px 18px', borderBottom: '1px solid var(--border-subtle)', background: 'var(--bg-surface-card)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, rgba(37, 99, 235, 0.2), rgba(168, 85, 247, 0.2))',
                color: 'var(--color-primary-accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid var(--border-medium)'
              }}>
                <CalendarIcon size={20} />
              </div>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Calendar & Events
              </h2>
            </div>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              Dates, schedules, and events detected in group chats automatically sync here with reminders.
            </p>
          </div>

          {/* Tab Pill Switcher & Add Button */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              display: 'flex',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '8px',
              padding: '3px'
            }}>
              <button
                onClick={() => setActiveSubTab('events')}
                style={{
                  padding: '6px 14px',
                  fontSize: '0.82rem',
                  fontWeight: activeSubTab === 'events' ? 600 : 500,
                  borderRadius: '6px',
                  border: 'none',
                  background: activeSubTab === 'events' ? 'var(--color-primary-accent)' : 'transparent',
                  color: activeSubTab === 'events' ? '#ffffff' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                Events & Reminders ({events.length})
              </button>
              <button
                onClick={() => setActiveSubTab('scheduled')}
                style={{
                  padding: '6px 14px',
                  fontSize: '0.82rem',
                  fontWeight: activeSubTab === 'scheduled' ? 600 : 500,
                  borderRadius: '6px',
                  border: 'none',
                  background: activeSubTab === 'scheduled' ? 'var(--color-primary-accent)' : 'transparent',
                  color: activeSubTab === 'scheduled' ? '#ffffff' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                Scheduled Messages ({scheduledList.length})
              </button>
            </div>

            {activeSubTab === 'events' && (
              <button
                onClick={() => setShowAddEventModal(true)}
                className="btn-primary"
                style={{ fontSize: '0.82rem', padding: '6px 14px', height: '36px' }}
              >
                <Plus size={15} />
                <span>New Event</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Body */}
      <div style={{ flex: 1, padding: '24px 32px' }}>
        {activeSubTab === 'events' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 380px) 1fr', gap: '24px' }}>
            {/* Left: Interactive Calendar Grid */}
            <div style={{
              background: 'var(--bg-surface-card)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '14px',
              padding: '20px',
              height: 'fit-content'
            }}>
              {/* Calendar Month Navigation Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  {monthYearLabel}
                </h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <button onClick={handlePrevMonth} className="btn-icon" style={{ padding: '5px' }} title="Previous Month">
                    <ChevronLeft size={16} />
                  </button>
                  <button onClick={handleNextMonth} className="btn-icon" style={{ padding: '5px' }} title="Next Month">
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>

              {/* Day of Week Labels */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px', textAlign: 'center', marginBottom: '8px' }}>
                {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                  <div key={d} style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-muted)', padding: '4px 0' }}>
                    {d}
                  </div>
                ))}
              </div>

              {/* Calendar Grid Cells */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px' }}>
                {calendarDays.map((item, idx) => {
                  if (item.dayNum === 0) {
                    return <div key={`blank-${idx}`} style={{ height: '36px' }} />;
                  }

                  const isSelected = selectedDateFilter === item.dateStr;

                  return (
                    <button
                      key={item.dateStr}
                      onClick={() => {
                        if (isSelected) {
                          setSelectedDateFilter(null);
                        } else {
                          setSelectedDateFilter(item.dateStr);
                        }
                      }}
                      style={{
                        height: '38px',
                        borderRadius: '8px',
                        border: isSelected
                          ? '1.5px solid var(--color-primary-accent)'
                          : item.hasEvents
                          ? '1px solid rgba(168, 85, 247, 0.4)'
                          : '1px solid transparent',
                        background: isSelected
                          ? 'var(--bg-surface-active)'
                          : item.hasEvents
                          ? 'rgba(37, 99, 235, 0.12)'
                          : 'transparent',
                        color: isSelected
                          ? 'var(--color-primary-accent)'
                          : item.hasEvents
                          ? '#93c5fd'
                          : 'var(--text-primary)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        position: 'relative',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <span style={{ fontSize: '0.84rem', fontWeight: item.hasEvents ? 700 : 400 }}>
                        {item.dayNum}
                      </span>
                      {item.hasEvents && (
                        <span style={{
                          width: '4px',
                          height: '4px',
                          borderRadius: '50%',
                          background: 'var(--color-primary-accent)',
                          marginTop: '2px'
                        }} />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Reset Date Filter Button */}
              {selectedDateFilter && (
                <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Filtering: {selectedDateFilter}
                  </span>
                  <button
                    onClick={() => setSelectedDateFilter(null)}
                    style={{ fontSize: '0.78rem', color: 'var(--color-primary-accent)', background: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 600 }}
                  >
                    Clear Filter
                  </button>
                </div>
              )}
            </div>

            {/* Right: Events Timeline List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  {selectedDateFilter ? `Events for ${selectedDateFilter}` : 'All Detected Events & Reminders'}
                </h3>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {filteredEvents.length} event{filteredEvents.length !== 1 ? 's' : ''} listed
                </span>
              </div>

              {filteredEvents.length === 0 ? (
                <div style={{
                  padding: '48px 20px',
                  background: 'var(--bg-surface-card)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '12px',
                  textAlign: 'center',
                  color: 'var(--text-muted)'
                }}>
                  <CalendarIcon size={32} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
                  <p style={{ fontSize: '0.9rem', margin: 0 }}>
                    {selectedDateFilter ? 'No events found on this date.' : 'No events detected in group chats yet.'}
                  </p>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    When dates or days are mentioned in messages, they will automatically populate here.
                  </p>
                </div>
              ) : (
                filteredEvents.map((evt) => (
                  <div
                    key={evt.id}
                    style={{
                      padding: '16px 20px',
                      background: 'var(--bg-surface-card)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '12px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{
                            fontSize: '0.66rem',
                            fontWeight: 700,
                            padding: '1px 6px',
                            borderRadius: '4px',
                            background: 'rgba(37, 99, 235, 0.2)',
                            color: '#93c5fd',
                            letterSpacing: '0.04em'
                          }}>
                            EVENT
                          </span>
                          <h4 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                            {evt.title}
                          </h4>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '6px', fontSize: '0.82rem', color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <CalendarIcon size={14} color="var(--color-primary-accent)" />
                            {evt.dateDisplay} ({evt.day || 'Scheduled'})
                          </span>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Clock size={14} color="var(--color-primary-accent)" />
                            {evt.time || 'All Day'}
                          </span>
                          {evt.venue && (
                            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <MapPin size={14} color="var(--color-primary-accent)" />
                              {evt.venue}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Source Conversation Pill */}
                      {evt.sourceConversationTitle && (
                        <span style={{
                          fontSize: '0.72rem',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          background: 'var(--bg-surface)',
                          color: 'var(--text-muted)',
                          border: '1px solid var(--border-subtle)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          whiteSpace: 'nowrap'
                        }}>
                          <Users size={12} /> {evt.sourceConversationTitle}
                        </span>
                      )}
                    </div>

                    {evt.description && (
                      <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.5, margin: 0 }}>
                        {evt.description}
                      </p>
                    )}

                    {/* Actions Bar */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)' }}>
                      {evt.sourceConversationId && onOpenConversation && (
                        <button
                          onClick={() => onOpenConversation(evt.sourceConversationId!)}
                          className="btn-secondary"
                          style={{ fontSize: '0.78rem', padding: '4px 10px', height: '30px', gap: '4px' }}
                          title="Open original chat"
                        >
                          <MessageSquare size={13} />
                          <span>Open Chat</span>
                        </button>
                      )}

                      <button
                        onClick={() => calendarService.downloadIcsFile(evt)}
                        className="btn-secondary"
                        style={{ fontSize: '0.78rem', padding: '4px 10px', height: '30px', gap: '4px' }}
                        title="Export standard .ics file for Google / Apple Calendar"
                      >
                        <Download size={13} />
                        <span>Export .ICS</span>
                      </button>

                      <button
                        onClick={() => calendarService.deleteEvent(evt.id)}
                        className="btn-icon"
                        style={{ width: '30px', height: '30px', color: '#f87171' }}
                        title="Delete event"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          /* Scheduled Messages Sub-Tab */
          <div style={{ maxWidth: '720px', margin: '0 auto' }}>
            {/* Schedule New Message Form */}
            <form
              onSubmit={handleScheduleSubmit}
              style={{
                padding: '20px 24px',
                marginBottom: '24px',
                background: 'var(--bg-surface-card)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '14px',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2)'
              }}
            >
              <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '14px', color: 'var(--text-primary)' }}>
                Schedule a new automated message
              </h3>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    Target Conversation
                  </label>
                  <select
                    value={selectedConvId}
                    onChange={(e) => setSelectedConvId(e.target.value)}
                    className="input-field"
                    style={{ height: '38px', background: 'var(--bg-surface)' }}
                  >
                    {conversations.map((c) => (
                      <option key={c.id} value={c.id} style={{ background: '#10121a', color: '#ffffff' }}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    Dispatch Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="input-field"
                    style={{ height: '38px', colorScheme: 'dark' }}
                    required
                  />
                </div>
              </div>

              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  Message Content
                </label>
                <textarea
                  value={schedText}
                  onChange={(e) => setSchedText(e.target.value)}
                  placeholder="Type the message to be dispatched automatically at the scheduled time..."
                  className="input-field"
                  rows={3}
                  style={{ resize: 'vertical' }}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="submit"
                  disabled={isSubmittingSched}
                  className="btn-primary"
                  style={{ padding: '8px 18px', fontSize: '0.84rem' }}
                >
                  <Send size={14} />
                  <span>{isSubmittingSched ? 'Scheduling...' : 'Schedule Message'}</span>
                </button>
              </div>
            </form>

            {/* Existing Scheduled Messages Queue */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>
                Pending Dispatch Queue ({scheduledList.length})
              </h3>

              {scheduledList.length === 0 ? (
                <div style={{ padding: '32px 20px', background: 'var(--bg-surface-card)', border: '1px solid var(--border-subtle)', borderRadius: '12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                  No messages currently scheduled for dispatch.
                </div>
              ) : (
                scheduledList.map((msg) => (
                  <div
                    key={msg.id}
                    style={{
                      padding: '14px 18px',
                      background: 'var(--bg-surface-card)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '10px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 500 }}>
                        "{msg.text}"
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                        <Clock size={12} color="var(--color-primary-accent)" />
                        <span>Deliver At: {new Date(msg.scheduledAt).toLocaleString()}</span>
                        <span className="badge" style={{ fontSize: '0.66rem' }}>{msg.status}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleCancelScheduled(msg.id)}
                      className="btn-icon"
                      style={{ color: '#f87171' }}
                      title="Cancel scheduled dispatch"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Manual New Event Modal */}
      {showAddEventModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(5, 7, 12, 0.75)',
          backdropFilter: 'blur(12px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 80,
          padding: '16px'
        }}>
          <form
            onSubmit={handleAddCustomEvent}
            style={{
              width: '100%',
              maxWidth: '460px',
              background: 'var(--bg-surface-elevated)',
              border: '1px solid var(--border-medium)',
              borderRadius: '16px',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.7)',
              padding: '24px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Add Calendar Event
              </h3>
              <button type="button" onClick={() => setShowAddEventModal(false)} className="btn-icon">
                ✕
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Event Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. Project Review Meeting"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="input-field"
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                    Date
                  </label>
                  <input
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="input-field"
                    style={{ colorScheme: 'dark' }}
                    required
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                    Time
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 5:30 PM"
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Venue / Location
                </label>
                <input
                  type="text"
                  placeholder="e.g. R-Block, Room 204 or Online"
                  value={newVenue}
                  onChange={(e) => setNewVenue(e.target.value)}
                  className="input-field"
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Notes & Details
                </label>
                <textarea
                  placeholder="Optional details, guidelines or instructions..."
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  className="input-field"
                  rows={2}
                  style={{ resize: 'vertical' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" onClick={() => setShowAddEventModal(false)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Save Event
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
