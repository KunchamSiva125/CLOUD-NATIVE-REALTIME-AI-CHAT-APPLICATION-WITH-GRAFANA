package com.chatmee.dto;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;

public class CollaborationDto {

    public static class CreateTaskRequest {
        @NotBlank(message = "Title is required")
        private String title;
        private String description;
        private String sourceConversationId;
        private String sourceMessageId;
        private Instant dueAt;

        public CreateTaskRequest() {}
        public CreateTaskRequest(String title, String description, String sourceConversationId, String sourceMessageId, Instant dueAt) {
            this.title = title;
            this.description = description;
            this.sourceConversationId = sourceConversationId;
            this.sourceMessageId = sourceMessageId;
            this.dueAt = dueAt;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private String title;
            private String description;
            private String sourceConversationId;
            private String sourceMessageId;
            private Instant dueAt;

            public Builder title(String title) { this.title = title; return this; }
            public Builder description(String description) { this.description = description; return this; }
            public Builder sourceConversationId(String sourceConversationId) { this.sourceConversationId = sourceConversationId; return this; }
            public Builder sourceMessageId(String sourceMessageId) { this.sourceMessageId = sourceMessageId; return this; }
            public Builder dueAt(Instant dueAt) { this.dueAt = dueAt; return this; }

            public CreateTaskRequest build() {
                return new CreateTaskRequest(title, description, sourceConversationId, sourceMessageId, dueAt);
            }
        }

        public String getTitle() { return title; }
        public void setTitle(String title) { this.title = title; }

        public String getDescription() { return description; }
        public void setDescription(String description) { this.description = description; }

        public String getSourceConversationId() { return sourceConversationId; }
        public void setSourceConversationId(String sourceConversationId) { this.sourceConversationId = sourceConversationId; }

        public String getSourceMessageId() { return sourceMessageId; }
        public void setSourceMessageId(String sourceMessageId) { this.sourceMessageId = sourceMessageId; }

        public Instant getDueAt() { return dueAt; }
        public void setDueAt(Instant dueAt) { this.dueAt = dueAt; }
    }

    public static class UpdateTaskStatusRequest {
        @NotBlank(message = "Status is required (PENDING, COMPLETED, CANCELLED)")
        private String status;

        public UpdateTaskStatusRequest() {}
        public UpdateTaskStatusRequest(String status) { this.status = status; }

        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
    }

    public static class ScheduleMessageRequest {
        @NotBlank(message = "conversationId is required")
        private String conversationId;

        @NotBlank(message = "Message text is required")
        private String text;

        @NotNull(message = "scheduledAt time is required")
        @Future(message = "scheduledAt must be in the future")
        private Instant scheduledAt;

        private String idempotencyKey;

        public ScheduleMessageRequest() {}
        public ScheduleMessageRequest(String conversationId, String text, Instant scheduledAt, String idempotencyKey) {
            this.conversationId = conversationId;
            this.text = text;
            this.scheduledAt = scheduledAt;
            this.idempotencyKey = idempotencyKey;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private String conversationId;
            private String text;
            private Instant scheduledAt;
            private String idempotencyKey;

            public Builder conversationId(String conversationId) { this.conversationId = conversationId; return this; }
            public Builder text(String text) { this.text = text; return this; }
            public Builder scheduledAt(Instant scheduledAt) { this.scheduledAt = scheduledAt; return this; }
            public Builder idempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; return this; }

            public ScheduleMessageRequest build() {
                return new ScheduleMessageRequest(conversationId, text, scheduledAt, idempotencyKey);
            }
        }

        public String getConversationId() { return conversationId; }
        public void setConversationId(String conversationId) { this.conversationId = conversationId; }

        public String getText() { return text; }
        public void setText(String text) { this.text = text; }

        public Instant getScheduledAt() { return scheduledAt; }
        public void setScheduledAt(Instant scheduledAt) { this.scheduledAt = scheduledAt; }

        public String getIdempotencyKey() { return idempotencyKey; }
        public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }
    }

    public static class CreateReportRequest {
        @NotBlank(message = "Target type is required (MESSAGE, USER)")
        private String targetType;

        @NotBlank(message = "Target ID is required")
        private String targetId;

        @NotBlank(message = "Reason is required")
        private String reason;

        private String additionalDetails;

        public CreateReportRequest() {}
        public CreateReportRequest(String targetType, String targetId, String reason, String additionalDetails) {
            this.targetType = targetType;
            this.targetId = targetId;
            this.reason = reason;
            this.additionalDetails = additionalDetails;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private String targetType;
            private String targetId;
            private String reason;
            private String additionalDetails;

            public Builder targetType(String targetType) { this.targetType = targetType; return this; }
            public Builder targetId(String targetId) { this.targetId = targetId; return this; }
            public Builder reason(String reason) { this.reason = reason; return this; }
            public Builder additionalDetails(String additionalDetails) { this.additionalDetails = additionalDetails; return this; }

            public CreateReportRequest build() {
                return new CreateReportRequest(targetType, targetId, reason, additionalDetails);
            }
        }

        public String getTargetType() { return targetType; }
        public void setTargetType(String targetType) { this.targetType = targetType; }

        public String getTargetId() { return targetId; }
        public void setTargetId(String targetId) { this.targetId = targetId; }

        public String getReason() { return reason; }
        public void setReason(String reason) { this.reason = reason; }

        public String getAdditionalDetails() { return additionalDetails; }
        public void setAdditionalDetails(String additionalDetails) { this.additionalDetails = additionalDetails; }
    }
}
