import { describe, it, expect } from 'vitest';
import { OutboxItem } from '../types';

describe('Offline Outbox Queue Contract', () => {
  it('correctly structures outbox item with unique clientMessageId', () => {
    const item: OutboxItem = {
      clientMessageId: 'client-test-uuid-1234',
      conversationId: 'conv-100',
      text: 'Offline draft message',
      createdAt: new Date().toISOString(),
      status: 'QUEUED_OFFLINE',
      retryCount: 0
    };

    expect(item.clientMessageId).toBe('client-test-uuid-1234');
    expect(item.status).toBe('QUEUED_OFFLINE');
    expect(item.conversationId).toBe('conv-100');
    expect(item.retryCount).toBe(0);
  });

  it('transitions through sending and sent states', () => {
    let item: OutboxItem = {
      clientMessageId: 'client-test-uuid-5678',
      conversationId: 'conv-100',
      text: 'Message in flight',
      createdAt: new Date().toISOString(),
      status: 'QUEUED_OFFLINE',
      retryCount: 0
    };

    // Simulate sending
    item = { ...item, status: 'SENDING' };
    expect(item.status).toBe('SENDING');

    // Simulate server acknowledgement
    item = { ...item, status: 'SENT' };
    expect(item.status).toBe('SENT');
  });
});
