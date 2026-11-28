package com.chatmee.service;

import com.chatmee.dto.AiDto;
import com.chatmee.model.AiAutomationConfig;
import com.chatmee.repository.AiAutomationConfigRepository;
import com.chatmee.repository.AiConversationRepository;
import com.chatmee.repository.AiJobRepository;
import com.chatmee.repository.AiMemoryRepository;
import com.chatmee.repository.AiMessageRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class AiAutomationTest {

    @Mock
    private AiConversationRepository aiConversationRepository;

    @Mock
    private AiMessageRepository aiMessageRepository;

    @Mock
    private AiMemoryRepository aiMemoryRepository;

    @Mock
    private AiAutomationConfigRepository automationRepository;

    @Mock
    private AiJobRepository aiJobRepository;

    @Mock
    private ConversationService conversationService;

    @Mock
    private SimpMessagingTemplate messagingTemplate;

    private AiIntegrationService aiService;

    @BeforeEach
    void setUp() {
        aiService = new AiIntegrationService(
                aiConversationRepository,
                aiMessageRepository,
                aiMemoryRepository,
                automationRepository,
                aiJobRepository,
                conversationService,
                messagingTemplate
        );
    }

    @Test
    void testAnalyzeMessageDetectsSuspiciousPhishingLinks() {
        AiDto.AnalyzeMessageResponse response = aiService.analyzeMessage(
                "conv-1",
                "msg-1",
                "Urgent! Please verify your bank account here: https://bit.ly/unverified-auth"
        );

        assertTrue(response.isPhishing());
        assertTrue(response.isSpam());
        assertEquals("PHISHING_OR_SCAM", response.getCategory());
        assertNotNull(response.getWarningMessage());
        verify(messagingTemplate, atLeastOnce()).convertAndSend(eq("/topic/conversation.conv-1"), any(Object.class));
    }

    @Test
    void testAnalyzeMessageDetectsGroupImportanceAndDeadlines() {
        AiDto.AnalyzeMessageResponse response = aiService.analyzeMessage(
                "conv-group",
                "msg-2",
                "Team announcement: The final release deadline is tomorrow at 5 PM."
        );

        assertTrue(response.isImportant());
        assertTrue(response.getImportanceScore() >= 4);
        assertTrue(response.isSuggestedPin());
        verify(messagingTemplate, atLeastOnce()).convertAndSend(eq("/topic/conversation.conv-group"), any(Object.class));
    }

    @Test
    void testConfigureAutomationPersistsScopeAndBudget() {
        AiDto.AiAutomationConfigRequest request = new AiDto.AiAutomationConfigRequest();
        request.setMode("AUTO_REPLY");
        request.setEnabled(true);
        request.setApprovedScope("Project deployment questions only");
        request.setMessageBudget(15);
        request.setApprovedTopics(List.of("Deployments", "Release schedule"));
        request.setAvoidTopics(List.of("Budget", "Salary"));

        AiAutomationConfig savedConfig = AiAutomationConfig.builder()
                .id("auto-1")
                .conversationId("conv-10")
                .ownerUserId("user-10")
                .mode("AUTO_REPLY")
                .enabled(true)
                .messageBudget(15)
                .build();

        when(automationRepository.findByConversationIdAndOwnerUserId("conv-10", "user-10"))
                .thenReturn(Optional.empty());
        when(automationRepository.save(any(AiAutomationConfig.class))).thenReturn(savedConfig);

        AiAutomationConfig result = aiService.configureAutomation("conv-10", "user-10", request);

        assertNotNull(result);
        assertEquals("AUTO_REPLY", result.getMode());
        assertTrue(result.isEnabled());
        verify(conversationService, times(1)).assertMember("conv-10", "user-10");
        verify(messagingTemplate, times(1)).convertAndSend(eq("/topic/conversation.conv-10"), any(Object.class));
    }
}
