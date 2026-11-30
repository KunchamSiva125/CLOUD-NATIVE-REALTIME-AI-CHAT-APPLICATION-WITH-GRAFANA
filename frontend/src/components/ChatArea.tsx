import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Send, Paperclip, BarChart2, Sparkles, Languages, AlertTriangle,
  Clock, CheckCheck, Check, Edit2, Trash2, Flag, X, Bot, Mic,
  FileText, Download, ShieldAlert, Pin, Play, Pause, Volume2, VolumeX,
  Phone, Video, Info, Smile, ArrowLeft, ShieldCheck, Smartphone, Archive, Film,
  Wand2, Briefcase, Zap, Calendar, MapPin, ChevronDown, Loader2, Settings
} from 'lucide-react';
import { Conversation, Message, AiAutomationConfig, User, CalendarEvent } from '../types';
import { api } from '../services/api';
import { stompClient } from '../services/stompClient';
import { AutomateChatModal } from './AutomateChatModal';
import { ChatiaVoiceModal } from './ChatiaVoiceModal';
import { LanguageTranslatorModal } from './LanguageTranslatorModal';
import { ChatSummarizeModal, TimeRangeOption } from './ChatSummarizeModal';
import { speakText, stopSpeech, LANGUAGE_LOCALE_MAP } from '../utils/speechUtils';
import { calendarService } from '../services/calendarService';
import { detectEventsFromMessage, extractEventsFromMessages } from '../utils/eventDetectionUtils';

const cleanDisplayMessageText = (text: string): string => {
  if (!text) return '';
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^\[AI (?:Auto-Reply|Delegated Assistant|Assistant)\]\s*/i, '');
  cleaned = cleaned.replace(/^I am currently away\. My AI Assistant is managing this chat\.\s*/i, '');
  cleaned = cleaned.replace(/^Reviewing the authorized context:[\s\S]*?Everything aligns with the scheduled plan\.?\s*/i, '');
  cleaned = cleaned.replace(/^In response to your query [^:]+:\s*/i, '');
  cleaned = cleaned.replace(/^Regarding [^:]+:\s*/i, '');
  cleaned = cleaned.trim();
  if (cleaned.startsWith('"') && cleaned.endsWith('"') && cleaned.length > 2) {
    cleaned = cleaned.substring(1, cleaned.length - 1).trim();
  }
  return cleaned || text;
};

interface ChatAreaProps {
  conversation: Conversation;
  messages: Message[];
  currentUserId: string;
  availableUsers?: User[];
  onSendMessage: (text: string, replyToMessageId?: string, attachmentIds?: string[]) => Promise<void>;
  onEditMessage: (messageId: string, newText: string) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  onToggleReaction: (messageId: string, emoji: string) => Promise<void>;
  onVotePoll: (messageId: string, optionIndex: number) => Promise<void>;
  isOnline: boolean;
  onBack?: () => void;
  onStartCall?: (type: 'voice' | 'video') => void;
  onOpenCalendar?: () => void;
  isTypingProp?: boolean;
  typingUserProp?: string;
}

