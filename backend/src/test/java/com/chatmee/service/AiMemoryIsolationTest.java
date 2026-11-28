package com.chatmee.service;

import com.chatmee.dto.AiDto;
import com.chatmee.model.AiConversation;
import com.chatmee.repository.AiConversationRepository;
import com.chatmee.repository.AiMemoryRepository;
import com.chatmee.repository.AiMessageRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.security.access.AccessDeniedException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AiMemoryIsolationTest {

    @Mock
    private AiConversationRepository aiConversationRepository;

    @Mock
    private AiMessageRepository aiMessageRepository;

    @Mock
    private AiMemoryRepository aiMemoryRepository;

    @InjectMocks
    private AiIntegrationService aiService;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    @Test
    void testUserCannotAccessAnotherUsersAiConversation() {
        String convId = "ai-conv-userB";
        String attackerId = "userA";

        when(aiConversationRepository.findByIdAndOwnerUserId(convId, attackerId))
                .thenReturn(Optional.empty());

        assertThrows(AccessDeniedException.class, () -> {
            aiService.getAiConversationMessages(convId, attackerId);
        });

        assertThrows(AccessDeniedException.class, () -> {
            aiService.sendAiPrompt(convId, attackerId, AiDto.SendAiPromptRequest.builder().prompt("Hello").build());
        });
    }

    @Test
    void testUserCanAccessOwnAiConversation() {
        String convId = "ai-conv-userA";
        String ownerId = "userA";

        when(aiConversationRepository.findByIdAndOwnerUserId(convId, ownerId))
                .thenReturn(Optional.of(AiConversation.builder().id(convId).ownerUserId(ownerId).build()));

        assertDoesNotThrow(() -> {
            aiService.getAiConversationMessages(convId, ownerId);
        });
    }
}
