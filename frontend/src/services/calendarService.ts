import { CalendarEvent } from '../types';

const STORAGE_KEY = 'chatmee_calendar_events_v2';
const DISMISSED_REMINDERS_KEY = 'chatmee_dismissed_reminders_v2';

type CalendarListener = (events: CalendarEvent[]) => void;

class CalendarService {
  private events: CalendarEvent[] = [];
  private dismissedIds: Set<string> = new Set();
  private listeners: Set<CalendarListener> = new Set();

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        this.events = JSON.parse(stored);
      }
      const dismissed = localStorage.getItem(DISMISSED_REMINDERS_KEY);
      if (dismissed) {
        this.dismissedIds = new Set(JSON.parse(dismissed));
      }
    } catch (e) {
      console.warn('Failed to load calendar events from storage', e);
      this.events = [];
    }
  }

  private saveToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.events));
      localStorage.setItem(DISMISSED_REMINDERS_KEY, JSON.stringify([...this.dismissedIds]));
    } catch (e) {
      console.warn('Failed to save calendar events to storage', e);
    }
    this.notifyListeners();
  }

  private notifyListeners() {
    this.listeners.forEach((listener) => {
      try {
        listener([...this.events]);
      } catch (e) {
        console.error('Error in calendar listener', e);
      }
    });
  }

  subscribe(listener: CalendarListener): () => void {
    this.listeners.add(listener);
    listener([...this.events]);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getEvents(): CalendarEvent[] {
    return [...this.events];
  }

  getEventsForConversation(conversationId: string): CalendarEvent[] {
    return this.events.filter((e) => e.sourceConversationId === conversationId);
  }

  getActiveReminderForConversation(conversationId: string): CalendarEvent | null {
    const list = this.events.filter(
      (e) => e.sourceConversationId === conversationId && !this.dismissedIds.has(e.id)
    );
    if (list.length === 0) return null;
    // Return latest created or closest date (most recently added is at index 0)
    return list[0];
  }

  addEvent(event: CalendarEvent): boolean {
    const existingIndex = this.events.findIndex(
      (e) => (e.id && e.id === event.id) || (e.title === event.title && e.startDate === event.startDate)
    );

    if (existingIndex !== -1) {
      // Update existing
      this.events[existingIndex] = { ...this.events[existingIndex], ...event };
    } else {
      this.events.unshift(event);
    }

    this.saveToStorage();
    return true;
  }

  addEvents(newEvents: CalendarEvent[]): number {
    let count = 0;
    for (const evt of newEvents) {
      const exists = this.events.some(
        (e) => (e.id && e.id === evt.id) || (e.title === evt.title && e.startDate === evt.startDate)
      );
      if (!exists) {
        this.events.unshift(evt);
        count++;
      }
    }
    if (count > 0) {
      this.saveToStorage();
    }
    return count;
  }

  dismissReminder(eventId: string) {
    this.dismissedIds.add(eventId);
    this.saveToStorage();
  }

  deleteEvent(eventId: string) {
    this.events = this.events.filter((e) => e.id !== eventId);
    this.dismissedIds.delete(eventId);
    this.saveToStorage();
  }

  /**
   * Generates and downloads a standard RFC 5545 iCalendar (.ics) file
   */
  downloadIcsFile(event: CalendarEvent) {
    const startIso = event.startDate ? event.startDate.replace(/-/g, '') : '20261128';
    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Chatmee//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      `UID:${event.id}@chatmee.local`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
      `DTSTART;VALUE=DATE:${startIso}`,
      `SUMMARY:${event.title.replace(/\n/g, ' ')}`,
      `DESCRIPTION:${(event.description || '').replace(/\n/g, '\\n')}`,
      event.venue ? `LOCATION:${event.venue.replace(/\n/g, ' ')}` : '',
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR'
    ].filter(Boolean).join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${event.title.toLowerCase().replace(/[^a-z0-9]/g, '-')}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}

export const calendarService = new CalendarService();
