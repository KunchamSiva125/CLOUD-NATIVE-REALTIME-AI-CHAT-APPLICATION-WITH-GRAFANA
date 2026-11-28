package com.chatmee.service;

import com.chatmee.dto.MessageDto;
import com.chatmee.model.Message;
import com.chatmee.model.User;
import com.chatmee.repository.ConversationMemberRepository;
import com.chatmee.repository.ConversationRepository;
import com.chatmee.repository.MessageRepository;
import com.chatmee.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class MessageIdempotencyTest {

    @Mock
    private MessageRepository messageRepository;

    @Mock
    private ConversationRepository conversationRepository;

    @Mock
    private ConversationMemberRepository memberRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private ConversationService conversationService;

    @Mock
    private SimpMessagingTemplate messagingTemplate;

    @InjectMocks
    private MessageService messageService;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    @Test
    void testDuplicateClientMessageIdReturnsExistingMessage() {
        String convId = "conv-1";
        String senderId = "user-1";
        String clientMsgId = "uuid-client-999";

        Message existing = Message.builder()
                .id("msg-existing-1")
                .conversationId(convId)
                .senderId(senderId)
                .clientMessageId(clientMsgId)
                .text("Original message")
                .build();

        // Simulate that messageRepository finds the existing message
        when(messageRepository.findByConversationIdAndClientMessageId(convId, clientMsgId))
                .thenReturn(Optional.of(existing));

        MessageDto.SendMessageRequest request = MessageDto.SendMessageRequest.builder()
                .clientMessageId(clientMsgId)
                .text("Duplicate payload attempt")
                .build();

        Message result = messageService.sendMessage(convId, senderId, request);

        assertEquals("msg-existing-1", result.getId());
        assertEquals("Original message", result.getText());

        // Verify save and broadcast were NEVER called again
        verify(messageRepository, never()).save(any());
        verify(messagingTemplate, never()).convertAndSend(anyString(), any(Object.class));
    }

    @Test
    void testNewClientMessageIdSavesAndBroadcasts() {
        String convId = "conv-1";
        String senderId = "user-1";
        String clientMsgId = "uuid-client-new";

        when(messageRepository.findByConversationIdAndClientMessageId(convId, clientMsgId))
                .thenReturn(Optional.empty());
        when(userRepository.findById(senderId)).thenReturn(Optional.of(User.builder().displayName("Alice").build()));
        when(messageRepository.save(any(Message.class))).thenAnswer(invocation -> {
            Message m = invocation.getArgument(0);
            m.setId("msg-new-saved");
            return m;
        });

        MessageDto.SendMessageRequest request = MessageDto.SendMessageRequest.builder()
                .clientMessageId(clientMsgId)
                .text("Brand new message")
                .build();

        Message result = messageService.sendMessage(convId, senderId, request);

        assertNotNull(result);
        assertEquals("msg-new-saved", result.getId());
        assertEquals("Brand new message", result.getText());

        verify(messageRepository, times(1)).save(any(Message.class));
        verify(messagingTemplate, times(1)).convertAndSend(eq("/topic/conversations/" + convId + "/messages"), any(Object.class));
    }
}
