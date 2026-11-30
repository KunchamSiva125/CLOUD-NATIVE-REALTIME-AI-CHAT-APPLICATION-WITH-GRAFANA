package com.chatmee.config;

import com.chatmee.repository.ConversationMemberRepository;
import com.chatmee.repository.ConversationRepository;
import com.chatmee.security.JwtTokenProvider;
import com.chatmee.security.UserPrincipal;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Component;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class WebSocketAuthInterceptor implements ChannelInterceptor {

    private static final Logger log = LoggerFactory.getLogger(WebSocketAuthInterceptor.class);
    private static final Pattern CONVERSATION_TOPIC_PATTERN = Pattern.compile("^/topic/conversations/([^/]+)/.*$");

    private final JwtTokenProvider jwtTokenProvider;
    private final ConversationMemberRepository memberRepository;
    private final ConversationRepository conversationRepository;

    public WebSocketAuthInterceptor(JwtTokenProvider jwtTokenProvider,
                                    ConversationMemberRepository memberRepository,
                                    ConversationRepository conversationRepository) {
        this.jwtTokenProvider = jwtTokenProvider;
        this.memberRepository = memberRepository;
        this.conversationRepository = conversationRepository;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null) {
            return message;
        }

        if (StompCommand.CONNECT.equals(accessor.getCommand())) {
            String authHeader = accessor.getFirstNativeHeader("Authorization");
            if (authHeader != null && authHeader.startsWith("Bearer ")) {
                String token = authHeader.substring(7);
                if (jwtTokenProvider.validateToken(token)) {
                    UserPrincipal principal = jwtTokenProvider.getUserPrincipalFromToken(token);
                    UsernamePasswordAuthenticationToken auth =
                            new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities());
                    accessor.setUser(auth);
                    if (accessor.getSessionAttributes() != null) {
                        accessor.getSessionAttributes().put("USER_PRINCIPAL", principal);
                        accessor.getSessionAttributes().put("USER_AUTH", auth);
                    }
                    log.info("WebSocket connected user: {}", principal.getId());
                } else {
                    log.warn("Invalid JWT presented during STOMP CONNECT");
                    throw new AccessDeniedException("Invalid STOMP JWT authentication token");
                }
            } else {
                log.warn("STOMP CONNECT attempted without Authorization header");
                throw new AccessDeniedException("Missing STOMP Authorization header");
            }
        } else {
            // Maintain user principal on all subsequent frames (SUBSCRIBE, SEND, etc.)
            if (accessor.getUser() == null) {
                if (accessor.getSessionAttributes() != null && accessor.getSessionAttributes().get("USER_AUTH") instanceof UsernamePasswordAuthenticationToken auth) {
                    accessor.setUser(auth);
                } else {
                    String authHeader = accessor.getFirstNativeHeader("Authorization");
                    if (authHeader != null && authHeader.startsWith("Bearer ")) {
                        String token = authHeader.substring(7);
                        if (jwtTokenProvider.validateToken(token)) {
                            UserPrincipal principal = jwtTokenProvider.getUserPrincipalFromToken(token);
                            UsernamePasswordAuthenticationToken auth =
                                    new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities());
                            accessor.setUser(auth);
                            if (accessor.getSessionAttributes() != null) {
                                accessor.getSessionAttributes().put("USER_PRINCIPAL", principal);
                                accessor.getSessionAttributes().put("USER_AUTH", auth);
                            }
                        }
                    }
                }
            }
        }

        if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
            String destination = accessor.getDestination();
            if (destination != null) {
                Matcher matcher = CONVERSATION_TOPIC_PATTERN.matcher(destination);
                if (matcher.matches()) {
                    String conversationId = matcher.group(1);
                    UserPrincipal principal = extractPrincipal(accessor);
                    if (principal != null) {
                        boolean isMember = memberRepository.existsByConversationIdAndUserId(conversationId, principal.getId())
                                || conversationRepository.findById(conversationId).map(c -> c.getMemberIds().contains(principal.getId())).orElse(false);
                        if (!isMember) {
                            log.warn("Unauthorized STOMP subscription attempt to {} by user {}", destination, principal.getId());
                            throw new AccessDeniedException("User is not authorized to subscribe to conversation: " + conversationId);
                        }
                        log.info("STOMP user {} authorized and subscribed to {}", principal.getId(), destination);
                    } else {
                        log.warn("Unauthenticated STOMP subscription attempt to: {}", destination);
                        throw new AccessDeniedException("Unauthenticated subscription attempt to conversation: " + destination);
                    }
                }
            }
        }

        return message;
    }

    private UserPrincipal extractPrincipal(StompHeaderAccessor accessor) {
        if (accessor.getUser() instanceof UsernamePasswordAuthenticationToken token
                && token.getPrincipal() instanceof UserPrincipal principal) {
            return principal;
        }
        if (accessor.getSessionAttributes() != null
                && accessor.getSessionAttributes().get("USER_PRINCIPAL") instanceof UserPrincipal principal) {
            return principal;
        }
        String authHeader = accessor.getFirstNativeHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7);
            if (jwtTokenProvider.validateToken(token)) {
                return jwtTokenProvider.getUserPrincipalFromToken(token);
            }
        }
        return null;
    }
}

