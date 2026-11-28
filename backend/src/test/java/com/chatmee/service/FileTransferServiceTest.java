package com.chatmee.service;

import com.chatmee.dto.AttachmentDto;
import com.chatmee.model.Attachment;
import com.chatmee.model.MultipartUploadSession;
import com.chatmee.repository.AttachmentRepository;
import com.chatmee.repository.MultipartUploadSessionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class FileTransferServiceTest {

    @Mock
    private AttachmentRepository attachmentRepository;

    @Mock
    private MultipartUploadSessionRepository multipartRepository;

    @Mock
    private ConversationService conversationService;

    private AttachmentStorageService storageService;

    @BeforeEach
    void setUp() {
        storageService = new AttachmentStorageService(attachmentRepository, multipartRepository, conversationService);
        ReflectionTestUtils.setField(storageService, "useLocalFallback", true);
        ReflectionTestUtils.setField(storageService, "localDir", "./target/test-uploads");
    }

    @Test
    void testInitMultipartUploadCalculatesPartsCorrectly() {
        AttachmentDto.MultipartInitRequest req = new AttachmentDto.MultipartInitRequest();
        req.setConversationId("conv-123");
        req.setFilename("large_video_presentation.mp4");
        req.setContentType("video/mp4");
        req.setTotalSizeBytes(25 * 1024 * 1024); // 25 MB
        req.setPartSizeBytes(5 * 1024 * 1024);   // 5 MB parts -> 5 parts

        MultipartUploadSession session = MultipartUploadSession.builder()
                .id("session-mp-1")
                .ownerUserId("user-1")
                .conversationId("conv-123")
                .objectKey("multipart/conv-123/video.mp4")
                .originalFilename("large_video_presentation.mp4")
                .totalSizeBytes(25 * 1024 * 1024)
                .partSizeBytes(5 * 1024 * 1024)
                .totalParts(5)
                .build();

        when(multipartRepository.save(any(MultipartUploadSession.class))).thenReturn(session);

        AttachmentDto.MultipartInitResponse response = storageService.initMultipartUpload("user-1", req);

        assertNotNull(response);
        assertEquals(5, response.getTotalParts());
        assertTrue(response.isLocalFallback());
        verify(conversationService, times(1)).assertMember("conv-123", "user-1");
    }

    @Test
    void testAbortMultipartUploadMarksSessionAborted() {
        MultipartUploadSession session = MultipartUploadSession.builder()
                .id("session-mp-abort")
                .ownerUserId("user-1")
                .status("UPLOADING")
                .build();

        when(multipartRepository.findByIdAndOwnerUserId("session-mp-abort", "user-1"))
                .thenReturn(Optional.of(session));

        storageService.abortMultipartUpload("session-mp-abort", "user-1");

        assertEquals("ABORTED", session.getStatus());
        verify(multipartRepository, times(1)).save(session);
    }
}
