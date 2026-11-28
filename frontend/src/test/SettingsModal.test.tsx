import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SettingsModal } from '../components/SettingsModal';

describe('SettingsModal Component', () => {
  const dummyUser = {
    id: 'user-1',
    firstName: 'Alice',
    lastName: 'Smith',
    displayName: 'Alice Smith',
    email: 'alice@chatmee.app',
    verifiedPhone: '+14155552671',
    status: 'ONLINE' as const,
    readReceiptsEnabled: true,
    typingIndicatorsEnabled: true
  };

  it('renders all 8 settings categories in navigation sidebar', () => {
    const onClose = vi.fn();
    const onSwitchUser = vi.fn();
    const onUpdatePresence = vi.fn();
    const onTogglePrivacy = vi.fn();
    const setTheme = vi.fn();
    const onLogout = vi.fn();

    render(
      <SettingsModal
        currentUser={dummyUser}
        onClose={onClose}
        onSwitchUser={onSwitchUser}
        onUpdatePresence={onUpdatePresence}
        onTogglePrivacy={onTogglePrivacy}
        theme="dark"
        setTheme={setTheme}
        onLogout={onLogout}
      />
    );

    expect(screen.getByRole('button', { name: /Linked devices/i })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Account/i })[0]).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Privacy & safety/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Chat history/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Appearance/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Notifications/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Language/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Accessibility/i })).toBeInTheDocument();
  });

  it('navigates to Linked Devices category', async () => {
    const onClose = vi.fn();
    render(
      <SettingsModal
        currentUser={dummyUser}
        onClose={onClose}
        onSwitchUser={vi.fn()}
        onUpdatePresence={vi.fn()}
        onTogglePrivacy={vi.fn()}
        theme="dark"
        setTheme={vi.fn()}
        onLogout={vi.fn()}
      />
    );

    const devicesTab = screen.getByRole('button', { name: /Linked devices/i });
    fireEvent.click(devicesTab);

    expect(screen.getByText(/Sign Out Other Devices/i)).toBeInTheDocument();
  });

  it('navigates to Privacy & Safety category', async () => {
    const onClose = vi.fn();
    render(
      <SettingsModal
        currentUser={dummyUser}
        onClose={onClose}
        onSwitchUser={vi.fn()}
        onUpdatePresence={vi.fn()}
        onTogglePrivacy={vi.fn()}
        theme="dark"
        setTheme={vi.fn()}
        onLogout={vi.fn()}
      />
    );

    const privacyTab = screen.getByRole('button', { name: /Privacy & safety/i });
    fireEvent.click(privacyTab);

    expect(screen.getByText(/Read Receipts \(Blue double checks\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Blocked Accounts/i)).toBeInTheDocument();
    expect(screen.getByText(/Allow AI Assistant to reference conversation history/i)).toBeInTheDocument();
  });

  it('navigates to Accessibility category with WCAG AA options', async () => {
    const onClose = vi.fn();
    render(
      <SettingsModal
        currentUser={dummyUser}
        onClose={onClose}
        onSwitchUser={vi.fn()}
        onUpdatePresence={vi.fn()}
        onTogglePrivacy={vi.fn()}
        theme="dark"
        setTheme={vi.fn()}
        onLogout={vi.fn()}
      />
    );

    const a11yTab = screen.getByRole('button', { name: /Accessibility/i });
    fireEvent.click(a11yTab);

    expect(screen.getByText(/High Contrast Mode \(WCAG 2\.2 AA Compliance\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Reduced Motion \(Minimize UI Transitions\)/i)).toBeInTheDocument();
  });
});
