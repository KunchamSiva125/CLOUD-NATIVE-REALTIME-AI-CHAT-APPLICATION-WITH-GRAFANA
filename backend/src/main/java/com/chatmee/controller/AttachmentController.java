package com.chatmee.controller;

import com.chatmee.dto.AttachmentDto;
import com.chatmee.model.Attachment;
import com.chatmee.security.UserPrincipal;
import com.chatmee.service.AttachmentStorageService;
import jakarta.validation.Valid;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.io.IOException;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/attachments")
public class AttachmentController {

    private final AttachmentStorageService storageService;

    public AttachmentController(AttachmentStorageService storageService) {
        this.storageService = storageService;
    }

    @PostMapping("/upload-intents")
    public ResponseEntity<AttachmentDto.UploadIntentResponse> createUploadIntent(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AttachmentDto.UploadIntentRequest request) {
        return ResponseEntity.ok(storageService.createUploadIntent(principal.getId(), request));
    }

    @PostMapping("/{id}/local-upload")
    public ResponseEntity<Attachment> handleLocalUpload(
            @PathVariable String id,
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam("file") MultipartFile file) throws IOException {
        return ResponseEntity.ok(storageService.handleLocalUpload(id, principal.getId(), file));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Attachment> getMetadata(
            @PathVariable String id,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(storageService.getAttachmentMetadata(id, principal.getId()));
    }

    @GetMapping("/{id}/download-url")
    public ResponseEntity<Map<String, String>> getDownloadUrl(
            @PathVariable String id,
            @AuthenticationPrincipal UserPrincipal principal) {
        String url = storageService.getDownloadUrl(id, principal.getId());
        return ResponseEntity.ok(Map.of("downloadUrl", url));
    }

    @GetMapping("/{id}/file")
    public ResponseEntity<Resource> downloadLocalFile(
            @PathVariable String id,
            @AuthenticationPrincipal UserPrincipal principal) {
        Attachment metadata = storageService.getAttachmentMetadata(id, principal.getId());
        File file = storageService.getLocalFile(id, principal.getId());
        Resource resource = new FileSystemResource(file);

        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(metadata.getContentType() != null ? metadata.getContentType() : "application/octet-stream"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + metadata.getOriginalFilename() + "\"")
                .body(resource);
    }
}
