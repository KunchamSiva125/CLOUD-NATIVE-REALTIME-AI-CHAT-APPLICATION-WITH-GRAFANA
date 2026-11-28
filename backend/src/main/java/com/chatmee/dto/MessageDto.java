package com.chatmee.dto;

import jakarta.validation.constraints.NotBlank;

import java.util.ArrayList;
import java.util.List;

public class MessageDto {

    public static class SendMessageRequest {
        @NotBlank(message = "clientMessageId is required for idempotency")
        private String clientMessageId;

        @NotBlank(message = "Message text is required")
        private String text;

        private String replyToMessageId;
        private List<String> attachmentIds = new ArrayList<>();
        private MessagePollRequest poll;

        public SendMessageRequest() {}
        public SendMessageRequest(String clientMessageId, String text, String replyToMessageId, List<String> attachmentIds, MessagePollRequest poll) {
            this.clientMessageId = clientMessageId;
            this.text = text;
            this.replyToMessageId = replyToMessageId;
            if (attachmentIds != null) this.attachmentIds = attachmentIds;
            this.poll = poll;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private String clientMessageId;
            private String text;
            private String replyToMessageId;
            private List<String> attachmentIds = new ArrayList<>();
            private MessagePollRequest poll;

            public Builder clientMessageId(String clientMessageId) { this.clientMessageId = clientMessageId; return this; }
            public Builder text(String text) { this.text = text; return this; }
            public Builder replyToMessageId(String replyToMessageId) { this.replyToMessageId = replyToMessageId; return this; }
            public Builder attachmentIds(List<String> attachmentIds) { this.attachmentIds = attachmentIds; return this; }
            public Builder poll(MessagePollRequest poll) { this.poll = poll; return this; }

            public SendMessageRequest build() {
                return new SendMessageRequest(clientMessageId, text, replyToMessageId, attachmentIds, poll);
            }
        }

        public String getClientMessageId() { return clientMessageId; }
        public void setClientMessageId(String clientMessageId) { this.clientMessageId = clientMessageId; }

        public String getText() { return text; }
        public void setText(String text) { this.text = text; }

        public String getReplyToMessageId() { return replyToMessageId; }
        public void setReplyToMessageId(String replyToMessageId) { this.replyToMessageId = replyToMessageId; }

        public List<String> getAttachmentIds() { return attachmentIds; }
        public void setAttachmentIds(List<String> attachmentIds) { this.attachmentIds = attachmentIds; }

        public MessagePollRequest getPoll() { return poll; }
        public void setPoll(MessagePollRequest poll) { this.poll = poll; }
    }

    public static class MessagePollRequest {
        @NotBlank
        private String question;
        private List<String> options = new ArrayList<>();

        public MessagePollRequest() {}
        public MessagePollRequest(String question, List<String> options) {
            this.question = question;
            if (options != null) this.options = options;
        }

        public String getQuestion() { return question; }
        public void setQuestion(String question) { this.question = question; }

        public List<String> getOptions() { return options; }
        public void setOptions(List<String> options) { this.options = options; }
    }

    public static class EditMessageRequest {
        @NotBlank(message = "Updated text is required")
        private String text;

        public EditMessageRequest() {}
        public EditMessageRequest(String text) { this.text = text; }

        public String getText() { return text; }
        public void setText(String text) { this.text = text; }
    }

    public static class ReactionRequest {
        @NotBlank(message = "Reaction emoji is required")
        private String emoji;

        public ReactionRequest() {}
        public ReactionRequest(String emoji) { this.emoji = emoji; }

        public String getEmoji() { return emoji; }
        public void setEmoji(String emoji) { this.emoji = emoji; }
    }

    public static class ReadCursorRequest {
        @NotBlank(message = "messageId is required")
        private String messageId;

        public ReadCursorRequest() {}
        public ReadCursorRequest(String messageId) { this.messageId = messageId; }

        public String getMessageId() { return messageId; }
        public void setMessageId(String messageId) { this.messageId = messageId; }
    }

    public static class PollVoteRequest {
        private int optionIndex;

        public PollVoteRequest() {}
        public PollVoteRequest(int optionIndex) { this.optionIndex = optionIndex; }

        public int getOptionIndex() { return optionIndex; }
        public void setOptionIndex(int optionIndex) { this.optionIndex = optionIndex; }
    }
}
