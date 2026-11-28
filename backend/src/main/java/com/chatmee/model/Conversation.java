package com.chatmee.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Document(collection = "conversations")
public class Conversation {

    @Id
    private String id;
    private String type; // "DIRECT", "GROUP"
    private String title;
    private String description;
    private String createdBy;
    private String organizationId;
    private List<String> memberIds = new ArrayList<>();
    private String lastMessageText;
    private String lastMessageSenderId;
    private Instant lastMessageAt;
    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();

    public Conversation() {}

    public Conversation(String id, String type, String title, String description, String createdBy,
                        String organizationId, List<String> memberIds, String lastMessageText,
                        String lastMessageSenderId, Instant lastMessageAt, Instant createdAt, Instant updatedAt) {
        this.id = id;
        this.type = type;
        this.title = title;
        this.description = description;
        this.createdBy = createdBy;
        this.organizationId = organizationId;
        if (memberIds != null) this.memberIds = memberIds;
        this.lastMessageText = lastMessageText;
        this.lastMessageSenderId = lastMessageSenderId;
        this.lastMessageAt = lastMessageAt;
        if (createdAt != null) this.createdAt = createdAt;
        if (updatedAt != null) this.updatedAt = updatedAt;
    }

    public static Builder builder() { return new Builder(); }

    public static class Builder {
        private String id;
        private String type;
        private String title;
        private String description;
        private String createdBy;
        private String organizationId;
        private List<String> memberIds = new ArrayList<>();
        private String lastMessageText;
        private String lastMessageSenderId;
        private Instant lastMessageAt;
        private Instant createdAt = Instant.now();
        private Instant updatedAt = Instant.now();

        public Builder id(String id) { this.id = id; return this; }
        public Builder type(String type) { this.type = type; return this; }
        public Builder title(String title) { this.title = title; return this; }
        public Builder description(String description) { this.description = description; return this; }
        public Builder createdBy(String createdBy) { this.createdBy = createdBy; return this; }
        public Builder organizationId(String organizationId) { this.organizationId = organizationId; return this; }
        public Builder memberIds(List<String> memberIds) { this.memberIds = memberIds; return this; }
        public Builder lastMessageText(String lastMessageText) { this.lastMessageText = lastMessageText; return this; }
        public Builder lastMessageSenderId(String lastMessageSenderId) { this.lastMessageSenderId = lastMessageSenderId; return this; }
        public Builder lastMessageAt(Instant lastMessageAt) { this.lastMessageAt = lastMessageAt; return this; }
        public Builder createdAt(Instant createdAt) { this.createdAt = createdAt; return this; }
        public Builder updatedAt(Instant updatedAt) { this.updatedAt = updatedAt; return this; }

        public Conversation build() {
            return new Conversation(id, type, title, description, createdBy, organizationId, memberIds,
                    lastMessageText, lastMessageSenderId, lastMessageAt, createdAt, updatedAt);
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String createdBy) { this.createdBy = createdBy; }

    public String getOrganizationId() { return organizationId; }
    public void setOrganizationId(String organizationId) { this.organizationId = organizationId; }

    public List<String> getMemberIds() { return memberIds; }
    public void setMemberIds(List<String> memberIds) { this.memberIds = memberIds; }

    public String getLastMessageText() { return lastMessageText; }
    public void setLastMessageText(String lastMessageText) { this.lastMessageText = lastMessageText; }

    public String getLastMessageSenderId() { return lastMessageSenderId; }
    public void setLastMessageSenderId(String lastMessageSenderId) { this.lastMessageSenderId = lastMessageSenderId; }

    public Instant getLastMessageAt() { return lastMessageAt; }
    public void setLastMessageAt(Instant lastMessageAt) { this.lastMessageAt = lastMessageAt; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
