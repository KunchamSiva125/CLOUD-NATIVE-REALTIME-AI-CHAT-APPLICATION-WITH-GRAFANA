package com.chatmee.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;

import java.util.HashMap;
import java.util.Map;

public class AttachmentDto {

    public static class UploadIntentRequest {
        @NotBlank(message = "conversationId is required")
        private String conversationId;

        @NotBlank(message = "filename is required")
        private String filename;

        @NotBlank(message = "contentType is required")
        private String contentType;

        @Positive(message = "sizeBytes must be positive")
        private long sizeBytes;

        public UploadIntentRequest() {}
        public UploadIntentRequest(String conversationId, String filename, String contentType, long sizeBytes) {
            this.conversationId = conversationId;
            this.filename = filename;
            this.contentType = contentType;
            this.sizeBytes = sizeBytes;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private String conversationId;
            private String filename;
            private String contentType;
            private long sizeBytes;

            public Builder conversationId(String conversationId) { this.conversationId = conversationId; return this; }
            public Builder filename(String filename) { this.filename = filename; return this; }
            public Builder contentType(String contentType) { this.contentType = contentType; return this; }
            public Builder sizeBytes(long sizeBytes) { this.sizeBytes = sizeBytes; return this; }

            public UploadIntentRequest build() {
                return new UploadIntentRequest(conversationId, filename, contentType, sizeBytes);
            }
        }

        public String getConversationId() { return conversationId; }
        public void setConversationId(String conversationId) { this.conversationId = conversationId; }

        public String getFilename() { return filename; }
        public void setFilename(String filename) { this.filename = filename; }

        public String getContentType() { return contentType; }
        public void setContentType(String contentType) { this.contentType = contentType; }

        public long getSizeBytes() { return sizeBytes; }
        public void setSizeBytes(long sizeBytes) { this.sizeBytes = sizeBytes; }
    }

    public static class UploadIntentResponse {
        private String attachmentId;
        private String objectKey;
        private String uploadUrl;
        private boolean isLocalFallback;

        public UploadIntentResponse() {}
        public UploadIntentResponse(String attachmentId, String objectKey, String uploadUrl, boolean isLocalFallback) {
            this.attachmentId = attachmentId;
            this.objectKey = objectKey;
            this.uploadUrl = uploadUrl;
            this.isLocalFallback = isLocalFallback;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private String attachmentId;
            private String objectKey;
            private String uploadUrl;
            private boolean isLocalFallback;

            public Builder attachmentId(String attachmentId) { this.attachmentId = attachmentId; return this; }
            public Builder objectKey(String objectKey) { this.objectKey = objectKey; return this; }
            public Builder uploadUrl(String uploadUrl) { this.uploadUrl = uploadUrl; return this; }
            public Builder isLocalFallback(boolean isLocalFallback) { this.isLocalFallback = isLocalFallback; return this; }

            public UploadIntentResponse build() {
                return new UploadIntentResponse(attachmentId, objectKey, uploadUrl, isLocalFallback);
            }
        }

        public String getAttachmentId() { return attachmentId; }
        public void setAttachmentId(String attachmentId) { this.attachmentId = attachmentId; }

        public String getObjectKey() { return objectKey; }
        public void setObjectKey(String objectKey) { this.objectKey = objectKey; }

        public String getUploadUrl() { return uploadUrl; }
        public void setUploadUrl(String uploadUrl) { this.uploadUrl = uploadUrl; }

        public boolean isLocalFallback() { return isLocalFallback; }
        public void setLocalFallback(boolean localFallback) { isLocalFallback = localFallback; }
    }

    // ---------------- MULTIPART LARGE FILE UPLOADS ----------------

    public static class MultipartInitRequest {
        @NotBlank(message = "conversationId is required")
        private String conversationId;

        @NotBlank(message = "filename is required")
        private String filename;

        @NotBlank(message = "contentType is required")
        private String contentType;

        @Positive(message = "totalSizeBytes must be positive")
        private long totalSizeBytes;

        private long partSizeBytes = 5 * 1024 * 1024; // 5MB default part size

        public MultipartInitRequest() {}

        public String getConversationId() { return conversationId; }
        public void setConversationId(String conversationId) { this.conversationId = conversationId; }

        public String getFilename() { return filename; }
        public void setFilename(String filename) { this.filename = filename; }

        public String getContentType() { return contentType; }
        public void setContentType(String contentType) { this.contentType = contentType; }

        public long getTotalSizeBytes() { return totalSizeBytes; }
        public void setTotalSizeBytes(long totalSizeBytes) { this.totalSizeBytes = totalSizeBytes; }

        public long getPartSizeBytes() { return partSizeBytes; }
        public void setPartSizeBytes(long partSizeBytes) { this.partSizeBytes = partSizeBytes; }
    }

    public static class MultipartInitResponse {
        private String uploadId;
        private String attachmentId;
        private String objectKey;
        private long partSizeBytes;
        private int totalParts;
        private boolean isLocalFallback;

