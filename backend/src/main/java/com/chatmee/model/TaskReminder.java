package com.chatmee.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "tasks_reminders")
@CompoundIndex(name = "owner_status_due_idx", def = "{'ownerId': 1, 'status': 1, 'dueAt': 1}")
public class TaskReminder {

    @Id
    private String id;
    private String ownerId;
    private String title;
    private String description;
    private String sourceConversationId;
    private String sourceMessageId;
    private String status = "PENDING";
    private Instant dueAt;
    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();

    public TaskReminder() {}

    public TaskReminder(String id, String ownerId, String title, String description, String sourceConversationId,
                        String sourceMessageId, String status, Instant dueAt, Instant createdAt, Instant updatedAt) {
        this.id = id;
        this.ownerId = ownerId;
        this.title = title;
        this.description = description;
        this.sourceConversationId = sourceConversationId;
        this.sourceMessageId = sourceMessageId;
        if (status != null) this.status = status;
        this.dueAt = dueAt;
        if (createdAt != null) this.createdAt = createdAt;
        if (updatedAt != null) this.updatedAt = updatedAt;
    }

    public static Builder builder() { return new Builder(); }

    public static class Builder {
        private String id;
        private String ownerId;
        private String title;
        private String description;
        private String sourceConversationId;
        private String sourceMessageId;
        private String status = "PENDING";
        private Instant dueAt;
        private Instant createdAt = Instant.now();
        private Instant updatedAt = Instant.now();

        public Builder id(String id) { this.id = id; return this; }
        public Builder ownerId(String ownerId) { this.ownerId = ownerId; return this; }
        public Builder title(String title) { this.title = title; return this; }
        public Builder description(String description) { this.description = description; return this; }
        public Builder sourceConversationId(String sourceConversationId) { this.sourceConversationId = sourceConversationId; return this; }
        public Builder sourceMessageId(String sourceMessageId) { this.sourceMessageId = sourceMessageId; return this; }
        public Builder status(String status) { this.status = status; return this; }
        public Builder dueAt(Instant dueAt) { this.dueAt = dueAt; return this; }
        public Builder createdAt(Instant createdAt) { this.createdAt = createdAt; return this; }
        public Builder updatedAt(Instant updatedAt) { this.updatedAt = updatedAt; return this; }

        public TaskReminder build() {
            return new TaskReminder(id, ownerId, title, description, sourceConversationId, sourceMessageId, status, dueAt, createdAt, updatedAt);
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getOwnerId() { return ownerId; }
    public void setOwnerId(String ownerId) { this.ownerId = ownerId; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getSourceConversationId() { return sourceConversationId; }
    public void setSourceConversationId(String sourceConversationId) { this.sourceConversationId = sourceConversationId; }

    public String getSourceMessageId() { return sourceMessageId; }
    public void setSourceMessageId(String sourceMessageId) { this.sourceMessageId = sourceMessageId; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Instant getDueAt() { return dueAt; }
    public void setDueAt(Instant dueAt) { this.dueAt = dueAt; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
