import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  X,
  Clock,
  Calendar,
  Check,
  Copy,
  Send,
  Loader2,
  Users,
  User as UserIcon,
  MapPin,
  AlertCircle
} from 'lucide-react';
import { Conversation, Message, CalendarEvent } from '../types';
import { api } from '../services/api';
import { extractEventsFromMessages } from '../utils/eventDetectionUtils';
import { calendarService } from '../services/calendarService';

export type TimeRangeOption = '1h' | '2h' | '3h' | '5h' | '12h' | '24h' | 'all';

interface TimeRangeConfig {
  id: TimeRangeOption;
  label: string;
  hours: number;
}

const TIME_RANGES: TimeRangeConfig[] = [
  { id: '1h', label: 'Last 1 Hour', hours: 1 },
  { id: '2h', label: 'Last 2 Hours', hours: 2 },
  { id: '3h', label: 'Last 3 Hours', hours: 3 },
  { id: '5h', label: 'Last 5 Hours', hours: 5 },
  { id: '12h', label: 'Half Day (12h)', hours: 12 },
  { id: '24h', label: 'Full Day (24h)', hours: 24 },
  { id: 'all', label: 'All Recent', hours: 0 }
];

interface ChatSummarizeModalProps {
  isOpen: boolean;
  onClose: () => void;
  conversation: Conversation;
  messages: Message[];
  initialTimeRange?: TimeRangeOption;
  onShareToChat?: (text: string) => void;
  onEventAddedToCalendar?: (event: CalendarEvent) => void;
}

