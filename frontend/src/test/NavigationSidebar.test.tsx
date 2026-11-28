import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { NavigationSidebar } from '../components/NavigationSidebar';

describe('NavigationSidebar', () => {
  it('renders navigation tabs and fires tab changes', () => {
    const setActiveTab = vi.fn();
    const onOpenSettings = vi.fn();

    render(
      <NavigationSidebar
        activeTab="chats"
        setActiveTab={setActiveTab}
        currentUser={{ id: '1', displayName: 'Alice', email: 'a@c.com', status: 'ONLINE', readReceiptsEnabled: true, typingIndicatorsEnabled: true }}
        onOpenSettings={onOpenSettings}
        isOnline={true}
        theme="dark"
        onToggleTheme={vi.fn()}
      />
    );

    const aiButton = screen.getByTitle(/AI Assistant/i);
    expect(aiButton).toBeInTheDocument();
    fireEvent.click(aiButton);
    expect(setActiveTab).toHaveBeenCalledWith('ai');

    const tasksButton = screen.getByTitle(/Tasks/i);
    fireEvent.click(tasksButton);
    expect(setActiveTab).toHaveBeenCalledWith('tasks');
  });
});
