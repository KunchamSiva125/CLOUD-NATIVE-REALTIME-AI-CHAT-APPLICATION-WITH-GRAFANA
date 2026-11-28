package com.chatmee.service;

import com.chatmee.model.Conversation;
import com.chatmee.repository.ConversationMemberRepository;
import com.chatmee.repository.ConversationRepository;
import com.chatmee.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.security.access.AccessDeniedException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ConversationAuthorizationTest {

    @Mock
    private ConversationRepository conversationRepository;

    @Mock
    private ConversationMemberRepository memberRepository;

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private ConversationService conversationService;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    @Test
    void testAuthorizedMemberCanGetConversation() {
        String convId = "conv-100";
        String userId = "user-alice";

        when(memberRepository.existsByConversationIdAndUserId(convId, userId)).thenReturn(true);
        when(conversationRepository.findById(convId)).thenReturn(Optional.of(
                Conversation.builder().id(convId).title("Team Chat").build()
        ));

        Conversation conv = conversationService.getConversationById(convId, userId);
        assertNotNull(conv);
        assertEquals("Team Chat", conv.getTitle());
    }

    @Test
    void testUnauthorizedUserCannotGetConversation() {
        String convId = "conv-100";
        String unauthorizedUserId = "user-attacker";

        when(memberRepository.existsByConversationIdAndUserId(convId, unauthorizedUserId)).thenReturn(false);

        AccessDeniedException exception = assertThrows(AccessDeniedException.class, () -> {
            conversationService.getConversationById(convId, unauthorizedUserId);
        });

        assertTrue(exception.getMessage().contains("not an authorized member"));
        verify(conversationRepository, never()).findById(any());
    }
}
