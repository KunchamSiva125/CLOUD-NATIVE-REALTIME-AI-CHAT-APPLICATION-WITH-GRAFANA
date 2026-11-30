import { Client, StompSubscription } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { api } from './api';
import { CallSignal } from '../types';

type MessageCallback = (data: any) => void;
type CallCallback = (signal: CallSignal) => void;

interface BrokerSubscriptionPair {
  subMessages: StompSubscription;
  subEvents: StompSubscription;
  subCall: StompSubscription;
}

class StompChatClient {
  private client: Client | null = null;
  private messageCallbacks: Map<string, Set<MessageCallback>> = new Map();
  private callCallbacks: Map<string, Set<CallCallback>> = new Map();
  private brokerSubscriptions: Map<string, BrokerSubscriptionPair> = new Map();
  private isConnected = false;
  private isConnecting = false;
  private pendingConnectCallbacks: (() => void)[] = [];

  public isSocketConnected(): boolean {
    return this.isConnected;
  }

  connect(onConnected?: () => void) {
    const token = api.getToken();
    if (!token) {
      console.warn('STOMP: Cannot connect without token');
      return;
    }

    if (this.isConnected) {
      if (onConnected) onConnected();
      return;
    }

    if (this.isConnecting) {
      if (onConnected) {
        this.pendingConnectCallbacks.push(onConnected);
      }
      return;
    }

    if (onConnected) {
      this.pendingConnectCallbacks.push(onConnected);
    }

    this.isConnecting = true;

    if (this.client) {
      try {
        this.client.deactivate();
      } catch (e) {
        // Ignore error during cleanup
      }
      this.client = null;
    }

    const rawWsBase = (import.meta.env.VITE_WS_BASE_URL || import.meta.env.VITE_API_BASE_URL || '').trim();
    const normalizedWsBase = rawWsBase
      ? (rawWsBase.startsWith('http://') || rawWsBase.startsWith('https://') || rawWsBase.startsWith('ws://') || rawWsBase.startsWith('wss://') ? rawWsBase : `https://${rawWsBase}`).replace(/\/$/, '')
      : '';
    const wsEndpoint = (normalizedWsBase ? normalizedWsBase : '') + '/ws';

    // Construct native WebSocket URL (wss:// or ws://) for sub-millisecond latency
    const isSecure = typeof window !== 'undefined'
      ? window.location.protocol === 'https:' || normalizedWsBase.startsWith('https://') || normalizedWsBase.startsWith('wss://')
      : true;
    const wsProto = isSecure ? 'wss://' : 'ws://';
    const wsHost = normalizedWsBase
      ? normalizedWsBase.replace(/^https?:\/\//, '').replace(/^wss?:\/\//, '')
      : (typeof window !== 'undefined' ? window.location.host : 'localhost:8080');
    const wsNativeUrl = `${wsProto}${wsHost}/ws`;

    const useNativeWs = typeof window !== 'undefined' && 'WebSocket' in window;

    this.client = new Client({
      brokerURL: useNativeWs ? wsNativeUrl : undefined,
      webSocketFactory: useNativeWs ? undefined : () => new SockJS(wsEndpoint),
      connectHeaders: {
        Authorization: `Bearer ${token}`
      },
      debug: (msg) => {
        if (import.meta.env.DEV) {
          console.log('[STOMP]', msg);
        }
      },
      reconnectDelay: 2000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        this.isConnected = true;
        this.isConnecting = false;
        console.log('STOMP: Connected successfully');

        // Automatically activate broker subscriptions for all registered conversations!
        this.resubscribeAll();

        const callbacks = [...this.pendingConnectCallbacks];
        this.pendingConnectCallbacks = [];
        callbacks.forEach((cb) => {
          try {
            cb();
          } catch (e) {
            console.error('Error in onConnect callback', e);
          }
        });
      },
      onDisconnect: () => {
        this.isConnected = false;
        this.isConnecting = false;
        this.brokerSubscriptions.clear();
        console.log('STOMP: Disconnected');
      },
      onStompError: (frame) => {
        console.error('STOMP broker error:', frame.headers['message']);
        this.isConnected = false;
        this.isConnecting = false;
      },
      onWebSocketClose: () => {
        this.isConnected = false;
        this.isConnecting = false;
      }
    });

    this.client.activate();
  }

  private resubscribeAll() {
    if (!this.client || !this.isConnected) return;

    const allConversationIds = new Set([
      ...this.messageCallbacks.keys(),
      ...this.callCallbacks.keys()
    ]);

    for (const conversationId of allConversationIds) {
      this.activateBrokerSubscription(conversationId);
    }
  }

  private activateBrokerSubscription(conversationId: string) {
    if (!this.client || !this.isConnected) return;
    if (this.brokerSubscriptions.has(conversationId)) return;

    try {
      const token = api.getToken();
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

      const subMessages = this.client.subscribe(
        `/topic/conversations/${conversationId}/messages`,
        (msg) => {
          try {
            const payload = JSON.parse(msg.body);
            this.notifySubscribers(conversationId, payload);
          } catch (e) {
            console.error('Failed to parse STOMP message body', e);
          }
        },
        headers
      );

      const subEvents = this.client.subscribe(
        `/topic/conversations/${conversationId}/events`,
        (msg) => {
          try {
            const payload = JSON.parse(msg.body);
            this.notifySubscribers(conversationId, payload);
          } catch (e) {
            console.error('Failed to parse STOMP event body', e);
          }
        },
        headers
      );

      const subCall = this.client.subscribe(
        `/topic/conversations/${conversationId}/call`,
        (msg) => {
          try {
            const signal: CallSignal = JSON.parse(msg.body);
            this.notifyCallSubscribers(conversationId, signal);
          } catch (e) {
            console.error('Failed to parse STOMP call signal', e);
          }
        },
        headers
      );

      this.brokerSubscriptions.set(conversationId, { subMessages, subEvents, subCall });
      console.log(`STOMP: Active subscription established for /topic/conversations/${conversationId}`);
    } catch (err) {
      console.error(`STOMP: Error subscribing to conversation ${conversationId}`, err);
    }
  }

