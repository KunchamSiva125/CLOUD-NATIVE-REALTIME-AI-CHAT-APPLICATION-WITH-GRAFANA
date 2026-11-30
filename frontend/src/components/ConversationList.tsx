import React, { useState, useEffect } from 'react';
import { Plus, Search, Users, User as UserIcon, X, Pin, MessageSquare, Mail, Phone, Loader2, Check, UserPlus } from 'lucide-react';
import { Conversation, User } from '../types';
import { api } from '../services/api';

interface ConversationListProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onCreateConversation: (type: 'DIRECT' | 'GROUP', title: string, memberIds: string[]) => Promise<void>;
  availableUsers: User[];
  currentUserId: string;
  typingMap?: Record<string, string>;
}

export const ConversationList: React.FC<ConversationListProps> = ({
  conversations,
  activeConversationId,
  onSelectConversation,
  onCreateConversation,
  availableUsers,
  currentUserId,
  typingMap
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'UNREAD' | 'GROUPS'>('ALL');
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('chatmee_pinned_convs');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState<'DIRECT' | 'GROUP'>('DIRECT');
  const [newTitle, setNewTitle] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<User[]>([]);
  const [contactSearchQuery, setContactSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Character-by-character debounced contact search (by email, mobile number, or name)
  useEffect(() => {
    if (!showModal) {
      setContactSearchQuery('');
      setSearchResults([]);
      setSelectedUserIds([]);
      setSelectedUsers([]);
      setIsSearching(false);
      return;
    }

    const query = contactSearchQuery.trim();
    if (!query) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const results = await api.searchUsers(query);
        // Exclude current user from search results
        setSearchResults(results.filter((u) => u.id !== currentUserId));
      } catch (e) {
        console.error('Contact search error', e);
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [contactSearchQuery, showModal, currentUserId]);

  // Toggle Pinned
  const togglePin = (convId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPinnedIds((prev) => {
      const next = prev.includes(convId) ? prev.filter((id) => id !== convId) : [...prev, convId];
      try {
        localStorage.setItem('chatmee_pinned_convs', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Helper to look up other user in direct conversation
  const getDirectUserPresence = (conv: Conversation): User | undefined => {
    if (conv.type !== 'DIRECT') return undefined;
    const otherId = conv.memberIds.find((id) => id !== currentUserId) || conv.memberIds[0];
    return availableUsers.find((u) => u.id === otherId);
  };

  const getConversationTitle = (conv: Conversation): string => {
    if (conv.type === 'DIRECT') {
      const directUser = getDirectUserPresence(conv);
      if (directUser?.displayName) return directUser.displayName;
    }
    return conv.title || 'Direct Chat';
  };

  // Filter conversations
  const filteredConversations = conversations
    .filter((c) => {
      // Search filter
      const title = getConversationTitle(c);
      const matchesSearch =
        title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.lastMessageText && c.lastMessageText.toLowerCase().includes(searchQuery.toLowerCase()));
      if (!matchesSearch) return false;

      // Tab filter
      if (activeFilter === 'GROUPS') {
        return c.type === 'GROUP';
      }
      if (activeFilter === 'UNREAD') {
        return c.id !== activeConversationId;
      }
      return true;
    })
    .sort((a, b) => {
      // Pinned conversations always on top
      const isAPinned = pinnedIds.includes(a.id);
      const isBPinned = pinnedIds.includes(b.id);
      if (isAPinned && !isBPinned) return -1;
      if (!isAPinned && isBPinned) return 1;
      // Then by last message timestamp
      const timeA = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
      const timeB = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
      return timeB - timeA;
    });

  const handleStartConversation = async (directUser?: User) => {
    const userToDirect = directUser || selectedUsers[0];
    if (modalType === 'DIRECT') {
      if (!userToDirect) return;
      const targetUserId = userToDirect.id;
      const existing = conversations.find(
        (c) => c.type === 'DIRECT' && c.memberIds.includes(targetUserId)
      );
      if (existing) {
        onSelectConversation(existing.id);
        setShowModal(false);
        setNewTitle('');
        setSelectedUserIds([]);
        setSelectedUsers([]);
        return;
      }
      setIsSubmitting(true);
      try {
        await onCreateConversation('DIRECT', userToDirect.displayName, [targetUserId]);
        setShowModal(false);
        setNewTitle('');
        setSelectedUserIds([]);
        setSelectedUsers([]);
      } catch (e) {
        console.error('Failed to create conversation', e);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Group Chat mode
    if (selectedUserIds.length === 0 || !newTitle.trim()) return;
    setIsSubmitting(true);
    try {
      await onCreateConversation('GROUP', newTitle.trim(), selectedUserIds);
      setShowModal(false);
      setNewTitle('');
      setSelectedUserIds([]);
      setSelectedUsers([]);
    } catch (e) {
      console.error('Failed to create group conversation', e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleUserSelection = (user: User) => {
    if (modalType === 'DIRECT') {
      setSelectedUserIds([user.id]);
      setSelectedUsers([user]);
    } else {
      setSelectedUserIds((prev) =>
        prev.includes(user.id) ? prev.filter((uid) => uid !== user.id) : [...prev, user.id]
      );
      setSelectedUsers((prev) =>
        prev.some((u) => u.id === user.id) ? prev.filter((u) => u.id !== user.id) : [...prev, user]
      );
    }
  };

  return (
    <div
      style={{
        width: '350px',
        maxWidth: '100%',
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--bg-sidebar)',
        backdropFilter: 'blur(32px)',
        WebkitBackdropFilter: 'blur(32px)',
        borderRight: '1px solid var(--border-subtle)',
        position: 'relative',
        zIndex: 10,
        flexShrink: 0
      }}
    >
      {/* Panel Header */}
      <div
        style={{
          padding: '16px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--border-subtle)',
          background: 'var(--bg-sidebar)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <h2
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '1.25rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
              letterSpacing: '-0.015em'
            }}
          >
            Chats
          </h2>
          <span
            className="tabular-nums"
            style={{
              fontSize: '0.72rem',
              padding: '2px 6px',
              borderRadius: 'var(--radius-xs)',
              background: 'var(--bg-surface-active)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-secondary)',
              fontWeight: 500
            }}
          >
            {conversations.length}
          </span>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="btn-primary"
          style={{ padding: '6px 12px', fontSize: '0.82rem' }}
        >
          <Plus size={14} /> New Chat
        </button>
      </div>

      {/* Search Input with Clear Button */}
      <div style={{ padding: '12px 14px 6px' }}>
        <div style={{ position: 'relative' }}>
          <Search
            size={15}
            color="var(--text-muted)"
            style={{ position: 'absolute', left: '12px', top: '11px', pointerEvents: 'none' }}
          />
          <input
            type="text"
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input-field"
            style={{
              paddingLeft: '34px',
              paddingRight: searchQuery ? '32px' : '12px',
              height: '36px',
              fontSize: '0.84rem'
            }}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              style={{
                position: 'absolute',
                right: '10px',
                top: '9px',
                background: 'transparent',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs: All, Unread, Groups */}
      <div style={{ display: 'flex', gap: '6px', padding: '6px 14px 10px' }}>
        <button
          type="button"
          onClick={() => setActiveFilter('ALL')}
          className={`conversation-filter-pill ${activeFilter === 'ALL' ? 'active' : ''}`}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => setActiveFilter('UNREAD')}
          className={`conversation-filter-pill ${activeFilter === 'UNREAD' ? 'active' : ''}`}
        >
          Unread
          <span
            style={{
              width: '5px',
              height: '5px',
              borderRadius: '50%',
              background: 'var(--color-primary-accent)'
            }}
          />
        </button>
        <button
          type="button"
          onClick={() => setActiveFilter('GROUPS')}
          className={`conversation-filter-pill ${activeFilter === 'GROUPS' ? 'active' : ''}`}
        >
          Groups
        </button>
      </div>

      {/* Conversation List Items */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '6px 10px' }}>
        {filteredConversations.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '36px 14px',
              color: 'var(--text-muted)',
              fontSize: '0.84rem'
            }}
          >
            <MessageSquare size={22} color="var(--text-muted)" style={{ margin: '0 auto 8px', opacity: 0.6 }} />
            <p>No conversations found</p>
            <p style={{ fontSize: '0.76rem', marginTop: '4px' }}>Click "New Chat" to start messaging.</p>
          </div>
        ) : (
          filteredConversations.map((conv) => {
            const isActive = conv.id === activeConversationId;
            const isPinned = pinnedIds.includes(conv.id);
            const directUser = getDirectUserPresence(conv);
            const convTitle = getConversationTitle(conv);
            const initial = convTitle ? convTitle.trim().charAt(0).toUpperCase() : '?';

            return (
              <div
                key={conv.id}
                onClick={() => onSelectConversation(conv.id)}
                className={`conversation-item-atelier ${isActive ? 'active-item' : ''}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '9px 11px',
                  borderRadius: 'var(--radius-md)',
                  marginBottom: '4px',
                  cursor: 'pointer',
                  background: isActive ? 'var(--bg-surface-active)' : 'transparent',
                  border: isActive ? '1px solid var(--border-medium)' : '1px solid transparent',
                  boxShadow: 'none',
                  transition: 'var(--transition-smooth)',
                  position: 'relative'
                }}
              >
                {/* Avatar with status or group style */}
                <div style={{ position: 'relative', flexShrink: 0 }}>
                  <div
                    className="avatar"
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: 'var(--radius-md)',
                      background: conv.type === 'GROUP'
                        ? 'var(--bg-surface-active)'
                        : 'var(--bg-surface-active)',
                      border: '1px solid var(--border-subtle)',
                      boxShadow: 'none',
                      color: 'var(--text-primary)',
                      fontWeight: 600,
                      fontSize: '0.9rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {conv.type === 'GROUP' ? (
                      <Users size={18} color="var(--text-secondary)" />
                    ) : (
                      initial || <UserIcon size={18} color="var(--text-secondary)" />
                    )}
                  </div>

                  {/* Online Presence Status Indicator for direct chat */}
                  {directUser && (
                    <span
                      className={`status-dot status-${(directUser.status || 'ONLINE').toLowerCase()}`}
                      style={{
                        position: 'absolute',
                        bottom: '-2px',
                        right: '-2px',
                        border: '2px solid var(--bg-sidebar)'
                      }}
                    />
                  )}
                </div>

                {/* Content Details */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '3px'
                    }}
                  >
                    <span
                      style={{
                        fontWeight: 600,
                        fontSize: '0.94rem',
                        color: isActive ? '#ffffff' : 'var(--text-primary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        letterSpacing: '-0.01em',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      {convTitle}
                      {isPinned && (
                        <Pin
                          size={12}
                          color="var(--color-away)"
                          style={{ fill: 'var(--color-away)' }}
                        />
                      )}
                    </span>
                    {conv.lastMessageAt && (
                      <span
                        className="tabular-nums"
                        style={{
                          fontSize: '0.72rem',
                          color: isActive ? 'var(--text-primary)' : 'var(--text-muted)'
                        }}
                      >
                        {new Date(conv.lastMessageAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <p
                      style={{
                        fontSize: '0.82rem',
                        color: typingMap?.[conv.id] ? '#10b981' : (isActive ? 'rgba(255, 255, 255, 0.85)' : 'var(--text-secondary)'),
                        fontWeight: typingMap?.[conv.id] ? 600 : 400,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        lineHeight: '1.3',
                        maxWidth: '200px'
                      }}
                    >
                      {typingMap?.[conv.id] ? `${typingMap[conv.id]} is typing...` : (conv.lastMessageText || 'No messages yet')}
                    </p>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {/* Quick Pin Toggle Button */}
                      <button
                        onClick={(e) => togglePin(conv.id, e)}
                        title={isPinned ? 'Unpin chat' : 'Pin chat to top'}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: isPinned ? '#fbbf24' : 'var(--text-muted)',
                          cursor: 'pointer',
                          padding: '2px',
                          display: 'flex',
                          alignItems: 'center',
                          opacity: isPinned ? 1 : 0.4
                        }}
                      >
                        <Pin size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* New Conversation Modal */}
      {showModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(5, 8, 16, 0.75)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 100,
          padding: '16px'
        }}>
          <div
            className="glass-panel"
            style={{
              width: '460px',
              maxWidth: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              padding: '22px',
              background: 'var(--bg-cards)',
              borderRadius: 'var(--radius-xl)',
              border: '1px solid var(--border-subtle)',
              boxShadow: 'var(--shadow-elevation-3)'
            }}
          >
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
              <div>
                <h3 style={{ fontSize: '1.18rem', fontWeight: 600, fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
                  Start New Conversation
                </h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Search by email address or mobile number
                </p>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="btn-icon"
                style={{ width: '32px', height: '32px', padding: 0 }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Type selector: Direct Message vs Group Chat */}
            <div style={{
              display: 'flex',
              background: 'var(--bg-surface)',
              padding: '3px',
              borderRadius: 'var(--radius-md)',
              marginBottom: '16px',
              border: '1px solid var(--border-subtle)'
            }}>
              <button
                type="button"
                onClick={() => {
                  setModalType('DIRECT');
                  setSelectedUserIds([]);
                  setSelectedUsers([]);
                }}
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '7px 12px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.84rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                  border: 'none',
                  background: modalType === 'DIRECT' ? 'var(--color-primary-accent)' : 'transparent',
                  color: modalType === 'DIRECT' ? '#ffffff' : 'var(--text-secondary)',
                  transition: 'var(--transition-smooth)'
                }}
              >
                <UserIcon size={15} /> Direct Message
              </button>
              <button
                type="button"
                onClick={() => {
                  setModalType('GROUP');
                  setSelectedUserIds([]);
                  setSelectedUsers([]);
                }}
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '7px 12px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.84rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                  border: 'none',
                  background: modalType === 'GROUP' ? 'var(--color-primary-accent)' : 'transparent',
                  color: modalType === 'GROUP' ? '#ffffff' : 'var(--text-secondary)',
                  transition: 'var(--transition-smooth)'
                }}
              >
                <Users size={15} /> Group Chat
              </button>
            </div>

            {/* Group title field (if GROUP) */}
            {modalType === 'GROUP' && (
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  Group Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Engineering Team, Sprint Alpha"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="input-field"
                  style={{ height: '40px', fontSize: '0.88rem' }}
                />
              </div>
            )}

            {/* Selected group members chips */}
            {modalType === 'GROUP' && selectedUsers.length > 0 && (
              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
                  Selected Members ({selectedUsers.length})
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', maxHeight: '70px', overflowY: 'auto' }}>
                  {selectedUsers.map((user) => (
                    <span
                      key={user.id}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '3px 10px',
                        borderRadius: 'var(--radius-full)',
                        background: 'rgba(99, 102, 241, 0.16)',
                        border: '1px solid rgba(99, 102, 241, 0.35)',
                        fontSize: '0.78rem',
                        color: '#ffffff'
                      }}
                    >
                      {user.displayName}
                      <button
                        type="button"
                        onClick={() => toggleUserSelection(user)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--text-secondary)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          padding: 0
                        }}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Search Contact Input Field (Character by Character Filtering) */}
            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                {modalType === 'DIRECT' ? 'Search Contact' : 'Add Members'}
              </label>
              <div style={{ position: 'relative' }}>
                <Search
                  size={16}
                  style={{
                    position: 'absolute',
                    left: '14px',
                    top: '12px',
                    color: 'var(--text-muted)',
                    pointerEvents: 'none'
                  }}
                />
                <input
                  type="text"
                  placeholder="Type email address or mobile number..."
                  value={contactSearchQuery}
                  onChange={(e) => setContactSearchQuery(e.target.value)}
                  autoFocus
                  className="input-field"
                  style={{
                    paddingLeft: '40px',
                    paddingRight: contactSearchQuery ? '36px' : '12px',
                    height: '42px',
                    fontSize: '0.88rem'
                  }}
                />
                {isSearching ? (
                  <Loader2
                    size={16}
                    className="animate-spin"
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '13px',
                      color: 'var(--color-primary-accent)'
                    }}
                  />
                ) : contactSearchQuery ? (
                  <button
                    type="button"
                    onClick={() => setContactSearchQuery('')}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '10px',
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '4px'
                    }}
                  >
                    <X size={14} />
                  </button>
                ) : null}
              </div>
            </div>

            {/* Contact Results / Dynamic Filtered List */}
            <div style={{ flex: 1, minHeight: '160px', maxHeight: '220px', overflowY: 'auto', marginBottom: '18px' }}>
              {/* State 1: When user has not typed anything */}
              {!contactSearchQuery.trim() ? (
                <div style={{
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '24px 16px',
                  textAlign: 'center',
                  color: 'var(--text-muted)'
                }}>
                  <div style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    background: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '10px',
                    color: 'var(--text-secondary)'
                  }}>
                    <UserPlus size={20} />
                  </div>
                  <p style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>
                    Find people by email or mobile
                  </p>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', maxWidth: '280px', lineHeight: '1.4' }}>
                    Type an email address or mobile phone number to find contacts securely.
                  </p>
                </div>
              ) : isSearching ? (
                /* State 2: Searching */
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', fontSize: '0.85rem', gap: '8px' }}>
                  <Loader2 size={16} className="animate-spin" />
                  Searching contacts...
                </div>
              ) : searchResults.length === 0 ? (
                /* State 3: No matches found */
                <div style={{
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '24px 16px',
                  textAlign: 'center',
                  color: 'var(--text-muted)'
                }}>
                  <p style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>
                    No contacts found
                  </p>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', maxWidth: '280px' }}>
                    No matching user found for "{contactSearchQuery}". Verify the email address or phone number.
                  </p>
                </div>
              ) : (
                /* State 4: Filtered Search Results */
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {searchResults.map((user) => {
                    const isSelected = selectedUserIds.includes(user.id);
                    return (
                      <div
                        key={user.id}
                        onClick={() => toggleUserSelection(user)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '10px 14px',
                          borderRadius: 'var(--radius-md)',
                          background: isSelected ? 'var(--color-primary-subtle)' : 'var(--bg-surface)',
                          border: isSelected ? '1px solid var(--color-primary-accent)' : '1px solid var(--border-subtle)',
                          cursor: 'pointer',
                          transition: 'var(--transition-smooth)'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div
                            className="avatar"
                            style={{
                              width: '36px',
                              height: '36px',
                              fontSize: '0.85rem',
                              background: 'var(--bg-surface-active)',
                              color: 'var(--text-primary)',
                              border: '1px solid var(--border-subtle)'
                            }}
                          >
                            {user.displayName ? user.displayName.charAt(0).toUpperCase() : '?'}
                          </div>
                          <div>
                            <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                              {user.displayName}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                              {user.email && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                  <Mail size={11} /> {user.email}
                                </span>
                              )}
                              {user.verifiedPhone && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                  <Phone size={11} /> {user.verifiedPhone}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {isSelected ? (
                            <div style={{
                              width: '24px',
                              height: '24px',
                              borderRadius: '50%',
                              background: 'var(--color-primary-accent)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#ffffff'
                            }}>
                              <Check size={14} />
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (modalType === 'DIRECT') {
                                  handleStartConversation(user);
                                } else {
                                  toggleUserSelection(user);
                                }
                              }}
                              className="btn-secondary"
                              style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                            >
                              {modalType === 'DIRECT' ? 'Chat' : 'Add'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bottom Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: '1px solid var(--border-subtle)', paddingTop: '16px' }}>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="btn-secondary"
                style={{ padding: '8px 16px', fontSize: '0.85rem' }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  isSubmitting ||
                  selectedUserIds.length === 0 ||
                  (modalType === 'GROUP' && !newTitle.trim())
                }
                onClick={() => handleStartConversation()}
                className="btn-primary"
                style={{
                  padding: '8px 20px',
                  fontSize: '0.85rem',
                  opacity: (selectedUserIds.length > 0 && (modalType === 'DIRECT' || newTitle.trim())) ? 1 : 0.5,
                  cursor: (selectedUserIds.length > 0 && (modalType === 'DIRECT' || newTitle.trim())) ? 'pointer' : 'not-allowed'
                }}
              >
                {isSubmitting
                  ? 'Starting...'
                  : modalType === 'DIRECT'
                  ? 'Start Conversation'
                  : `Create Group (${selectedUserIds.length})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