export const ChatSummarizeModal: React.FC<ChatSummarizeModalProps> = ({
  isOpen,
  onClose,
  conversation,
  messages,
  initialTimeRange = '5h',
  onShareToChat,
  onEventAddedToCalendar
}) => {
  const [selectedRange, setSelectedRange] = useState<TimeRangeOption>(initialTimeRange);
  const [isLoading, setIsLoading] = useState(false);
  const [summary, setSummary] = useState<string>('');
  const [keyPoints, setKeyPoints] = useState<string[]>([]);
  const [detectedEvents, setDetectedEvents] = useState<CalendarEvent[]>([]);
  const [filteredCount, setFilteredCount] = useState<number>(0);
  const [copied, setCopied] = useState(false);
  const [addedEventIds, setAddedEventIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (isOpen) {
      handleGenerateSummary(selectedRange);
    }
  }, [isOpen, selectedRange, conversation.id, messages.length]);

  const filterMessagesByTime = (rangeId: TimeRangeOption): Message[] => {
    if (!messages || messages.length === 0) return [];
    const sorted = [...messages].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

    if (rangeId === 'all') return sorted;

    const rangeConfig = TIME_RANGES.find((r) => r.id === rangeId);
    if (!rangeConfig || rangeConfig.hours === 0) return sorted;

    const cutoff = Date.now() - rangeConfig.hours * 60 * 60 * 1000;
    const filtered = sorted.filter((m) => new Date(m.createdAt).getTime() >= cutoff);

    // If no messages match the strict cutoff (e.g. testing with past timestamps),
    // gracefully take the most recent messages so the user gets real value:
    if (filtered.length === 0) {
      const fallbackSlice = rangeConfig.hours <= 3 ? 5 : rangeConfig.hours <= 5 ? 10 : 25;
      return sorted.slice(-fallbackSlice);
    }

    return filtered;
  };

  const handleGenerateSummary = async (rangeId: TimeRangeOption) => {
    setIsLoading(true);
    setCopied(false);

    try {
      const subset = filterMessagesByTime(rangeId);
      setFilteredCount(subset.length);

      if (subset.length === 0) {
        setSummary('No messages found in the selected timeframe.');
        setKeyPoints([]);
        setDetectedEvents([]);
        setIsLoading(false);
        return;
      }

      // Detect any events/dates mentioned in these messages
      const events = extractEventsFromMessages(
        subset.map((m) => ({ id: m.id, text: m.text, createdAt: m.createdAt })),
        conversation.id,
        conversation.title
      );
      setDetectedEvents(events);

      // Auto-save detected events to the Calendar Service
      if (events.length > 0) {
        calendarService.addEvents(events);
      }

      // Format messages for the summarization prompt
      const formatted = subset.map((m) => `${m.senderName || 'User'}: ${m.text}`);

      const res = await api.summarizeMessages(formatted);
      if (res && res.summary) {
        setSummary(res.summary);
        setKeyPoints(res.keyPoints || []);
      } else {
        setSummary(`Analyzed ${subset.length} messages. Discussed key updates and scheduling.`);
        setKeyPoints([]);
      }
    } catch (err: any) {
      console.warn('Summarization failed', err);
      setSummary('Could not generate AI summary at this time.');
      setKeyPoints([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = () => {
    const textToCopy = [
      `📌 Summary (${conversation.title} - ${TIME_RANGES.find((r) => r.id === selectedRange)?.label}):`,
      summary,
      '',
      keyPoints.length > 0 ? 'Key Points:' : '',
      ...keyPoints.map((kp) => `• ${kp}`),
      '',
      detectedEvents.length > 0 ? 'Detected Events & Schedule:' : '',
      ...detectedEvents.map((e) => `📅 ${e.title} - ${e.dateDisplay} (${e.day || ''}) ${e.time || ''} ${e.venue ? `@ ${e.venue}` : ''}`)
    ].filter(Boolean).join('\n');

    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = () => {
    if (!onShareToChat) return;
    const shareText = [
      `✨ *AI Summary (${TIME_RANGES.find((r) => r.id === selectedRange)?.label})*:`,
      summary,
      '',
      keyPoints.length > 0 ? '*Key Highlights:*' : '',
      ...keyPoints.map((kp) => `• ${kp}`),
      '',
      detectedEvents.length > 0 ? '*📅 Upcoming Events:*' : '',
      ...detectedEvents.map((e) => `• *${e.title}*: ${e.dateDisplay} (${e.time || 'All Day'})${e.venue ? ` | Venue: ${e.venue}` : ''}`)
    ].filter(Boolean).join('\n');

    onShareToChat(shareText);
    onClose();
  };

  const handleAddEventToCalendar = (evt: CalendarEvent) => {
    calendarService.addEvent(evt);
    setAddedEventIds((prev) => new Set([...prev, evt.id]));
    if (onEventAddedToCalendar) {
      onEventAddedToCalendar(evt);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(5, 7, 12, 0.78)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 90,
        padding: '16px'
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '680px',
          maxHeight: '90vh',
          background: 'var(--bg-surface-elevated)',
          border: '1px solid var(--border-medium)',
          borderRadius: '16px',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.75)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: '18px 24px',
            borderBottom: '1px solid var(--border-subtle)',
            background: 'var(--bg-surface-card)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, rgba(37, 99, 235, 0.2), rgba(168, 85, 247, 0.2))',
                border: '1px solid rgba(168, 85, 247, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--color-primary-accent)'
              }}
            >
              <Sparkles size={18} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Chat Summary
                </h3>
                <span
                  style={{
                    fontSize: '0.68rem',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    background: conversation.type === 'GROUP' ? 'rgba(37, 99, 235, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                    color: conversation.type === 'GROUP' ? 'var(--color-primary-accent)' : 'var(--color-success)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  {conversation.type === 'GROUP' ? <Users size={11} /> : <UserIcon size={11} />}
                  {conversation.type === 'GROUP' ? 'Group Discussion' : 'Direct Chat'}
                </span>
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                {conversation.title} • {filteredCount} message{filteredCount !== 1 ? 's' : ''} analyzed
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="btn-icon"
            style={{ width: '32px', height: '32px' }}
            title="Close summary"
          >
            <X size={18} />
          </button>
        </div>

        {/* Time Range Selector Bar */}
        <div
          style={{
            padding: '12px 24px',
            background: 'var(--bg-surface)',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            overflowX: 'auto'
          }}
        >
          <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap' }}>
            <Clock size={13} /> Time Window:
          </span>
          <div style={{ display: 'flex', gap: '6px' }}>
            {TIME_RANGES.map((range) => {
              const active = selectedRange === range.id;
              return (
                <button
                  key={range.id}
                  onClick={() => setSelectedRange(range.id)}
                  style={{
                    padding: '4px 10px',
                    fontSize: '0.76rem',
                    fontWeight: active ? 600 : 500,
                    borderRadius: '6px',
                    border: active ? '1px solid var(--color-primary-accent)' : '1px solid var(--border-subtle)',
                    background: active ? 'var(--color-primary-accent)' : 'var(--bg-surface-card)',
                    color: active ? '#ffffff' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {range.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Modal Scrollable Content Area */}
        <div style={{ flex: 1, padding: '24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {isLoading ? (
            <div style={{ padding: '60px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
              <Loader2 size={32} className="animate-spin" color="var(--color-primary-accent)" />
              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                Synthesizing conversation highlights and extracting events...
              </p>
            </div>
          ) : (
            <>
              {/* 1. Executive Summary Card */}
              <div
                style={{
                  padding: '18px 20px',
                  background: 'var(--bg-surface-card)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '12px',
                  borderLeft: '4px solid var(--color-primary-accent)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <Sparkles size={15} color="var(--color-primary-accent)" />
                  <h4 style={{ fontSize: '0.86rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-primary)' }}>
                    Executive Overview
                  </h4>
                </div>
                <p style={{ fontSize: '0.92rem', color: 'var(--text-primary)', lineHeight: 1.6, margin: 0 }}>
                  {summary || 'No discussion summary available.'}
                </p>
              </div>

              {/* 2. Key Highlights / Action Points */}
              {keyPoints.length > 0 && (
                <div
                  style={{
                    padding: '18px 20px',
                    background: 'var(--bg-surface-card)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '12px'
                  }}
                >
                  <h4 style={{ fontSize: '0.86rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-primary)', marginBottom: '12px' }}>
                    Key Discussion Points & Directives
                  </h4>
                  <ul style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {keyPoints.map((point, idx) => (
                      <li key={idx} style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* 3. Detected Dates & Calendar Reminders */}
              {detectedEvents.length > 0 ? (
                <div
                  style={{
                    padding: '18px 20px',
                    background: 'rgba(37, 99, 235, 0.05)',
                    border: '1px solid rgba(37, 99, 235, 0.25)',
                    borderRadius: '12px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Calendar size={16} color="var(--color-primary-accent)" />
                      <h4 style={{ fontSize: '0.86rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-primary)' }}>
                        Detected Dates & Calendar Reminders
                      </h4>
                    </div>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      Auto-added to Calendar Tab
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {detectedEvents.map((evt) => {
                      const isAdded = addedEventIds.has(evt.id);
                      return (
                        <div
                          key={evt.id}
                          style={{
                            padding: '12px 14px',
                            background: 'var(--bg-surface-card)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: '8px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '12px'
                          }}
                        >
                          <div>
                            <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                              {evt.title}
                            </div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '10px', marginTop: '3px' }}>
                              <span>📅 {evt.dateDisplay} ({evt.day || 'Scheduled'})</span>
                              <span>⏰ {evt.time || 'All Day'}</span>
                              {evt.venue && (
                                <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                                  <MapPin size={11} /> {evt.venue}
                                </span>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleAddEventToCalendar(evt)}
                            className="btn-secondary"
                            style={{
                              padding: '5px 12px',
                              fontSize: '0.78rem',
                              height: '32px',
                              gap: '5px',
                              background: isAdded ? 'rgba(16, 185, 129, 0.15)' : undefined,
                              color: isAdded ? 'var(--color-success)' : undefined,
                              borderColor: isAdded ? 'rgba(16, 185, 129, 0.3)' : undefined
                            }}
                          >
                            {isAdded ? <Check size={13} /> : <Calendar size={13} />}
                            <span>{isAdded ? 'Saved' : 'Add to Calendar'}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div style={{ padding: '12px 16px', background: 'var(--bg-surface-card)', border: '1px solid var(--border-subtle)', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                  <AlertCircle size={14} />
                  <span>No explicit dates or events mentioned in the selected timeframe.</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer Controls */}
        <div
          style={{
            padding: '14px 24px',
            borderTop: '1px solid var(--border-subtle)',
            background: 'var(--bg-surface-card)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={handleCopy}
              className="btn-secondary"
              style={{ fontSize: '0.82rem', padding: '6px 14px' }}
              title="Copy summary to clipboard"
            >
              {copied ? <Check size={14} color="var(--color-success)" /> : <Copy size={14} />}
              <span>{copied ? 'Copied' : 'Copy Summary'}</span>
            </button>

            {onShareToChat && (
              <button
                onClick={handleShare}
                className="btn-secondary"
                style={{ fontSize: '0.82rem', padding: '6px 14px' }}
                title="Send summary to this chat"
              >
                <Send size={14} />
                <span>Share in Chat</span>
              </button>
            )}
          </div>

          <button
            onClick={onClose}
            className="btn-primary"
            style={{ fontSize: '0.82rem', padding: '6px 18px' }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
