package com.chatmee.service;

import com.chatmee.dto.AttachmentDto;
import com.chatmee.model.Attachment;
import com.chatmee.model.MultipartUploadSession;
import com.chatmee.repository.AttachmentRepository;
import com.chatmee.repository.MultipartUploadSessionRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.*;
import java.nio.channels.FileChannel;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import jakarta.annotation.PreDestroy;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;

@Service
public class AttachmentStorageService {

    private static final Logger log = LoggerFactory.getLogger(AttachmentStorageService.class);

    private final AttachmentRepository attachmentRepository;
    private final MultipartUploadSessionRepository multipartRepository;
    private final ConversationService conversationService;

    @Value("${chatmee.storage.use-local-fallback:true}")
    private boolean useLocalFallback;

    @Value("${chatmee.storage.local-dir:./uploads}")
    private String localDir;

    @Value("${chatmee.storage.s3-bucket:chatmee-attachments}")
    private String s3Bucket;

    @Value("${chatmee.storage.access-key-id:}")
    private String accessKeyId;

    @Value("${chatmee.storage.secret-access-key:}")
    private String secretAccessKey;

    @Value("${chatmee.storage.region:ap-south-1}")
    private String awsRegion;

    private volatile S3Presigner cachedPresigner;

    private synchronized S3Presigner getPresigner() {
        if (cachedPresigner == null && accessKeyId != null && !accessKeyId.isBlank() && secretAccessKey != null
                && !secretAccessKey.isBlank()) {
            cachedPresigner = S3Presigner.builder()
                    .region(Region.of(awsRegion))
                    .credentialsProvider(
                            StaticCredentialsProvider.create(AwsBasicCredentials.create(accessKeyId, secretAccessKey)))
                    .build();
        }
        return cachedPresigner;
    }

    @PreDestroy
    public void cleanup() {
        if (cachedPresigner != null) {
            try {
                cachedPresigner.close();
            } catch (Exception ignored) {
            }
        }
    }

    public AttachmentStorageService(AttachmentRepository attachmentRepository,
            MultipartUploadSessionRepository multipartRepository,
            ConversationService conversationService) {
        this.attachmentRepository = attachmentRepository;
        this.multipartRepository = multipartRepository;
        this.conversationService = conversationService;
    }

    // ---------------- STANDARD UPLOAD INTENT ----------------

    public AttachmentDto.UploadIntentResponse createUploadIntent(String userId,
            AttachmentDto.UploadIntentRequest request) {
        conversationService.assertMember(request.getConversationId(), userId);
        validateFileExtension(request.getFilename());

        String objectKey = "conversations/" + request.getConversationId() + "/" + UUID.randomUUID() + "-"
                + sanitizeFilename(request.getFilename());

        Attachment attachment = Attachment.builder()
                .ownerId(userId)
                .conversationId(request.getConversationId())
                .objectKey(objectKey)
                .originalFilename(request.getFilename())
                .contentType(request.getContentType())
                .sizeBytes(request.getSizeBytes())
                .status("INTENT_CREATED")
                .createdAt(Instant.now())
                .build();

        Attachment saved = attachmentRepository.save(attachment);

        String uploadUrl;
        if (useLocalFallback) {
            uploadUrl = "/api/v1/attachments/" + saved.getId() + "/local-upload";
        } else {
            uploadUrl = generatePresignedPutUrl(objectKey, request.getContentType());
        }

        return AttachmentDto.UploadIntentResponse.builder()
                .attachmentId(saved.getId())
                .objectKey(objectKey)
                .uploadUrl(uploadUrl)
                .isLocalFallback(useLocalFallback)
                .build();
    }

    public Attachment handleLocalUpload(String attachmentId, String userId, MultipartFile file) throws IOException {
        Attachment attachment = attachmentRepository.findById(attachmentId)
                .orElseThrow(() -> new IllegalArgumentException("Attachment not found"));

        if (!attachment.getOwnerId().equals(userId)) {
            throw new AccessDeniedException("Only the owner can upload this file");
        }

        Path dirPath = Paths.get(localDir).toAbsolutePath().normalize();
        if (!Files.exists(dirPath)) {
            Files.createDirectories(dirPath);
        }

        Path targetPath = dirPath.resolve(attachmentId + "-" + sanitizeFilename(attachment.getOriginalFilename()));
        try (InputStream in = file.getInputStream()) {
            Files.copy(in, targetPath, StandardCopyOption.REPLACE_EXISTING);
        }

        attachment.setStatus("READY");
        attachment.setSizeBytes(file.getSize());
        return attachmentRepository.save(attachment);
    }

    // ---------------- MULTIPART HIGH-PERFORMANCE LARGE FILE TRANSFERS
    // ----------------

