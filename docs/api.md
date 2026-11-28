# ChatMee REST API Specification (`/api/v1`)

All endpoints require an `Authorization: Bearer <token>` header unless explicitly marked public.

## 1. Authentication & Profile
- `POST /api/v1/auth/dev-login` (Public in dev mode)
  - Request: `{ "email": "alice@chatmee.app", "displayName": "Alice Smith" }`
  - Response: `{ "token": "...", "user": { ... } }`
- `GET /api/v1/me`
  - Returns authenticated user profile.
- `PATCH /api/v1/me`
  - Updates profile fields (displayName, statusMessage, avatarObjectKey, locale, theme).
- `GET /api/v1/me/preferences`
  - Returns user preferences (dnd, readReceiptsEnabled, typingIndicatorsEnabled).
- `PATCH /api/v1/me/preferences`
  - Updates preferences.

## 2. Conversations
- `GET /api/v1/conversations`
  - Lists conversations the user is a member of.
- `POST /api/v1/conversations`
  - Creates a DIRECT or GROUP conversation.
  - Body: `{ "type": "DIRECT" | "GROUP", "title": "Team Sync", "memberIds": ["user-2"] }`
- `GET /api/v1/conversations/{id}`
  - Fetches conversation metadata (requires membership).
- `PATCH /api/v1/conversations/{id}`
  - Updates title or settings (requires admin/creator role).
- `GET /api/v1/conversations/{id}/members`
  - Lists members with roles and joined timestamps.
- `POST /api/v1/conversations/{id}/members`
  - Adds a new member.
- `DELETE /api/v1/conversations/{id}/members/{userId}`
  - Removes a member or leaves conversation.

## 3. Messages
- `GET /api/v1/conversations/{id}/messages?limit=50&beforeMessageId=...`
  - Fetches paginated history in reverse chronological order.
- `POST /api/v1/conversations/{id}/messages`
  - Sends a message.
  - Body: `{ "clientMessageId": "uuid", "text": "Hello!", "replyToMessageId": null, "attachmentIds": [] }`
- `PATCH /api/v1/conversations/{id}/messages/{messageId}`
  - Edits a message (author only).
- `DELETE /api/v1/conversations/{id}/messages/{messageId}`
  - Deletes a message (soft delete, author or admin only).
- `POST /api/v1/messages/{messageId}/reactions`
  - Adds or removes an emoji reaction (`{ "emoji": "👍" }`).
- `POST /api/v1/conversations/{id}/read-cursor`
  - Updates member's read cursor up to specified `messageId`.

## 4. S3 Attachments & Voice Notes
- `POST /api/v1/attachments/upload-intent`
  - Validates permission and file restrictions, returns presigned S3 upload URL or local upload target.
  - Body: `{ "conversationId": "...", "filename": "report.pdf", "contentType": "application/pdf", "sizeBytes": 1048576 }`
  - Response: `{ "attachmentId": "...", "uploadUrl": "...", "objectKey": "..." }`
- `POST /api/v1/attachments/{id}/complete`
  - Confirms upload completion, validates file existence, marks attachment as `READY`.
- `GET /api/v1/attachments/{id}/download-url`
  - Returns a time-limited signed download URL (authorized conversation members only).

## 5. AI Capabilities & Assistant
- `GET /api/v1/ai/conversations`
  - Lists user's private AI conversations.
- `POST /api/v1/ai/conversations`
  - Creates a new isolated AI conversation.
- `GET /api/v1/ai/conversations/{id}/messages`
  - Returns AI conversation turn history.
- `POST /api/v1/ai/conversations/{id}/messages`
  - Sends a prompt to AI with isolated memory.
  - Optional field: `authorizedContext` (strictly user-selected snippets).
- `POST /api/v1/ai/smart-replies`
  - Generates 3 reply suggestions for selected message context.
- `POST /api/v1/ai/translate`
  - Translates selected message into requested target language.
- `POST /api/v1/ai/spam-check`
  - Assesses phishing or spam risk score and warning indicators.
- `POST /api/v1/ai/importance-check`
  - Evaluates message urgency and importance.
- `POST /api/v1/ai/writing-assistant`
  - Rewrites text with target tone (casual, professional, concise, fix-grammar).
- `POST /api/v1/ai/summarize`
  - Summarizes explicitly authorized conversation ranges.
- `POST /api/v1/ai/action-items`
  - Extracts actionable tasks from authorized message logs.

## 6. Collaboration, Search & Tasks
- `GET /api/v1/search?q=keyword`
  - Searches messages, files, and conversations authorized for current user.
- `GET /api/v1/tasks` & `POST /api/v1/tasks` & `PATCH /api/v1/tasks/{id}`
  - Manages action items and tasks.
- `GET /api/v1/scheduled-messages` & `POST /api/v1/scheduled-messages`
  - Schedules messages to be sent at a future timestamp.
- `POST /api/v1/reports`
  - Submits a moderation report for a message or user.
