package com.chatmee.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "device_sessions")
@CompoundIndex(name = "user_device_idx", def = "{'userId': 1, 'lastActiveAt': -1}")
public class DeviceSession {

    @Id
    private String id;

    @Indexed
    private String userId;

    private String deviceLabel;
    private String platform;
    private String ipAddress;
    private String userAgent;

    @Indexed(unique = true, sparse = true)
    private String refreshToken;

    private Instant lastActiveAt = Instant.now();
    private Instant createdAt = Instant.now();
    private Instant revokedAt;

    public DeviceSession() {}

    public DeviceSession(String id, String userId, String deviceLabel, String platform, String ipAddress,
                         String userAgent, String refreshToken, Instant lastActiveAt, Instant createdAt, Instant revokedAt) {
        this.id = id;
        this.userId = userId;
        this.deviceLabel = deviceLabel;
        this.platform = platform;
        this.ipAddress = ipAddress;
        this.userAgent = userAgent;
        this.refreshToken = refreshToken;
        if (lastActiveAt != null) this.lastActiveAt = lastActiveAt;
        if (createdAt != null) this.createdAt = createdAt;
        this.revokedAt = revokedAt;
    }

    public static Builder builder() { return new Builder(); }

    public static class Builder {
        private String id;
        private String userId;
        private String deviceLabel;
        private String platform;
        private String ipAddress;
        private String userAgent;
        private String refreshToken;
        private Instant lastActiveAt = Instant.now();
        private Instant createdAt = Instant.now();
        private Instant revokedAt;

        public Builder id(String id) { this.id = id; return this; }
        public Builder userId(String userId) { this.userId = userId; return this; }
        public Builder deviceLabel(String deviceLabel) { this.deviceLabel = deviceLabel; return this; }
        public Builder platform(String platform) { this.platform = platform; return this; }
        public Builder ipAddress(String ipAddress) { this.ipAddress = ipAddress; return this; }
        public Builder userAgent(String userAgent) { this.userAgent = userAgent; return this; }
        public Builder refreshToken(String refreshToken) { this.refreshToken = refreshToken; return this; }
        public Builder lastActiveAt(Instant lastActiveAt) { this.lastActiveAt = lastActiveAt; return this; }
        public Builder createdAt(Instant createdAt) { this.createdAt = createdAt; return this; }
        public Builder revokedAt(Instant revokedAt) { this.revokedAt = revokedAt; return this; }

        public DeviceSession build() {
            return new DeviceSession(id, userId, deviceLabel, platform, ipAddress, userAgent, refreshToken, lastActiveAt, createdAt, revokedAt);
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getDeviceLabel() { return deviceLabel; }
    public void setDeviceLabel(String deviceLabel) { this.deviceLabel = deviceLabel; }

    public String getPlatform() { return platform; }
    public void setPlatform(String platform) { this.platform = platform; }

    public String getIpAddress() { return ipAddress; }
    public void setIpAddress(String ipAddress) { this.ipAddress = ipAddress; }

    public String getUserAgent() { return userAgent; }
    public void setUserAgent(String userAgent) { this.userAgent = userAgent; }

    public String getRefreshToken() { return refreshToken; }
    public void setRefreshToken(String refreshToken) { this.refreshToken = refreshToken; }

    public Instant getLastActiveAt() { return lastActiveAt; }
    public void setLastActiveAt(Instant lastActiveAt) { this.lastActiveAt = lastActiveAt; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getRevokedAt() { return revokedAt; }
    public void setRevokedAt(Instant revokedAt) { this.revokedAt = revokedAt; }

    public boolean isRevoked() {
        return revokedAt != null;
    }
}