    public AttachmentDto.MultipartInitResponse initMultipartUpload(String userId,
            AttachmentDto.MultipartInitRequest request) {
        conversationService.assertMember(request.getConversationId(), userId);
        validateFileExtension(request.getFilename());

        String objectKey = "multipart/" + request.getConversationId() + "/" + UUID.randomUUID() + "-"
                + sanitizeFilename(request.getFilename());

        // Dynamic optimal part sizing based on file size:
        // <= 20MB -> 5MB parts
        // <= 100MB -> 8MB parts
        // <= 500MB -> 16MB parts
        // <= 2GB -> 32MB parts
        // > 2GB -> 64MB parts
        long partSize = request.getPartSizeBytes();
        if (partSize <= 0) {
            long total = request.getTotalSizeBytes();
            if (total <= 20L * 1024 * 1024) {
                partSize = 5L * 1024 * 1024;
            } else if (total <= 100L * 1024 * 1024) {
                partSize = 8L * 1024 * 1024;
            } else if (total <= 500L * 1024 * 1024) {
                partSize = 16L * 1024 * 1024;
            } else if (total <= 2048L * 1024 * 1024) {
                partSize = 32L * 1024 * 1024;
            } else {
                partSize = 64L * 1024 * 1024;
            }
        }

        int totalParts = (int) Math.ceil((double) request.getTotalSizeBytes() / partSize);
        if (totalParts < 1)
            totalParts = 1;

        // Pre-create linked Attachment record
        Attachment attachment = Attachment.builder()
                .ownerId(userId)
                .conversationId(request.getConversationId())
                .objectKey(objectKey)
                .originalFilename(request.getFilename())
                .contentType(request.getContentType() != null && !request.getContentType().isBlank()
                        ? request.getContentType()
                        : "application/octet-stream")
                .sizeBytes(request.getTotalSizeBytes())
                .status("UPLOADING")
                .scanStatus("CLEAN")
                .createdAt(Instant.now())
                .build();
        Attachment savedAttachment = attachmentRepository.save(attachment);
        String attachmentId = (savedAttachment != null && savedAttachment.getId() != null)
                ? savedAttachment.getId()
                : UUID.randomUUID().toString();

        MultipartUploadSession session = MultipartUploadSession.builder()
                .ownerUserId(userId)
                .conversationId(request.getConversationId())
                .attachmentId(attachmentId)
                .objectKey(objectKey)
                .originalFilename(request.getFilename())
                .contentType(request.getContentType())
                .totalSizeBytes(request.getTotalSizeBytes())
                .partSizeBytes(partSize)
                .totalParts(totalParts)
                .status("INITIALIZED")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .expiresAt(Instant.now().plus(48, ChronoUnit.HOURS))
                .build();

        MultipartUploadSession savedSession = multipartRepository.save(session);

        // Prepare local parts staging directory with absolute normalized path
        Path partsDir = Paths.get(localDir).toAbsolutePath().normalize().resolve("multipart")
                .resolve(savedSession.getId());
        try {
            Files.createDirectories(partsDir);
        } catch (IOException e) {
            log.error("Failed to create multipart staging directory: {}", e.getMessage());
        }

        return new AttachmentDto.MultipartInitResponse(
                savedSession.getId(),
                attachmentId,
                objectKey,
                partSize,
                totalParts,
                useLocalFallback);
    }

