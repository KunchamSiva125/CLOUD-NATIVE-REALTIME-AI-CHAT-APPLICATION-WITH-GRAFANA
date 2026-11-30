package com.chatmee.controller;

import com.chatmee.dto.MessageDto;
import com.chatmee.model.Message;
import com.chatmee.security.UserPrincipal;
import com.chatmee.service.ConversationService;
import com.chatmee.service.MessageService;
import com.chatmee.service.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

@Controller
public class WebSocketChatController {

    private static final Logger log = LoggerFactory.getLogger(WebSocketChatController.class);

    private final MessageService messageService;
    private final ConversationService conversationService;
    private final UserService userService;
    private final SimpMessagingTemplate messagingTemplate;

    public WebSocketChatController(MessageService messageService,
                                   ConversationService conversationService,
                                   UserService userService,
                                   SimpMessagingTemplate messagingTemplate) {
        this.messageService = messageService;
        this.conversationService = conversationService;
        this.userService = userService;
        this.messagingTemplate = messagingTemplate;
    }

    @MessageMapping("/conversations/{conversationId}/send")
    public void handleIncomingMessage(
            @DestinationVariable String conversationId,
            @Payload MessageDto.SendMessageRequest request,
            SimpMessageHeaderAccessor headerAccessor,
            Principal principal) {

        String userId = resolveUserId(principal, headerAccessor);
        if (userId == null) {
            log.warn("Unauthenticated WebSocket message rejected");
            return;
        }

        try {
            conversationService.assertMember(conversationId, userId);
            Message saved = messageService.sendMessage(conversationId, userId, request);
            log.info("STOMP sent message ID {} to conversation {}", saved.getId(), conversationId);
        } catch (AccessDeniedException | IllegalArgumentException e) {
            log.warn("Unauthorized WebSocket send in conversation {}: {}", conversationId, e.getMessage());
        }
    }

    @MessageMapping("/conversations/{conversationId}/typing")
    public void handleTypingIndicator(
            @DestinationVariable String conversationId,
            @Payload Map<String, Object> payload,
            SimpMessageHeaderAccessor headerAccessor,
            Principal principal) {

        String userId = resolveUserId(principal, headerAccessor);
        if (userId == null) return;

        try {
            conversationService.assertMember(conversationId, userId);
            boolean isTyping = Boolean.TRUE.equals(payload.get("isTyping"));
            UserPrincipal userPrincipal = resolveUserPrincipal(principal, headerAccessor);
            String displayName = userPrincipal != null ? userPrincipal.getDisplayName() : null;

            Map<String, Object> event = new HashMap<>();
            event.put("type", "TYPING_INDICATOR");
            event.put("conversationId", conversationId);
            event.put("userId", userId);
            event.put("isTyping", isTyping);
            if (displayName != null) {
                event.put("displayName", displayName);
            }
            messagingTemplate.convertAndSend("/topic/conversations/" + conversationId + "/events", event);
        } catch (AccessDeniedException | IllegalArgumentException e) {
            log.warn("Unauthorized typing indicator in conversation {}: {}", conversationId, e.getMessage());
        }
    }

    @MessageMapping("/conversations/{conversationId}/read")
    public void handleReadReceipt(
            @DestinationVariable String conversationId,
            @Payload Map<String, String> payload,
            SimpMessageHeaderAccessor headerAccessor,
            Principal principal) {

        String userId = resolveUserId(principal, headerAccessor);
        if (userId == null) return;

        try {
            conversationService.assertMember(conversationId, userId);
            String messageId = payload.get("messageId");
            if (messageId != null) {
                messageService.updateReadCursor(conversationId, userId, messageId);
            }
        } catch (AccessDeniedException | IllegalArgumentException e) {
            log.warn("Unauthorized read receipt in conversation {}: {}", conversationId, e.getMessage());
        }
    }

    @MessageMapping("/presence")
    public void handlePresenceUpdate(
            @Payload Map<String, String> payload,
            SimpMessageHeaderAccessor headerAccessor,
            Principal principal) {
        String userId = resolveUserId(principal, headerAccessor);
        if (userId == null) return;

        String status = payload.getOrDefault("status", "ONLINE");
        userService.updateProfile(userId, Map.of("status", status));

        messagingTemplate.convertAndSend("/topic/presence", Map.of(
                "userId", userId,
                "status", status,
                "timestamp", Instant.now().toString()
        ));
    }

    @MessageMapping("/conversations/{conversationId}/call/signal")
    public void handleCallSignal(
            @DestinationVariable String conversationId,
            @Payload Map<String, Object> signal,
            SimpMessageHeaderAccessor headerAccessor,
            Principal principal) {

        String userId = resolveUserId(principal, headerAccessor);
        if (userId == null) {
            log.warn("Unauthenticated call signal rejected for conversation {}", conversationId);
            return;
        }

        try {
            // SECURITY GUARD: Ensure only legitimate conversation participants can relay WebRTC call signals
            conversationService.assertMember(conversationId, userId);

            Map<String, Object> enrichedSignal = new HashMap<>(signal);
            enrichedSignal.put("senderId", userId);
            UserPrincipal userPrincipal = resolveUserPrincipal(principal, headerAccessor);
            if (userPrincipal != null && userPrincipal.getEmail() != null) {
                enrichedSignal.put("senderEmail", userPrincipal.getEmail());
            }
            enrichedSignal.put("conversationId", conversationId);
            enrichedSignal.put("timestamp", Instant.now().toString());

            log.info("Relaying WebRTC call signal {} from user {} in conversation {}",
                    enrichedSignal.get("type"), userId, conversationId);

            messagingTemplate.convertAndSend("/topic/conversations/" + conversationId + "/call", enrichedSignal);
        } catch (AccessDeniedException | IllegalArgumentException e) {
            log.warn("Unauthorized call signal attempt by user {} in conversation {}: {}", userId, conversationId, e.getMessage());
        }
    }

    private String resolveUserId(Principal principal, SimpMessageHeaderAccessor headerAccessor) {
        UserPrincipal up = resolveUserPrincipal(principal, headerAccessor);
        if (up != null) {
            return up.getId();
        }
        if (principal instanceof UsernamePasswordAuthenticationToken auth && auth.getPrincipal() instanceof String str) {
            return str;
        }
        if (principal != null) {
            return principal.getName();
        }
        return null;
    }

    private UserPrincipal resolveUserPrincipal(Principal principal, SimpMessageHeaderAccessor headerAccessor) {
        if (principal instanceof UsernamePasswordAuthenticationToken auth && auth.getPrincipal() instanceof UserPrincipal up) {
            return up;
        }
        if (headerAccessor != null) {
            if (headerAccessor.getUser() instanceof UsernamePasswordAuthenticationToken auth && auth.getPrincipal() instanceof UserPrincipal up) {
                return up;
            }
            if (headerAccessor.getSessionAttributes() != null) {
                Object p = headerAccessor.getSessionAttributes().get("USER_PRINCIPAL");
                if (p instanceof UserPrincipal up) {
                    return up;
                }
                Object a = headerAccessor.getSessionAttributes().get("USER_AUTH");
                if (a instanceof UsernamePasswordAuthenticationToken auth && auth.getPrincipal() instanceof UserPrincipal up) {
                    return up;
                }
            }
        }
        return null;
    }

}
