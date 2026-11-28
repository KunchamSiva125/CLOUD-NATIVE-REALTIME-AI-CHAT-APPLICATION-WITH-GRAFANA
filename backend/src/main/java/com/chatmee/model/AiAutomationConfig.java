package com.chatmee.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Document(collection = "ai_automations")
@CompoundIndex(name = "conv_owner_idx", def = "{'conversationId': 1, 'ownerUserId': 1}")
public class AiAutomationConfig {

    @Id
    private String id;
    private String ownerUserId;
    private String conversationId;
    private String mode = "DRAFT_ONLY"; // DRAFT_ONLY, AUTO_REPLY, DELEGATED
    private boolean enabled = false;
    private String approvedScope;
    private String historyAccessPolicy = "AUTHORIZED_ONLY"; // NONE, AUTHORIZED_ONLY, FULL
    private String language = "en";
    private String tone = "PROFESSIONAL";
    private String availabilityMessage = "I am currently away. My AI Assistant is managing this chat.";
    private List<String> approvedTopics = new ArrayList<>();
    private List<String> avoidTopics = new ArrayList<>();
    private int messageBudget = 20;
    private int messagesSentCount = 0;
    private boolean allowAnswerIncoming = true;
    private boolean allowInitiateNew = false;
    private Instant expiryAt;
    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();
    private Instant stoppedAt;

    public AiAutomationConfig() {}

    public AiAutomationConfig(String id, String ownerUserId, String conversationId, String mode, boolean enabled,
                              String approvedScope, String historyAccessPolicy, String language, String tone,
                              String availabilityMessage, List<String> approvedTopics, List<String> avoidTopics,
                              int messageBudget, int messagesSentCount, boolean allowAnswerIncoming,
                              boolean allowInitiateNew, Instant expiryAt, Instant createdAt, Instant updatedAt, Instant stoppedAt) {
        this.id = id;
        this.ownerUserId = ownerUserId;
        this.conversationId = conversationId;
        if (mode != null) this.mode = mode;
        this.enabled = enabled;
        this.approvedScope = approvedScope;
        if (historyAccessPolicy != null) this.historyAccessPolicy = historyAccessPolicy;
        if (language != null) this.language = language;
        if (tone != null) this.tone = tone;
        if (availabilityMessage != null) this.availabilityMessage = availabilityMessage;
        if (approvedTopics != null) this.approvedTopics = approvedTopics;
        if (avoidTopics != null) this.avoidTopics = avoidTopics;
        this.messageBudget = messageBudget;
        this.messagesSentCount = messagesSentCount;
        this.allowAnswerIncoming = allowAnswerIncoming;
        this.allowInitiateNew = allowInitiateNew;
        this.expiryAt = expiryAt;
        if (createdAt != null) this.createdAt = createdAt;
        if (updatedAt != null) this.updatedAt = updatedAt;
        this.stoppedAt = stoppedAt;
    }

    public static Builder builder() { return new Builder(); }

    public static class Builder {
        private String id;
        private String ownerUserId;
        private String conversationId;
        private String mode = "DRAFT_ONLY";
        private boolean enabled = false;
        private String approvedScope;
        private String historyAccessPolicy = "AUTHORIZED_ONLY";
        private String language = "en";
        private String tone = "PROFESSIONAL";
        private String availabilityMessage = "I am currently away. My AI Assistant is managing this chat.";
        private List<String> approvedTopics = new ArrayList<>();
        private List<String> avoidTopics = new ArrayList<>();
        private int messageBudget = 20;
        private int messagesSentCount = 0;
        private boolean allowAnswerIncoming = true;
        private boolean allowInitiateNew = false;
        private Instant expiryAt;
        private Instant createdAt = Instant.now();
        private Instant updatedAt = Instant.now();
        private Instant stoppedAt;

