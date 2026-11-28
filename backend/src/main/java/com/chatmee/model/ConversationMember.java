package com.chatmee.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "conversation_members")
@CompoundIndex(name = "conv_user_unique_idx", def = "{'conversationId': 1, 'userId': 1}", unique = true)
public class ConversationMember {

    @Id
    private String id;
    private String conversationId;
    private String userId;
    private String role = "MEMBER";
    private Instant joinedAt = Instant.now();
    private Instant leftAt;
    private String lastReadMessageId;
    private Instant lastReadAt;

    public ConversationMember() {}

    public ConversationMember(String id, String conversationId, String userId, String role,
                              Instant joinedAt, Instant leftAt, String lastReadMessageId, Instant lastReadAt) {
        this.id = id;
        this.conversationId = conversationId;
        this.userId = userId;
        if (role != null) this.role = role;
        if (joinedAt != null) this.joinedAt = joinedAt;
        this.leftAt = leftAt;
        this.lastReadMessageId = lastReadMessageId;
        this.lastReadAt = lastReadAt;
    }

    public static Builder builder() { return new Builder(); }

    public static class Builder {
        private String id;
        private String conversationId;
        private String userId;
        private String role = "MEMBER";
        private Instant joinedAt = Instant.now();
        private Instant leftAt;
        private String lastReadMessageId;
        private Instant lastReadAt;

        public Builder id(String id) { this.id = id; return this; }
        public Builder conversationId(String conversationId) { this.conversationId = conversationId; return this; }
        public Builder userId(String userId) { this.userId = userId; return this; }
        public Builder role(String role) { this.role = role; return this; }
        public Builder joinedAt(Instant joinedAt) { this.joinedAt = joinedAt; return this; }
        public Builder leftAt(Instant leftAt) { this.leftAt = leftAt; return this; }
        public Builder lastReadMessageId(String lastReadMessageId) { this.lastReadMessageId = lastReadMessageId; return this; }
        public Builder lastReadAt(Instant lastReadAt) { this.lastReadAt = lastReadAt; return this; }

        public ConversationMember build() {
            return new ConversationMember(id, conversationId, userId, role, joinedAt, leftAt, lastReadMessageId, lastReadAt);
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getConversationId() { return conversationId; }
    public void setConversationId(String conversationId) { this.conversationId = conversationId; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public Instant getJoinedAt() { return joinedAt; }
    public void setJoinedAt(Instant joinedAt) { this.joinedAt = joinedAt; }

    public Instant getLeftAt() { return leftAt; }
    public void setLeftAt(Instant leftAt) { this.leftAt = leftAt; }

    public String getLastReadMessageId() { return lastReadMessageId; }
    public void setLastReadMessageId(String lastReadMessageId) { this.lastReadMessageId = lastReadMessageId; }

    public Instant getLastReadAt() { return lastReadAt; }
    public void setLastReadAt(Instant lastReadAt) { this.lastReadAt = lastReadAt; }
}
