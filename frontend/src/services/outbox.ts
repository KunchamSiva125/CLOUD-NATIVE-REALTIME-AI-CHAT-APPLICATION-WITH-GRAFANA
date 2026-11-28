import { OutboxItem } from '../types';
import { api } from './api';

const DB_NAME = 'chatmee_offline_db';
const STORE_NAME = 'outbox_messages';
const DB_VERSION = 1;

class OutboxService {
  private dbPromise: Promise<IDBDatabase>;

  constructor() {
    this.dbPromise = this.initDb();
    this.setupNetworkListener();
  }

  private initDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event: any) => {
        const db = event.target.result as IDBDatabase;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'clientMessageId' });
          store.createIndex('conversationId', 'conversationId', { unique: false });
          store.createIndex('status', 'status', { unique: false });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  private setupNetworkListener() {
    window.addEventListener('online', () => {
      console.log('ChatMee: Reconnected online, flushing offline outbox...');
      this.flushOutbox();
    });
  }

  async enqueue(item: Omit<OutboxItem, 'retryCount'>): Promise<OutboxItem> {
    const db = await this.dbPromise;
    const fullItem: OutboxItem = {
      ...item,
      retryCount: 0
    };

    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(fullItem);
      req.onsuccess = () => resolve(fullItem);
      req.onerror = () => reject(req.error);
    });
  }

  async getPending(conversationId?: string): Promise<OutboxItem[]> {
    const db = await this.dbPromise;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();

      req.onsuccess = () => {
        const items = req.result as OutboxItem[];
        if (conversationId) {
          resolve(items.filter((i) => i.conversationId === conversationId && (i.status === 'QUEUED_OFFLINE' || i.status === 'SENDING' || i.status === 'FAILED')));
        } else {
          resolve(items.filter((i) => i.status === 'QUEUED_OFFLINE' || i.status === 'SENDING'));
        }
      };
      req.onerror = () => reject(req.error);
    });
  }

  async markStatus(clientMessageId: string, status: OutboxItem['status']) {
    const db = await this.dbPromise;
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(clientMessageId);

    req.onsuccess = () => {
      if (req.result) {
        const updated = { ...req.result, status };
        store.put(updated);
      }
    };
  }

  async remove(clientMessageId: string) {
    const db = await this.dbPromise;
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(clientMessageId);
  }

  async clearAll() {
    const db = await this.dbPromise;
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.clear();
  }

  async flushOutbox(onItemSent?: (item: OutboxItem) => void) {
    if (!navigator.onLine || !api.getToken()) return;

    const pending = await this.getPending();
    for (const item of pending) {
      try {
        await this.markStatus(item.clientMessageId, 'SENDING');
        await api.sendMessage(item.conversationId, {
          clientMessageId: item.clientMessageId,
          text: item.text,
          replyToMessageId: item.replyToMessageId,
          attachmentIds: item.attachmentIds
        });
        await this.markStatus(item.clientMessageId, 'SENT');
        // Delete sent item after brief delay to prevent memory leak
        setTimeout(() => this.remove(item.clientMessageId), 2000);
        if (onItemSent) onItemSent(item);
      } catch (e) {
        console.warn(`Failed to flush message ${item.clientMessageId}`, e);
        await this.markStatus(item.clientMessageId, 'FAILED');
      }
    }
  }
}

export const outbox = new OutboxService();