        public Builder id(String id) { this.id = id; return this; }
        public Builder ownerUserId(String ownerUserId) { this.ownerUserId = ownerUserId; return this; }
        public Builder conversationId(String conversationId) { this.conversationId = conversationId; return this; }
        public Builder mode(String mode) { this.mode = mode; return this; }
        public Builder enabled(boolean enabled) { this.enabled = enabled; return this; }
        public Builder approvedScope(String approvedScope) { this.approvedScope = approvedScope; return this; }
        public Builder historyAccessPolicy(String historyAccessPolicy) { this.historyAccessPolicy = historyAccessPolicy; return this; }
        public Builder language(String language) { this.language = language; return this; }
        public Builder tone(String tone) { this.tone = tone; return this; }
        public Builder availabilityMessage(String availabilityMessage) { this.availabilityMessage = availabilityMessage; return this; }
        public Builder approvedTopics(List<String> approvedTopics) { this.approvedTopics = approvedTopics; return this; }
        public Builder avoidTopics(List<String> avoidTopics) { this.avoidTopics = avoidTopics; return this; }
        public Builder messageBudget(int messageBudget) { this.messageBudget = messageBudget; return this; }
        public Builder messagesSentCount(int messagesSentCount) { this.messagesSentCount = messagesSentCount; return this; }
        public Builder allowAnswerIncoming(boolean allowAnswerIncoming) { this.allowAnswerIncoming = allowAnswerIncoming; return this; }
        public Builder allowInitiateNew(boolean allowInitiateNew) { this.allowInitiateNew = allowInitiateNew; return this; }
        public Builder expiryAt(Instant expiryAt) { this.expiryAt = expiryAt; return this; }
        public Builder createdAt(Instant createdAt) { this.createdAt = createdAt; return this; }
        public Builder updatedAt(Instant updatedAt) { this.updatedAt = updatedAt; return this; }
        public Builder stoppedAt(Instant stoppedAt) { this.stoppedAt = stoppedAt; return this; }

        public AiAutomationConfig build() {
            return new AiAutomationConfig(id, ownerUserId, conversationId, mode, enabled, approvedScope,
                    historyAccessPolicy, language, tone, availabilityMessage, approvedTopics, avoidTopics,
                    messageBudget, messagesSentCount, allowAnswerIncoming, allowInitiateNew, expiryAt, createdAt, updatedAt, stoppedAt);
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getOwnerUserId() { return ownerUserId; }
    public void setOwnerUserId(String ownerUserId) { this.ownerUserId = ownerUserId; }

    public String getConversationId() { return conversationId; }
    public void setConversationId(String conversationId) { this.conversationId = conversationId; }

    public String getMode() { return mode; }
    public void setMode(String mode) { this.mode = mode; }

    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }

    public String getApprovedScope() { return approvedScope; }
    public void setApprovedScope(String approvedScope) { this.approvedScope = approvedScope; }

    public String getHistoryAccessPolicy() { return historyAccessPolicy; }
    public void setHistoryAccessPolicy(String historyAccessPolicy) { this.historyAccessPolicy = historyAccessPolicy; }

    public String getLanguage() { return language; }
    public void setLanguage(String language) { this.language = language; }

    public String getTone() { return tone; }
    public void setTone(String tone) { this.tone = tone; }

    public String getAvailabilityMessage() { return availabilityMessage; }
    public void setAvailabilityMessage(String availabilityMessage) { this.availabilityMessage = availabilityMessage; }

    public List<String> getApprovedTopics() { return approvedTopics; }
    public void setApprovedTopics(List<String> approvedTopics) { this.approvedTopics = approvedTopics; }

    public List<String> getAvoidTopics() { return avoidTopics; }
    public void setAvoidTopics(List<String> avoidTopics) { this.avoidTopics = avoidTopics; }

    public int getMessageBudget() { return messageBudget; }
    public void setMessageBudget(int messageBudget) { this.messageBudget = messageBudget; }

    public int getMessagesSentCount() { return messagesSentCount; }
    public void setMessagesSentCount(int messagesSentCount) { this.messagesSentCount = messagesSentCount; }

    public boolean isAllowAnswerIncoming() { return allowAnswerIncoming; }
    public void setAllowAnswerIncoming(boolean allowAnswerIncoming) { this.allowAnswerIncoming = allowAnswerIncoming; }

    public boolean isAllowInitiateNew() { return allowInitiateNew; }
    public void setAllowInitiateNew(boolean allowInitiateNew) { this.allowInitiateNew = allowInitiateNew; }

    public Instant getExpiryAt() { return expiryAt; }
    public void setExpiryAt(Instant expiryAt) { this.expiryAt = expiryAt; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }

    public Instant getStoppedAt() { return stoppedAt; }
    public void setStoppedAt(Instant stoppedAt) { this.stoppedAt = stoppedAt; }
}
