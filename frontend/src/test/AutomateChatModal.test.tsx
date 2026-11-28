import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AutomateChatModal } from '../components/AutomateChatModal';

describe('AutomateChatModal Component', () => {
  const dummyConv = {
    id: 'conv-101',
    type: 'DIRECT' as const,
    title: 'Bob Jones',
    memberIds: ['user-1', 'user-2'],
    createdBy: 'user-1',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  it('renders automation modes Mode A, B, and C', () => {
    const onClose = vi.fn();
    render(<AutomateChatModal conversation={dummyConv} isOpen={true} onClose={onClose} />);

    expect(screen.getByText(/Automate Chat/i)).toBeInTheDocument();
    expect(screen.getByText(/Target: Bob Jones/i)).toBeInTheDocument();
    expect(screen.getByText(/Mode A — Draft-Only/i)).toBeInTheDocument();
    expect(screen.getByText(/Mode B — Scoped Auto-Reply/i)).toBeInTheDocument();
    expect(screen.getByText(/Mode C — Delegated Conversation Agent/i)).toBeInTheDocument();
  });

  it('allows selecting Mode B and Mode C', () => {
    const onClose = vi.fn();
    render(<AutomateChatModal conversation={dummyConv} isOpen={true} onClose={onClose} />);

    const modeB = screen.getByText(/Mode B — Scoped Auto-Reply/i);
    fireEvent.click(modeB);
    expect(screen.getByText(/Replies automatically with clear disclosure tag/i)).toBeInTheDocument();

    const modeC = screen.getByText(/Mode C — Delegated Conversation Agent/i);
    fireEvent.click(modeC);
    expect(screen.getByText(/Conducts an ongoing conversation within approved boundary topics/i)).toBeInTheDocument();
  });

  it('renders topic controls and budget fields', () => {
    const onClose = vi.fn();
    render(<AutomateChatModal conversation={dummyConv} isOpen={true} onClose={onClose} />);

    expect(screen.getByText(/Approved Topics \(Comma-separated\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Topics \/ Actions to Avoid/i)).toBeInTheDocument();
    expect(screen.getByText(/Message Budget Limit/i)).toBeInTheDocument();
  });
});
