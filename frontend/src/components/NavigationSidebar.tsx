import React from 'react';
import {
  MessageSquare, Sparkles, CheckSquare, Calendar, Search, Settings,
  Wifi, WifiOff, KeyRound, Bot, Sun, Moon, Users, UserCheck, Archive, Bell, Activity
} from 'lucide-react';
import { User } from '../types';

export type NavTabType = 'chats' | 'contacts' | 'groups' | 'ai' | 'tasks' | 'scheduled' | 'archived' | 'notifications' | 'search' | 'admin';

interface NavigationSidebarProps {
  activeTab: NavTabType;
  setActiveTab: (tab: NavTabType) => void;
  currentUser: User | null;
  onOpenSettings: () => void;
  onOpenAuth?: () => void;
  isOnline: boolean;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  unreadCount?: number;
  isMobile?: boolean;
}

export const NavigationSidebar: React.FC<NavigationSidebarProps> = ({
  activeTab,
  setActiveTab,
  currentUser,
  onOpenSettings,
  onOpenAuth,
  isOnline,
  theme,
  onToggleTheme,
  unreadCount = 0,
  isMobile = false
}) => {
  const getNavItemStyle = (tab: NavTabType) => ({
    width: '40px',
    height: '40px',
    borderRadius: 'var(--radius-md)',
    border: activeTab === tab ? '1px solid var(--border-medium)' : '1px solid transparent',
    background: activeTab === tab ? 'var(--bg-surface-active)' : 'transparent',
    color: activeTab === tab ? 'var(--color-primary-accent)' : 'var(--text-secondary)',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative' as const,
    transition: 'var(--transition-smooth)'
  });

  return (
    <>
      {/* Desktop / Tablet Vertical Sidebar */}
      {!isMobile && (
        <aside
          style={{
            width: '68px',
            height: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 0',
            background: 'var(--bg-deepest)',
            borderRight: '1px solid var(--border-subtle)',
            zIndex: 30,
            flexShrink: 0
          }}
        >
          {/* Top Section: Logo & Primary Nav */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', width: '100%' }}>
            {/* Logo */}
            <div
              onClick={() => setActiveTab('chats')}
              title="Chatmee Workspace"
              style={{
                width: '40px',
                height: '40px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--color-primary-accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                cursor: 'pointer',
                transition: 'var(--transition-smooth)'
              }}
            >
              <Bot size={20} color="#ffffff" />
            </div>

            {/* Core Navigation Items */}
            <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '100%', alignItems: 'center' }}>
              {/* 1. All Conversations */}
              <button
                title="Chats"
                onClick={() => setActiveTab('chats')}
                style={getNavItemStyle('chats')}
              >
                <MessageSquare size={19} />
                {unreadCount > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '4px',
                      right: '4px',
                      minWidth: '15px',
                      height: '15px',
                      borderRadius: 'var(--radius-xs)',
                      background: 'var(--color-primary-accent)',
                      color: '#ffffff',
                      fontSize: '0.62rem',
                      fontFamily: 'var(--font-mono)',
                      fontWeight: 600,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '0 3px'
                    }}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* 2. Direct Contacts */}
              <button
                title="Contacts"
                onClick={() => setActiveTab('contacts')}
                style={getNavItemStyle('contacts')}
              >
                <UserCheck size={20} />
              </button>

              {/* 3. Groups */}
              <button
                title="Groups"
                onClick={() => setActiveTab('groups')}
                style={getNavItemStyle('groups')}
              >
                <Users size={20} />
              </button>

              {/* 4. AI Assistant */}
              <button
                title="AI Assistant"
                onClick={() => setActiveTab('ai')}
                style={getNavItemStyle('ai')}
              >
                <Sparkles size={20} />
              </button>

              {/* 5. Tasks */}
              <button
                title="Tasks"
                onClick={() => setActiveTab('tasks')}
                style={getNavItemStyle('tasks')}
              >
                <CheckSquare size={20} />
              </button>

              {/* 6. Calendar & Events */}
              <button
                title="Calendar & Event Reminders"
                onClick={() => setActiveTab('scheduled')}
                style={getNavItemStyle('scheduled')}
              >
                <Calendar size={20} />
              </button>

              {/* 7. Archived Chats */}
              <button
                title="Archived"
                onClick={() => setActiveTab('archived')}
                style={getNavItemStyle('archived')}
              >
                <Archive size={20} />
              </button>

              {/* 8. Notifications */}
              <button
                title="Notifications"
                onClick={() => setActiveTab('notifications')}
                style={getNavItemStyle('notifications')}
              >
                <Bell size={20} />
              </button>

              {/* 9. Global Search */}
              <button
                title="Search"
                onClick={() => setActiveTab('search')}
                style={getNavItemStyle('search')}
              >
                <Search size={20} />
              </button>

              {/* 10. Admin & Monitoring (Grafana + Prometheus) */}
              <button
                title="Admin & Platform Monitoring"
                onClick={() => setActiveTab('admin')}
                style={getNavItemStyle('admin')}
              >
                <Activity size={20} />
              </button>
            </nav>
          </div>

          {/* Bottom Section: Theme Switcher, Network, Settings, and User Profile */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', width: '100%' }}>
            {/* Theme Switcher */}
            <button
              onClick={onToggleTheme}
              title={`Switch to ${theme === 'dark' ? 'Light Mode' : 'Dark Mode'}`}
              className="btn-icon"
              style={{
                width: '36px',
                height: '36px',
                borderRadius: 'var(--radius-md)',
                color: 'var(--text-secondary)'
              }}
            >
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            {/* Network Sync Status Indicator */}
            <div
              title={isOnline ? 'Network Connected' : 'Offline'}
              style={{
                width: '28px',
                height: '28px',
                borderRadius: 'var(--radius-sm)',
                background: isOnline ? 'rgba(34, 197, 94, 0.1)' : 'rgba(244, 63, 94, 0.1)',
                color: isOnline ? 'var(--color-online)' : 'var(--color-dnd)',
                border: isOnline ? '1px solid rgba(34, 197, 94, 0.25)' : '1px solid rgba(244, 63, 94, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              {isOnline ? <Wifi size={13} /> : <WifiOff size={13} />}
            </div>

            {/* Auth Modal Trigger */}
            {onOpenAuth && (
              <button
                title="Sign In / Register"
                onClick={onOpenAuth}
                className="btn-icon"
                style={{ width: '36px', height: '36px', borderRadius: 'var(--radius-md)' }}
              >
                <KeyRound size={17} />
              </button>
            )}

            {/* Settings Button */}
            <button
              title="Settings"
              onClick={onOpenSettings}
              className="btn-icon"
              style={{ width: '36px', height: '36px', borderRadius: 'var(--radius-md)' }}
            >
              <Settings size={18} />
            </button>

            {/* User Profile Avatar */}
            <div
              onClick={onOpenSettings}
              title={`${currentUser?.displayName || 'User'} — Settings`}
              className="avatar"
              style={{
                width: '36px',
                height: '36px',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.9rem',
                cursor: 'pointer',
                border: '1px solid var(--border-subtle)'
              }}
            >
              {currentUser?.displayName ? currentUser.displayName.charAt(0).toUpperCase() : 'U'}
              <span className={`status-dot status-${(currentUser?.status || 'ONLINE').toLowerCase()}`} />
            </div>
          </div>
        </aside>
      )}

      {/* Mobile Bottom Navigation Bar */}
      {isMobile && (
        <div className="mobile-bottom-nav">
          <button
            onClick={() => setActiveTab('chats')}
            className={activeTab === 'chats' ? 'active-nav-item' : ''}
            title="Chats"
          >
            <MessageSquare size={19} />
            <span>Chats</span>
          </button>

          <button
            onClick={() => setActiveTab('contacts')}
            className={activeTab === 'contacts' ? 'active-nav-item' : ''}
            title="Contacts"
          >
            <UserCheck size={19} />
            <span>Contacts</span>
          </button>

          <button
            onClick={() => setActiveTab('groups')}
            className={activeTab === 'groups' ? 'active-nav-item' : ''}
            title="Groups"
          >
            <Users size={19} />
            <span>Groups</span>
          </button>

          <button
            onClick={() => setActiveTab('ai')}
            className={activeTab === 'ai' ? 'active-nav-item' : ''}
            title="AI"
          >
            <Sparkles size={19} />
            <span>AI</span>
          </button>

          <button
            onClick={() => setActiveTab('search')}
            className={activeTab === 'search' ? 'active-nav-item' : ''}
            title="Search"
          >
            <Search size={19} />
            <span>Search</span>
          </button>

          <button
            onClick={onOpenSettings}
            title="Settings"
          >
            <Settings size={19} />
            <span>Settings</span>
          </button>
        </div>
      )}
    </>
  );
};
