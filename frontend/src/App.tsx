import React, { useState, useEffect, useRef } from 'react';
import { User, Conversation, Message, CallType, CallSignal } from './types';
import { api } from './services/api';
import { stompClient } from './services/stompClient';
import { outbox } from './services/outbox';
import { NavTabType, NavigationSidebar } from './components/NavigationSidebar';
import { ConversationList } from './components/ConversationList';
import { ChatArea } from './components/ChatArea';
import { CallModal } from './components/CallModal';
import { AiAssistantPanel } from './components/AiAssistantPanel';
import { TasksDrawer } from './components/TasksDrawer';
import { CalendarEventsView } from './components/CalendarEventsView';
import { GlobalSearchPanel } from './components/GlobalSearchPanel';
import { SettingsModal } from './components/SettingsModal';
import { AuthModal } from './components/AuthModal';
import { AdminDashboardView } from './components/AdminDashboardView';
import { PwaInstallPromptModal } from './components/PwaInstallPromptModal';
import { Users, Archive, Bell, MessageSquare, Plus, Search, Mail, Phone, Loader2, X, UserPlus } from 'lucide-react';

export const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [availableUsers, setAvailableUsers] = useState<User[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messagesMap, setMessagesMap] = useState<Record<string, Message[]>>({});
  const [activeTab, setActiveTab] = useState<NavTabType>('chats');
  const [showSettings, setShowSettings] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [contactsSearchQuery, setContactsSearchQuery] = useState('');
  const [contactsSearchResults, setContactsSearchResults] = useState<User[]>([]);
  const [isContactsSearching, setIsContactsSearching] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem('chatmee_theme');
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  // Real-Time WebRTC Call State
  const [activeCall, setActiveCall] = useState<{
    conversationId: string;
    callType: CallType;
    isIncoming: boolean;
    remoteUser: { id: string; displayName: string; avatarUrl?: string } | null;
    incomingOffer?: RTCSessionDescriptionInit | null;
  } | null>(null);

  // Real-Time Typing Indicators across all conversations
  const [typingMap, setTypingMap] = useState<Record<string, string>>({});

  // Mobile Detection
  const [isMobile, setIsMobile] = useState<boolean>(() => typeof window !== 'undefined' && window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleToggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('chatmee_theme', next);
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Multi-tab Session Sync and Auth Expiry Listener
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'chatmee_token' || e.key === 'chatmee_refresh_token') {
        const token = api.getToken();
        if (!token) {
          setCurrentUser(null);
          setShowAuthModal(true);
        } else if (!currentUser) {
          initAuthAndData();
        }
      }
    };

    const handleAuthExpired = () => {
      setShowAuthModal(true);
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('chatmee_auth_expired', handleAuthExpired);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('chatmee_auth_expired', handleAuthExpired);
    };
  }, [currentUser]);

  // Monitor network connectivity
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      outbox.flushOutbox();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Sync theme
  useEffect(() => {
    document.body.className = theme === 'dark' ? 'dark-theme' : 'light-theme';
    try {
      localStorage.setItem('chatmee_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Initial App Load & Production Authentication Verification
  useEffect(() => {
    initAuthAndData();
  }, []);

  const initAuthAndData = async () => {
    try {
      const existingToken = api.getToken();
      if (!existingToken) {
        setCurrentUser(null);
        setIsCheckingAuth(false);
        return;
      }
      const user = await api.getCurrentUser();
      setCurrentUser(user);
      await loadInitialData(user.id);
      stompClient.connect();
    } catch (e) {
      console.warn('Authentication token expired or session terminated:', e);
      api.setToken(null);
      api.setRefreshToken(null);
      setCurrentUser(null);
    } finally {
      setIsCheckingAuth(false);
    }
  };

  const loadInitialData = async (_userId: string) => {
    try {
      const convs = await api.getConversations();
      setConversations(convs);

      if (convs.length > 0 && !activeConversationId) {
        setActiveConversationId(convs[0].id);
        loadMessagesForConversation(convs[0].id);
      }
    } catch (e) {
      console.error('Failed to load initial data', e);
    }
  };

  // Live filtering search for Contacts tab (by email, mobile number, or name)
  useEffect(() => {
    const q = contactsSearchQuery.trim();
    if (!q) {
      setContactsSearchResults([]);
      setIsContactsSearching(false);
      return;
    }
    setIsContactsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.searchUsers(q);
        const filtered = res.filter((u) => u.id !== currentUser?.id);
        setContactsSearchResults(filtered);
        setAvailableUsers((prev) => {
          const existingIds = new Set(prev.map((u) => u.id));
          return [...prev, ...filtered.filter((u) => !existingIds.has(u.id))];
        });
      } catch (err) {
        console.error('Contacts search error', err);
        setContactsSearchResults([]);
      } finally {
        setIsContactsSearching(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [contactsSearchQuery, currentUser?.id]);

  const loadMessagesForConversation = async (convId: string) => {
    // 1. Instant Warm Cache Read: If no messages in state, try reading cached messages for 0ms render
    try {
      const cachedRaw = sessionStorage.getItem(`chatmee_cache_${convId}`);
      if (cachedRaw) {
        const cachedMessages = JSON.parse(cachedRaw);
        if (Array.isArray(cachedMessages) && cachedMessages.length > 0) {
          setMessagesMap((prev) => {
            if (!prev[convId] || prev[convId].length === 0) {
              return { ...prev, [convId]: cachedMessages };
            }
            return prev;
          });
        }
      }
    } catch (err) {
      // Ignore cache parse errors
    }

    try {
      const page = await api.getMessages(convId);
      // Reverse messages so oldest is first for rendering
      const sorted = [...(page.content || [])].reverse();

      // Check local outbox for pending messages in this conversation
      const pendingOutbox = await outbox.getPending(convId);
      const enrichedOutbox: Message[] = pendingOutbox.map((item) => ({
        id: item.clientMessageId,
        conversationId: item.conversationId,
        senderId: currentUser?.id || 'me',
        senderName: currentUser?.displayName || 'Me',
        clientMessageId: item.clientMessageId,
        type: 'TEXT',
        text: item.text,
        attachmentIds: item.attachmentIds || [],
        reactions: {},
        pinned: false,
        createdAt: item.createdAt,
        updatedAt: item.createdAt,
        outboxStatus: item.status
      }));

      const finalMessages = [...sorted, ...enrichedOutbox];
      setMessagesMap((prev) => ({
        ...prev,
        [convId]: finalMessages
      }));

      // Cache latest 50 messages for instant 0ms warm reload
      try {
        sessionStorage.setItem(`chatmee_cache_${convId}`, JSON.stringify(finalMessages.slice(-50)));
      } catch (err) {}
    } catch (e) {
      console.error('Failed to load messages for ' + convId, e);
    }
  };

  // Load messages when active conversation changes
  const activeConversationIdRef = useRef(activeConversationId);
  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
    if (!activeConversationId) return;
    loadMessagesForConversation(activeConversationId);
  }, [activeConversationId]);

  const convIdsKey = conversations.map((c) => c.id).sort().join(',');

  // Real-time STOMP Subscription across all conversations (instant multi-chat delivery & typing indicators)
  useEffect(() => {
    if (!currentUser || conversations.length === 0) return;

    const unsubs = conversations.map((conv) => {
      return stompClient.subscribeToConversation(conv.id, (data) => {
        if (data.type === 'MESSAGE_CREATED' && data.message) {
          const msg = data.message;
          // Clear typing indicator for this conversation
          setTypingMap((prev) => {
            if (!prev[conv.id]) return prev;
            const next = { ...prev };
            delete next[conv.id];
            return next;
          });

          // 1. Update message map
          setMessagesMap((prev) => {
            const current = prev[conv.id] || [];
            const existingIdx = current.findIndex(
              (m) => (m.clientMessageId && m.clientMessageId === msg.clientMessageId) || m.id === msg.id
            );
            if (existingIdx !== -1) {
              const copy = [...current];
              copy[existingIdx] = { ...msg, outboxStatus: 'SENT' };
              return { ...prev, [conv.id]: copy };
            }
            return { ...prev, [conv.id]: [...current, msg] };
          });

          // 2. Update conversation list & bring latest conversation to top (WhatsApp/Telegram behavior)
          setConversations((prev) => {
            const target = prev.find((c) => c.id === conv.id);
            if (!target) return prev;
            const isChatActive = activeConversationIdRef.current === conv.id;
            const updated = {
              ...target,
              lastMessageText: msg.text,
              lastMessageAt: msg.createdAt,
              unreadCount: isChatActive ? 0 : ((target.unreadCount || 0) + 1)
            };
            return [updated, ...prev.filter((c) => c.id !== conv.id)];
          });
        } else if (data.type === 'TYPING_INDICATOR' && data.userId !== currentUser.id) {
          if (data.isTyping) {
            const who = data.displayName || 'Someone';
            setTypingMap((prev) => ({ ...prev, [conv.id]: who }));
            setTimeout(() => {
              setTypingMap((prev) => {
                if (prev[conv.id] === who) {
                  const next = { ...prev };
                  delete next[conv.id];
                  return next;
                }
                return prev;
              });
            }, 3500);
          } else {
            setTypingMap((prev) => {
              if (!prev[conv.id]) return prev;
              const next = { ...prev };
              delete next[conv.id];
              return next;
            });
          }
        } else if (data.type === 'MESSAGE_UPDATED' && data.message) {
          setMessagesMap((prev) => ({
            ...prev,
            [conv.id]: (prev[conv.id] || []).map((m) =>
              m.id === data.message.id ? data.message : m
            )
          }));
        } else if (data.type === 'MESSAGE_DELETED' && data.message) {
          setMessagesMap((prev) => ({
            ...prev,
            [conv.id]: (prev[conv.id] || []).map((m) =>
              m.id === data.message.id ? { ...m, deletedAt: data.message.deletedAt, text: '[This message was deleted]' } : m
            )
          }));
        } else if (data.type === 'REACTION_UPDATED' && data.message) {
          setMessagesMap((prev) => ({
            ...prev,
            [conv.id]: (prev[conv.id] || []).map((m) =>
              m.id === data.message.id ? { ...m, reactions: data.message.reactions } : m
            )
          }));
        } else if (data.type === 'POLL_VOTED' && data.message) {
          setMessagesMap((prev) => ({
            ...prev,
            [conv.id]: (prev[conv.id] || []).map((m) =>
              m.id === data.message.id ? { ...m, poll: data.message.poll } : m
            )
          }));
        } else if (data.type === 'DEVICE_SESSION_REVOKED') {
          console.warn('Session was revoked remotely by another client or administrator');
          handleLogout();
        }
      });
    });

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [convIdsKey, currentUser?.id]);

  // Real-time WebRTC Incoming Call Listener across conversations
  const activeCallRef = useRef(activeCall);
  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  useEffect(() => {
    if (!currentUser || conversations.length === 0) return;

    const unsubscribers: Array<() => void> = [];

    conversations.forEach((conv) => {
      const unsub = stompClient.subscribeToCall(conv.id, (signal: CallSignal) => {
        // Ignore calls initiated by self
        const isSelf = signal.senderId === currentUser.id ||
                       signal.senderId === currentUser.email ||
                       (signal as any).senderEmail === currentUser.email;
        if (isSelf) return;

        // If this signal is CALL_END or CALL_REJECT and we are still ringing, dismiss immediately
        if (signal.type === 'CALL_END' || signal.type === 'CALL_REJECT') {
          // If modal is already connected/active, CallModal handles its own graceful tone & exit
          if (!activeCallRef.current) {
            setActiveCall(null);
          }
          return;
        }

        if (signal.type === 'CALL_OFFER') {
          // If we are currently making an outgoing call or already connected, never self-reject or overwrite
          if (activeCallRef.current && !activeCallRef.current.isIncoming) {
            return;
          }

          const callerUser = availableUsers.find((u) => u.id === signal.senderId || u.email === signal.senderId);
          setActiveCall({
            conversationId: conv.id,
            callType: signal.callType || 'voice',
            isIncoming: true,
            remoteUser: {
              id: signal.senderId || '',
              displayName: signal.callerName || callerUser?.displayName || 'Contact'
            },
            incomingOffer: signal.sdp
          });
        }
      });
      unsubscribers.push(unsub);
    });

    return () => {
      unsubscribers.forEach((u) => u());
    };
  }, [convIdsKey, currentUser?.id, availableUsers]);

  const handleStartCall = (type: 'voice' | 'video') => {
    if (!activeConversation || !currentUser) return;
    const other = activeConversation.type === 'DIRECT'
      ? availableUsers.find((u) => activeConversation.memberIds.includes(u.id) && u.id !== currentUser.id)
      : null;

    setActiveCall({
      conversationId: activeConversation.id,
      callType: type,
      isIncoming: false,
      remoteUser: other
        ? { id: other.id, displayName: other.displayName }
        : { id: 'group', displayName: activeConversation.title },
      incomingOffer: null
    });
  };

  // Sending Messages with Offline Outbox Support
  const handleSendMessage = async (text: string, replyToMessageId?: string, attachmentIds?: string[]) => {
    if (!activeConversationId || !currentUser) return;

    const clientMessageId = 'client-' + Math.random().toString(36).substring(2, 12) + '-' + Date.now();

    const optimisticMsg: Message = {
      id: clientMessageId,
      conversationId: activeConversationId,
      senderId: currentUser.id,
      senderName: currentUser.displayName,
      clientMessageId,
      type: attachmentIds && attachmentIds.length > 0 ? 'FILE' : 'TEXT',
      text,
      replyToMessageId,
      attachmentIds: attachmentIds || [],
      reactions: {},
      pinned: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      outboxStatus: isOnline ? 'SENDING' : 'QUEUED_OFFLINE'
    };

    // Optimistically show in UI immediately
    setMessagesMap((prev) => ({
      ...prev,
      [activeConversationId]: [...(prev[activeConversationId] || []), optimisticMsg]
    }));

    if (!isOnline) {
      // Queue in IndexedDB outbox
      await outbox.enqueue({
        clientMessageId,
        conversationId: activeConversationId,
        text,
        replyToMessageId,
        attachmentIds,
        createdAt: optimisticMsg.createdAt,
        status: 'QUEUED_OFFLINE'
      });
      return;
    }

    try {
      // ULTRA-FAST WEBSOCKET TRANSMISSION (WhatsApp / Instagram real-time speed):
      if (stompClient.isSocketConnected()) {
        stompClient.sendConversationMessage(activeConversationId, {
          clientMessageId,
          text,
          replyToMessageId,
          attachmentIds
        });

        // Fail-safe fallback: If WebSocket confirmation not received within 4s, fallback to REST
        setTimeout(() => {
          setMessagesMap((currentMap) => {
            const list = currentMap[activeConversationId] || [];
            const target = list.find((m) => m.clientMessageId === clientMessageId);
            if (target && target.outboxStatus === 'SENDING') {
              api.sendMessage(activeConversationId, {
                clientMessageId,
                text,
                replyToMessageId,
                attachmentIds
              }).then((saved) => {
                setMessagesMap((prev) => ({
                  ...prev,
                  [activeConversationId]: (prev[activeConversationId] || []).map((m) =>
                    m.clientMessageId === clientMessageId ? { ...saved, outboxStatus: 'SENT' } : m
                  )
                }));
              }).catch(() => {});
            }
            return currentMap;
          });
        }, 4000);
      } else {
        // Fallback to HTTP REST if WebSocket is reconnecting
        const saved = await api.sendMessage(activeConversationId, {
          clientMessageId,
          text,
          replyToMessageId,
          attachmentIds
        });

        // Update message status
        setMessagesMap((prev) => ({
          ...prev,
          [activeConversationId]: (prev[activeConversationId] || []).map((m) =>
            m.clientMessageId === clientMessageId ? { ...saved, outboxStatus: 'SENT' } : m
          )
        }));
      }
    } catch (e) {
      console.warn('Network send failed, queuing in outbox', e);
      await outbox.enqueue({
        clientMessageId,
        conversationId: activeConversationId,
        text,
        replyToMessageId,
        attachmentIds,
        createdAt: optimisticMsg.createdAt,
        status: 'QUEUED_OFFLINE'
      });
      setMessagesMap((prev) => ({
        ...prev,
        [activeConversationId]: (prev[activeConversationId] || []).map((m) =>
          m.clientMessageId === clientMessageId ? { ...m, outboxStatus: 'QUEUED_OFFLINE' } : m
        )
      }));
    }
  };

  const handleEditMessage = async (messageId: string, newText: string) => {
    if (!activeConversationId) return;
    await api.editMessage(activeConversationId, messageId, newText);
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!activeConversationId) return;
    await api.deleteMessage(activeConversationId, messageId);
  };

  const handleToggleReaction = async (messageId: string, emoji: string) => {
    await api.toggleReaction(messageId, emoji);
  };

  const handleVotePoll = async (messageId: string, optionIndex: number) => {
    await api.votePoll(messageId, optionIndex);
  };

  const handleCreateConversation = async (type: 'DIRECT' | 'GROUP', title: string, memberIds: string[]) => {
    const created = await api.createConversation(type, title, memberIds);
    setConversations((prev) => [created, ...prev]);
    setActiveConversationId(created.id);
  };

  // Switch Test User
  const handleSwitchUser = async (email: string, displayName: string) => {
    try {
      stompClient.disconnect();
      await api.devLogin(email, displayName);
      const user = await api.getCurrentUser();
      setCurrentUser(user);
      setShowSettings(false);
      await loadInitialData(user.id);
      stompClient.connect();
    } catch (e) {
      console.error('Failed to switch user', e);
    }
  };

  const handleUpdatePresence = async (status: 'ONLINE' | 'AWAY' | 'DND' | 'OFFLINE') => {
    if (!currentUser) return;
    const updated = await api.updateProfile({ status });
    setCurrentUser(updated);
    stompClient.sendPresence(status);
  };

  const handleTogglePrivacy = async (key: 'readReceiptsEnabled' | 'typingIndicatorsEnabled', value: boolean) => {
    if (!currentUser) return;
    const updated = await api.updatePreferences({ [key]: value });
    setCurrentUser(updated);
  };

  const handleLogout = async () => {
    stompClient.disconnect();
    api.setToken(null);
    api.setRefreshToken(null);
    await outbox.clearAll();
    setCurrentUser(null);
    setShowSettings(false);
    setShowAuthModal(true);
  };

  const activeConversation = conversations.find((c) => c.id === activeConversationId);
  const activeMessages = activeConversationId ? messagesMap[activeConversationId] || [] : [];

  if (isCheckingAuth) {
    return (
      <div className="atelier-layout-root" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div className="ambient-aurora-canvas" aria-hidden="true" />
        <div style={{ textAlign: 'center', zIndex: 10 }}>
          <div className="spinner" style={{ margin: '0 auto 16px', width: '32px', height: '32px' }} />
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Connecting to ChatMee...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="atelier-layout-root" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div className="ambient-aurora-canvas" aria-hidden="true" />
        <AuthModal
          isOpen={true}
          onSuccess={async (user) => {
            setCurrentUser(user);
            setShowAuthModal(false);
            await loadInitialData(user.id);
            stompClient.connect();
          }}
        />
        <PwaInstallPromptModal />
      </div>
    );
  }

  return (
    <div className="atelier-layout-root">
      {/* Ambient Aurora Depth Layer */}
      <div className="ambient-aurora-canvas" aria-hidden="true" />

      {/* 1. Left Navigation Sidebar */}
      <NavigationSidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentUser={currentUser}
        onOpenSettings={() => setShowSettings(true)}
        onOpenAuth={() => setShowAuthModal(true)}
        isOnline={isOnline}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        unreadCount={conversations.length > 1 ? 2 : 0}
        isMobile={isMobile}
      />

      {/* 2. Middle & Main View depending on activeTab */}
      {activeTab === 'chats' && (
        <>
          {/* On Mobile: show list if no chat open, or chat if active */}
          {(!isMobile || !activeConversationId) && (
            <ConversationList
              conversations={conversations}
              activeConversationId={activeConversationId}
              onSelectConversation={(id) => {
                setActiveConversationId(id);
                loadMessagesForConversation(id);
              }}
              onCreateConversation={handleCreateConversation}
              availableUsers={availableUsers}
              currentUserId={currentUser?.id || ''}
              typingMap={typingMap}
            />
          )}

          {(!isMobile || activeConversationId) && (
            activeConversation ? (
              <ChatArea
                conversation={activeConversation}
                messages={activeMessages}
                currentUserId={currentUser?.id || ''}
                availableUsers={availableUsers}
                onSendMessage={handleSendMessage}
                onEditMessage={handleEditMessage}
                onDeleteMessage={handleDeleteMessage}
                onToggleReaction={handleToggleReaction}
                onVotePoll={handleVotePoll}
                isOnline={isOnline}
                onBack={isMobile ? () => setActiveConversationId(null) : undefined}
                onStartCall={handleStartCall}
                onOpenCalendar={() => setActiveTab('scheduled')}
                isTypingProp={!!typingMap[activeConversation.id]}
                typingUserProp={typingMap[activeConversation.id]}
              />
            ) : (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                <MessageSquare size={36} color="var(--border-focus)" style={{ opacity: 0.6, marginBottom: '12px' }} />
                <p style={{ fontSize: '0.95rem' }}>Select a conversation to begin messaging</p>
              </div>
            )
          )}
        </>
      )}

      {/* Contacts Directory Tab */}
      {activeTab === 'contacts' && (
        <div style={{ flex: 1, height: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-canvas)', padding: '28px', overflowY: 'auto' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '24px' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              Contacts
            </h2>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              Find contacts by email address or mobile phone number
            </p>

            {/* Search Bar for Contacts */}
            <div style={{ position: 'relative', maxWidth: '520px', marginTop: '12px' }}>
              <Search
                size={17}
                style={{
                  position: 'absolute',
                  left: '14px',
                  top: '11px',
                  color: 'var(--text-muted)',
                  pointerEvents: 'none'
                }}
              />
              <input
                type="text"
                placeholder="Search by email address or mobile number..."
                value={contactsSearchQuery}
                onChange={(e) => setContactsSearchQuery(e.target.value)}
                className="input-field"
                style={{
                  paddingLeft: '40px',
                  paddingRight: contactsSearchQuery ? '36px' : '14px',
                  height: '38px',
                  fontSize: '0.88rem'
                }}
              />
              {isContactsSearching ? (
                <Loader2
                  size={16}
                  className="animate-spin"
                  style={{
                    position: 'absolute',
                    right: '14px',
                    top: '11px',
                    color: 'var(--color-primary-accent)'
                  }}
                />
              ) : contactsSearchQuery ? (
                <button
                  type="button"
                  onClick={() => setContactsSearchQuery('')}
                  style={{
                    position: 'absolute',
                    right: '12px',
                    top: '9px',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    padding: '4px'
                  }}
                >
                  <X size={15} />
                </button>
              ) : null}
            </div>
          </div>

          {/* Contacts Body */}
          {contactsSearchQuery.trim() ? (
            /* Search Results Mode */
            isContactsSearching ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', fontSize: '0.9rem', padding: '32px 0' }}>
                <Loader2 size={18} className="animate-spin" /> Searching contacts...
              </div>
            ) : contactsSearchResults.length === 0 ? (
              <div style={{ padding: '48px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>
                <p style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>
                  No contacts found
                </p>
                <p style={{ fontSize: '0.84rem' }}>
                  No registered contact matched "{contactsSearchQuery}". Check the email address or phone number.
                </p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '12px' }}>
                {contactsSearchResults.map((user) => (
                  <div key={user.id} style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', background: 'var(--bg-surface-card)', border: '1px solid var(--border-subtle)', borderRadius: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div className="avatar" style={{ width: '38px', height: '38px', fontSize: '0.9rem', borderRadius: '8px' }}>
                        {user.displayName ? user.displayName.charAt(0).toUpperCase() : '?'}
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{user.displayName}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '2px' }}>
                          {user.email && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <Mail size={11} /> {user.email}
                            </span>
                          )}
                          {user.verifiedPhone && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <Phone size={11} /> {user.verifiedPhone}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={async () => {
                        let existing = conversations.find((c) => c.type === 'DIRECT' && c.memberIds.includes(user.id));
                        if (!existing) {
                          existing = await api.createConversation('DIRECT', user.displayName, [user.id]);
                          setConversations((prev) => [existing!, ...prev]);
                        }
                        setActiveConversationId(existing.id);
                        setActiveTab('chats');
                        loadMessagesForConversation(existing.id);
                      }}
                      className="btn-primary"
                      style={{ padding: '6px 14px', fontSize: '0.8rem', height: '32px' }}
                    >
                      Chat
                    </button>
                  </div>
                ))}
              </div>
            )
          ) : (
            /* Empty Search State: Show Known Conversation Contacts or Guide */
            <div>
              {conversations.filter((c) => c.type === 'DIRECT').length > 0 ? (
                <>
                  <h3 style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Recent direct contacts
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '12px' }}>
                    {conversations.filter((c) => c.type === 'DIRECT').map((conv) => (
                      <div
                        key={conv.id}
                        style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', cursor: 'pointer', background: 'var(--bg-surface-card)', border: '1px solid var(--border-subtle)', borderRadius: '8px' }}
                        onClick={() => {
                          setActiveConversationId(conv.id);
                          setActiveTab('chats');
                          loadMessagesForConversation(conv.id);
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div className="avatar" style={{ width: '38px', height: '38px', fontSize: '0.9rem', borderRadius: '8px' }}>
                            {conv.title ? conv.title.charAt(0).toUpperCase() : '?'}
                          </div>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{conv.title}</div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                              {conv.lastMessageText ? conv.lastMessageText.slice(0, 30) + '...' : 'Direct conversation'}
                            </div>
                          </div>
                        </div>
                        <button
                          className="btn-secondary"
                          style={{ padding: '4px 12px', fontSize: '0.78rem', height: '30px' }}
                        >
                          Open
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div style={{ padding: '60px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <div style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '8px',
                    background: 'var(--bg-surface-active)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 14px',
                    color: 'var(--text-secondary)'
                  }}>
                    <UserPlus size={22} />
                  </div>
                  <p style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>
                    Connect with contacts
                  </p>
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', maxWidth: '340px', margin: '0 auto' }}>
                    Type an email address or mobile phone number in the search bar above to find people and start a conversation.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Groups Directory Tab */}
      {activeTab === 'groups' && (
        <div style={{ flex: 1, height: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-canvas)', padding: '28px', overflowY: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Group channels
              </h2>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                Collaborate with teams, departments, and project squads
              </p>
            </div>
            <button
              onClick={() => setActiveTab('chats')}
              className="btn-primary"
              style={{ padding: '8px 16px', fontSize: '0.85rem' }}
            >
              <Plus size={16} /> New group
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
            {conversations.filter((c) => c.type === 'GROUP').length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                No group channels yet. Click "+ New Chat" in Messages to start one.
              </div>
            ) : (
              conversations.filter((c) => c.type === 'GROUP').map((conv) => (
                <div key={conv.id} style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-surface-card)', border: '1px solid var(--border-subtle)', borderRadius: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div className="avatar" style={{ width: '40px', height: '40px', borderRadius: '8px' }}>
                      <Users size={18} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{conv.title}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{conv.memberIds.length} members</div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setActiveConversationId(conv.id);
                      setActiveTab('chats');
                      loadMessagesForConversation(conv.id);
                    }}
                    className="btn-secondary"
                    style={{ padding: '4px 12px', fontSize: '0.78rem', height: '30px' }}
                  >
                    Open
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Archived Chats Tab */}
      {activeTab === 'archived' && (
        <div style={{ flex: 1, height: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-canvas)', padding: '28px', overflowY: 'auto' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
            Archived chats
          </h2>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginBottom: '24px' }}>
            Stored conversation history and archived threads
          </p>
          <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
            <Archive size={36} color="var(--border-focus)" style={{ margin: '0 auto 12px', opacity: 0.7 }} />
            <p style={{ fontSize: '0.9rem' }}>Your archive is clean. No conversations currently archived.</p>
          </div>
        </div>
      )}

      {/* Notifications Tab */}
      {activeTab === 'notifications' && (
        <div style={{ flex: 1, height: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-canvas)', padding: '28px', overflowY: 'auto' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
            System notifications
          </h2>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginBottom: '24px' }}>
            Real-time delivery alerts, mentions, and system updates
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxWidth: '600px' }}>
            <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px', background: 'var(--bg-surface-card)', border: '1px solid var(--border-subtle)', borderRadius: '8px' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '6px', background: 'rgba(16, 185, 129, 0.1)', color: 'var(--color-success)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Bell size={16} />
              </div>
              <div>
                <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-primary)' }}>WebSocket real-time connected</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>STOMP connection active on endpoint /ws</div>
              </div>
            </div>
            <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px', background: 'var(--bg-surface-card)', border: '1px solid var(--border-subtle)', borderRadius: '8px' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '6px', background: 'rgba(37, 99, 235, 0.1)', color: 'var(--color-primary-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <MessageSquare size={16} />
              </div>
              <div>
                <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-primary)' }}>Design system active</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Carbon neutral theme and design tokens loaded</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'ai' && (
        <AiAssistantPanel
          currentMessages={activeMessages}
          conversationTitle={
            activeConversation?.type === 'DIRECT'
              ? (availableUsers.find((u) => activeConversation.memberIds.includes(u.id) && u.id !== currentUser?.id)?.displayName || activeConversation.title)
              : activeConversation?.title
          }
        />
      )}

      {activeTab === 'tasks' && <TasksDrawer />}

      {activeTab === 'scheduled' && (
        <CalendarEventsView
          conversations={conversations.map((c) => {
            if (c.type === 'DIRECT') {
              const other = availableUsers.find((u) => c.memberIds.includes(u.id) && u.id !== currentUser?.id);
              if (other?.displayName) return { ...c, title: other.displayName };
            }
            return c;
          })}
          onOpenConversation={(id) => {
            setActiveConversationId(id);
            setActiveTab('chats');
            loadMessagesForConversation(id);
          }}
        />
      )}

      {activeTab === 'search' && (
        <GlobalSearchPanel
          onSelectConversation={(id) => {
            setActiveConversationId(id);
            setActiveTab('chats');
          }}
        />
      )}

      {/* Admin Monitoring Dashboard (Prometheus & Grafana) */}
      {activeTab === 'admin' && <AdminDashboardView />}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          currentUser={currentUser}
          onClose={() => setShowSettings(false)}
          onSwitchUser={handleSwitchUser}
          onUpdatePresence={handleUpdatePresence}
          onTogglePrivacy={handleTogglePrivacy}
          theme={theme}
          setTheme={setTheme}
          onLogout={handleLogout}
          onUserUpdated={(updated) => setCurrentUser(updated)}
        />
      )}

      {/* Production Authentication & Registration Modal */}
      <AuthModal
        isOpen={showAuthModal}
        onSuccess={async (user) => {
          setCurrentUser(user);
          setShowAuthModal(false);
          await loadInitialData(user.id);
          stompClient.connect();
        }}
        onClose={() => setShowAuthModal(false)}
      />

      {/* PWA Install Prompt Modal (Prompts mobile & desktop users to install or continue as web) */}
      <PwaInstallPromptModal />

      {/* Real-Time WebRTC Voice & Video Call Modal */}
      {activeCall && currentUser && (
        <CallModal
          isOpen={!!activeCall}
          callType={activeCall.callType}
          isIncoming={activeCall.isIncoming}
          remoteUser={activeCall.remoteUser}
          conversationId={activeCall.conversationId}
          currentUserId={currentUser.id}
          incomingOffer={activeCall.incomingOffer}
          onClose={() => setActiveCall(null)}
        />
      )}
    </div>
  );
};
