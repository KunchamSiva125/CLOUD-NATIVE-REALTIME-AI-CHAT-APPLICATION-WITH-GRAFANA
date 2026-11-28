# ChatMee MongoDB Data Model & Indexes

## 1. Collections & Schemas

### `users`
- `_id`: String (UUID or ObjectId)
- `cognitoSubject`: String (Unique Index)
- `email`: String (Unique Index)
- `displayName`: String
- `avatarObjectKey`: String
- `statusMessage`: String
- `status`: String ("ONLINE", "AWAY", "DND", "OFFLINE")
- `readReceiptsEnabled`: Boolean (default true)
- `typingIndicatorsEnabled`: Boolean (default true)
- `preferences`: Object (flexible key-value store)
- `createdAt`, `updatedAt`, `lastSeenAt`: Timestamps

### `conversations`
- `_id`: String
- `type`: String ("DIRECT", "GROUP")
- `title`: String
- `description`: String
- `createdBy`: String (UserId)
- `memberIds`: Array of String (Indexed)
- `lastMessageText`: String
- `lastMessageSenderId`: String
- `lastMessageAt`: Timestamp (Indexed for sorting)

### `conversation_members`
- `_id`: String
- `conversationId`: String
- `userId`: String
- `role`: String ("OWNER", "ADMIN", "MEMBER")
- `joinedAt`, `leftAt`: Timestamps
- `lastReadMessageId`: String
- `lastReadAt`: Timestamp
- **Compound Index (Unique)**: `{'conversationId': 1, 'userId': 1}`

### `messages`
- `_id`: String
- `conversationId`: String
- `senderId`: String
- `senderName`: String
- `clientMessageId`: String (Client UUID for idempotency)
- `type`: String ("TEXT", "IMAGE", "FILE", "AUDIO", "POLL", "SYSTEM")
- `text`: String
- `replyToMessageId`: String
- `threadRootId`: String
- `attachmentIds`: Array of String
- `reactions`: Map of `emoji -> [userIds]`
- `pinned`: Boolean
- `poll`: Embedded Object (question, options, votes, closed)
- `editedAt`, `deletedAt`, `createdAt`, `updatedAt`: Timestamps
- **Compound Indexes**:
  - `{'conversationId': 1, 'createdAt': -1}` (Fast paginated history retrieval)
  - `{'conversationId': 1, 'clientMessageId': 1}` (Idempotency guarantee)

### `attachments`
- `_id`: String
- `ownerId`: String
- `conversationId`: String
- `objectKey`: String (S3 path)
- `originalFilename`: String
- `contentType`: String
- `sizeBytes`: Number
- `scanStatus`: String ("CLEAN", "PENDING", "SUSPICIOUS")
- `status`: String ("INTENT_CREATED", "READY", "FAILED")
- `createdAt`: Timestamp
- **Compound Index**: `{'conversationId': 1, 'createdAt': -1}`

### `ai_conversations`
- `_id`: String
- `ownerUserId`: String (Owner constraint)
- `title`: String
- `modelPreference`: String
- `createdAt`, `updatedAt`: Timestamps
- **Compound Index**: `{'ownerUserId': 1, 'createdAt': -1}`

### `ai_messages`
- `_id`: String
- `aiConversationId`: String
- `ownerUserId`: String
- `role`: String ("USER", "ASSISTANT", "SYSTEM")
- `content`: String
- `modelUsed`: String
- `createdAt`: Timestamp
- **Compound Index**: `{'aiConversationId': 1, 'createdAt': 1}`

### `ai_memory`
- `_id`: String
- `ownerUserId`: String
- `key`: String
- `value`: String
- `provenance`: String
- **Compound Index (Unique)**: `{'ownerUserId': 1, 'key': 1}`

### `tasks_reminders`
- `_id`: String
- `ownerId`: String
- `title`: String
- `description`: String
- `sourceConversationId`, `sourceMessageId`: String
- `status`: String ("PENDING", "COMPLETED", "CANCELLED")
- `dueAt`, `createdAt`, `updatedAt`: Timestamps
- **Compound Index**: `{'ownerId': 1, 'status': 1, 'dueAt': 1}`

### `scheduled_messages`
- `_id`: String
- `ownerId`: String
- `conversationId`: String
- `text`: String
- `scheduledAt`: Timestamp
- `status`: String ("SCHEDULED", "SENT", "CANCELLED", "FAILED")
- `idempotencyKey`: String
- **Compound Index**: `{'status': 1, 'scheduledAt': 1}`
