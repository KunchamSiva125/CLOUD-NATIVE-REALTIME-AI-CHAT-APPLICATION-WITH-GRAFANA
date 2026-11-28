package com.chatmee.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.CompoundIndexes;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Document(collection = "messages")
@CompoundIndexes({
    @CompoundIndex(name = "conv_created_idx", def = "{'conversationId': 1, 'createdAt': -1}"),
    @CompoundIndex(name = "conv_client_msg_idx", def = "{'conversationId': 1, 'clientMessageId': 1}")
})
public class Message {

    @Id
    private String id;
    private String conversationId;
    private String senderId;
    private String senderName;
    private String clientMessageId;
    private String type = "TEXT";
    private String text;
    private String replyToMessageId;
    private String threadRootId;
    private List<String> attachmentIds = new ArrayList<>();
    private Map<String, List<String>> reactions = new HashMap<>();
    private boolean pinned = false;
    private PollData poll;
    private Boolean autoReply = false;
    private Instant editedAt;
    private Instant deletedAt;
    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();

    public Message() {}

    public Message(String id, String conversationId, String senderId, String senderName, String clientMessageId,
                   String type, String text, String replyToMessageId, String threadRootId, List<String> attachmentIds,
                   Map<String, List<String>> reactions, boolean pinned, PollData poll, Instant editedAt,
                   Instant deletedAt, Instant createdAt, Instant updatedAt) {
        this.id = id;
        this.conversationId = conversationId;
        this.senderId = senderId;
        this.senderName = senderName;
        this.clientMessageId = clientMessageId;
        if (type != null) this.type = type;
        this.text = text;
        this.replyToMessageId = replyToMessageId;
        this.threadRootId = threadRootId;
        if (attachmentIds != null) this.attachmentIds = attachmentIds;
        if (reactions != null) this.reactions = reactions;
        this.pinned = pinned;
        this.poll = poll;
        this.editedAt = editedAt;
        this.deletedAt = deletedAt;
        if (createdAt != null) this.createdAt = createdAt;
        if (updatedAt != null) this.updatedAt = updatedAt;
    }

    public static Builder builder() { return new Builder(); }

    public static class Builder {
        private String id;
        private String conversationId;
        private String senderId;
        private String senderName;
        private String clientMessageId;
        private String type = "TEXT";
        private String text;
        private String replyToMessageId;
        private String threadRootId;
        private List<String> attachmentIds = new ArrayList<>();
        private Map<String, List<String>> reactions = new HashMap<>();
        private boolean pinned = false;
        private PollData poll;
        private Boolean autoReply = false;
        private Instant editedAt;
        private Instant deletedAt;
        private Instant createdAt = Instant.now();
        private Instant updatedAt = Instant.now();

        public Builder id(String id) { this.id = id; return this; }
        public Builder conversationId(String conversationId) { this.conversationId = conversationId; return this; }
        public Builder senderId(String senderId) { this.senderId = senderId; return this; }
        public Builder senderName(String senderName) { this.senderName = senderName; return this; }
        public Builder clientMessageId(String clientMessageId) { this.clientMessageId = clientMessageId; return this; }
        public Builder type(String type) { this.type = type; return this; }
        public Builder text(String text) { this.text = text; return this; }
        public Builder replyToMessageId(String replyToMessageId) { this.replyToMessageId = replyToMessageId; return this; }
        public Builder threadRootId(String threadRootId) { this.threadRootId = threadRootId; return this; }
        public Builder attachmentIds(List<String> attachmentIds) { this.attachmentIds = attachmentIds; return this; }
        public Builder reactions(Map<String, List<String>> reactions) { this.reactions = reactions; return this; }
        public Builder pinned(boolean pinned) { this.pinned = pinned; return this; }
        public Builder poll(PollData poll) { this.poll = poll; return this; }
        public Builder autoReply(Boolean autoReply) { this.autoReply = autoReply; return this; }
        public Builder editedAt(Instant editedAt) { this.editedAt = editedAt; return this; }
        public Builder deletedAt(Instant deletedAt) { this.deletedAt = deletedAt; return this; }
        public Builder createdAt(Instant createdAt) { this.createdAt = createdAt; return this; }
        public Builder updatedAt(Instant updatedAt) { this.updatedAt = updatedAt; return this; }

        public Message build() {
            Message msg = new Message(id, conversationId, senderId, senderName, clientMessageId, type, text,
                    replyToMessageId, threadRootId, attachmentIds, reactions, pinned, poll, editedAt,
                    deletedAt, createdAt, updatedAt);
            msg.setAutoReply(this.autoReply);
            return msg;
        }
    }

    public static class PollData {
        private String question;
        private List<String> options = new ArrayList<>();
        private Map<Integer, List<String>> votes = new HashMap<>();
        private boolean closed = false;

        public PollData() {}
        public PollData(String question, List<String> options, Map<Integer, List<String>> votes, boolean closed) {
            this.question = question;
            if (options != null) this.options = options;
            if (votes != null) this.votes = votes;
            this.closed = closed;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private String question;
            private List<String> options = new ArrayList<>();
            private Map<Integer, List<String>> votes = new HashMap<>();
            private boolean closed = false;

            public Builder question(String question) { this.question = question; return this; }
            public Builder options(List<String> options) { this.options = options; return this; }
            public Builder votes(Map<Integer, List<String>> votes) { this.votes = votes; return this; }
            public Builder closed(boolean closed) { this.closed = closed; return this; }

            public PollData build() { return new PollData(question, options, votes, closed); }
        }

        public String getQuestion() { return question; }
        public void setQuestion(String question) { this.question = question; }

        public List<String> getOptions() { return options; }
        public void setOptions(List<String> options) { this.options = options; }

        public Map<Integer, List<String>> getVotes() { return votes; }
        public void setVotes(Map<Integer, List<String>> votes) { this.votes = votes; }

        public boolean isClosed() { return closed; }
        public void setClosed(boolean closed) { this.closed = closed; }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getConversationId() { return conversationId; }
    public void setConversationId(String conversationId) { this.conversationId = conversationId; }

    public String getSenderId() { return senderId; }
    public void setSenderId(String senderId) { this.senderId = senderId; }

    public String getSenderName() { return senderName; }
    public void setSenderName(String senderName) { this.senderName = senderName; }

    public String getClientMessageId() { return clientMessageId; }
    public void setClientMessageId(String clientMessageId) { this.clientMessageId = clientMessageId; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getText() { return text; }
    public void setText(String text) { this.text = text; }

    public String getReplyToMessageId() { return replyToMessageId; }
    public void setReplyToMessageId(String replyToMessageId) { this.replyToMessageId = replyToMessageId; }

    public String getThreadRootId() { return threadRootId; }
    public void setThreadRootId(String threadRootId) { this.threadRootId = threadRootId; }

    public List<String> getAttachmentIds() { return attachmentIds; }
    public void setAttachmentIds(List<String> attachmentIds) { this.attachmentIds = attachmentIds; }

    public Map<String, List<String>> getReactions() { return reactions; }
    public void setReactions(Map<String, List<String>> reactions) { this.reactions = reactions; }

    public boolean isPinned() { return pinned; }
    public void setPinned(boolean pinned) { this.pinned = pinned; }

    public PollData getPoll() { return poll; }
    public void setPoll(PollData poll) { this.poll = poll; }

    public Boolean getAutoReply() { return autoReply; }
    public void setAutoReply(Boolean autoReply) { this.autoReply = autoReply; }

    public Instant getEditedAt() { return editedAt; }
    public void setEditedAt(Instant editedAt) { this.editedAt = editedAt; }

    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
