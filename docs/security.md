# ChatMee Security & Threat Model

## 1. Authentication & Token Security
- All incoming REST requests (except `/api/v1/auth/dev-login` and `/actuator/health`) require a valid Bearer JWT.
- Tokens are verified for signature integrity, expiry, and issuer claims.
- Tokens are NEVER stored in browser IndexedDB or Service Worker Cache API.
- All protected endpoints derive the caller's identity strictly from the verified JWT principal—never from request payload fields like `userId`.

## 2. Authorization (Deny by Default)
- Membership in a conversation is required to:
  - Read messages (`GET /api/v1/conversations/{id}/messages`)
  - Post messages (`POST /api/v1/conversations/{id}/messages`)
  - Subscribe to real-time events (`SUBSCRIBE /topic/conversations/{id}/**`)
  - Request attachment upload intents or download URLs.
- Message edits are strictly restricted to the original author.
- Message deletions are restricted to the author or conversation admins.
- Group member removal is restricted to the conversation owner or admins.

## 3. WebSocket / STOMP Security
- `WebSocketAuthInterceptor` intercepts the STOMP `CONNECT` frame and validates the `Authorization: Bearer <token>` header. Connections without valid tokens are immediately aborted.
- The interceptor intercepts STOMP `SUBSCRIBE` commands targeting `/topic/conversations/{conversationId}/**` and verifies caller membership in MongoDB. Unauthorized subscription attempts are rejected with `AccessDeniedException`.

## 4. Attachment Security
- Uploads are restricted to 25MB.
- File names are sanitized to prevent directory traversal attacks (`[^a-zA-Z0-9._-]` replaced).
- S3 objects are stored in private buckets accessible only via signed URLs.
