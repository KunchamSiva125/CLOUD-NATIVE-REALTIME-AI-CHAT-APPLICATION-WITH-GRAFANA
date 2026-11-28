# ChatMee WebSocket & STOMP Protocol Specification

Endpoint: `/ws` (with SockJS fallback support)  
Authentication: Sent via STOMP `CONNECT` frame header:
```
CONNECT
Authorization:Bearer <jwt-token>
accept-version:1.1,1.2
heart-beat:10000,10000
```

## 1. Client Inbound Destinations (`/app/...`)
- `/app/conversations/{conversationId}/send`
  - Payload: `{ "clientMessageId": "uuid", "text": "...", "replyToMessageId": null, "attachmentIds": [] }`
- `/app/conversations/{conversationId}/typing`
  - Payload: `{ "isTyping": true | false }`
- `/app/conversations/{conversationId}/read`
  - Payload: `{ "messageId": "msg-123" }`
- `/app/presence`
  - Payload: `{ "status": "ONLINE" | "AWAY" | "DND" }`

## 2. Server Outbound Subscriptions
- `/topic/conversations/{conversationId}/messages`
  - Broadcasts new messages, edits, and deletions to authorized members.
  - Subscription Authorization: Interceptor verifies caller is an active member of `conversationId`.
- `/topic/conversations/{conversationId}/events`
  - Broadcasts typing events, reactions, poll updates, read cursors.
- `/user/queue/notifications`
  - Personal notifications (mentions, direct message alerts, task assignments).
- `/user/queue/errors`
  - Ephemeral error messages (rate-limits, validation failures).

## 3. Event Types
- `MESSAGE_CREATED`
- `MESSAGE_UPDATED`
- `MESSAGE_DELETED`
- `TYPING_INDICATOR`
- `REACTION_UPDATED`
- `READ_RECEIPT`
- `PRESENCE_CHANGED`
- `POLL_VOTED`