        public MultipartInitResponse() {}
        public MultipartInitResponse(String uploadId, String attachmentId, String objectKey, long partSizeBytes, int totalParts, boolean isLocalFallback) {
            this.uploadId = uploadId;
            this.attachmentId = attachmentId;
            this.objectKey = objectKey;
            this.partSizeBytes = partSizeBytes;
            this.totalParts = totalParts;
            this.isLocalFallback = isLocalFallback;
        }

        public String getUploadId() { return uploadId; }
        public void setUploadId(String uploadId) { this.uploadId = uploadId; }

        public String getAttachmentId() { return attachmentId; }
        public void setAttachmentId(String attachmentId) { this.attachmentId = attachmentId; }

        public String getObjectKey() { return objectKey; }
        public void setObjectKey(String objectKey) { this.objectKey = objectKey; }

        public long getPartSizeBytes() { return partSizeBytes; }
        public void setPartSizeBytes(long partSizeBytes) { this.partSizeBytes = partSizeBytes; }

        public int getTotalParts() { return totalParts; }
        public void setTotalParts(int totalParts) { this.totalParts = totalParts; }

        public boolean isLocalFallback() { return isLocalFallback; }
        public void setLocalFallback(boolean localFallback) { isLocalFallback = localFallback; }
    }

    public static class MultipartPartRequest {
        @Min(value = 1, message = "partNumber must be >= 1")
        private int partNumber;

        public MultipartPartRequest() {}
        public MultipartPartRequest(int partNumber) { this.partNumber = partNumber; }

        public int getPartNumber() { return partNumber; }
        public void setPartNumber(int partNumber) { this.partNumber = partNumber; }
    }

    public static class MultipartPartResponse {
        private int partNumber;
        private String partUploadUrl;

        public MultipartPartResponse() {}
        public MultipartPartResponse(int partNumber, String partUploadUrl) {
            this.partNumber = partNumber;
            this.partUploadUrl = partUploadUrl;
        }

        public int getPartNumber() { return partNumber; }
        public void setPartNumber(int partNumber) { this.partNumber = partNumber; }

        public String getPartUploadUrl() { return partUploadUrl; }
        public void setPartUploadUrl(String partUploadUrl) { this.partUploadUrl = partUploadUrl; }
    }

    public static class MultipartCompleteRequest {
        private Map<Integer, String> completedParts = new HashMap<>(); // partNumber -> checksum or ETag

        public MultipartCompleteRequest() {}

        public Map<Integer, String> getCompletedParts() { return completedParts; }
        public void setCompletedParts(Map<Integer, String> completedParts) { this.completedParts = completedParts; }
    }

    public static class MultipartCompleteResponse {
        private String attachmentId;
        private String objectKey;
        private String status;
        private long totalSizeBytes;
        private String downloadUrl;

        public MultipartCompleteResponse() {}
        public MultipartCompleteResponse(String attachmentId, String objectKey, String status, long totalSizeBytes, String downloadUrl) {
            this.attachmentId = attachmentId;
            this.objectKey = objectKey;
            this.status = status;
            this.totalSizeBytes = totalSizeBytes;
            this.downloadUrl = downloadUrl;
        }

        public String getAttachmentId() { return attachmentId; }
        public void setAttachmentId(String attachmentId) { this.attachmentId = attachmentId; }

        public String getObjectKey() { return objectKey; }
        public void setObjectKey(String objectKey) { this.objectKey = objectKey; }

        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }

        public long getTotalSizeBytes() { return totalSizeBytes; }
        public void setTotalSizeBytes(long totalSizeBytes) { this.totalSizeBytes = totalSizeBytes; }

        public String getDownloadUrl() { return downloadUrl; }
        public void setDownloadUrl(String downloadUrl) { this.downloadUrl = downloadUrl; }
    }

    public static class FileDownloadInfoResponse {
        private String downloadUrl;
        private String originalFilename;
        private String contentType;
        private long sizeBytes;
        private int expiresInSeconds;

        public FileDownloadInfoResponse() {}
        public FileDownloadInfoResponse(String downloadUrl, String originalFilename, String contentType, long sizeBytes, int expiresInSeconds) {
            this.downloadUrl = downloadUrl;
            this.originalFilename = originalFilename;
            this.contentType = contentType;
            this.sizeBytes = sizeBytes;
            this.expiresInSeconds = expiresInSeconds;
        }

        public String getDownloadUrl() { return downloadUrl; }
        public void setDownloadUrl(String downloadUrl) { this.downloadUrl = downloadUrl; }

        public String getOriginalFilename() { return originalFilename; }
        public void setOriginalFilename(String originalFilename) { this.originalFilename = originalFilename; }

        public String getContentType() { return contentType; }
        public void setContentType(String contentType) { this.contentType = contentType; }

        public long getSizeBytes() { return sizeBytes; }
        public void setSizeBytes(long sizeBytes) { this.sizeBytes = sizeBytes; }

        public int getExpiresInSeconds() { return expiresInSeconds; }
        public void setExpiresInSeconds(int expiresInSeconds) { this.expiresInSeconds = expiresInSeconds; }
    }
}