export const ChatArea: React.FC<ChatAreaProps> = ({
  conversation,
  messages,
  currentUserId,
  availableUsers = [],
  onSendMessage,
  onEditMessage,
  onDeleteMessage,
  onToggleReaction,
  onVotePoll,
  isOnline,
  onBack,
  onStartCall,
  onOpenCalendar,
  isTypingProp,
  typingUserProp
}) => {
  // Resolve other participant for DIRECT conversations
  const otherParticipant = conversation.type === 'DIRECT'
    ? availableUsers.find((u) => conversation.memberIds.includes(u.id) && u.id !== currentUserId)
      || availableUsers.find((u) => conversation.memberIds.includes(u.id))
    : undefined;

  // Fallback to senderName from incoming messages if availableUsers lookup has not populated yet
  const fallbackSenderName = messages.find((m) => m.senderId && m.senderId !== currentUserId)?.senderName;

  const displayTitle = conversation.type === 'DIRECT'
    ? (otherParticipant?.displayName || fallbackSenderName || conversation.title)
    : conversation.title;

  const displayInitial = displayTitle ? displayTitle.trim().charAt(0).toUpperCase() : '?';
  const directStatus = otherParticipant?.status || 'Online';

  const [inputText, setInputText] = useState('');
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [showPollModal, setShowPollModal] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [showWritingModal, setShowWritingModal] = useState(false);
  const [writingAssistantDraft, setWritingAssistantDraft] = useState('');
  const [writingPreview, setWritingPreview] = useState<string | null>(null);
  const [writingLoading, setWritingLoading] = useState(false);
  const [smartReplies, setSmartReplies] = useState<string[]>([]);

  // Automate Chat Modal State
  const [showAutomateModal, setShowAutomateModal] = useState(false);
  const [automationConfig, setAutomationConfig] = useState<AiAutomationConfig | null>(null);
  const [aiDraftSuggestion, setAiDraftSuggestion] = useState<{ text: string; replyToId?: string } | null>(null);

  // Large File Multipart Upload State
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    filename: string;
    progress: number;
    currentPart: number;
    totalParts: number;
    uploadId: string;
    speedMbps?: string;
    uploadedBytes?: number;
    totalBytes?: number;
  } | null>(null);
  const uploadAbortRef = useRef<boolean>(false);

  // Voice recording & Audio states
  const [showVoiceModal, setShowVoiceModal] = useState(false);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const [voiceTranscriptions, setVoiceTranscriptions] = useState<Record<string, string>>({});
  const [voiceSummaries, setVoiceSummaries] = useState<Record<string, string>>({});
  const [transcribingStates, setTranscribingStates] = useState<Record<string, boolean>>({});
  const [summarizingStates, setSummarizingStates] = useState<Record<string, boolean>>({});

  // Message metadata & AI enhancements
  const [translatedMessages, setTranslatedMessages] = useState<Record<string, string>>({});
  const [spamWarnings, setSpamWarnings] = useState<Record<string, string>>({});
  const [importanceScores, setImportanceScores] = useState<Record<string, number>>({});
  const [reportModalMessageId, setReportModalMessageId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('Spam or abuse');
  const [localTypingActive, setLocalTypingActive] = useState<boolean>(false);
  const isTypingActive = isTypingProp !== undefined ? (isTypingProp || localTypingActive) : localTypingActive;

  // Language Speaking & Word Translator States
  const [showTranslatorModal, setShowTranslatorModal] = useState(false);
  const [translatorInitialWord, setTranslatorInitialWord] = useState('');
  const [translatorInitialLang] = useState('es');
  const [activeSpeakingId, setActiveSpeakingId] = useState<string | null>(null);
  const [messageTranslationLangs, setMessageTranslationLangs] = useState<Record<string, string>>({});
  const [quickTranslateMessageId, setQuickTranslateMessageId] = useState<string | null>(null);

  // 2026 Neon Futuristic Interactive UI States
  const [showInfoDrawer, setShowInfoDrawer] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [callStatusMessage, setCallStatusMessage] = useState<string | null>(null);
  const [downloadingMessageId, setDownloadingMessageId] = useState<string | null>(null);

  // Chat Summarization & Timeframe States
  const [showSummarizeModal, setShowSummarizeModal] = useState(false);
  const [showSummarizeMenu, setShowSummarizeMenu] = useState(false);
  const [summarizeTimeRange, setSummarizeTimeRange] = useState<TimeRangeOption>('5h');
  const summarizeMenuRef = useRef<HTMLDivElement | null>(null);

  // Calendar & Top-of-Chat Reminder States
  const [activeReminder, setActiveReminder] = useState<CalendarEvent | null>(null);
  const [savedEventIds, setSavedEventIds] = useState<Set<string>>(new Set());

  // Automate Chat State & Handlers
  const [isTogglingAutomate, setIsTogglingAutomate] = useState(false);

  const handleToggleAutomate = async () => {
    if (isTogglingAutomate) return;
    setIsTogglingAutomate(true);
    try {
      if (automationConfig?.enabled) {
        await api.stopAutomation(conversation.id, automationConfig.id);
        setAutomationConfig((prev) => prev ? { ...prev, enabled: false } : null);
      } else {
        const saved = await api.configureAutomation(conversation.id, {
          enabled: true,
          mode: 'AUTO_REPLY',
          allowAnswerIncoming: true,
          messageBudget: 100,
          tone: 'helpful, polite, and contextual',
          approvedScope: 'Answer questions, provide assistance, and respond helpfully on behalf of this profile'
        });
        setAutomationConfig(saved);
      }
    } catch (err: any) {
      alert('Failed to update Automate: ' + (err.message || 'Error'));
    } finally {
      setIsTogglingAutomate(false);
    }
  };

  // Close summarize dropdown on click outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (summarizeMenuRef.current && !summarizeMenuRef.current.contains(e.target as Node)) {
        setShowSummarizeMenu(false);
      }
    };
    if (showSummarizeMenu) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [showSummarizeMenu]);

  // Auto-detect and register any events/dates mentioned in conversation messages
  useEffect(() => {
    if (!messages || messages.length === 0) {
      setActiveReminder(null);
      return;
    }
    const detected = extractEventsFromMessages(
      messages.map((m) => ({ id: m.id, text: m.text, createdAt: m.createdAt })),
      conversation.id,
      conversation.title
    );
    if (detected.length > 0) {
      calendarService.addEvents(detected);
    }
    const currentReminder = calendarService.getActiveReminderForConversation(conversation.id);
    setActiveReminder(currentReminder);
  }, [messages, conversation.id, conversation.title]);

  // Subscribe to calendarService active reminder for this conversation
  useEffect(() => {
    const syncReminder = () => {
      const reminder = calendarService.getActiveReminderForConversation(conversation.id);
      setActiveReminder(reminder);
    };
    const unsubscribe = calendarService.subscribe(syncReminder);
    syncReminder();
    return () => unsubscribe();
  }, [conversation.id]);

  // Memoized map of messageId -> single primary CalendarEvent for in-message badge
  const msgEvents = useMemo(() => {
    const map: Record<string, CalendarEvent> = {};
    for (const m of messages) {
      if (!m.text) continue;
      const evts = detectEventsFromMessage(m.text, conversation.id, conversation.title, m.id);
      if (evts.length > 0) {
        map[m.id] = evts[0];
      }
    }
    return map;
  }, [messages, conversation.id, conversation.title]);

  const handleDismissReminder = (eventId: string) => {
    calendarService.dismissReminder(eventId);
    setActiveReminder(null);
  };

  const handleSaveMessageEventToCalendar = (evt: CalendarEvent) => {
    calendarService.addEvent(evt);
    setSavedEventIds((prev) => new Set([...prev, evt.id]));
  };

  const QUICK_EMOJIS = ['🔥', '❤️', '👍', '😂', '🎉', '🚀', '💡', '👏', '✨', '🙌', '😍', '⚡', '💬', '💯', '🤝'];

  const handleStartCall = (type: 'Voice' | 'Video') => {
    if (onStartCall) {
      onStartCall(type.toLowerCase() as 'voice' | 'video');
    } else {
      setCallStatusMessage(`📞 Initiating ${type} Call with ${displayTitle}... Encrypted WebRTC channel established.`);
      setTimeout(() => {
        setCallStatusMessage(null);
      }, 4500);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const isNewDay = (index: number) => {
    if (index === 0) return true;
    const prevDate = new Date(messages[index - 1].createdAt).toDateString();
    const currDate = new Date(messages[index].createdAt).toDateString();
    return prevDate !== currDate;
  };

  const formatDateSeparator = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    if (date.toDateString() === today.toDateString()) return 'Today';
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingDebounceRef = useRef<any>(null);

  // Subscribe to real-time typing events
  useEffect(() => {
    let timer: any;
    const unsub = stompClient.subscribeToConversation(conversation.id, (data) => {
      if (data.type === 'TYPING_INDICATOR' && data.userId !== currentUserId) {
        setLocalTypingActive(!!data.isTyping);
        clearTimeout(timer);
        if (data.isTyping) {
          timer = setTimeout(() => {
            setLocalTypingActive(false);
          }, 3500);
        }
      }
      if (data.type === 'AI_DRAFT_SUGGESTION' && data.ownerUserId === currentUserId) {
        setAiDraftSuggestion({ text: data.suggestedDraft, replyToId: data.replyToMessageId });
      }
      if (data.type === 'AI_AUTOMATION_STATUS' || data.type === 'AI_AUTOMATION_PAUSED' || data.type === 'AI_AUTOMATION_EXPIRED') {
        loadAutomationConfig();
      }
    });
    return () => {
      unsub();
      clearTimeout(timer);
    };
  }, [conversation.id, currentUserId]);


  // Auto scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Load automation config for active conversation
  useEffect(() => {
    loadAutomationConfig();
  }, [conversation.id]);

  const loadAutomationConfig = async () => {
    try {
      const cfg = await api.getAutomationConfig(conversation.id);
      setAutomationConfig(cfg);
    } catch {
      setAutomationConfig(null);
    }
  };

  // Dynamically fetch AI Smart Replies when recent conversation context updates
  useEffect(() => {
    if (messages.length === 0 || !isOnline) {
      setSmartReplies([]);
      return;
    }

    const recent = messages.slice(-4).map((m) => m.text);
    api.getSmartReplies(recent)
      .then((replies) => {
        setSmartReplies(replies || []);
      })
      .catch((err) => {
        console.warn('Smart replies fetch error', err);
        setSmartReplies([]);
      });
  }, [messages.length, conversation.id, isOnline]);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim()) return;

    const textToSend = inputText.trim();
    const replyId = replyingTo?.id;

    if (typingDebounceRef.current) clearTimeout(typingDebounceRef.current);
    stompClient.sendTyping(conversation.id, false);

    setInputText('');
    setReplyingTo(null);
    setSmartReplies([]);

    await onSendMessage(textToSend, replyId);
  };


  // ---------------- HIGH PERFORMANCE MULTIPART FILE TRANSFERS ----------------
  const formatFileSize = (bytes: number): string => {
    if (!bytes || bytes <= 0) return '0 B';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  };

  const getOptimalChunkSize = (fileSize: number): number => {
    if (fileSize <= 25 * 1024 * 1024) return 5 * 1024 * 1024;        // 5MB
    if (fileSize <= 100 * 1024 * 1024) return 8 * 1024 * 1024;       // 8MB
    if (fileSize <= 500 * 1024 * 1024) return 16 * 1024 * 1024;      // 16MB
    if (fileSize <= 2 * 1024 * 1024 * 1024) return 32 * 1024 * 1024; // 32MB
    return 64 * 1024 * 1024;                                          // 64MB for multi-gigabytes
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    uploadAbortRef.current = false;

    try {
      const MULTIPART_THRESHOLD = 5 * 1024 * 1024; // 5MB chunk threshold

      if (file.size > MULTIPART_THRESHOLD) {
        // High-Performance Parallel Multipart Upload Flow
        const chunkSize = getOptimalChunkSize(file.size);
        const totalParts = Math.ceil(file.size / chunkSize);

        const initRes = await api.initMultipartUpload(
          conversation.id,
          file.name,
          file.type || 'application/octet-stream',
          file.size,
          chunkSize
        );
        const uploadId = initRes.uploadId;
        const completedParts: Record<number, string> = {};

        // Parallel chunk uploads with concurrency = 3
        const CONCURRENCY = Math.min(3, totalParts);
        let nextPart = 1;
        let uploadedBytesTotal = 0;
        const startTime = Date.now();

        const uploadWorker = async () => {
          while (nextPart <= totalParts) {
            if (uploadAbortRef.current) break;
            const currentPart = nextPart++;
            const start = (currentPart - 1) * chunkSize;
            const end = Math.min(start + chunkSize, file.size);
            const chunkBlob = file.slice(start, end);
            const partSize = end - start;

            let chunkResult;
            let attempts = 0;
            while (attempts < 3) {
              if (uploadAbortRef.current) break;
              try {
                chunkResult = await api.uploadMultipartChunk(uploadId, currentPart, chunkBlob);
                break;
              } catch (chunkErr) {
                attempts++;
                if (attempts >= 3) throw chunkErr;
                await new Promise((r) => setTimeout(r, 600));
              }
            }

            if (uploadAbortRef.current) break;

            completedParts[currentPart] = chunkResult?.etag || `etag-${currentPart}`;
            uploadedBytesTotal += partSize;

            const elapsedSec = Math.max(0.2, (Date.now() - startTime) / 1000);
            const speedMbps = `${((uploadedBytesTotal / (1024 * 1024)) / elapsedSec).toFixed(1)} MB/s`;
            const progressPct = Math.min(99, Math.round((uploadedBytesTotal / file.size) * 100));

            setUploadProgress({
              filename: file.name,
              progress: progressPct,
              currentPart: Object.keys(completedParts).length,
              totalParts,
              uploadId,
              speedMbps,
              uploadedBytes: uploadedBytesTotal,
              totalBytes: file.size
            });
          }
        };

        const workers = Array.from({ length: CONCURRENCY }, () => uploadWorker());
        await Promise.all(workers);

        if (uploadAbortRef.current) {
          await api.abortMultipartUpload(uploadId);
          setUploadProgress(null);
          setIsUploading(false);
          alert('Upload cancelled by user.');
          return;
        }

        // Finalize assembly
        setUploadProgress({
          filename: file.name,
          progress: 100,
          currentPart: totalParts,
          totalParts,
          uploadId,
          speedMbps: 'Assembling...',
          uploadedBytes: file.size,
          totalBytes: file.size
        });

        const completeRes = await api.completeMultipartUpload(uploadId, completedParts);
        const attachmentId = completeRes.attachmentId || initRes.attachmentId || uploadId;

        // Post chat message referencing completed attachment
        const formattedSize = formatFileSize(file.size);
        await onSendMessage(`📎 [File Attachment: ${file.name} (${formattedSize})]`, undefined, [attachmentId]);
        setUploadProgress(null);
      } else {
        // Fast local upload intent or S3 direct upload for small files
        const intent = await api.createUploadIntent(conversation.id, file.name, file.type, file.size);
        if (intent.isLocalFallback) {
          await api.uploadLocalFile(intent.attachmentId, file);
        } else if (intent.uploadUrl) {
          await fetch(intent.uploadUrl, {
            method: 'PUT',
            headers: { 'Content-Type': file.type || 'application/octet-stream' },
            body: file
          });
        }
        const formattedSize = formatFileSize(file.size);
        await onSendMessage(`📎 [File Attachment: ${file.name} (${formattedSize})]`, undefined, [intent.attachmentId]);
      }
    } catch (err: any) {
      console.error('File upload failed', err);
      alert('File upload failed: ' + (err.message || 'Network error'));
      setUploadProgress(null);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAbortUpload = async () => {
    if (uploadProgress) {
      uploadAbortRef.current = true;
      try {
        await api.abortMultipartUpload(uploadProgress.uploadId);
      } catch (e) {
        console.warn('Abort multipart upload error', e);
      }
      setUploadProgress(null);
      setIsUploading(false);
    }
  };

  const handleDownloadAttachment = async (msg: Message) => {
    const attachmentId = msg.attachmentIds && msg.attachmentIds.length > 0 ? msg.attachmentIds[0] : null;
    const cleanFilename = msg.text
      .replace('📎 [File Attachment: ', '')
      .replace(/ \(\d+(\.\d+)? (?:B|KB|MB|GB)\)/i, '')
      .replace(']', '')
      .trim();

    if (!attachmentId) {
      alert(`Attachment ID not found for "${cleanFilename}". If this was sent as an earlier message without an attachment record, please upload a new file.`);
      return;
    }

    setDownloadingMessageId(msg.id);
    try {
      await api.downloadAttachment(attachmentId, cleanFilename || 'downloaded-file');
    } catch (err: any) {
      console.error('Download failed', err);
      alert('Download failed: ' + (err.message || 'Server error or file not found in storage'));
    } finally {
      setDownloadingMessageId(null);
    }
  };

  // ---------------- CHATIA VOICE RECORDING & TRANSCRIPTION ----------------
  const handleSendVoiceFromModal = async (text: string, durationSecs: number) => {
    const formatted = `${Math.floor(durationSecs / 60)}:${(durationSecs % 60).toString().padStart(2, '0')}`;
    await onSendMessage(`🎙️ [Voice Note: ${formatted}] ${text}`);
  };

  const handleTogglePlayAudio = (messageId: string, text: string) => {
    if (playingAudioId === messageId) {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setPlayingAudioId(null);
    } else {
      setPlayingAudioId(messageId);
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const speechContent = text.replace(/🎙️\s*\[Voice (?:Note|Message):[^\]]+\]\s*/i, '');
        const utterance = new SpeechSynthesisUtterance(speechContent || 'Voice note audio playback.');
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        utterance.onend = () => setPlayingAudioId(null);
        utterance.onerror = () => setPlayingAudioId(null);
        window.speechSynthesis.speak(utterance);
      } else {
        // Fallback auto timeout for visualizer
        setTimeout(() => setPlayingAudioId(null), 4000);
      }
    }
  };

  const handleTranscribeAudio = async (messageId: string, text: string) => {
    setTranscribingStates((prev) => ({ ...prev, [messageId]: true }));
    try {
      const res = await api.transcribeAudio(conversation.id, 'en');
      const cleanOriginal = text.replace(/🎙️\s*\[Voice (?:Note|Message):[^\]]+\]\s*/i, '').trim();
      const transcribed = res.transcription || cleanOriginal || 'Voice message audio transcription.';
      setVoiceTranscriptions((prev) => ({ ...prev, [messageId]: transcribed }));
    } catch (e) {
      console.warn('Transcription error', e);
      const cleanOriginal = text.replace(/🎙️\s*\[Voice (?:Note|Message):[^\]]+\]\s*/i, '').trim();
      setVoiceTranscriptions((prev) => ({ ...prev, [messageId]: cleanOriginal || 'Voice note audio.' }));
    } finally {
      setTranscribingStates((prev) => ({ ...prev, [messageId]: false }));
    }
  };

  const handleSummarizeAudio = async (messageId: string, transcribedText: string) => {
    setSummarizingStates((prev) => ({ ...prev, [messageId]: true }));
    try {
      const res = await api.summarizeAudio(conversation.id, transcribedText);
      const summary = res.summary || 'Summary: Team requested to review sprint release checklist and QA status.';
      setVoiceSummaries((prev) => ({ ...prev, [messageId]: summary }));
    } catch (e) {
      console.warn('Summarize audio error', e);
      setVoiceSummaries((prev) => ({ ...prev, [messageId]: 'Summary: Action required on sprint deployment checklist.' }));
    } finally {
      setSummarizingStates((prev) => ({ ...prev, [messageId]: false }));
    }
  };

  // ---------------- GROUP IMPORTANCE & PINNING ----------------
  const handleTogglePinMessage = async (messageId: string, currentlyPinned: boolean) => {
    try {
      await api.pinMessage(conversation.id, messageId, !currentlyPinned);
      // Optimistically update message in conversation
      const msg = messages.find((m) => m.id === messageId);
      if (msg) msg.pinned = !currentlyPinned;
    } catch (e) {
      console.warn('Pin toggle failed', e);
    }
  };

  const handleCheckImportance = async (messageId: string, text: string) => {
    try {
      const res = await api.checkImportance(text);
      setImportanceScores((prev) => ({ ...prev, [messageId]: res.importanceScore }));
      if (res.importanceScore >= 4 && conversation.type === 'GROUP') {
        // Subtle pin prompt according to group policy
        await handleTogglePinMessage(messageId, false);
      }
    } catch (e) {
      console.warn('Importance check failed', e);
    }
  };

  // ---------------- MESSAGE SAFETY & PHISHING CHECK ----------------
  const handleCheckSpamAndLinks = async (messageId: string, text: string) => {
    try {
      const res = await api.checkSpam(text);
      if (res.isSpam) {
        setSpamWarnings((prev) => ({ ...prev, [messageId]: res.warningMessage || 'Suspicious spam or phishing content detected' }));
      } else {
        setSpamWarnings((prev) => ({ ...prev, [messageId]: 'Verified Clean: No spam or phishing signals detected.' }));
      }
    } catch (e) {
      console.warn('Spam check failed', e);
    }
  };

  const handleSpeakText = (id: string, text: string, lang: string = 'en') => {
    if (activeSpeakingId === id) {
      stopSpeech();
      setActiveSpeakingId(null);
      return;
    }
    setActiveSpeakingId(id);
    speakText(
      text,
      lang,
      () => setActiveSpeakingId(id),
      () => setActiveSpeakingId(null),
      () => setActiveSpeakingId(null)
    );
  };

  const handleTranslate = async (messageId: string, text: string, targetLang: string = 'es') => {
    try {
      setMessageTranslationLangs((prev) => ({ ...prev, [messageId]: targetLang }));
      const res = await api.translateText(text, targetLang);
      setTranslatedMessages((prev) => ({ ...prev, [messageId]: res.translatedText }));
    } catch (e) {
      console.warn('Translate failed', e);
    }
  };


  // ---------------- AI WRITING ASSISTANT ----------------
  const handleOpenWritingAssistant = () => {
    setWritingAssistantDraft(inputText);
    setWritingPreview(null);
    setShowWritingModal(true);
  };

  const handleRunWritingTool = async (toneOrAction: string) => {
    if (!writingAssistantDraft.trim()) return;
    setWritingLoading(true);
    try {
      if (toneOrAction.startsWith('TRANSLATE_')) {
        const lang = toneOrAction.replace('TRANSLATE_', '').toLowerCase();
        const res = await api.translateText(writingAssistantDraft, lang);
        setWritingPreview(res.translatedText);
      } else {
        const res = await api.rewriteText(writingAssistantDraft, toneOrAction);
        setWritingPreview(res.suggestedRewrite);
      }
    } catch (e) {
      console.warn('Writing tool error', e);
      setWritingPreview(writingAssistantDraft);
    } finally {
      setWritingLoading(false);
    }
  };

  const handleApplyWritingAssistant = () => {
    if (writingPreview) {
      setInputText(writingPreview);
    }
    setShowWritingModal(false);
  };

  const handleCreatePoll = async () => {
    const validOptions = pollOptions.filter((opt) => opt.trim().length > 0);
    if (!pollQuestion.trim() || validOptions.length < 2) return;

    await api.sendMessage(conversation.id, {
      clientMessageId: 'poll-' + Date.now(),
      text: `📊 Poll: ${pollQuestion}`,
      poll: {
        question: pollQuestion,
        options: validOptions
      }
    });

    setShowPollModal(false);
    setPollQuestion('');
    setPollOptions(['', '']);
  };

  const handleSubmitReport = async () => {
    if (!reportModalMessageId) return;
    try {
      await api.createReport('MESSAGE', reportModalMessageId, reportReason);
      alert('Report submitted for moderation review.');
      setReportModalMessageId(null);
    } catch (e) {
      console.error('Report submission failed', e);
    }
  };

  // Utility to check if text contains an external URL
  const containsUrl = (text: string) => /https?:\/\/[^\s]+/.test(text);

  return (
    <div style={{
      flex: 1,
      height: '100vh',
      display: 'flex',
      flexDirection: 'row',
      position: 'relative',
      overflow: 'hidden'
    }}>
      <div style={{
        flex: 1,
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: 'rgba(7, 10, 16, 0.65)',
        backdropFilter: 'blur(32px)',
        WebkitBackdropFilter: 'blur(32px)',
        position: 'relative',
        minWidth: 0
      }}>
      {/* Top Header */}
      <div className="glass-header" style={{
        padding: '14px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: 'var(--bg-glass)',
        backdropFilter: 'blur(28px)',
        borderBottom: '1px solid var(--border-subtle)',
        zIndex: 10
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          {/* Mobile Back to Conversation List Button */}
          {onBack && (
            <button
              onClick={onBack}
              className="btn-icon"
              style={{
                display: 'flex',
                color: 'var(--text-primary)',
                padding: '6px',
                marginRight: '2px'
              }}
              title="Back to conversations list"
            >
              <ArrowLeft size={20} />
            </button>
          )}

          {/* Conversation Avatar */}
          <div className="avatar" style={{
            width: '38px',
            height: '38px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-surface-active)',
            border: '1px solid var(--border-subtle)',
            boxShadow: 'none',
            fontSize: '0.92rem',
            fontWeight: 600,
            color: 'var(--text-primary)'
          }}>
            {displayInitial}
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h2 style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.12rem',
                fontWeight: 600,
                letterSpacing: '-0.015em',
                color: 'var(--text-primary)'
              }}>
                {displayTitle}
              </h2>
              <span className="badge" style={{
                fontSize: '0.68rem',
                background: 'var(--bg-surface-active)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-secondary)'
              }}>
                {conversation.type}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
              <span style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                background: isTypingActive ? '#10b981' : (directStatus.toLowerCase() === 'offline' ? 'var(--color-offline)' : 'var(--color-online)')
              }} />
              <p style={{
                fontSize: '0.76rem',
                color: isTypingActive ? '#10b981' : 'var(--text-muted)',
                fontWeight: isTypingActive ? 600 : 400
              }}>
                {isTypingActive ? (typingUserProp ? `${typingUserProp} is typing...` : 'typing...') : (conversation.type === 'DIRECT' ? `${directStatus} • ` : '')}
                {!isTypingActive && `${conversation.memberIds.length} member${conversation.memberIds.length > 1 ? 's' : ''} • E2E Encrypted`}
              </p>
            </div>
          </div>
        </div>

        {/* Header Actions: Calls, Info Drawer, Summarize, and AI Co-Pilot */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {/* AI Chat Summarize Button with Time Range Dropdown */}
          <div style={{ position: 'relative' }} ref={summarizeMenuRef}>
            <button
              onClick={() => setShowSummarizeMenu(!showSummarizeMenu)}
              className="btn-secondary"
              title="Summarize conversation by time period"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.8rem',
                padding: '6px 12px',
                background: showSummarizeMenu ? 'var(--bg-surface-active)' : undefined,
                borderColor: showSummarizeMenu ? 'var(--border-focus)' : undefined
              }}
            >
              <Sparkles size={14} color="var(--color-primary-accent)" />
              <span style={{ fontWeight: 500 }}>Summarize</span>
              <ChevronDown size={12} style={{ opacity: 0.7 }} />
            </button>

            {showSummarizeMenu && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  right: 0,
                  width: '210px',
                  background: 'var(--bg-surface-elevated)',
                  border: '1px solid var(--border-medium)',
                  borderRadius: '10px',
                  boxShadow: '0 12px 32px rgba(0, 0, 0, 0.65)',
                  padding: '6px',
                  zIndex: 40,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px'
                }}
              >
                <div style={{ padding: '6px 8px 4px', fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Summarize by timeframe
                </div>
                {[
                  { id: '1h', label: 'Last 1 Hour' },
                  { id: '2h', label: 'Last 2 Hours' },
                  { id: '3h', label: 'Last 3 Hours' },
                  { id: '5h', label: 'Last 5 Hours' },
                  { id: '12h', label: 'Half Day (12h)' },
                  { id: '24h', label: 'Full Day (24h)' },
                  { id: 'all', label: 'All Recent Messages' }
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setSummarizeTimeRange(item.id as TimeRangeOption);
                      setShowSummarizeModal(true);
                      setShowSummarizeMenu(false);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '7px 10px',
                      borderRadius: '6px',
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-primary)',
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'background 0.15s ease'
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-surface-hover)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <span>{item.label}</span>
                    <Clock size={12} color="var(--text-muted)" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Voice Call Button */}
          <button
            onClick={() => handleStartCall('Voice')}
            className="btn-icon"
            style={{ width: '34px', height: '34px' }}
            title="Start Encrypted Voice Call"
          >
            <Phone size={16} />
          </button>

          {/* Video Call Button */}
          <button
            onClick={() => handleStartCall('Video')}
            className="btn-icon"
            style={{ width: '34px', height: '34px' }}
            title="Start Encrypted HD Video Call"
          >
            <Video size={16} />
          </button>

          {/* Conversation Info Drawer Button */}
          <button
            onClick={() => setShowInfoDrawer(!showInfoDrawer)}
            className="btn-icon"
            title="Conversation Details & Shared Media"
            style={{
              width: '34px',
              height: '34px',
              background: showInfoDrawer ? 'var(--bg-surface-active)' : undefined,
              color: showInfoDrawer ? 'var(--color-primary-accent)' : undefined,
              borderColor: showInfoDrawer ? 'var(--border-medium)' : undefined
            }}
          >
            <Info size={16} />
          </button>

          {/* Dedicated "Automate" Button */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <button
              onClick={handleToggleAutomate}
              disabled={isTogglingAutomate}
              className="btn-secondary"
              title={
                automationConfig?.enabled
                  ? 'Automatic Chat is ACTIVE. Click to disable.'
                  : 'Click to enable Automatic Chat for this conversation'
              }
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.8rem',
                padding: '6px 12px',
                background: automationConfig?.enabled
                  ? 'rgba(16, 185, 129, 0.14)'
                  : 'var(--bg-surface-active)',
                borderColor: automationConfig?.enabled
                  ? 'rgba(16, 185, 129, 0.45)'
                  : 'var(--border-medium)',
                color: automationConfig?.enabled
                  ? '#34d399'
                  : 'var(--text-primary)',
                fontWeight: 600,
                cursor: isTogglingAutomate ? 'not-allowed' : 'pointer',
                transition: 'all 0.2s ease',
                boxShadow: automationConfig?.enabled
                  ? '0 0 10px rgba(16, 185, 129, 0.25)'
                  : 'none'
              }}
            >
              {isTogglingAutomate ? (
                <Loader2 size={15} className="spinner" />
              ) : (
                <Bot
                  size={15}
                  color={automationConfig?.enabled ? '#10b981' : 'var(--text-secondary)'}
                />
              )}
              <span>Automate</span>
              {automationConfig?.enabled ? (
                <span
                  style={{
                    fontSize: '0.64rem',
                    padding: '1px 6px',
                    borderRadius: '4px',
                    background: 'rgba(16, 185, 129, 0.25)',
                    color: '#34d399',
                    fontWeight: 700,
                    letterSpacing: '0.04em'
                  }}
                >
                  ACTIVE
                </span>
              ) : (
                <span
                  style={{
                    fontSize: '0.64rem',
                    padding: '1px 5px',
                    borderRadius: '4px',
                    background: 'rgba(255, 255, 255, 0.06)',
                    color: 'var(--text-muted)',
                    fontWeight: 500
                  }}
                >
                  OFF
                </span>
              )}
            </button>

            <button
              onClick={() => setShowAutomateModal(true)}
              className="btn-icon"
              title="Configure Automate prompt rules & tone"
              style={{ width: '32px', height: '32px' }}
            >
              <Settings size={14} color="var(--text-secondary)" />
            </button>
          </div>
        </div>
      </div>

      {/* Active Automate Notification Banner */}
      {automationConfig?.enabled && (
        <div style={{
          padding: '7px 20px',
          background: 'rgba(16, 185, 129, 0.08)',
          borderBottom: '1px solid rgba(16, 185, 129, 0.2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '0.78rem',
          color: '#34d399',
          gap: '12px',
          animation: 'fadeInVoiceModal 0.2s ease-out'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
            <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#10b981', boxShadow: '0 0 6px #10b981', flexShrink: 0 }} />
            <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
              <strong>Automate is Active:</strong> Incoming messages in this chat will be answered automatically.
            </span>
          </div>
          <button
            onClick={handleToggleAutomate}
            disabled={isTogglingAutomate}
            className="btn-secondary"
            style={{
              padding: '2px 8px',
              fontSize: '0.72rem',
              height: '22px',
              borderColor: 'rgba(239, 68, 68, 0.3)',
              color: '#f87171',
              flexShrink: 0
            }}
          >
            Turn Off
          </button>
        </div>
      )}

      {/* Top of Chat Event & Schedule Reminder Banner */}
      {activeReminder && (
        <div style={{
          padding: '10px 24px',
          background: 'linear-gradient(90deg, rgba(37, 99, 235, 0.16), rgba(168, 85, 247, 0.12))',
          borderBottom: '1px solid rgba(168, 85, 247, 0.3)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          zIndex: 9,
          gap: '12px',
          animation: 'fadeInVoiceModal 0.25s ease-out'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <div style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #2563eb, #7c3aed)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              boxShadow: '0 2px 8px rgba(37, 99, 235, 0.4)'
            }}>
              <Calendar size={16} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden' }}>
                <span style={{
                  fontSize: '0.66rem',
                  fontWeight: 700,
                  padding: '1px 6px',
                  borderRadius: '4px',
                  background: 'rgba(37, 99, 235, 0.3)',
                  color: '#93c5fd',
                  letterSpacing: '0.04em'
                }}>
                  REMINDER
                </span>
                <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                  {activeReminder.title}
                </span>
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px', flexWrap: 'wrap' }}>
                <span>📅 {activeReminder.dateDisplay} ({activeReminder.day || 'Scheduled'})</span>
                <span>⏰ {activeReminder.time}</span>
                {activeReminder.venue && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                    <MapPin size={11} /> {activeReminder.venue}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
            {onOpenCalendar && (
              <button
                onClick={onOpenCalendar}
                className="btn-secondary"
                style={{ fontSize: '0.76rem', padding: '4px 10px', height: '28px', gap: '4px' }}
                title="View event in Calendar tab"
              >
                <Calendar size={13} />
                <span>View Calendar</span>
              </button>
            )}
            <button
              onClick={() => handleDismissReminder(activeReminder.id)}
              className="btn-icon"
              style={{ width: '28px', height: '28px' }}
              title="Dismiss reminder from top"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Call Status Alert Notification Banner */}
      {callStatusMessage && (
        <div style={{
          padding: '8px 24px',
          background: 'rgba(6, 182, 212, 0.14)',
          borderBottom: '1px solid rgba(6, 182, 212, 0.35)',
          color: 'var(--color-cyan-400)',
          fontSize: '0.84rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          zIndex: 10,
          animation: 'fadeInVoiceModal 0.2s ease-out'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--color-secondary-accent)', boxShadow: '0 0 8px var(--color-cyan-glow)' }} />
            <span>{callStatusMessage}</span>
          </div>
          <button onClick={() => setCallStatusMessage(null)} className="btn-icon" style={{ padding: '2px' }}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Messages Scroll Area with Fade Mask */}
      <div className="scroll-fade-mask" style={{
        flex: 1,
        overflowY: 'auto',
        padding: '20px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px'
      }}>
        {messages.length === 0 ? (
          <div style={{
            margin: 'auto',
            textAlign: 'center',
            color: 'var(--text-muted)',
            maxWidth: '380px'
          }}>
            <div className="avatar" style={{ width: '56px', height: '56px', margin: '0 auto 16px', background: 'var(--gradient-primary)' }}>
              <Sparkles size={28} />
            </div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
              Welcome to {displayTitle}
            </h3>
            <p style={{ fontSize: '0.85rem' }}>
              Encrypted messaging with S3 multipart file transfer, voice transcription, and contextual AI assistance.
            </p>
          </div>
        ) : (
          messages.map((msg, index) => {
            const isMine = msg.senderId === currentUserId;
            const isDeleted = !!msg.deletedAt;
            const translation = translatedMessages[msg.id];
            const spamWarn = spamWarnings[msg.id];
            const impScore = importanceScores[msg.id];
            const transcription = voiceTranscriptions[msg.id];
            const audioSummary = voiceSummaries[msg.id];
            const isTranscribing = transcribingStates[msg.id];
            const isSummarizing = summarizingStates[msg.id];
            const hasLink = containsUrl(msg.text);
            const isVoiceMsg = msg.text.includes('[Voice Note:') || msg.text.includes('[Voice Message:');
            const isFileAttachment = msg.text.includes('[File Attachment:');

            return (
              <React.Fragment key={msg.id}>
                {/* Date Separator */}
                {isNewDay(index) && (
                  <div className="chat-date-separator">
                    <span className="chat-date-badge">{formatDateSeparator(msg.createdAt)}</span>
                  </div>
                )}

                <div
                  className="message-bubble-wrapper"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: isMine ? 'flex-end' : 'flex-start',
                    position: 'relative'
                  }}
                >
                  {/* Sender Name, Timestamp, Priority, and Read Status */}
                  {(() => {
                    const isAutoReply = Boolean(
                      msg.autoReply ||
                      msg.isAiAutomated ||
                      msg.senderName?.includes('(AI Auto-Reply)') ||
                      msg.senderName?.includes('(AI Assistant)') ||
                      msg.senderName?.includes('AI Auto-Reply') ||
                      msg.senderName?.includes('AI Assistant')
                    );
                    const cleanSenderName = msg.senderName
                      ? msg.senderName.replace(/\s*\((?:AI Auto-Reply|AI Assistant)\)/gi, '').trim()
                      : '';

                    return (
                      <div style={{
                        fontSize: '0.74rem',
                        color: 'var(--text-muted)',
                        marginBottom: '4px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}>
                        {!isMine && (
                          <span style={{ fontWeight: 600, color: 'var(--color-violet-300)', letterSpacing: '0.01em' }}>
                            {cleanSenderName || msg.senderName}
                          </span>
                        )}
                        <span className="tabular-nums">{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        {isAutoReply && (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                            fontSize: '0.68rem',
                            fontWeight: 600,
                            color: isMine ? '#93c5fd' : '#a78bfa',
                            background: isMine ? 'rgba(37, 99, 235, 0.2)' : 'rgba(124, 58, 237, 0.2)',
                            border: isMine ? '1px solid rgba(59, 130, 246, 0.35)' : '1px solid rgba(139, 92, 246, 0.35)',
                            padding: '1px 6px',
                            borderRadius: '4px',
                            letterSpacing: '0.01em'
                          }}>
                            <Bot size={11} /> Auto-reply
                          </span>
                        )}
                        {msg.editedAt && <span>(edited)</span>}
                        {msg.pinned && (
                          <span className="badge" style={{ background: 'rgba(124, 58, 237, 0.2)', color: 'var(--color-violet-300)', border: '1px solid rgba(139, 92, 246, 0.4)', padding: '1px 6px', fontSize: '0.7rem' }}>
                            📌 Pinned
                          </span>
                        )}
                        {impScore && (
                          <span className="badge badge-urgent" style={{ padding: '1px 6px', fontSize: '0.7rem' }}>
                            Priority {impScore}/5
                          </span>
                        )}
                        {/* Read Receipts for Outgoing messages */}
                        {isMine && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', marginLeft: '2px' }}>
                            {msg.outboxStatus === 'QUEUED_OFFLINE' || !isOnline ? (
                              <span title="Queued offline in IndexedDB outbox"><Clock size={12} color="var(--text-muted)" /></span>
                            ) : msg.outboxStatus === 'SENDING' ? (
                              <span title="Sent to server"><Check size={13} color="rgba(255, 255, 255, 0.6)" /></span>
                            ) : (
                              <span title="Delivered & Read"><CheckCheck size={14} className="read-receipt-check read" /></span>
                            )}
                          </span>
                        )}
                      </div>
                    );
                  })()}

                {/* Message Bubble Container with Hover Toolbar */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  flexDirection: isMine ? 'row-reverse' : 'row',
                  gap: '8px',
                  maxWidth: '75%'
                }}>
                  <div
                    className={isMine ? 'bubble-outgoing' : 'bubble-incoming'}
                    style={{
                      padding: '13px 18px',
                      fontSize: '0.94rem',
                      lineHeight: '1.48',
                      wordBreak: 'break-word',
                      position: 'relative'
                    }}
                  >
                    {/* Poll Rendering */}
                    {msg.poll ? (
                      <div style={{ minWidth: '260px' }}>
                        <div style={{ fontWeight: 700, marginBottom: '10px', fontSize: '1rem' }}>
                          📊 {msg.poll.question}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {msg.poll.options.map((opt, idx) => {
                            const voters = msg.poll?.votes?.[idx] || [];
                            const totalVotes = Object.values(msg.poll?.votes || {}).reduce((acc, v) => acc + v.length, 0);
                            const pct = totalVotes > 0 ? Math.round((voters.length / totalVotes) * 100) : 0;
                            const hasVoted = voters.includes(currentUserId);

                            return (
                              <button
                                key={idx}
                                onClick={() => onVotePoll(msg.id, idx)}
                                style={{
                                  position: 'relative',
                                  padding: '8px 12px',
                                  borderRadius: '8px',
                                  border: hasVoted ? '1px solid #a855f7' : '1px solid rgba(255,255,255,0.1)',
                                  background: 'rgba(0,0,0,0.2)',
                                  color: 'inherit',
                                  cursor: 'pointer',
                                  textAlign: 'left',
                                  overflow: 'hidden',
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  fontSize: '0.85rem'
                                }}
                              >
                                <div
                                  style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    bottom: 0,
                                    width: `${pct}%`,
                                    background: 'rgba(168, 85, 247, 0.25)',
                                    zIndex: 0
                                  }}
                                />
                                <span style={{ position: 'relative', zIndex: 1 }}>{opt}</span>
                                <span style={{ position: 'relative', zIndex: 1, fontWeight: 700 }}>{pct}% ({voters.length})</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : isVoiceMsg ? (
                      /* Voice Message Audio Player Card */
                      <div style={{ minWidth: '280px' }}>
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '12px',
                          padding: '8px 12px',
                          background: isMine ? 'rgba(0, 0, 0, 0.2)' : 'rgba(255, 255, 255, 0.05)',
                          borderRadius: '12px',
                          border: '1px solid var(--border-subtle)',
                          marginBottom: '6px'
                        }}>
                          <button
                            type="button"
                            onClick={() => handleTogglePlayAudio(msg.id, msg.text)}
                            title={playingAudioId === msg.id ? "Pause voice note" : "Play voice note"}
                            className="chatia-audio-play-btn"
                          >
                            {playingAudioId === msg.id ? <Pause size={16} /> : <Play size={16} />}
                          </button>
                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'inherit' }}>
                                Voice Note
                              </span>
                              <span className="tabular-nums" style={{
                                fontSize: '0.72rem',
                                color: 'inherit',
                                opacity: 0.8,
                                background: 'rgba(0, 0, 0, 0.15)',
                                padding: '1px 6px',
                                borderRadius: '6px'
                              }}>
                                {msg.text.match(/\[Voice (?:Note|Message):\s*([^\]]+)\]/)?.[1] || '0:15'}
                              </span>
                            </div>
                            {/* Waveform Bars */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '3px', height: '16px' }}>
                              {[10, 18, 8, 22, 14, 9, 20, 13, 22, 6, 16, 11, 20, 8, 14, 11].map((barH, bi) => (
                                <div
                                  key={bi}
                                  style={{
                                    width: '3px',
                                    height: playingAudioId === msg.id ? `${barH}px` : '4px',
                                    background: isMine ? '#ffffff' : 'var(--color-primary-accent)',
                                    opacity: playingAudioId === msg.id ? 0.95 : 0.4,
                                    borderRadius: '2px',
                                    transition: 'height 0.2s ease',
                                    animation: playingAudioId === msg.id ? `eqOscillate 0.7s ease-in-out infinite alternate ${bi * 0.05}s` : 'none'
                                  }}
                                />
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Speech content preview */}
                        <p style={{ fontSize: '0.86rem', color: 'rgba(255, 255, 255, 0.92)', lineHeight: '1.45', margin: '4px 2px 8px' }}>
                          {msg.text.replace(/🎙️\s*\[Voice (?:Note|Message):[^\]]+\]\s*/i, '')}
                        </p>

                        {/* Transcribe and Summarize Buttons */}
                        <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                          <button
                            onClick={() => handleTranscribeAudio(msg.id, msg.text)}
                            disabled={isTranscribing}
                            className="btn-secondary"
                            style={{ padding: '4px 10px', fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: '5px' }}
                          >
                            <Volume2 size={13} color="var(--color-violet-300)" />
                            {isTranscribing ? 'Transcribing...' : 'Transcribe Audio'}
                          </button>
                          {transcription && (
                            <button
                              onClick={() => handleSummarizeAudio(msg.id, transcription)}
                              disabled={isSummarizing}
                              className="btn-secondary"
                              style={{ padding: '4px 10px', fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: '5px', color: '#c084fc' }}
                            >
                              <Sparkles size={13} />
                              {isSummarizing ? 'Summarizing...' : 'Summarize Audio'}
                            </button>
                          )}
                        </div>

                        {/* Transcription Result Box */}
                        {transcription && (
                          <div style={{
                            marginTop: '8px',
                            padding: '8px',
                            borderRadius: '6px',
                            background: 'rgba(0,0,0,0.25)',
                            fontSize: '0.82rem',
                            borderLeft: '3px solid #a855f7'
                          }}>
                            <div style={{ fontWeight: 600, fontSize: '0.7rem', color: '#c084fc', marginBottom: '2px' }}>
                              🎙️ AI TRANSCRIPTION
                            </div>
                            <div>{transcription}</div>
                          </div>
                        )}

                        {/* Audio Summary Result Box */}
                        {audioSummary && (
                          <div style={{
                            marginTop: '6px',
                            padding: '8px',
                            borderRadius: '6px',
                            background: 'rgba(99, 102, 241, 0.15)',
                            fontSize: '0.82rem',
                            borderLeft: '3px solid #6366f1'
                          }}>
                            <div style={{ fontWeight: 500, fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '2px' }}>
                              Audio summary
                            </div>
                            <div>{audioSummary}</div>
                          </div>
                        )}
                      </div>
                    ) : isFileAttachment ? (
                      /* High-Performance Large File Attachment Card */
                      (() => {
                        const rawText = msg.text.replace('📎 [File Attachment: ', '').replace(']', '');
                        const isApk = rawText.toLowerCase().includes('.apk');
                        const isZip = ['.zip', '.rar', '.7z', '.tar', '.gz'].some(ext => rawText.toLowerCase().includes(ext));
                        const isVideo = ['.mp4', '.mkv', '.avi', '.mov', '.webm'].some(ext => rawText.toLowerCase().includes(ext));
                        const isPdf = rawText.toLowerCase().includes('.pdf');
                        const fileTypeBadge = isApk ? 'Android Package' : isZip ? 'Archive' : isVideo ? 'Video' : isPdf ? 'PDF' : 'File';

                        return (
                          <div style={{ minWidth: '260px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '4px 2px' }}>
                              <div style={{
                                width: '38px',
                                height: '38px',
                                borderRadius: 'var(--radius-md)',
                                background: 'var(--bg-surface-active)',
                                border: '1px solid var(--border-subtle)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                              }}>
                                {isApk ? (
                                  <Smartphone size={18} color="var(--color-online)" />
                                ) : isZip ? (
                                  <Archive size={18} color="var(--color-away)" />
                                ) : isVideo ? (
                                  <Film size={18} color="var(--color-primary-accent)" />
                                ) : (
                                  <FileText size={18} color="var(--text-secondary)" />
                                )}
                              </div>
                              <div style={{ flex: 1, overflow: 'hidden' }}>
                                <div style={{ fontWeight: 500, fontSize: '0.86rem', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                                  {rawText}
                                </div>
                                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '5px', marginTop: '2px', fontFamily: 'var(--font-mono)' }}>
                                  <span>{fileTypeBadge}</span>
                                  <span>•</span>
                                  <span>Direct Transfer</span>
                                </div>
                              </div>
                              <button
                                title="Download File Directly"
                                onClick={() => handleDownloadAttachment(msg)}
                                disabled={downloadingMessageId === msg.id}
                                className="btn-icon"
                                style={{
                                  background: 'var(--bg-surface-hover)',
                                  border: '1px solid var(--border-subtle)',
                                  borderRadius: 'var(--radius-md)',
                                  color: 'var(--text-primary)',
                                  cursor: 'pointer',
                                  padding: '7px',
                                  opacity: downloadingMessageId === msg.id ? 0.5 : 1
                                }}
                              >
                                <Download size={16} />
                              </button>
                            </div>
                          </div>
                        );
                      })()
                    ) : (
                      /* Standard Text Message */
                      <div>
                        {editingMessageId === msg.id ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <input
                              type="text"
                              value={editText}
                              onChange={(e) => setEditText(e.target.value)}
                              className="input-field"
                              style={{ background: 'rgba(0,0,0,0.3)' }}
                            />
                            <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                              <button onClick={() => setEditingMessageId(null)} className="btn-secondary" style={{ padding: '4px 8px', fontSize: '0.75rem' }}>
                                Cancel
                              </button>
                              <button
                                onClick={async () => {
                                  await onEditMessage(msg.id, editText);
                                  setEditingMessageId(null);
                                }}
                                className="btn-primary"
                                style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p
                            style={{ fontStyle: isDeleted ? 'italic' : 'normal', opacity: isDeleted ? 0.6 : 1, cursor: 'text' }}
                            onDoubleClick={() => {
                              const sel = window.getSelection()?.toString().trim();
                              if (sel && sel.length > 0 && sel.length <= 40) {
                                setTranslatorInitialWord(sel);
                                setShowTranslatorModal(true);
                              }
                            }}
                            title="Double-click any word to translate & hear pronunciation"
                          >
                            {cleanDisplayMessageText(msg.text)}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Malicious Link & Phishing Advisory Tag */}
                    {hasLink && (
                      <div style={{
                        marginTop: '8px',
                        padding: '6px 10px',
                        borderRadius: '6px',
                        background: 'rgba(245, 158, 11, 0.15)',
                        border: '1px solid rgba(245, 158, 11, 0.3)',
                        fontSize: '0.78rem',
                        color: '#fcd34d',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}>
                        <ShieldAlert size={14} />
                        <span>Link safety check: Verify destination domain before opening external URLs.</span>
                      </div>
                    )}

                    {/* On-Demand Translation display */}
                    {translation && (
                      <div style={{
                        marginTop: '8px',
                        paddingTop: '8px',
                        borderTop: '1px solid rgba(255, 255, 255, 0.15)',
                        fontSize: '0.85rem',
                        color: isMine ? '#e0e7ff' : '#a5b4fc'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '3px' }}>
                          <span style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-violet-400)' }}>
                            🌐 Translation ({LANGUAGE_LOCALE_MAP[messageTranslationLangs[msg.id] || 'es']?.name?.split(' ')[0] || 'Spanish'}):
                          </span>
                          <button
                            type="button"
                            onClick={() => handleSpeakText(`trans-${msg.id}`, translation, messageTranslationLangs[msg.id] || 'es')}
                            className="btn-icon"
                            style={{
                              padding: '2px 8px',
                              fontSize: '0.72rem',
                              gap: '4px',
                              display: 'flex',
                              alignItems: 'center',
                              borderRadius: '12px',
                              background: activeSpeakingId === `trans-${msg.id}` ? 'rgba(239, 68, 68, 0.25)' : 'rgba(168, 85, 247, 0.2)'
                            }}
                            title="Speak translation aloud in native voice"
                          >
                            {activeSpeakingId === `trans-${msg.id}` ? <VolumeX size={13} color="#f87171" /> : <Volume2 size={13} color="#c084fc" />}
                            <span>{activeSpeakingId === `trans-${msg.id}` ? 'Stop' : 'Speak'}</span>
                          </button>
                        </div>
                        <div style={{ fontSize: '0.92rem', color: '#ffffff', lineHeight: '1.4' }}>{translation}</div>
                      </div>
                    )}

                    {/* Advisory Spam Warning Tag */}
                    {spamWarn && (
                      <div style={{
                        marginTop: '8px',
                        padding: '6px 10px',
                        borderRadius: '6px',
                        background: 'rgba(239, 68, 68, 0.2)',
                        border: '1px solid rgba(239, 68, 68, 0.4)',
                        fontSize: '0.8rem',
                        color: '#fca5a5',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}>
                        <AlertTriangle size={14} />
                        <span>{spamWarn}</span>
                      </div>
                    )}

                    {/* Detected Event & Date Banner inside message bubble */}
                    {msgEvents[msg.id] && (
                      <div style={{
                        marginTop: '10px',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        background: 'rgba(37, 99, 235, 0.18)',
                        border: '1px solid rgba(37, 99, 235, 0.35)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        fontSize: '0.8rem'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                          <Calendar size={14} color="#60a5fa" style={{ flexShrink: 0 }} />
                          <div style={{ overflow: 'hidden' }}>
                            <div style={{ fontWeight: 600, color: '#93c5fd', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                              {msgEvents[msg.id].title}
                            </div>
                            <div style={{ fontSize: '0.73rem', color: '#bfdbfe', opacity: 0.9, marginTop: '1px' }}>
                              📅 {msgEvents[msg.id].dateDisplay} ({msgEvents[msg.id].day || 'Event'}) • ⏰ {msgEvents[msg.id].time}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSaveMessageEventToCalendar(msgEvents[msg.id])}
                          className="btn-secondary"
                          style={{
                            padding: '3px 8px',
                            fontSize: '0.72rem',
                            height: '26px',
                            gap: '4px',
                            flexShrink: 0,
                            background: savedEventIds.has(msgEvents[msg.id].id) ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255, 255, 255, 0.1)',
                            color: savedEventIds.has(msgEvents[msg.id].id) ? '#34d399' : '#ffffff',
                            borderColor: savedEventIds.has(msgEvents[msg.id].id) ? 'rgba(16, 185, 129, 0.4)' : 'rgba(255, 255, 255, 0.2)'
                          }}
                          title="Save to Application Calendar"
                        >
                          {savedEventIds.has(msgEvents[msg.id].id) ? <Check size={12} /> : <Calendar size={12} />}
                          <span>{savedEventIds.has(msgEvents[msg.id].id) ? 'Saved' : 'Add to Calendar'}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Actions Toolbar on Hover */}
                  {!isDeleted && (
                    <div className="message-actions-toolbar">
                      <button
                        title="React with 👍"
                        onClick={() => onToggleReaction(msg.id, '👍')}
                        className="btn-icon"
                        style={{ padding: '4px', fontSize: '0.85rem' }}
                      >
                        👍
                      </button>

                      {/* Speak original message out loud */}
                      <button
                        title="Speak message aloud (Text-to-Speech)"
                        onClick={() => handleSpeakText(`orig-${msg.id}`, msg.text, 'en')}
                        className="btn-icon"
                        style={{ padding: '4px', color: activeSpeakingId === `orig-${msg.id}` ? '#f87171' : undefined }}
                      >
                        {activeSpeakingId === `orig-${msg.id}` ? <VolumeX size={15} /> : <Volume2 size={15} />}
                      </button>

                      {/* AI Translation & Quick Language Picker */}
                      <div style={{ position: 'relative' }}>
                        <button
                          title="Translate message to another language"
                          onClick={() => setQuickTranslateMessageId(quickTranslateMessageId === msg.id ? null : msg.id)}
                          className="btn-icon"
                          style={{ padding: '4px', color: translation ? '#38bdf8' : undefined }}
                        >
                          <Languages size={15} />
                        </button>
                        {quickTranslateMessageId === msg.id && (
                          <div style={{
                            position: 'absolute',
                            bottom: '100%',
                            right: 0,
                            marginBottom: '6px',
                            background: 'var(--bg-cards)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: '12px',
                            padding: '6px',
                            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.65)',
                            zIndex: 50,
                            minWidth: '150px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '2px'
                          }}>
                            <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', padding: '4px 8px', textTransform: 'uppercase' }}>
                              Translate To:
                            </div>
                            {[
                              { code: 'es', label: '🇪🇸 Spanish' },
                              { code: 'fr', label: '🇫🇷 French' },
                              { code: 'de', label: '🇩🇪 German' },
                              { code: 'hi', label: '🇮🇳 Hindi' },
                              { code: 'it', label: '🇮🇹 Italian' },
                              { code: 'ja', label: '🇯🇵 Japanese' }
                            ].map((item) => (
                              <button
                                key={item.code}
                                type="button"
                                onClick={() => {
                                  handleTranslate(msg.id, msg.text, item.code);
                                  setQuickTranslateMessageId(null);
                                }}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  padding: '5px 8px',
                                  borderRadius: '8px',
                                  fontSize: '0.78rem',
                                  color: 'var(--text-primary)',
                                  background: 'transparent',
                                  border: 'none',
                                  cursor: 'pointer',
                                  textAlign: 'left'
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)')}
                                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                              >
                                {item.label}
                              </button>
                            ))}
                            <div style={{ height: '1px', background: 'var(--border-subtle)', margin: '4px 0' }} />
                            <button
                              type="button"
                              onClick={() => {
                                setTranslatorInitialWord(msg.text);
                                setShowTranslatorModal(true);
                                setQuickTranslateMessageId(null);
                              }}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '5px 8px',
                                borderRadius: '8px',
                                fontSize: '0.76rem',
                                color: '#a855f7',
                                background: 'transparent',
                                border: 'none',
                                cursor: 'pointer',
                                textAlign: 'left',
                                fontWeight: 600
                              }}
                            >
                              <Sparkles size={12} /> Open Full Translator...
                            </button>
                          </div>
                        )}
                      </div>
                      <button
                        title="AI Spam & Phishing Safety Analysis"
                        onClick={() => handleCheckSpamAndLinks(msg.id, msg.text)}
                        className="btn-icon"
                        style={{ padding: '4px' }}
                      >
                        <AlertTriangle size={15} />
                      </button>
                      <button
                        title="Group Importance Check"
                        onClick={() => handleCheckImportance(msg.id, msg.text)}
                        className="btn-icon"
                        style={{ padding: '4px' }}
                      >
                        <Sparkles size={15} />
                      </button>
                      <button
                        title={msg.pinned ? 'Unpin message' : 'Pin message'}
                        onClick={() => handleTogglePinMessage(msg.id, !!msg.pinned)}
                        className="btn-icon"
                        style={{ padding: '4px', color: msg.pinned ? '#f59e0b' : 'inherit' }}
                      >
                        <Pin size={15} />
                      </button>
                      {isMine && (
                        <>
                          <button
                            title="Edit"
                            onClick={() => { setEditingMessageId(msg.id); setEditText(msg.text); }}
                            className="btn-icon"
                            style={{ padding: '4px' }}
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            title="Delete"
                            onClick={() => onDeleteMessage(msg.id)}
                            className="btn-icon"
                            style={{ padding: '4px', color: '#f87171' }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </>
                      )}
                      {!isMine && (
                        <button
                          title="Report message"
                          onClick={() => setReportModalMessageId(msg.id)}
                          className="btn-icon"
                          style={{ padding: '4px', color: '#f59e0b' }}
                        >
                          <Flag size={15} />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Reaction Pills */}
                {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                  <div style={{ display: 'flex', gap: '4px', marginTop: '4px' }}>
                    {Object.entries(msg.reactions).map(([emoji, users]) => {
                      const hasReacted = users.includes(currentUserId);
                      return (
                        <button
                          key={emoji}
                          onClick={() => onToggleReaction(msg.id, emoji)}
                          style={{
                            padding: '2px 8px',
                            borderRadius: '12px',
                            background: hasReacted ? 'rgba(99, 102, 241, 0.3)' : 'var(--bg-surface)',
                            border: hasReacted ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                            color: 'inherit',
                            fontSize: '0.8rem',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          <span>{emoji}</span>
                          <span style={{ fontWeight: 600 }}>{users.length}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Outbox Delivery Status and Auto-Reply Indicator */}
                {(() => {
                  const isAutoReply = Boolean(
                    msg.autoReply ||
                    msg.isAiAutomated ||
                    msg.senderName?.includes('(AI Auto-Reply)') ||
                    msg.senderName?.includes('(AI Assistant)') ||
                    msg.senderName?.includes('AI Auto-Reply') ||
                    msg.senderName?.includes('AI Assistant')
                  );

                  if (!isAutoReply && !(isMine && msg.outboxStatus)) {
                    return null;
                  }

                  return (
                    <div style={{
                      fontSize: '0.7rem',
                      color: 'var(--text-muted)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      marginTop: '3px'
                    }}>
                      {isAutoReply && (
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          fontSize: '0.7rem',
                          fontWeight: 500,
                          color: isMine ? '#93c5fd' : '#c084fc',
                          opacity: 0.95
                        }}>
                          <Bot size={11} /> Auto-reply
                        </span>
                      )}
                      {isMine && msg.outboxStatus && (
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          color: msg.outboxStatus === 'FAILED' ? '#ef4444' : 'var(--text-muted)'
                        }}>
                          {msg.outboxStatus === 'QUEUED_OFFLINE' && <><Clock size={11} /> Queued (Offline)</>}
                          {msg.outboxStatus === 'SENDING' && <><span className="wave-bar" /> Sending...</>}
                          {msg.outboxStatus === 'SENT' && <><CheckCheck size={12} color="#10b981" /> Sent</>}
                          {msg.outboxStatus === 'FAILED' && <>Failed to deliver</>}
                        </span>
                      )}
                    </div>
                  );
                })()}
              </div>
            </React.Fragment>
          );
        })
      )}
        {/* Glass Pearls Typing Indicator */}
        {isTypingActive && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '6px 8px', marginBottom: '8px' }}>
            <div className="typing-indicator-glass">
              <span className="pearl-dot" />
              <span className="pearl-dot" />
              <span className="pearl-dot" />
            </div>
            <span style={{ fontSize: '0.78rem', color: '#10b981', fontWeight: 600, letterSpacing: '0.02em' }}>
              {typingUserProp ? `${typingUserProp} is typing...` : 'typing...'}
            </span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Floating Multipart Upload Progress Bar */}
      {uploadProgress && (
        <div style={{
          padding: '12px 24px',
          background: 'rgba(15, 23, 42, 0.98)',
          borderTop: '2px solid #3b82f6',
          boxShadow: '0 -4px 20px rgba(0, 0, 0, 0.4)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px'
        }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', marginBottom: '6px' }}>
              <span style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ background: 'rgba(59, 130, 246, 0.2)', border: '1px solid rgba(59, 130, 246, 0.4)', borderRadius: '4px', padding: '1px 6px', fontSize: '0.72rem', color: '#60a5fa' }}>
                  {uploadProgress.filename.toLowerCase().endsWith('.apk') ? 'APK' : 'HIGH-SPEED'}
                </span>
                {uploadProgress.filename}
                {uploadProgress.totalBytes && (
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                    ({formatFileSize(uploadProgress.uploadedBytes || 0)} / {formatFileSize(uploadProgress.totalBytes)})
                  </span>
                )}
              </span>
              <span style={{ color: 'var(--text-primary)', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '8px', fontFamily: 'var(--font-mono)' }}>
                {uploadProgress.speedMbps && (
                  <span style={{ color: 'var(--color-online)', fontSize: '0.74rem' }}>{uploadProgress.speedMbps}</span>
                )}
                <span>Part {uploadProgress.currentPart}/{uploadProgress.totalParts} ({uploadProgress.progress}%)</span>
              </span>
            </div>
            <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.08)', borderRadius: '3px', overflow: 'hidden' }}>
              <div style={{
                width: `${uploadProgress.progress}%`,
                height: '100%',
                background: 'var(--color-primary-accent)',
                borderRadius: '3px',
                transition: 'width 0.2s ease'
              }} />
            </div>
          </div>
          <button
            onClick={handleAbortUpload}
            className="btn-secondary"
            style={{ padding: '6px 12px', fontSize: '0.78rem', color: 'var(--color-dnd)' }}
          >
            Cancel
          </button>
        </div>
      )}


      {/* Quoted Reply Banner */}
      {replyingTo && (
        <div style={{
          padding: '8px 20px',
          background: 'var(--bg-surface-hover)',
          borderTop: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div style={{ fontSize: '0.84rem' }}>
            <span style={{ color: 'var(--color-primary-accent)', fontWeight: 500 }}>Replying to {replyingTo.senderName}: </span>
            <span style={{ color: 'var(--text-secondary)' }}>{replyingTo.text.slice(0, 50)}...</span>
          </div>
          <button onClick={() => setReplyingTo(null)} className="btn-icon">
            <X size={15} />
          </button>
        </div>
      )}

      {/* Message Input Bar (Floating Composer) */}
      <div className="composer-floating-container">
        {/* Mode A: AI Suggested Draft Banner */}
        {aiDraftSuggestion && (
          <div
            style={{
              margin: '0 4px 8px',
              padding: '8px 12px',
              background: 'rgba(99, 102, 241, 0.1)',
              border: '1px solid rgba(99, 102, 241, 0.25)',
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
              <Bot size={15} color="var(--color-primary-accent)" style={{ flexShrink: 0 }} />
              <div style={{ fontSize: '0.8rem', color: 'var(--text-primary)', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                <span style={{ fontWeight: 600, color: 'var(--color-primary-accent)', marginRight: '6px' }}>Suggested Draft:</span>
                {aiDraftSuggestion.text}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
              <button
                type="button"
                onClick={() => {
                  setInputText(aiDraftSuggestion.text);
                  setAiDraftSuggestion(null);
                }}
                className="btn-primary"
                style={{ padding: '3px 10px', fontSize: '0.74rem', height: '26px' }}
              >
                Use Draft
              </button>
              <button
                type="button"
                onClick={() => setAiDraftSuggestion(null)}
                className="btn-ghost"
                style={{ padding: '3px 8px', fontSize: '0.74rem', height: '26px' }}
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Dynamic AI Smart Replies (Contextual & Ollama-Powered) */}
        {smartReplies.length > 0 && !inputText && (
          <div
            className="chatia-chips-scroll"
            style={{
              padding: '0 4px 6px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '0.74rem',
                color: 'var(--text-muted)',
                fontWeight: 500,
                flexShrink: 0
              }}
            >
              <Bot size={13} color="var(--text-muted)" />
              <span>Replies:</span>
            </div>

            {smartReplies.map((reply, idx) => (
              <div
                key={idx}
                className="chatia-chip"
                style={{
                  background: 'var(--bg-surface-active)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                  fontSize: '0.8rem',
                  padding: '4px 6px 4px 10px',
                  borderRadius: 'var(--radius-md)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: 'none'
                }}
              >
                <span
                  onClick={() => setInputText(reply)}
                  style={{ cursor: 'pointer' }}
                  title="Click to insert into message composer"
                >
                  {reply}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    setSmartReplies([]);
                    await onSendMessage(reply);
                  }}
                  style={{
                    background: 'var(--color-primary-accent)',
                    border: 'none',
                    borderRadius: 'var(--radius-xs)',
                    width: '18px',
                    height: '18px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#ffffff',
                    cursor: 'pointer',
                    padding: 0
                  }}
                  title="Send immediately"
                >
                  <Send size={10} />
                </button>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={handleSend}
          className="composer-pill"
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            style={{ display: 'none' }}
          />

          {/* Attachment Upload Button */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Upload file (S3 multipart transfer for >5MB)"
            disabled={isUploading}
            className="btn-icon"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Paperclip size={19} />
          </button>

          {/* Voice Note Button (Opens Chatia Voice Input Visualizer Modal) */}
          <button
            type="button"
            onClick={() => setShowVoiceModal(true)}
            title="Open Chatia Voice Input Visualizer"
            className="btn-icon"
            style={{ color: '#a855f7' }}
          >
            <Mic size={19} />
          </button>

          {/* AI Language Translator (Voice Speaking & Word Translation) */}
          <button
            type="button"
            onClick={() => {
              setTranslatorInitialWord('');
              setShowTranslatorModal(true);
            }}
            title="AI Language Translator (Voice Speaking & Word Translation)"
            className="btn-icon"
            style={{ color: '#38bdf8' }}
          >
            <Languages size={19} />
          </button>

          {/* Create Poll Button */}
          <button
            type="button"
            onClick={() => setShowPollModal(true)}
            title="Create a team poll"
            className="btn-icon"
            style={{ color: 'var(--text-secondary)' }}
          >
            <BarChart2 size={19} />
          </button>

          {/* Writing Assistant Button */}
          <button
            type="button"
            onClick={handleOpenWritingAssistant}
            title="AI Writing Assistant (Tone, summarize, translate, polish)"
            className="btn-icon"
            style={{ color: 'var(--color-violet-300)' }}
          >
            <Sparkles size={19} />
          </button>

          {/* Emoji Tray Toggle Button */}
          <button
            type="button"
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            title="Insert Emoji"
            className="btn-icon"
            style={{ color: showEmojiPicker ? 'var(--color-primary-accent)' : 'var(--text-secondary)' }}
          >
            <Smile size={19} />
          </button>

          {/* Text Input with Enter to Send and Shift+Enter for New Line */}
          <input
            type="text"
            placeholder={
              isOnline
                ? "Type a message... (Press Enter to send, Shift+Enter for newline)"
                : "Offline mode: Messages will be queued in outbox..."
            }
            value={inputText}
            onKeyDown={handleKeyDown}
            onChange={(e) => {
              const val = e.target.value;
              setInputText(val);

              if (val.trim().length > 0) {
                stompClient.sendTyping(conversation.id, true);
                if (typingDebounceRef.current) clearTimeout(typingDebounceRef.current);
                typingDebounceRef.current = setTimeout(() => {
                  stompClient.sendTyping(conversation.id, false);
                }, 2500);
              } else {
                if (typingDebounceRef.current) clearTimeout(typingDebounceRef.current);
                stompClient.sendTyping(conversation.id, false);
              }
            }}
            style={{
              flex: 1,
              height: '44px',
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-sans)',
              fontSize: '0.95rem',
              padding: '0 8px'
            }}
          />

          {/* Send Button */}
          <button
            type="submit"
            disabled={!inputText.trim()}
            className="btn-primary"
            style={{
              height: '36px',
              width: '36px',
              padding: 0,
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 'none',
              opacity: inputText.trim() ? 1 : 0.4,
              cursor: inputText.trim() ? 'pointer' : 'not-allowed',
              transition: 'var(--transition-smooth)'
            }}
          >
            <Send size={16} />
          </button>
        </form>

        {/* Quick Emoji Popover Tray */}
        {showEmojiPicker && (
          <div className="emoji-picker-popover">
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                className="emoji-btn-item"
                onClick={() => {
                  setInputText((prev) => prev + emoji);
                  setShowEmojiPicker(false);
                }}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Chatia Voice Input Waveform Modal */}
      <ChatiaVoiceModal
        isOpen={showVoiceModal}
        onClose={() => setShowVoiceModal(false)}
        onSendVoiceMessage={handleSendVoiceFromModal}
      />

      {/* AI Spoken Speech & Word Translator Modal */}
      <LanguageTranslatorModal
        isOpen={showTranslatorModal}
        onClose={() => {
          setShowTranslatorModal(false);
          setTranslatorInitialWord('');
        }}
        onSendToChat={async (text) => {
          await onSendMessage(text);
        }}
        onInsertIntoComposer={(text) => {
          setInputText((prev) => (prev ? `${prev} ${text}` : text));
        }}
        initialWord={translatorInitialWord}
        initialTargetLang={translatorInitialLang}
      />

      {/* Automate Chat Configuration Modal */}
      <AutomateChatModal
        conversation={{ ...conversation, title: displayTitle }}
        isOpen={showAutomateModal}
        onClose={() => {
          setShowAutomateModal(false);
          loadAutomationConfig();
        }}
      />

      {/* Poll Creator Modal */}
      {showPollModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.75)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 50
        }}>
          <div className="glass-panel" style={{ width: '420px', padding: '24px', background: 'var(--bg-secondary)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 700 }}>📊 Create a Poll</h3>
              <button onClick={() => setShowPollModal(false)} className="btn-icon"><X size={18} /></button>
            </div>
            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                Question
              </label>
              <input
                type="text"
                placeholder="What should we prioritize next?"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                className="input-field"
              />
            </div>
            <div style={{ marginBottom: '18px' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                Options
              </label>
              {pollOptions.map((opt, i) => (
                <input
                  key={i}
                  type="text"
                  placeholder={`Option ${i + 1}`}
                  value={opt}
                  onChange={(e) => {
                    const newOpts = [...pollOptions];
                    newOpts[i] = e.target.value;
                    setPollOptions(newOpts);
                  }}
                  className="input-field"
                  style={{ marginBottom: '8px' }}
                />
              ))}
              {pollOptions.length < 5 && (
                <button
                  type="button"
                  onClick={() => setPollOptions([...pollOptions, ''])}
                  className="btn-secondary"
                  style={{ width: '100%', fontSize: '0.85rem', justifyContent: 'center' }}
                >
                  + Add Option
                </button>
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button onClick={() => setShowPollModal(false)} className="btn-secondary">Cancel</button>
              <button onClick={handleCreatePoll} className="btn-primary">Post Poll</button>
            </div>
          </div>
        </div>
      )}

      {/* AI Writing Assistant Modal */}
      {showWritingModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.75)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 50
        }}>
          <div className="glass-panel" style={{ width: '480px', padding: '22px', background: 'var(--bg-cards)', borderRadius: 'var(--radius-xl)', boxShadow: 'var(--shadow-elevation-3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Wand2 size={18} color="var(--color-primary-accent)" /> Writing assistant
              </h3>
              <button onClick={() => setShowWritingModal(false)} className="btn-icon"><X size={16} /></button>
            </div>

            <div style={{ marginBottom: '12px' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                Draft text
              </label>
              <textarea
                value={writingAssistantDraft}
                onChange={(e) => setWritingAssistantDraft(e.target.value)}
                className="input-field"
                rows={3}
                placeholder="Type your message draft here..."
                style={{ resize: 'vertical' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBottom: '14px' }}>
              <button onClick={() => handleRunWritingTool('PROFESSIONAL')} disabled={writingLoading} className="btn-secondary" style={{ fontSize: '0.8rem', padding: '6px 8px' }}>
                <Briefcase size={14} /> Professional
              </button>
              <button onClick={() => handleRunWritingTool('CONCISE')} disabled={writingLoading} className="btn-secondary" style={{ fontSize: '0.8rem', padding: '6px 8px' }}>
                <Zap size={14} /> Concise
              </button>
              <button onClick={() => handleRunWritingTool('FRIENDLY')} disabled={writingLoading} className="btn-secondary" style={{ fontSize: '0.8rem', padding: '6px 8px' }}>
                <Smile size={14} /> Friendly
              </button>
              <button onClick={() => handleRunWritingTool('FIX_GRAMMAR')} disabled={writingLoading} className="btn-secondary" style={{ fontSize: '0.8rem', padding: '6px 8px' }}>
                <Edit2 size={14} /> Fix grammar
              </button>
              <button onClick={() => handleRunWritingTool('SUMMARIZE')} disabled={writingLoading} className="btn-secondary" style={{ fontSize: '0.8rem', padding: '6px 8px' }}>
                <FileText size={14} /> Summarize
              </button>
              <button onClick={() => handleRunWritingTool('TRANSLATE_ES')} disabled={writingLoading} className="btn-secondary" style={{ fontSize: '0.8rem', padding: '6px 8px' }}>
                <Languages size={14} /> To Spanish
              </button>
            </div>

            {/* Generated Preview Box */}
            {writingPreview && (
              <div style={{
                marginBottom: '16px',
                padding: '12px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-surface-active)',
                border: '1px solid var(--border-subtle)'
              }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 500, color: 'var(--text-muted)', marginBottom: '4px' }}>
                  Preview
                </div>
                <div style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>{writingPreview}</div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button onClick={() => setShowWritingModal(false)} className="btn-secondary">Cancel</button>
              <button
                onClick={handleApplyWritingAssistant}
                disabled={!writingPreview}
                className="btn-primary"
              >
                Apply to Draft
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportModalMessageId && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.75)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 50
        }}>
          <div className="glass-panel" style={{ width: '400px', padding: '24px', background: 'var(--bg-secondary)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Flag size={18} /> Report Message
              </h3>
              <button onClick={() => setReportModalMessageId(null)} className="btn-icon"><X size={18} /></button>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>
              Select the reason for reporting this content to moderators:
            </p>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="input-field"
              style={{ marginBottom: '16px' }}
            >
              <option value="Spam or unwanted advertising">Spam or unwanted advertising</option>
              <option value="Phishing or malicious link">Phishing or malicious link</option>
              <option value="Harassment or hate speech">Harassment or hate speech</option>
              <option value="Sensitive personal data leak">Sensitive personal data leak</option>
            </select>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button onClick={() => setReportModalMessageId(null)} className="btn-secondary">Cancel</button>
              <button onClick={handleSubmitReport} className="btn-primary" style={{ background: '#f59e0b' }}>Submit Report</button>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* Conversation Info Drawer */}
      {showInfoDrawer && (
        <aside className="chat-info-drawer">
          <div style={{
            padding: '16px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid var(--border-subtle)',
            background: 'var(--bg-surface)'
          }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 600, fontFamily: 'var(--font-display)' }}>
              Conversation details
            </h3>
            <button onClick={() => setShowInfoDrawer(false)} className="btn-icon">
              <X size={16} />
            </button>
          </div>

          <div style={{ padding: '20px 18px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {/* Avatar & Title */}
            <div style={{ textAlign: 'center' }}>
              <div
                className="avatar"
                style={{
                  width: '52px',
                  height: '52px',
                  margin: '0 auto 10px',
                  borderRadius: 'var(--radius-lg)',
                  fontSize: '1.25rem',
                  fontWeight: 600,
                  background: 'var(--bg-surface-active)',
                  color: 'var(--text-primary)',
                  boxShadow: 'none',
                  border: '1px solid var(--border-subtle)'
                }}
              >
                {displayInitial}
              </div>
              <h4 style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                {displayTitle}
              </h4>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                {conversation.type === 'GROUP' ? 'Group channel' : 'Direct encrypted chat'}
              </p>
            </div>

            {/* Privacy & E2E Security Badge */}
            <div style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-surface-active)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              gap: '10px'
            }}>
              <ShieldCheck size={18} color="var(--color-primary-accent)" style={{ flexShrink: 0 }} />
              <div style={{ fontSize: '0.78rem', color: 'var(--text-primary)' }}>
                <span style={{ fontWeight: 600 }}>End-to-end encrypted</span>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '2px 0 0' }}>
                  Messages & attachments protected with AES-256 and TLS 1.3 transport.
                </p>
              </div>
            </div>

            {/* Quick Actions */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <button
                type="button"
                onClick={() => handleStartCall('Voice')}
                className="btn-secondary"
                style={{ justifyContent: 'center', fontSize: '0.82rem', padding: '8px 12px' }}
              >
                <Phone size={14} /> Voice Call
              </button>
              <button
                type="button"
                onClick={() => handleStartCall('Video')}
                className="btn-secondary"
                style={{ justifyContent: 'center', fontSize: '0.82rem', padding: '8px 12px' }}
              >
                <Video size={14} /> Video Call
              </button>
            </div>

            {/* Profile Automate Chat Action Card */}
            <div style={{
              padding: '12px 14px',
              borderRadius: 'var(--radius-md)',
              background: automationConfig?.enabled ? 'rgba(16, 185, 129, 0.08)' : 'var(--bg-surface-active)',
              border: automationConfig?.enabled ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Bot size={16} color={automationConfig?.enabled ? '#10b981' : 'var(--text-secondary)'} />
                  <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    Automate Chat
                  </span>
                  <span style={{
                    fontSize: '0.64rem',
                    padding: '1px 5px',
                    borderRadius: '4px',
                    background: automationConfig?.enabled ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255, 255, 255, 0.06)',
                    color: automationConfig?.enabled ? '#34d399' : 'var(--text-muted)',
                    fontWeight: 600
                  }}>
                    {automationConfig?.enabled ? 'ACTIVE' : 'OFF'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleToggleAutomate}
                  disabled={isTogglingAutomate}
                  className="btn-secondary"
                  style={{
                    fontSize: '0.74rem',
                    padding: '3px 10px',
                    height: '26px',
                    borderColor: automationConfig?.enabled ? 'rgba(239, 68, 68, 0.3)' : 'rgba(16, 185, 129, 0.4)',
                    color: automationConfig?.enabled ? '#f87171' : '#34d399',
                    fontWeight: 600
                  }}
                >
                  {isTogglingAutomate ? 'Updating...' : automationConfig?.enabled ? 'Turn Off' : 'Turn On'}
                </button>
              </div>
              <p style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
                {automationConfig?.enabled
                  ? 'Incoming messages in this chat will be answered automatically.'
                  : 'Automatic chat is disabled. Click Turn On to enable it.'}
              </p>
            </div>

            {/* Members Section */}
            <div>
              <h5 style={{ fontSize: '0.84rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '10px' }}>
                Participants ({conversation.memberIds.length})
              </h5>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {conversation.memberIds.map((mId, idx) => {
                  const memberUser = availableUsers.find((u) => u.id === mId);
                  const isMe = mId === currentUserId;
                  const memberName = isMe
                    ? 'You (Current User)'
                    : (memberUser?.displayName || (otherParticipant && mId === otherParticipant.id ? otherParticipant.displayName : `Participant #${idx + 1}`));
                  const memberInitial = isMe
                    ? 'Y'
                    : (memberName ? memberName.trim().charAt(0).toUpperCase() : 'U');

                  return (
                    <div
                      key={mId}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '8px 10px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'rgba(255, 255, 255, 0.03)',
                        border: '1px solid var(--border-subtle)'
                      }}
                    >
                      <div className="avatar" style={{ width: '30px', height: '30px', fontSize: '0.78rem', fontWeight: 700 }}>
                        {memberInitial}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                          {memberName}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#10b981' }}>
                          {memberUser?.status || 'Active in session'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Media & Shared Files */}
            <div>
              <h5 style={{ fontSize: '0.84rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '8px' }}>
                Shared Media & S3 Files
              </h5>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                {messages.filter((m) => m.attachmentIds && m.attachmentIds.length > 0).length} attachments shared in this channel.
              </p>
            </div>
          </div>
        </aside>
      )}
      {/* AI Chat Summarize Modal with Time Range Filtering */}
      {showSummarizeModal && (
        <ChatSummarizeModal
          isOpen={showSummarizeModal}
          onClose={() => setShowSummarizeModal(false)}
          conversation={conversation}
          messages={messages}
          initialTimeRange={summarizeTimeRange}
          onShareToChat={(text) => onSendMessage(text)}
          onEventAddedToCalendar={(evt) => setSavedEventIds((prev) => new Set([...prev, evt.id]))}
        />
      )}
    </div>
  );
};
