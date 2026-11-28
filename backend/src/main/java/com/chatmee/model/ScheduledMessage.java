package com.chatmee.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "scheduled_messages")
@CompoundIndex(name = "status_scheduled_idx", def = "{'status': 1, 'scheduledAt': 1}")
public class ScheduledMessage {

    @Id
    private String id;
    private String ownerId;
    private String conversationId;
    private String text;
    private Instant scheduledAt;
    private String status = "SCHEDULED";
    private String idempotencyKey;
    private Instant createdAt = Instant.now();

    public ScheduledMessage() {}

    public ScheduledMessage(String id, String ownerId, String conversationId, String text, Instant scheduledAt,
                            String status, String idempotencyKey, Instant createdAt) {
        this.id = id;
        this.ownerId = ownerId;
        this.conversationId = conversationId;
        this.text = text;
        this.scheduledAt = scheduledAt;
        if (status != null) this.status = status;
        this.idempotencyKey = idempotencyKey;
        if (createdAt != null) this.createdAt = createdAt;
    }

    public static Builder builder() { return new Builder(); }

    public static class Builder {
        private String id;
        private String ownerId;
        private String conversationId;
        private String text;
        private Instant scheduledAt;
        private String status = "SCHEDULED";
        private String idempotencyKey;
        private Instant createdAt = Instant.now();

        public Builder id(String id) { this.id = id; return this; }
        public Builder ownerId(String ownerId) { this.ownerId = ownerId; return this; }
        public Builder conversationId(String conversationId) { this.conversationId = conversationId; return this; }
        public Builder text(String text) { this.text = text; return this; }
        public Builder scheduledAt(Instant scheduledAt) { this.scheduledAt = scheduledAt; return this; }
        public Builder status(String status) { this.status = status; return this; }
        public Builder idempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; return this; }
        public Builder createdAt(Instant createdAt) { this.createdAt = createdAt; return this; }

        public ScheduledMessage build() {
            return new ScheduledMessage(id, ownerId, conversationId, text, scheduledAt, status, idempotencyKey, createdAt);
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getOwnerId() { return ownerId; }
    public void setOwnerId(String ownerId) { this.ownerId = ownerId; }

    public String getConversationId() { return conversationId; }
    public void setConversationId(String conversationId) { this.conversationId = conversationId; }

    public String getText() { return text; }
    public void setText(String text) { this.text = text; }

    public Instant getScheduledAt() { return scheduledAt; }
    public void setScheduledAt(Instant scheduledAt) { this.scheduledAt = scheduledAt; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getIdempotencyKey() { return idempotencyKey; }
    public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
