package com.chatmee.service;

import com.chatmee.dto.MessageDto;
import com.chatmee.model.Conversation;
import com.chatmee.model.ConversationMember;
import com.chatmee.model.Message;
import com.chatmee.model.User;
import com.chatmee.repository.ConversationMemberRepository;
import com.chatmee.repository.ConversationRepository;
import com.chatmee.repository.MessageRepository;
import com.chatmee.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;

@Service
public class MessageService {

    private static final Logger log = LoggerFactory.getLogger(MessageService.class);

    private final MessageRepository messageRepository;
    private final ConversationRepository conversationRepository;
    private final ConversationMemberRepository memberRepository;
    private final UserRepository userRepository;
    private final ConversationService conversationService;
    private final SimpMessagingTemplate messagingTemplate;
    private final AiIntegrationService aiIntegrationService;

    @Autowired
    public MessageService(MessageRepository messageRepository,
                          ConversationRepository conversationRepository,
                          ConversationMemberRepository memberRepository,
                          UserRepository userRepository,
                          ConversationService conversationService,
                          SimpMessagingTemplate messagingTemplate,
                          AiIntegrationService aiIntegrationService) {
        this.messageRepository = messageRepository;
        this.conversationRepository = conversationRepository;
        this.memberRepository = memberRepository;
        this.userRepository = userRepository;
        this.conversationService = conversationService;
        this.messagingTemplate = messagingTemplate;
        this.aiIntegrationService = aiIntegrationService;
    }

    public MessageService(MessageRepository messageRepository,
                          ConversationRepository conversationRepository,
                          ConversationMemberRepository memberRepository,
                          UserRepository userRepository,
                          ConversationService conversationService,
                          SimpMessagingTemplate messagingTemplate) {
        this(messageRepository, conversationRepository, memberRepository, userRepository,
             conversationService, messagingTemplate, null);
    }

    public Message sendMessage(String conversationId, String senderId, MessageDto.SendMessageRequest request) {
        conversationService.assertMember(conversationId, senderId);

        if (request.getClientMessageId() != null && !request.getClientMessageId().isBlank()) {
            Optional<Message> existing = messageRepository.findByConversationIdAndClientMessageId(
                    conversationId, request.getClientMessageId());
            if (existing.isPresent()) {
                log.info("Duplicate clientMessageId detected: {}. Returning existing message.", request.getClientMessageId());
                return existing.get();
            }
        }

        User sender = userRepository.findById(senderId).orElse(null);
        String senderName = sender != null ? sender.getDisplayName() : "Unknown";

        Message.PollData pollData = null;
        if (request.getPoll() != null && request.getPoll().getQuestion() != null) {
            pollData = Message.PollData.builder()
                    .question(request.getPoll().getQuestion())
                    .options(request.getPoll().getOptions() != null ? request.getPoll().getOptions() : new ArrayList<>())
                    .votes(new HashMap<>())
                    .closed(false)
                    .build();
        }

        String messageType = pollData != null ? "POLL" :
                (request.getAttachmentIds() != null && !request.getAttachmentIds().isEmpty()) ? "FILE" : "TEXT";

        Message message = Message.builder()
                .conversationId(conversationId)
                .senderId(senderId)
                .senderName(senderName)
                .clientMessageId(request.getClientMessageId())
                .type(messageType)
                .text(request.getText())
                .replyToMessageId(request.getReplyToMessageId())
                .attachmentIds(request.getAttachmentIds() != null ? request.getAttachmentIds() : new ArrayList<>())
                .poll(pollData)
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();

        Message saved = messageRepository.save(message);

        conversationRepository.findById(conversationId).ifPresent(conv -> {
            conv.setLastMessageText(saved.getText());
            conv.setLastMessageSenderId(senderId);
            conv.setLastMessageAt(saved.getCreatedAt());
            conv.setUpdatedAt(Instant.now());
            conversationRepository.save(conv);
        });

        broadcastMessageEvent(conversationId, "MESSAGE_CREATED", saved);

        // Process real-time incoming message automated chat (Auto-Reply, Delegated Agent, or @ai)
        if (aiIntegrationService != null) {
            aiIntegrationService.processIncomingMessageAutomation(conversationId, senderId, saved);
        }

        return saved;
    }

