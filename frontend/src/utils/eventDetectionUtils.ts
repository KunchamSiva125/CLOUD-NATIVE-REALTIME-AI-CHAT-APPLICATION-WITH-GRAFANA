import { CalendarEvent } from '../types';

const MONTH_NAMES = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december'
];

const MONTH_ABBRS = [
  'jan', 'feb', 'mar', 'apr', 'may', 'jun',
  'jul', 'aug', 'sep', 'oct', 'nov', 'dec'
];

const DAY_NAMES = [
  'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'
];

/**
 * Parses dates, days, times, titles, and venues from freeform chat messages.
 */
export function detectEventsFromMessage(
  text: string,
  conversationId?: string,
  conversationTitle?: string,
  messageId?: string
): CalendarEvent[] {
  if (!text || text.trim().length < 5) return [];

  const events: CalendarEvent[] = [];
  const clean = text.replace(/[\r\n]+/g, ' ');

  // Look for dates like:
  // "28 November", "28 Nov", "28th November", "November 28", "28/11/2026", "2026-11-28", "Sunday, 29 November"
  const dateRegex = /\b(?:(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sun|Mon|Tue|Wed|Thu|Fri|Sat)[,\s]+)?(?:(\d{1,2})(?:st|nd|rd|th)?[\s]+(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:[\s,]+(\d{4}))?|(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[\s]+(\d{1,2})(?:st|nd|rd|th)?(?:[\s,]+(\d{4}))?|(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4}))\b/gi;

  const matches = [...clean.matchAll(dateRegex)];
  if (matches.length === 0) {
    // Check if relative day words like "tomorrow", "this Friday", "next Monday" are present
    const relativeRegex = /\b(today|tomorrow|this\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|next\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/gi;
    const relMatches = [...clean.matchAll(relativeRegex)];
    if (relMatches.length === 0) return [];
  }

  // Extract Event Title
  let title = 'Upcoming Event';
  const titleKeywords = [
    'hackathon', 'meeting', 'review', 'exam', 'workshop', 'conference',
    'presentation', 'interview', 'dinner', 'breakfast', 'departure',
    'sync', 'demo', 'webinar', 'class', 'session', 'deadline', 'event'
  ];

  // Try to find a sentence or phrase with the keyword
  for (const kw of titleKeywords) {
    const kwRegex = new RegExp(`([^.!?\\n]*?\\b${kw}\\b[^.!?\\n]*)`, 'i');
    const kwMatch = clean.match(kwRegex);
    if (kwMatch && kwMatch[1]) {
      let candidate = kwMatch[1].trim();
      // Clean up leading polite words like "Dear Students, The "
      candidate = candidate.replace(/^(?:dear\s+[^,]+,\s*)?(?:the\s+)?/i, '');
      // Cut off at "will run", "will be held", "is scheduled", etc.
      const cutIdx = candidate.search(/\b(?:will run|will be|is scheduled|takes place|starts|begins)\b/i);
      if (cutIdx > 5) {
        candidate = candidate.substring(0, cutIdx).trim();
      }
      if (candidate.length > 3 && candidate.length < 120) {
        title = candidate.charAt(0).toUpperCase() + candidate.slice(1);
        break;
      }
    }
  }

  if (title === 'Upcoming Event' && conversationTitle) {
    title = `${conversationTitle} Discussion Event`;
  }

  // Extract Venue
  let venue: string | undefined = undefined;
  const venueRegex = /\b(?:venue|held at|held in|location|place)[:\s]+([^.,;\n]+(?:\s*(?:and|&)\s*[^.,;\n]+)?)/i;
  const venueMatch = clean.match(venueRegex);
  if (venueMatch && venueMatch[1]) {
    venue = venueMatch[1].replace(/^(?:the\s+)?(?:hackathon\s+)?(?:will\s+be\s+held\s+in\s+)/i, '').trim();
    if (venue.length > 50) venue = venue.substring(0, 50).trim();
  }

  // Extract Time (e.g. "5:30 PM", "10:30 AM", "12:00 noon", "7:00 AM to 8:00 AM")
  let timeStr = '';
  const timeRangeRegex = /\b(\d{1,2}(?::\d{2})?\s*(?:AM|PM|noon|am|pm))\s*(?:to|-|until)\s*(\d{1,2}(?::\d{2})?\s*(?:AM|PM|noon|am|pm))\b/i;
  const singleTimeRegex = /\b(\d{1,2}(?::\d{2})?\s*(?:AM|PM|noon|am|pm))\b/i;

  const timeRangeMatch = clean.match(timeRangeRegex);
  if (timeRangeMatch) {
    timeStr = `${timeRangeMatch[1]} - ${timeRangeMatch[2]}`;
  } else {
    const singleMatch = clean.match(singleTimeRegex);
    if (singleMatch) timeStr = singleMatch[1];
  }

  // Determine Primary Date & Day
  let dateDisplay = '';
  let dayName = '';
  let isoDate = new Date().toISOString().split('T')[0];

  if (matches.length > 0) {
    const m = matches[0];
    const explicitDay = m[1];
    let dayNum: number = 0;
    let monthName: string = '';
    let yearNum = new Date().getFullYear();

    if (m[2] && m[3]) {
      dayNum = parseInt(m[2], 10);
      monthName = m[3];
      if (m[4]) yearNum = parseInt(m[4], 10);
    } else if (m[5] && m[6]) {
      monthName = m[5];
      dayNum = parseInt(m[6], 10);
      if (m[7]) yearNum = parseInt(m[7], 10);
    } else if (m[8] && m[9]) {
      dayNum = parseInt(m[8], 10);
      const mIdx = parseInt(m[9], 10) - 1;
      monthName = MONTH_NAMES[mIdx] || 'November';
      if (m[10]) {
        yearNum = parseInt(m[10].length === 2 ? `20${m[10]}` : m[10], 10);
      }
    }

    const monthLower = monthName.toLowerCase();
    let monthIndex = MONTH_NAMES.indexOf(monthLower);
    if (monthIndex === -1) {
      monthIndex = MONTH_ABBRS.indexOf(monthLower);
    }
    if (monthIndex === -1) monthIndex = 10; // Default to Nov if unrecognized

    const parsedDate = new Date(yearNum, monthIndex, dayNum);
    isoDate = `${yearNum}-${String(monthIndex + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    dayName = explicitDay || DAY_NAMES[parsedDate.getDay()];
    dayName = dayName.charAt(0).toUpperCase() + dayName.slice(1);

    // If second date is mentioned (e.g. "from 28 November to 29 November")
    if (matches.length > 1) {
      const m2 = matches[1];
      const d2Num = m2[2] || m2[6] || m2[8];
      const m2Month = m2[3] || m2[5] || m2[9] || monthName;
      dateDisplay = `${dayNum} ${monthName.slice(0, 3)} - ${d2Num} ${m2Month.slice(0, 3)} ${yearNum}`;
    } else {
      dateDisplay = `${dayNum} ${monthName.slice(0, 3)} ${yearNum}`;
    }
  } else {
    // Relative day
    dateDisplay = 'Upcoming Schedule';
    dayName = 'Scheduled';
  }

  const eventId = `evt-${conversationId || 'gen'}-${messageId || Date.now()}-${isoDate}`;

  events.push({
    id: eventId,
    title,
    description: text.length > 250 ? text.substring(0, 247) + '...' : text,
    startDate: isoDate,
    dateDisplay,
    day: dayName,
    time: timeStr || 'All Day',
    venue,
    sourceConversationId: conversationId,
    sourceConversationTitle: conversationTitle || 'Chat',
    sourceMessageId: messageId,
    createdAt: new Date().toISOString(),
    isDismissed: false
  });

  return events;
}

/**
 * Scans a list of messages and aggregates unique calendar events.
 */
export function extractEventsFromMessages(
  messages: Array<{ id: string; text: string; createdAt?: string }>,
  conversationId?: string,
  conversationTitle?: string
): CalendarEvent[] {
  const allEvents: CalendarEvent[] = [];
  const seenKeys = new Set<string>();

  for (const msg of messages) {
    if (!msg.text) continue;
    const evts = detectEventsFromMessage(msg.text, conversationId, conversationTitle, msg.id);
    for (const evt of evts) {
      const key = `${evt.title}-${evt.startDate}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        allEvents.push(evt);
      }
    }
  }

  return allEvents;
}
