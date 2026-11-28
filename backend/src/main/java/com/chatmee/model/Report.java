package com.chatmee.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "reports")
@CompoundIndex(name = "status_created_idx", def = "{'status': 1, 'createdAt': -1}")
public class Report {

    @Id
    private String id;
    private String reporterId;
    private String targetType;
    private String targetId;
    private String reason;
    private String additionalDetails;
    private String status = "PENDING_REVIEW";
    private String resolvedBy;
    private String resolutionNotes;
    private Instant createdAt = Instant.now();

    public Report() {}

    public Report(String id, String reporterId, String targetType, String targetId, String reason,
                  String additionalDetails, String status, String resolvedBy, String resolutionNotes, Instant createdAt) {
        this.id = id;
        this.reporterId = reporterId;
        this.targetType = targetType;
        this.targetId = targetId;
        this.reason = reason;
        this.additionalDetails = additionalDetails;
        if (status != null) this.status = status;
        this.resolvedBy = resolvedBy;
        this.resolutionNotes = resolutionNotes;
        if (createdAt != null) this.createdAt = createdAt;
    }

    public static Builder builder() { return new Builder(); }

    public static class Builder {
        private String id;
        private String reporterId;
        private String targetType;
        private String targetId;
        private String reason;
        private String additionalDetails;
        private String status = "PENDING_REVIEW";
        private String resolvedBy;
        private String resolutionNotes;
        private Instant createdAt = Instant.now();

        public Builder id(String id) { this.id = id; return this; }
        public Builder reporterId(String reporterId) { this.reporterId = reporterId; return this; }
        public Builder targetType(String targetType) { this.targetType = targetType; return this; }
        public Builder targetId(String targetId) { this.targetId = targetId; return this; }
        public Builder reason(String reason) { this.reason = reason; return this; }
        public Builder additionalDetails(String additionalDetails) { this.additionalDetails = additionalDetails; return this; }
        public Builder status(String status) { this.status = status; return this; }
        public Builder resolvedBy(String resolvedBy) { this.resolvedBy = resolvedBy; return this; }
        public Builder resolutionNotes(String resolutionNotes) { this.resolutionNotes = resolutionNotes; return this; }
        public Builder createdAt(Instant createdAt) { this.createdAt = createdAt; return this; }

        public Report build() {
            return new Report(id, reporterId, targetType, targetId, reason, additionalDetails, status, resolvedBy, resolutionNotes, createdAt);
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getReporterId() { return reporterId; }
    public void setReporterId(String reporterId) { this.reporterId = reporterId; }

    public String getTargetType() { return targetType; }
    public void setTargetType(String targetType) { this.targetType = targetType; }

    public String getTargetId() { return targetId; }
    public void setTargetId(String targetId) { this.targetId = targetId; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }

    public String getAdditionalDetails() { return additionalDetails; }
    public void setAdditionalDetails(String additionalDetails) { this.additionalDetails = additionalDetails; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getResolvedBy() { return resolvedBy; }
    public void setResolvedBy(String resolvedBy) { this.resolvedBy = resolvedBy; }

    public String getResolutionNotes() { return resolutionNotes; }
    public void setResolutionNotes(String resolutionNotes) { this.resolutionNotes = resolutionNotes; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