    public Page<Message> getConversationMessages(String conversationId, String userId, int page, int size) {
        conversationService.assertMember(conversationId, userId);
        return messageRepository.findByConversationIdAndDeletedAtIsNullOrderByCreatedAtDesc(
                conversationId, PageRequest.of(page, size));
    }

    public Message editMessage(String messageId, String currentUserId, MessageDto.EditMessageRequest request) {
        Message message = messageRepository.findById(messageId)
                .orElseThrow(() -> new IllegalArgumentException("Message not found"));

        if (!message.getSenderId().equals(currentUserId)) {
            throw new AccessDeniedException("Only the author can edit this message");
        }

        message.setText(request.getText());
        message.setEditedAt(Instant.now());
        message.setUpdatedAt(Instant.now());
        Message updated = messageRepository.save(message);

        broadcastMessageEvent(message.getConversationId(), "MESSAGE_UPDATED", updated);
        return updated;
    }

    public void deleteMessage(String messageId, String currentUserId) {
        Message message = messageRepository.findById(messageId)
                .orElseThrow(() -> new IllegalArgumentException("Message not found"));

        conversationService.assertMember(message.getConversationId(), currentUserId);
        ConversationMember member = memberRepository.findByConversationIdAndUserId(message.getConversationId(), currentUserId)
                .orElseThrow(() -> new AccessDeniedException("Not a conversation member"));

        boolean isAuthor = message.getSenderId().equals(currentUserId);
        boolean isAdmin = "OWNER".equals(member.getRole()) || "ADMIN".equals(member.getRole());

        if (!isAuthor && !isAdmin) {
            throw new AccessDeniedException("Only the author or an admin can delete this message");
        }

        message.setDeletedAt(Instant.now());
        message.setText("[This message was deleted]");
        messageRepository.save(message);

        broadcastMessageEvent(message.getConversationId(), "MESSAGE_DELETED", message);
    }

    public Message toggleReaction(String messageId, String currentUserId, String emoji) {
        Message message = messageRepository.findById(messageId)
                .orElseThrow(() -> new IllegalArgumentException("Message not found"));
        conversationService.assertMember(message.getConversationId(), currentUserId);

        Map<String, List<String>> reactions = message.getReactions();
        List<String> users = reactions.computeIfAbsent(emoji, k -> new ArrayList<>());

        if (users.contains(currentUserId)) {
            users.remove(currentUserId);
            if (users.isEmpty()) {
                reactions.remove(emoji);
            }
        } else {
            users.add(currentUserId);
        }

        Message updated = messageRepository.save(message);
        broadcastMessageEvent(message.getConversationId(), "REACTION_UPDATED", updated);
        return updated;
    }

    public Message votePoll(String messageId, String currentUserId, int optionIndex) {
        Message message = messageRepository.findById(messageId)
                .orElseThrow(() -> new IllegalArgumentException("Message not found"));
        conversationService.assertMember(message.getConversationId(), currentUserId);

        if (message.getPoll() == null || message.getPoll().isClosed()) {
            throw new IllegalStateException("Poll is not open for voting");
        }

        Map<Integer, List<String>> votes = message.getPoll().getVotes();
        votes.values().forEach(list -> list.remove(currentUserId));
        votes.computeIfAbsent(optionIndex, k -> new ArrayList<>()).add(currentUserId);

        Message updated = messageRepository.save(message);
        broadcastMessageEvent(message.getConversationId(), "POLL_VOTED", updated);
        return updated;
    }

    public void updateReadCursor(String conversationId, String currentUserId, String messageId) {
        conversationService.assertMember(conversationId, currentUserId);
        memberRepository.findByConversationIdAndUserId(conversationId, currentUserId).ifPresent(member -> {
            member.setLastReadMessageId(messageId);
            member.setLastReadAt(Instant.now());
            memberRepository.save(member);

            Map<String, Object> payload = Map.of(
                    "type", "READ_RECEIPT",
                    "conversationId", conversationId,
                    "userId", currentUserId,
                    "messageId", messageId,
                    "timestamp", Instant.now().toString()
            );
            messagingTemplate.convertAndSend("/topic/conversations/" + conversationId + "/events", payload);
        });
    }

    private void broadcastMessageEvent(String conversationId, String eventType, Message message) {
        Map<String, Object> payload = Map.of(
                "type", eventType,
                "conversationId", conversationId,
                "message", message
        );
        messagingTemplate.convertAndSend("/topic/conversations/" + conversationId + "/messages", payload);
    }
}
