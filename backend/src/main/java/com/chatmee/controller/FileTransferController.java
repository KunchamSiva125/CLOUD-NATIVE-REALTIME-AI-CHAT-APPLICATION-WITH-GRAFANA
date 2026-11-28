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
@RequestMapping("/api/v1/files")
public class FileTransferController {

    private final AttachmentStorageService storageService;

    public FileTransferController(AttachmentStorageService storageService) {
        this.storageService = storageService;
    }

    // ---------------- MULTIPART UPLOAD FLOW ----------------

    @PostMapping("/uploads")
    public ResponseEntity<AttachmentDto.MultipartInitResponse> initMultipartUpload(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AttachmentDto.MultipartInitRequest request) {
        return ResponseEntity.ok(storageService.initMultipartUpload(principal.getId(), request));
    }

    @PostMapping("/uploads/{uploadId}/parts")
    public ResponseEntity<AttachmentDto.MultipartPartResponse> getPartUploadUrl(
            @PathVariable String uploadId,
            @RequestParam int partNumber,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(storageService.getPartUploadUrlOrHandlePart(uploadId, partNumber, principal.getId()));
    }

    @PostMapping("/uploads/{uploadId}/parts/{partNumber}")
    public ResponseEntity<Map<String, String>> uploadChunk(
            @PathVariable String uploadId,
            @PathVariable int partNumber,
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam("chunk") MultipartFile chunk) throws IOException {
        String etag = storageService.savePartChunkLocal(uploadId, partNumber, principal.getId(), chunk);
        return ResponseEntity.ok(Map.of("partNumber", String.valueOf(partNumber), "etag", etag));
    }

    @PostMapping("/uploads/{uploadId}/complete")
    public ResponseEntity<AttachmentDto.MultipartCompleteResponse> completeMultipartUpload(
            @PathVariable String uploadId,
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody(required = false) AttachmentDto.MultipartCompleteRequest request) throws IOException {
        return ResponseEntity.ok(storageService.completeMultipartUpload(uploadId, principal.getId(), request));
    }

    @PostMapping("/uploads/{uploadId}/abort")
    public ResponseEntity<Void> abortMultipartUpload(
            @PathVariable String uploadId,
            @AuthenticationPrincipal UserPrincipal principal) {
        storageService.abortMultipartUpload(uploadId, principal.getId());
        return ResponseEntity.noContent().build();
    }

    // ---------------- DOWNLOADS & METADATA ----------------

    @GetMapping("/{fileId}/download-url")
    public ResponseEntity<AttachmentDto.FileDownloadInfoResponse> getDownloadUrl(
            @PathVariable String fileId,
            @AuthenticationPrincipal UserPrincipal principal) {
        Attachment metadata = storageService.getAttachmentMetadata(fileId, principal.getId());
        String url = storageService.getDownloadUrl(fileId, principal.getId());
        return ResponseEntity.ok(new AttachmentDto.FileDownloadInfoResponse(
                url,
                metadata.getOriginalFilename(),
                metadata.getContentType(),
                metadata.getSizeBytes(),
                3600
        ));
    }

    @GetMapping("/{fileId}/metadata")
    public ResponseEntity<Attachment> getMetadata(
            @PathVariable String fileId,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(storageService.getAttachmentMetadata(fileId, principal.getId()));
    }

    @GetMapping("/{fileId}/stream")
    public ResponseEntity<Resource> streamFile(
            @PathVariable String fileId,
            @AuthenticationPrincipal UserPrincipal principal) {
        Attachment metadata = storageService.getAttachmentMetadata(fileId, principal.getId());
        File file = storageService.getLocalFile(fileId, principal.getId());
        Resource resource = new FileSystemResource(file);

        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(metadata.getContentType() != null ? metadata.getContentType() : "application/octet-stream"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + metadata.getOriginalFilename() + "\"")
                .body(resource);
    }
}