  subscribeToConversation(conversationId: string, callback: MessageCallback): () => void {
    if (!this.messageCallbacks.has(conversationId)) {
      this.messageCallbacks.set(conversationId, new Set());
    }
    this.messageCallbacks.get(conversationId)!.add(callback);

    if (this.client && this.isConnected) {
      this.activateBrokerSubscription(conversationId);
    } else {
      // Connect client if not yet connected; onConnect will activate broker subscriptions
      this.connect();
    }

    // Return cleanup unsubscribe function (reference-counted per conversationId)
    return () => {
      const callbacks = this.messageCallbacks.get(conversationId);
      if (callbacks) {
        callbacks.delete(callback);
        if (callbacks.size === 0) {
          this.messageCallbacks.delete(conversationId);
        }
      }
      this.checkAndCleanupBroker(conversationId);
    };
  }

  private checkAndCleanupBroker(conversationId: string) {
    const hasMessages = this.messageCallbacks.has(conversationId) && this.messageCallbacks.get(conversationId)!.size > 0;
    const hasCalls = this.callCallbacks.has(conversationId) && this.callCallbacks.get(conversationId)!.size > 0;

    if (!hasMessages && !hasCalls) {
      const brokerSub = this.brokerSubscriptions.get(conversationId);
      if (brokerSub) {
        try {
          brokerSub.subMessages.unsubscribe();
          brokerSub.subEvents.unsubscribe();
          brokerSub.subCall.unsubscribe();
        } catch (e) {
          // Ignore cleanup error
        }
        this.brokerSubscriptions.delete(conversationId);
        console.log(`STOMP: Unsubscribed broker from conversation ${conversationId}`);
      }
    }
  }

  sendConversationMessage(conversationId: string, payload: any) {
    if (!this.isConnected) {
      this.connect();
    }
    if (this.client && this.isConnected) {
      const token = api.getToken();
      this.client.publish({
        destination: `/app/conversations/${conversationId}/send`,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: JSON.stringify(payload)
      });
    }
  }

  sendTyping(conversationId: string, isTyping: boolean) {
    if (!this.isConnected) {
      this.connect();
    }
    if (this.client && this.isConnected) {
      const token = api.getToken();
      this.client.publish({
        destination: `/app/conversations/${conversationId}/typing`,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: JSON.stringify({ isTyping })
      });
    }
  }

  sendReadCursor(conversationId: string, messageId: string) {
    if (this.client && this.isConnected) {
      const token = api.getToken();
      this.client.publish({
        destination: `/app/conversations/${conversationId}/read`,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: JSON.stringify({ messageId })
      });
    }
  }

  sendPresence(status: string) {
    if (this.client && this.isConnected) {
      const token = api.getToken();
      this.client.publish({
        destination: `/app/presence`,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: JSON.stringify({ status })
      });
    }
  }

  private notifySubscribers(conversationId: string, data: any) {
    const subs = this.messageCallbacks.get(conversationId);
    if (subs) {
      subs.forEach((cb) => {
        try {
          cb(data);
        } catch (err) {
          console.error('Error in STOMP subscriber callback', err);
        }
      });
    }
  }

  subscribeToCall(conversationId: string, callback: CallCallback): () => void {
    if (!this.callCallbacks.has(conversationId)) {
      this.callCallbacks.set(conversationId, new Set());
    }
    this.callCallbacks.get(conversationId)!.add(callback);

    if (this.client && this.isConnected) {
      this.activateBrokerSubscription(conversationId);
    } else {
      this.connect();
    }

    return () => {
      const callbacks = this.callCallbacks.get(conversationId);
      if (callbacks) {
        callbacks.delete(callback);
        if (callbacks.size === 0) {
          this.callCallbacks.delete(conversationId);
        }
      }
      this.checkAndCleanupBroker(conversationId);
    };
  }

  sendCallSignal(conversationId: string, signal: CallSignal) {
    if (this.client && this.isConnected) {
      const token = api.getToken();
      this.client.publish({
        destination: `/app/conversations/${conversationId}/call/signal`,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: JSON.stringify(signal)
      });
    }
  }

  private notifyCallSubscribers(conversationId: string, signal: CallSignal) {
    const subs = this.callCallbacks.get(conversationId);
    if (subs) {
      subs.forEach((cb) => {
        try {
          cb(signal);
        } catch (err) {
          console.error('Error in STOMP call subscriber callback', err);
        }
      });
    }
  }

  disconnect() {
    if (this.client) {
      this.brokerSubscriptions.forEach((sub) => {
        try {
          sub.subMessages.unsubscribe();
          sub.subEvents.unsubscribe();
          sub.subCall.unsubscribe();
        } catch {}
      });
      this.brokerSubscriptions.clear();
      this.client.deactivate();
      this.isConnected = false;
      this.client = null;
    }
  }
}

export const stompClient = new StompChatClient();
