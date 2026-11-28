package com.chatmee.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

@Document(collection = "ai_jobs")
@CompoundIndex(name = "owner_status_idx", def = "{'ownerUserId': 1, 'status': 1, 'createdAt': -1}")
public class AiJob {

    @Id
    private String id;
    private String ownerUserId;
    private String conversationId;
    private String messageId;
    private String jobType; // SMART_REPLIES, SPAM_CHECK, PHISHING_CHECK, IMPORTANCE_CHECK, VOICE_TRANSCRIPTION, AUDIO_SUMMARIZATION, WRITING_ASSISTANT
    private String status = "PENDING"; // PENDING, PROCESSING, COMPLETED, FAILED
    private String idempotencyKey;
    private int attemptCount = 0;
    private String failureCode;
    private Map<String, Object> resultData = new HashMap<>();
    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();
    private Instant completedAt;

    public AiJob() {}

    public AiJob(String id, String ownerUserId, String conversationId, String messageId, String jobType,
                 String status, String idempotencyKey, int attemptCount, String failureCode,
                 Map<String, Object> resultData, Instant createdAt, Instant updatedAt, Instant completedAt) {
        this.id = id;
        this.ownerUserId = ownerUserId;
        this.conversationId = conversationId;
        this.messageId = messageId;
        this.jobType = jobType;
        if (status != null) this.status = status;
        this.idempotencyKey = idempotencyKey;
        this.attemptCount = attemptCount;
        this.failureCode = failureCode;
        if (resultData != null) this.resultData = resultData;
        if (createdAt != null) this.createdAt = createdAt;
        if (updatedAt != null) this.updatedAt = updatedAt;
        this.completedAt = completedAt;
    }

    public static Builder builder() { return new Builder(); }

    public static class Builder {
        private String id;
        private String ownerUserId;
        private String conversationId;
        private String messageId;
        private String jobType;
        private String status = "PENDING";
        private String idempotencyKey;
        private int attemptCount = 0;
        private String failureCode;
        private Map<String, Object> resultData = new HashMap<>();
        private Instant createdAt = Instant.now();
        private Instant updatedAt = Instant.now();
        private Instant completedAt;

        public Builder id(String id) { this.id = id; return this; }
        public Builder ownerUserId(String ownerUserId) { this.ownerUserId = ownerUserId; return this; }
        public Builder conversationId(String conversationId) { this.conversationId = conversationId; return this; }
        public Builder messageId(String messageId) { this.messageId = messageId; return this; }
        public Builder jobType(String jobType) { this.jobType = jobType; return this; }
        public Builder status(String status) { this.status = status; return this; }
        public Builder idempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; return this; }
        public Builder attemptCount(int attemptCount) { this.attemptCount = attemptCount; return this; }
        public Builder failureCode(String failureCode) { this.failureCode = failureCode; return this; }
        public Builder resultData(Map<String, Object> resultData) { this.resultData = resultData; return this; }
        public Builder createdAt(Instant createdAt) { this.createdAt = createdAt; return this; }
        public Builder updatedAt(Instant updatedAt) { this.updatedAt = updatedAt; return this; }
        public Builder completedAt(Instant completedAt) { this.completedAt = completedAt; return this; }

        public AiJob build() {
            return new AiJob(id, ownerUserId, conversationId, messageId, jobType, status, idempotencyKey,
                    attemptCount, failureCode, resultData, createdAt, updatedAt, completedAt);
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getOwnerUserId() { return ownerUserId; }
    public void setOwnerUserId(String ownerUserId) { this.ownerUserId = ownerUserId; }

    public String getConversationId() { return conversationId; }
    public void setConversationId(String conversationId) { this.conversationId = conversationId; }

    public String getMessageId() { return messageId; }
    public void setMessageId(String messageId) { this.messageId = messageId; }

    public String getJobType() { return jobType; }
    public void setJobType(String jobType) { this.jobType = jobType; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getIdempotencyKey() { return idempotencyKey; }
    public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }

    public int getAttemptCount() { return attemptCount; }
    public void setAttemptCount(int attemptCount) { this.attemptCount = attemptCount; }

    public String getFailureCode() { return failureCode; }
    public void setFailureCode(String failureCode) { this.failureCode = failureCode; }

    public Map<String, Object> getResultData() { return resultData; }
    public void setResultData(Map<String, Object> resultData) { this.resultData = resultData; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }

    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
}
