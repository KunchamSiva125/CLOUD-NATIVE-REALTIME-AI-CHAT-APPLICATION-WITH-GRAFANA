package com.chatmee.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

@Document(collection = "users")
public class User {

    @Id
    private String id;

    @Indexed(unique = true)
    private String cognitoSubject;

    @Indexed(unique = true, sparse = true)
    private String email;

    @Indexed(unique = true, sparse = true)
    private String verifiedPhone;

    private String firstName;
    private String lastName;
    private String passwordHash;
    private boolean mfaEnabled = false;
    private java.util.Set<String> blockedUserIds = new java.util.HashSet<>();

    private String displayName;
    private String avatarObjectKey;
    private String statusMessage;
    private String locale;
    private String themePreference;
    private String status = "ONLINE";
    private boolean readReceiptsEnabled = true;
    private boolean typingIndicatorsEnabled = true;
    private Map<String, Object> preferences = new HashMap<>();
    private Map<String, Object> settings = new HashMap<>();
    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();
    private Instant lastSeenAt;

    public User() {}

    public User(String id, String cognitoSubject, String email, String displayName, String avatarObjectKey,
                String statusMessage, String locale, String themePreference, String status,
                boolean readReceiptsEnabled, boolean typingIndicatorsEnabled, Map<String, Object> preferences,
                Instant createdAt, Instant updatedAt, Instant lastSeenAt) {
        this.id = id;
        this.cognitoSubject = cognitoSubject;
        this.email = email;
        this.displayName = displayName;
        this.avatarObjectKey = avatarObjectKey;
        this.statusMessage = statusMessage;
        this.locale = locale;
        this.themePreference = themePreference;
        if (status != null) this.status = status;
        this.readReceiptsEnabled = readReceiptsEnabled;
        this.typingIndicatorsEnabled = typingIndicatorsEnabled;
        if (preferences != null) this.preferences = preferences;
        if (createdAt != null) this.createdAt = createdAt;
        if (updatedAt != null) this.updatedAt = updatedAt;
        this.lastSeenAt = lastSeenAt;
    }

    public static Builder builder() { return new Builder(); }

    public static class Builder {
        private String id;
        private String cognitoSubject;
        private String email;
        private String displayName;
        private String avatarObjectKey;
        private String statusMessage;
        private String locale;
        private String themePreference;
        private String status = "ONLINE";
        private boolean readReceiptsEnabled = true;
        private boolean typingIndicatorsEnabled = true;
        private Map<String, Object> preferences = new HashMap<>();
        private Instant createdAt = Instant.now();
        private Instant updatedAt = Instant.now();
        private Instant lastSeenAt;
        private String firstName;
        private String lastName;
        private String verifiedPhone;
        private String passwordHash;

        public Builder id(String id) { this.id = id; return this; }
        public Builder cognitoSubject(String cognitoSubject) { this.cognitoSubject = cognitoSubject; return this; }
        public Builder email(String email) { this.email = email; return this; }
        public Builder displayName(String displayName) { this.displayName = displayName; return this; }
        public Builder firstName(String firstName) { this.firstName = firstName; return this; }
        public Builder lastName(String lastName) { this.lastName = lastName; return this; }
        public Builder verifiedPhone(String verifiedPhone) { this.verifiedPhone = verifiedPhone; return this; }
        public Builder passwordHash(String passwordHash) { this.passwordHash = passwordHash; return this; }
        public Builder avatarObjectKey(String avatarObjectKey) { this.avatarObjectKey = avatarObjectKey; return this; }
        public Builder statusMessage(String statusMessage) { this.statusMessage = statusMessage; return this; }
        public Builder locale(String locale) { this.locale = locale; return this; }
        public Builder themePreference(String themePreference) { this.themePreference = themePreference; return this; }
        public Builder status(String status) { this.status = status; return this; }
        public Builder readReceiptsEnabled(boolean readReceiptsEnabled) { this.readReceiptsEnabled = readReceiptsEnabled; return this; }
        public Builder typingIndicatorsEnabled(boolean typingIndicatorsEnabled) { this.typingIndicatorsEnabled = typingIndicatorsEnabled; return this; }
        public Builder preferences(Map<String, Object> preferences) { this.preferences = preferences; return this; }
        public Builder createdAt(Instant createdAt) { this.createdAt = createdAt; return this; }
        public Builder updatedAt(Instant updatedAt) { this.updatedAt = updatedAt; return this; }
        public Builder lastSeenAt(Instant lastSeenAt) { this.lastSeenAt = lastSeenAt; return this; }

        public User build() {
            User user = new User(id, cognitoSubject, email, displayName, avatarObjectKey, statusMessage, locale,
                    themePreference, status, readReceiptsEnabled, typingIndicatorsEnabled, preferences,
                    createdAt, updatedAt, lastSeenAt);
            user.setFirstName(firstName);
            user.setLastName(lastName);
            user.setVerifiedPhone(verifiedPhone);
            user.setPasswordHash(passwordHash);
            return user;
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getCognitoSubject() { return cognitoSubject; }
    public void setCognitoSubject(String cognitoSubject) { this.cognitoSubject = cognitoSubject; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }

    public String getAvatarObjectKey() { return avatarObjectKey; }
    public void setAvatarObjectKey(String avatarObjectKey) { this.avatarObjectKey = avatarObjectKey; }

    public String getStatusMessage() { return statusMessage; }
    public void setStatusMessage(String statusMessage) { this.statusMessage = statusMessage; }

    public String getLocale() { return locale; }
    public void setLocale(String locale) { this.locale = locale; }

    public String getThemePreference() { return themePreference; }
    public void setThemePreference(String themePreference) { this.themePreference = themePreference; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public boolean isReadReceiptsEnabled() { return readReceiptsEnabled; }
    public void setReadReceiptsEnabled(boolean readReceiptsEnabled) { this.readReceiptsEnabled = readReceiptsEnabled; }

    public boolean isTypingIndicatorsEnabled() { return typingIndicatorsEnabled; }
    public void setTypingIndicatorsEnabled(boolean typingIndicatorsEnabled) { this.typingIndicatorsEnabled = typingIndicatorsEnabled; }

    public Map<String, Object> getPreferences() { return preferences; }
    public void setPreferences(Map<String, Object> preferences) { this.preferences = preferences; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }

    public Instant getLastSeenAt() { return lastSeenAt; }
    public void setLastSeenAt(Instant lastSeenAt) { this.lastSeenAt = lastSeenAt; }

    public String getFirstName() { return firstName; }
    public void setFirstName(String firstName) { this.firstName = firstName; }

    public String getLastName() { return lastName; }
    public void setLastName(String lastName) { this.lastName = lastName; }

    public String getVerifiedPhone() { return verifiedPhone; }
    public void setVerifiedPhone(String verifiedPhone) { this.verifiedPhone = verifiedPhone; }

    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }

    public boolean isMfaEnabled() { return mfaEnabled; }
    public void setMfaEnabled(boolean mfaEnabled) { this.mfaEnabled = mfaEnabled; }

    public java.util.Set<String> getBlockedUserIds() { return blockedUserIds; }
    public void setBlockedUserIds(java.util.Set<String> blockedUserIds) { this.blockedUserIds = blockedUserIds != null ? blockedUserIds : new java.util.HashSet<>(); }

    public Map<String, Object> getSettings() { return settings; }
    public void setSettings(Map<String, Object> settings) { this.settings = settings != null ? settings : new HashMap<>(); }
}
