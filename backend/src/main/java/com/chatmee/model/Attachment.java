package com.chatmee.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "attachments")
@CompoundIndex(name = "conv_attach_idx", def = "{'conversationId': 1, 'createdAt': -1}")
public class Attachment {

    @Id
    private String id;
    private String ownerId;
    private String conversationId;
    private String objectKey;
    private String originalFilename;
    private String contentType;
    private long sizeBytes;
    private String scanStatus = "CLEAN";
    private String status = "READY";
    private Instant createdAt = Instant.now();

    public Attachment() {}

    public Attachment(String id, String ownerId, String conversationId, String objectKey, String originalFilename,
                      String contentType, long sizeBytes, String scanStatus, String status, Instant createdAt) {
        this.id = id;
        this.ownerId = ownerId;
        this.conversationId = conversationId;
        this.objectKey = objectKey;
        this.originalFilename = originalFilename;
        this.contentType = contentType;
        this.sizeBytes = sizeBytes;
        if (scanStatus != null) this.scanStatus = scanStatus;
        if (status != null) this.status = status;
        if (createdAt != null) this.createdAt = createdAt;
    }

    public static Builder builder() { return new Builder(); }

    public static class Builder {
        private String id;
        private String ownerId;
        private String conversationId;
        private String objectKey;
        private String originalFilename;
        private String contentType;
        private long sizeBytes;
        private String scanStatus = "CLEAN";
        private String status = "READY";
        private Instant createdAt = Instant.now();

        public Builder id(String id) { this.id = id; return this; }
        public Builder ownerId(String ownerId) { this.ownerId = ownerId; return this; }
        public Builder conversationId(String conversationId) { this.conversationId = conversationId; return this; }
        public Builder objectKey(String objectKey) { this.objectKey = objectKey; return this; }
        public Builder originalFilename(String originalFilename) { this.originalFilename = originalFilename; return this; }
        public Builder contentType(String contentType) { this.contentType = contentType; return this; }
        public Builder sizeBytes(long sizeBytes) { this.sizeBytes = sizeBytes; return this; }
        public Builder scanStatus(String scanStatus) { this.scanStatus = scanStatus; return this; }
        public Builder status(String status) { this.status = status; return this; }
        public Builder createdAt(Instant createdAt) { this.createdAt = createdAt; return this; }

        public Attachment build() {
            return new Attachment(id, ownerId, conversationId, objectKey, originalFilename, contentType, sizeBytes, scanStatus, status, createdAt);
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getOwnerId() { return ownerId; }
    public void setOwnerId(String ownerId) { this.ownerId = ownerId; }

    public String getConversationId() { return conversationId; }
    public void setConversationId(String conversationId) { this.conversationId = conversationId; }

    public String getObjectKey() { return objectKey; }
    public void setObjectKey(String objectKey) { this.objectKey = objectKey; }

    public String getOriginalFilename() { return originalFilename; }
    public void setOriginalFilename(String originalFilename) { this.originalFilename = originalFilename; }

    public String getContentType() { return contentType; }
    public void setContentType(String contentType) { this.contentType = contentType; }

    public long getSizeBytes() { return sizeBytes; }
    public void setSizeBytes(long sizeBytes) { this.sizeBytes = sizeBytes; }

    public String getScanStatus() { return scanStatus; }
    public void setScanStatus(String scanStatus) { this.scanStatus = scanStatus; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