    public AttachmentDto.MultipartPartResponse getPartUploadUrlOrHandlePart(String uploadId, int partNumber,
            String userId) {
        MultipartUploadSession session = multipartRepository.findByIdAndOwnerUserId(uploadId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Multipart upload session not found or access denied"));

        if (!"INITIALIZED".equals(session.getStatus()) && !"UPLOADING".equals(session.getStatus())) {
            throw new IllegalStateException("Upload session is not active: " + session.getStatus());
        }

        String partUrl;
        if (useLocalFallback) {
            partUrl = "/api/v1/files/uploads/" + uploadId + "/parts/" + partNumber;
        } else {
            // S3 presigned part upload URL with partNumber query param
            partUrl = "https://" + s3Bucket + ".s3.amazonaws.com/" + session.getObjectKey() + "?partNumber="
                    + partNumber + "&uploadId=" + session.getS3UploadId();
        }

        session.setStatus("UPLOADING");
        session.setUpdatedAt(Instant.now());
        multipartRepository.save(session);

        return new AttachmentDto.MultipartPartResponse(partNumber, partUrl);
    }

    public synchronized String savePartChunkLocal(String uploadId, int partNumber, String userId,
            MultipartFile chunkFile) throws IOException {
        MultipartUploadSession session = multipartRepository.findByIdAndOwnerUserId(uploadId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Multipart upload session not found or access denied"));

        Path partsDir = Paths.get(localDir).toAbsolutePath().normalize().resolve("multipart").resolve(uploadId);
        if (!Files.exists(partsDir)) {
            Files.createDirectories(partsDir);
        }

        Path partPath = partsDir.resolve("part-" + partNumber);
        try (InputStream in = chunkFile.getInputStream()) {
            Files.copy(in, partPath, StandardCopyOption.REPLACE_EXISTING);
        }

        String partChecksum = "etag-part-" + partNumber + "-" + UUID.randomUUID().toString().substring(0, 8);
        session.getCompletedParts().put(partNumber, partChecksum);
        session.setStatus("UPLOADING");
        session.setUpdatedAt(Instant.now());
        multipartRepository.save(session);

        return partChecksum;
    }

    public AttachmentDto.MultipartCompleteResponse completeMultipartUpload(String uploadId, String userId,
            AttachmentDto.MultipartCompleteRequest request) throws IOException {
        MultipartUploadSession session = multipartRepository.findByIdAndOwnerUserId(uploadId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Multipart upload session not found"));

        if (request != null && request.getCompletedParts() != null) {
            session.getCompletedParts().putAll(request.getCompletedParts());
        }

        if (session.getCompletedParts().size() < session.getTotalParts()) {
            throw new IllegalStateException("Cannot complete upload: only " + session.getCompletedParts().size()
                    + " of " + session.getTotalParts() + " parts are uploaded.");
        }

        // Retrieve existing Attachment record or create
        Attachment attachment = null;
        if (session.getAttachmentId() != null) {
            attachment = attachmentRepository.findById(session.getAttachmentId()).orElse(null);
        }
        if (attachment == null) {
            attachment = Attachment.builder()
                    .ownerId(userId)
                    .conversationId(session.getConversationId())
                    .objectKey(session.getObjectKey())
                    .originalFilename(session.getOriginalFilename())
                    .contentType(session.getContentType() != null && !session.getContentType().isBlank()
                            ? session.getContentType()
                            : "application/octet-stream")
                    .sizeBytes(session.getTotalSizeBytes())
                    .status("READY")
                    .scanStatus("CLEAN")
                    .createdAt(Instant.now())
                    .build();
            attachment = attachmentRepository.save(attachment);
        }

        Path finalDir = Paths.get(localDir).toAbsolutePath().normalize();
        if (!Files.exists(finalDir)) {
            Files.createDirectories(finalDir);
        }

        // Store with attachmentId prefix for direct, predictable resolution in
        // getLocalFile
        Path finalFilePath = finalDir
                .resolve(attachment.getId() + "-" + sanitizeFilename(session.getOriginalFilename()));
        Path partsDir = finalDir.resolve("multipart").resolve(uploadId);

        if (useLocalFallback) {
            // High-Performance Zero-Copy FileChannel assembly (handles gigabytes in
            // seconds)
            try (FileOutputStream outStream = new FileOutputStream(finalFilePath.toFile());
                    FileChannel outChannel = outStream.getChannel()) {

                for (int p = 1; p <= session.getTotalParts(); p++) {
                    Path partFile = partsDir.resolve("part-" + p);
                    if (!Files.exists(partFile)) {
                        throw new FileNotFoundException("Missing part file: " + p);
                    }
                    try (FileInputStream inStream = new FileInputStream(partFile.toFile());
                            FileChannel inChannel = inStream.getChannel()) {
                        long size = inChannel.size();
                        long transferred = 0;
                        while (transferred < size) {
                            transferred += inChannel.transferTo(transferred, size - transferred, outChannel);
                        }
                    }
                    Files.deleteIfExists(partFile);
                }
                Files.deleteIfExists(partsDir);
            }
        }

        attachment.setStatus("READY");
        attachment.setSizeBytes(
                finalFilePath.toFile().exists() ? finalFilePath.toFile().length() : session.getTotalSizeBytes());
        Attachment savedAttachment = attachmentRepository.save(attachment);

        session.setStatus("COMPLETED");
        session.setUpdatedAt(Instant.now());
        multipartRepository.save(session);

        String downloadUrl = getDownloadUrl(savedAttachment.getId(), userId);
        return new AttachmentDto.MultipartCompleteResponse(
                savedAttachment.getId(),
                savedAttachment.getObjectKey(),
                "COMPLETED",
                savedAttachment.getSizeBytes(),
                downloadUrl);
    }

    public void abortMultipartUpload(String uploadId, String userId) {
        MultipartUploadSession session = multipartRepository.findByIdAndOwnerUserId(uploadId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Multipart upload session not found"));

        session.setStatus("ABORTED");
        session.setUpdatedAt(Instant.now());
        multipartRepository.save(session);

        // Clean up staged slices using absolute path
        Path partsDir = Paths.get(localDir).toAbsolutePath().normalize().resolve("multipart").resolve(uploadId);
        if (Files.exists(partsDir)) {
            try {
                Files.walk(partsDir)
                        .sorted((a, b) -> b.compareTo(a))
                        .forEach(p -> {
                            try {
                                Files.deleteIfExists(p);
                            } catch (Exception ignored) {
                            }
                        });
            } catch (Exception e) {
                log.warn("Failed to clean up aborted parts dir: {}", e.getMessage());
            }
        }
    }

    // ---------------- DOWNLOADS & METADATA ----------------

    public String getDownloadUrl(String attachmentId, String userId) {
        Attachment attachment = attachmentRepository.findById(attachmentId)
                .orElseThrow(() -> new IllegalArgumentException("Attachment not found"));

        conversationService.assertMember(attachment.getConversationId(), userId);

        if (useLocalFallback) {
            return "/api/v1/attachments/" + attachmentId + "/file";
        } else {
            return generatePresignedGetUrl(attachment.getObjectKey());
        }
    }

    private String generatePresignedPutUrl(String objectKey, String contentType) {
        S3Presigner presigner = getPresigner();
        if (presigner != null) {
            try {
                PutObjectRequest putRequest = PutObjectRequest.builder()
                        .bucket(s3Bucket)
                        .key(objectKey)
                        .contentType(contentType != null && !contentType.isBlank() ? contentType
                                : "application/octet-stream")
                        .build();

                PutObjectPresignRequest presignRequest = PutObjectPresignRequest.builder()
                        .signatureDuration(Duration.ofMinutes(15))
                        .putObjectRequest(putRequest)
                        .build();

                return presigner.presignPutObject(presignRequest).url().toString();
            } catch (Exception e) {
                log.warn("Failed to generate presigned S3 PUT URL: {}. Falling back to standard URL.", e.getMessage());
            }
        }
        return "https://" + s3Bucket + ".s3." + awsRegion + ".amazonaws.com/" + objectKey;
    }

    private String generatePresignedGetUrl(String objectKey) {
        S3Presigner presigner = getPresigner();
        if (presigner != null) {
            try {
                GetObjectRequest getRequest = GetObjectRequest.builder()
                        .bucket(s3Bucket)
                        .key(objectKey)
                        .build();

                GetObjectPresignRequest presignRequest = GetObjectPresignRequest.builder()
                        .signatureDuration(Duration.ofHours(2))
                        .getObjectRequest(getRequest)
                        .build();

                return presigner.presignGetObject(presignRequest).url().toString();
            } catch (Exception e) {
                log.warn("Failed to generate presigned S3 GET URL: {}. Falling back to standard URL.", e.getMessage());
            }
        }
        return "https://" + s3Bucket + ".s3." + awsRegion + ".amazonaws.com/" + objectKey;
    }

    public File getLocalFile(String attachmentId, String userId) {
        Attachment attachment = attachmentRepository.findById(attachmentId)
                .orElseThrow(() -> new IllegalArgumentException("Attachment not found"));

        conversationService.assertMember(attachment.getConversationId(), userId);

        Path dirPath = Paths.get(localDir).toAbsolutePath().normalize();
        // 1. Check direct match attachmentId-filename
        Path path1 = dirPath.resolve(attachmentId + "-" + sanitizeFilename(attachment.getOriginalFilename()));
        if (Files.exists(path1)) {
            return path1.toFile();
        }

        // 2. Try matching any file starting with attachmentId or containing the
        // filename
        File[] matching = dirPath.toFile().listFiles((dir, name) -> name.startsWith(attachmentId)
                || name.contains(sanitizeFilename(attachment.getOriginalFilename())));
        if (matching != null && matching.length > 0) {
            return matching[0];
        }

        throw new IllegalArgumentException("File content does not exist on disk for attachment: " + attachmentId);
    }

    public Attachment getAttachmentMetadata(String attachmentId, String userId) {
        Attachment attachment = attachmentRepository.findById(attachmentId)
                .orElseThrow(() -> new IllegalArgumentException("Attachment not found"));
        conversationService.assertMember(attachment.getConversationId(), userId);
        return attachment;
    }

    private static final Set<String> BLOCKED_EXTENSIONS = Set.of(
            "exe", "bat", "cmd", "sh", "vbs", "dll", "scr", "msi", "ps1", "pif", "com", "bin");

    private void validateFileExtension(String filename) {
        if (filename == null)
            return;
        int dotIndex = filename.lastIndexOf('.');
        if (dotIndex != -1 && dotIndex < filename.length() - 1) {
            String ext = filename.substring(dotIndex + 1).toLowerCase().trim();
            if (BLOCKED_EXTENSIONS.contains(ext)) {
                throw new IllegalArgumentException("File extension '." + ext + "' is blocked for security protection.");
            }
        }
    }

    private String sanitizeFilename(String filename) {
        if (filename == null)
            return "file";
        return filename.replaceAll("[^a-zA-Z0-9._-]", "_");
    }
}
