export interface User {
  id: string;
  email: string;
  displayName: string;
  firstName?: string;
  lastName?: string;
  verifiedPhone?: string;
  cognitoSubject?: string;
  avatarObjectKey?: string;
  statusMessage?: string;
  locale?: string;
  themePreference?: string;
  status: 'ONLINE' | 'AWAY' | 'DND' | 'OFFLINE';
  readReceiptsEnabled: boolean;
  typingIndicatorsEnabled: boolean;
  preferences?: Record<string, any>;
  settings?: Record<string, any>;
  blockedUserIds?: string[];
  lastSeenAt?: string;
}

export interface Conversation {
  id: string;
  type: 'DIRECT' | 'GROUP';
  title: string;
  description?: string;
  createdBy: string;
  organizationId?: string;
  memberIds: string[];
  lastMessageText?: string;
  lastMessageSenderId?: string;
  lastMessageAt?: string;
  unreadCount?: number;
  pinnedMessageIds?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ConversationMember {
  id: string;
  conversationId: string;
  userId: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER';
  joinedAt: string;
  leftAt?: string;
  lastReadMessageId?: string;
  lastReadAt?: string;
}

export interface MessagePollData {
  question: string;
  options: string[];
  votes: Record<number, string[]>;
  closed: boolean;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  clientMessageId?: string;
  type: 'TEXT' | 'IMAGE' | 'FILE' | 'AUDIO' | 'POLL' | 'SYSTEM';
  text: string;
  replyToMessageId?: string;
  threadRootId?: string;
  attachmentIds: string[];
  reactions: Record<string, string[]>; // emoji -> array of userIds
  pinned: boolean;
  poll?: MessagePollData;
  editedAt?: string;
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;

  // Client-side enriched metadata
  outboxStatus?: 'QUEUED_OFFLINE' | 'SENDING' | 'SENT' | 'FAILED';
  translatedText?: string;
  spamWarning?: string;
  importanceScore?: number;
  audioTranscription?: string;
  audioSummary?: string;
  isAiAutomated?: boolean;
  autoReply?: boolean;
}

export interface Attachment {
  id: string;
  ownerId: string;
  conversationId: string;
  objectKey: string;
  originalFilename: string;
  contentType: string;
  sizeBytes: number;
  scanStatus: string;
  status: string;
  createdAt: string;
}

export interface DeviceSession {
  sessionId: string;
  deviceLabel: string;
  platform: string;
  ipAddress: string;
  lastActiveAt: string;
  createdAt: string;
  isCurrent: boolean;
}

export interface AiAutomationConfig {
  id: string;
  ownerUserId: string;
  conversationId: string;
  mode: 'DRAFT_ONLY' | 'AUTO_REPLY' | 'DELEGATED';
  enabled: boolean;
  approvedScope?: string;
  historyAccessPolicy?: string;
  language?: string;
  tone?: string;
  availabilityMessage?: string;
  approvedTopics?: string[];
  avoidTopics?: string[];
  messageBudget: number;
  messagesSentCount: number;
  allowAnswerIncoming?: boolean;
  allowInitiateNew?: boolean;
  expiryAt?: string;
  createdAt?: string;
  updatedAt?: string;
  stoppedAt?: string;
}

export interface AiJob {
  jobId: string;
  jobType: string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  attemptCount: number;
  failureCode?: string;
  resultData?: any;
  createdAt: string;
  completedAt?: string;
}

export interface AiConversation {
  id: string;
  ownerUserId: string;
  title: string;
  modelPreference: string;
  createdAt: string;
  updatedAt: string;
}

export interface AiMessage {
  id: string;
  aiConversationId: string;
  ownerUserId: string;
  role: 'USER' | 'ASSISTANT' | 'SYSTEM';
  content: string;
  modelUsed?: string;
  createdAt: string;
}

export interface TaskReminder {
  id: string;
  ownerId: string;
  title: string;
  description?: string;
  sourceConversationId?: string;
  sourceMessageId?: string;
  status: 'PENDING' | 'COMPLETED' | 'CANCELLED';
  dueAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduledMessage {
  id: string;
  ownerId: string;
  conversationId: string;
  text: string;
  scheduledAt: string;
  status: 'SCHEDULED' | 'SENT' | 'CANCELLED' | 'FAILED';
  idempotencyKey?: string;
  createdAt: string;
}

export interface OutboxItem {
  clientMessageId: string;
  conversationId: string;
  text: string;
  replyToMessageId?: string;
  attachmentIds?: string[];
  createdAt: string;
  status: 'QUEUED_OFFLINE' | 'SENDING' | 'SENT' | 'FAILED';
  retryCount: number;
}

export type CallType = 'voice' | 'video';

export type CallSignalType =
  | 'CALL_REQUEST'
  | 'CALL_OFFER'
  | 'CALL_ANSWER'
  | 'ICE_CANDIDATE'
  | 'CALL_REJECT'
  | 'CALL_END';

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  startDate: string; // YYYY-MM-DD or ISO
  endDate?: string;
  dateDisplay: string;
  day?: string;
  time?: string;
  venue?: string;
  sourceConversationId?: string;
  sourceConversationTitle?: string;
  sourceMessageId?: string;
  createdAt: string;
  isDismissed?: boolean;
}

export interface CallSignal {
  type: CallSignalType;
  conversationId: string;
  senderId?: string;
  callType?: CallType;
  callerName?: string;
  callerAvatar?: string;
  targetUserId?: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
  reason?: string;
  timestamp?: string;
}
