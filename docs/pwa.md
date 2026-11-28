# ChatMee Progressive Web App (PWA) & Offline Specification

## 1. Core Principles
1. **App Shell Pre-caching**: HTML, CSS, JS, fonts, and brand icons are cached on install for immediate offline loading.
2. **Never Cache Sensitive Data**:
   - Authentication tokens, passwords, and Cognito credentials are NEVER stored in the Cache API or Service Worker.
   - Private messages, attachments, and AI conversation contents are NOT cached indiscriminately in the Service Worker Cache.
3. **Offline Outbox Pattern**:
   - Outgoing messages created while offline are queued in browser `IndexedDB`.
   - Each message receives a persistent `clientMessageId` (UUID v4).
   - The UI displays explicit statuses: `QUEUED_OFFLINE`, `SENDING`, `SENT`, `FAILED`.
   - On network reconnect (`window.addEventListener('online')`), the outbox flushes pending messages.
   - The backend checks `(conversationId, clientMessageId)` to prevent duplicate messages if a retry was acknowledged after a network drop.
4. **Sign-out Cleanup**:
   - Logging out purges IndexedDB cached drafts, outbox queues, and session storage.

## 2. Web App Manifest
- Path: `/manifest.webmanifest`
- Display: `standalone`
- Theme Color: `#0f172a` (Slate 900)
- Background Color: `#020617` (Slate 950)
- Orientation: `any`
- Icons: 192x192, 512x512, and maskable variants.

## 3. Service Worker Strategy
- Static Assets (`/assets/*`, fonts, icons): **Cache-First** with versioned cache name.
- Root Document (`/`): **Network-First** falling back to cached `/index.html`.
- API Requests (`/api/*`): **Network-Only** (or short-lived memory cache for non-sensitive public metadata). Bypasses Service Worker Cache to prevent stale authorization data.
- WebSockets (`/ws`): Direct network connection; re-connects automatically when online.
