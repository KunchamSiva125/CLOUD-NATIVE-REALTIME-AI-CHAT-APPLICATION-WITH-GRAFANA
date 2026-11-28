package com.chatmee.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

@Document(collection = "multipart_upload_sessions")
@CompoundIndex(name = "owner_conv_idx", def = "{'ownerUserId': 1, 'conversationId': 1}")
public class MultipartUploadSession {

    @Id
    private String id;
    private String ownerUserId;
    private String conversationId;
    private String attachmentId;
    private String objectKey;
    private String originalFilename;
    private String contentType;
    private long totalSizeBytes;
    private long partSizeBytes = 5 * 1024 * 1024; // 5MB standard part size
    private int totalParts;
    private Map<Integer, String> completedParts = new HashMap<>(); // partNumber -> checksum or ETag
    private String s3UploadId; // S3 multipart upload ID if using live S3
    private String status = "INITIALIZED"; // INITIALIZED, UPLOADING, COMPLETED, ABORTED
    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();
    private Instant expiresAt;

    public MultipartUploadSession() {}

    public MultipartUploadSession(String id, String ownerUserId, String conversationId, String attachmentId,
                                  String objectKey, String originalFilename, String contentType, long totalSizeBytes,
                                  long partSizeBytes, int totalParts, Map<Integer, String> completedParts,
                                  String s3UploadId, String status, Instant createdAt, Instant updatedAt, Instant expiresAt) {
        this.id = id;
        this.ownerUserId = ownerUserId;
        this.conversationId = conversationId;
        this.attachmentId = attachmentId;
        this.objectKey = objectKey;
        this.originalFilename = originalFilename;
        this.contentType = contentType;
        this.totalSizeBytes = totalSizeBytes;
        this.partSizeBytes = partSizeBytes > 0 ? partSizeBytes : 5 * 1024 * 1024;
        this.totalParts = totalParts;
        if (completedParts != null) this.completedParts = completedParts;
        this.s3UploadId = s3UploadId;
        if (status != null) this.status = status;
        if (createdAt != null) this.createdAt = createdAt;
        if (updatedAt != null) this.updatedAt = updatedAt;
        this.expiresAt = expiresAt;
    }

    public static Builder builder() { return new Builder(); }

    public static class Builder {
        private String id;
        private String ownerUserId;
        private String conversationId;
        private String attachmentId;
        private String objectKey;
        private String originalFilename;
        private String contentType;
        private long totalSizeBytes;
        private long partSizeBytes = 5 * 1024 * 1024;
        private int totalParts;
        private Map<Integer, String> completedParts = new HashMap<>();
        private String s3UploadId;
        private String status = "INITIALIZED";
        private Instant createdAt = Instant.now();
        private Instant updatedAt = Instant.now();
        private Instant expiresAt;

        public Builder id(String id) { this.id = id; return this; }
        public Builder ownerUserId(String ownerUserId) { this.ownerUserId = ownerUserId; return this; }
        public Builder conversationId(String conversationId) { this.conversationId = conversationId; return this; }
        public Builder attachmentId(String attachmentId) { this.attachmentId = attachmentId; return this; }
        public Builder objectKey(String objectKey) { this.objectKey = objectKey; return this; }
        public Builder originalFilename(String originalFilename) { this.originalFilename = originalFilename; return this; }
        public Builder contentType(String contentType) { this.contentType = contentType; return this; }
        public Builder totalSizeBytes(long totalSizeBytes) { this.totalSizeBytes = totalSizeBytes; return this; }
        public Builder partSizeBytes(long partSizeBytes) { this.partSizeBytes = partSizeBytes; return this; }
        public Builder totalParts(int totalParts) { this.totalParts = totalParts; return this; }
        public Builder completedParts(Map<Integer, String> completedParts) { this.completedParts = completedParts; return this; }
        public Builder s3UploadId(String s3UploadId) { this.s3UploadId = s3UploadId; return this; }
        public Builder status(String status) { this.status = status; return this; }
        public Builder createdAt(Instant createdAt) { this.createdAt = createdAt; return this; }
        public Builder updatedAt(Instant updatedAt) { this.updatedAt = updatedAt; return this; }
        public Builder expiresAt(Instant expiresAt) { this.expiresAt = expiresAt; return this; }

        public MultipartUploadSession build() {
            return new MultipartUploadSession(id, ownerUserId, conversationId, attachmentId, objectKey, originalFilename,
                    contentType, totalSizeBytes, partSizeBytes, totalParts, completedParts, s3UploadId, status,
                    createdAt, updatedAt, expiresAt);
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getOwnerUserId() { return ownerUserId; }
    public void setOwnerUserId(String ownerUserId) { this.ownerUserId = ownerUserId; }

    public String getConversationId() { return conversationId; }
    public void setConversationId(String conversationId) { this.conversationId = conversationId; }

    public String getAttachmentId() { return attachmentId; }
    public void setAttachmentId(String attachmentId) { this.attachmentId = attachmentId; }

    public String getObjectKey() { return objectKey; }
    public void setObjectKey(String objectKey) { this.objectKey = objectKey; }

    public String getOriginalFilename() { return originalFilename; }
    public void setOriginalFilename(String originalFilename) { this.originalFilename = originalFilename; }

    public String getContentType() { return contentType; }
    public void setContentType(String contentType) { this.contentType = contentType; }

    public long getTotalSizeBytes() { return totalSizeBytes; }
    public void setTotalSizeBytes(long totalSizeBytes) { this.totalSizeBytes = totalSizeBytes; }

    public long getPartSizeBytes() { return partSizeBytes; }
    public void setPartSizeBytes(long partSizeBytes) { this.partSizeBytes = partSizeBytes; }

    public int getTotalParts() { return totalParts; }
    public void setTotalParts(int totalParts) { this.totalParts = totalParts; }

    public Map<Integer, String> getCompletedParts() { return completedParts; }
    public void setCompletedParts(Map<Integer, String> completedParts) { this.completedParts = completedParts; }

    public String getS3UploadId() { return s3UploadId; }
    public void setS3UploadId(String s3UploadId) { this.s3UploadId = s3UploadId; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }

    public Instant getExpiresAt() { return expiresAt; }
    public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }
}
