package com.chatmee.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "ai_messages")
@CompoundIndex(name = "ai_conv_created_idx", def = "{'aiConversationId': 1, 'createdAt': 1}")
public class AiMessage {

    @Id
    private String id;
    private String aiConversationId;
    private String ownerUserId;
    private String role;
    private String content;
    private String modelUsed;
    private Instant createdAt = Instant.now();

    public AiMessage() {}

    public AiMessage(String id, String aiConversationId, String ownerUserId, String role, String content, String modelUsed, Instant createdAt) {
        this.id = id;
        this.aiConversationId = aiConversationId;
        this.ownerUserId = ownerUserId;
        this.role = role;
        this.content = content;
        this.modelUsed = modelUsed;
        if (createdAt != null) this.createdAt = createdAt;
    }

    public static Builder builder() { return new Builder(); }

    public static class Builder {
        private String id;
        private String aiConversationId;
        private String ownerUserId;
        private String role;
        private String content;
        private String modelUsed;
        private Instant createdAt = Instant.now();

        public Builder id(String id) { this.id = id; return this; }
        public Builder aiConversationId(String aiConversationId) { this.aiConversationId = aiConversationId; return this; }
        public Builder ownerUserId(String ownerUserId) { this.ownerUserId = ownerUserId; return this; }
        public Builder role(String role) { this.role = role; return this; }
        public Builder content(String content) { this.content = content; return this; }
        public Builder modelUsed(String modelUsed) { this.modelUsed = modelUsed; return this; }
        public Builder createdAt(Instant createdAt) { this.createdAt = createdAt; return this; }

        public AiMessage build() {
            return new AiMessage(id, aiConversationId, ownerUserId, role, content, modelUsed, createdAt);
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getAiConversationId() { return aiConversationId; }
    public void setAiConversationId(String aiConversationId) { this.aiConversationId = aiConversationId; }

    public String getOwnerUserId() { return ownerUserId; }
    public void setOwnerUserId(String ownerUserId) { this.ownerUserId = ownerUserId; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }

    public String getModelUsed() { return modelUsed; }
    public void setModelUsed(String modelUsed) { this.modelUsed = modelUsed; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
