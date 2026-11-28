package com.chatmee.service;

import com.chatmee.model.User;
import com.chatmee.repository.UserRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;

@Service
public class UserService {

    private final UserRepository userRepository;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public User getUserById(String userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new AccessDeniedException("User not found: " + userId));
    }

    public User updateProfile(String userId, Map<String, Object> updates) {
        User user = getUserById(userId);

        if (updates.containsKey("displayName")) {
            user.setDisplayName((String) updates.get("displayName"));
        }
        if (updates.containsKey("firstName")) {
            user.setFirstName((String) updates.get("firstName"));
            if (!updates.containsKey("displayName") && user.getLastName() != null) {
                user.setDisplayName(user.getFirstName() + " " + user.getLastName());
            }
        }
        if (updates.containsKey("lastName")) {
            user.setLastName((String) updates.get("lastName"));
            if (!updates.containsKey("displayName") && user.getFirstName() != null) {
                user.setDisplayName(user.getFirstName() + " " + user.getLastName());
            }
        }
        if (updates.containsKey("statusMessage")) {
            user.setStatusMessage((String) updates.get("statusMessage"));
        }
        if (updates.containsKey("avatarObjectKey")) {
            user.setAvatarObjectKey((String) updates.get("avatarObjectKey"));
        }
        if (updates.containsKey("locale")) {
            user.setLocale((String) updates.get("locale"));
        }
        if (updates.containsKey("themePreference")) {
            user.setThemePreference((String) updates.get("themePreference"));
        }
        if (updates.containsKey("status")) {
            user.setStatus((String) updates.get("status"));
        }

        user.setUpdatedAt(Instant.now());
        return userRepository.save(user);
    }

    public User updatePreferences(String userId, Map<String, Object> preferences) {
        User user = getUserById(userId);
        if (preferences.containsKey("readReceiptsEnabled")) {
            user.setReadReceiptsEnabled(Boolean.TRUE.equals(preferences.get("readReceiptsEnabled")));
        }
        if (preferences.containsKey("typingIndicatorsEnabled")) {
            user.setTypingIndicatorsEnabled(Boolean.TRUE.equals(preferences.get("typingIndicatorsEnabled")));
        }
        user.getPreferences().putAll(preferences);
        user.setUpdatedAt(Instant.now());
        return userRepository.save(user);
    }

    public Map<String, Object> getSettings(String userId) {
        User user = getUserById(userId);
        Map<String, Object> settings = new HashMap<>(user.getSettings());

        // Ensure default settings categories are populated
        settings.putIfAbsent("theme", user.getThemePreference() != null ? user.getThemePreference() : "dark");
        settings.putIfAbsent("accentColor", "#6366f1");
        settings.putIfAbsent("fontSize", "medium");
        settings.putIfAbsent("bubbleStyle", "modern");
        settings.putIfAbsent("language", user.getLocale() != null ? user.getLocale() : "en");
        settings.putIfAbsent("readReceiptsEnabled", user.isReadReceiptsEnabled());
        settings.putIfAbsent("typingIndicatorsEnabled", user.isTypingIndicatorsEnabled());
        settings.putIfAbsent("disappearingMessagesDefault", "off"); // off, 24h, 7d, 90d
        settings.putIfAbsent("lastSeenVisibility", "everyone"); // everyone, contacts, nobody
        settings.putIfAbsent("presenceVisibility", "everyone");
        settings.putIfAbsent("profilePhotoVisibility", "everyone");
        settings.putIfAbsent("whoCanContactMe", "everyone");
        settings.putIfAbsent("groupInvitePolicy", "everyone");
        settings.putIfAbsent("aiHistoryAccessEnabled", true);
        settings.putIfAbsent("aiAutomationAllowed", true);
        settings.putIfAbsent("notificationsSound", true);
        settings.putIfAbsent("notificationsPreview", "name_and_preview");
        settings.putIfAbsent("quietHoursEnabled", false);
        settings.putIfAbsent("highContrast", false);
        settings.putIfAbsent("reducedMotion", false);

        return settings;
    }

    public Map<String, Object> updateSettings(String userId, Map<String, Object> newSettings) {
        User user = getUserById(userId);
        user.getSettings().putAll(newSettings);

        if (newSettings.containsKey("theme")) {
            user.setThemePreference(String.valueOf(newSettings.get("theme")));
        }
        if (newSettings.containsKey("language")) {
            user.setLocale(String.valueOf(newSettings.get("language")));
        }
        if (newSettings.containsKey("readReceiptsEnabled")) {
            user.setReadReceiptsEnabled(Boolean.TRUE.equals(newSettings.get("readReceiptsEnabled")));
        }
        if (newSettings.containsKey("typingIndicatorsEnabled")) {
            user.setTypingIndicatorsEnabled(Boolean.TRUE.equals(newSettings.get("typingIndicatorsEnabled")));
        }

        user.setUpdatedAt(Instant.now());
        userRepository.save(user);
        return getSettings(userId);
    }

    public void blockUser(String userId, String targetUserId) {
        if (userId.equals(targetUserId)) {
            throw new IllegalArgumentException("Cannot block yourself.");
        }
        User user = getUserById(userId);
        user.getBlockedUserIds().add(targetUserId);
        userRepository.save(user);
    }

    public void unblockUser(String userId, String targetUserId) {
        User user = getUserById(userId);
        user.getBlockedUserIds().remove(targetUserId);
        userRepository.save(user);
    }

    public List<User> getBlockedUsers(String userId) {
        User user = getUserById(userId);
        if (user.getBlockedUserIds() == null || user.getBlockedUserIds().isEmpty()) {
            return Collections.emptyList();
        }
        return userRepository.findAllById(user.getBlockedUserIds());
    }

    public void deleteAccount(String userId) {
        User user = getUserById(userId);
        user.setStatus("DELETED");
        user.setDisplayName("[Deleted User]");
        user.setEmail(null);
        user.setVerifiedPhone(null);
        user.setCognitoSubject(null);
        user.setUpdatedAt(Instant.now());
        userRepository.save(user);
    }

    public List<User> searchUsers(String query) {
        if (query == null || query.trim().isEmpty()) {
            return Collections.emptyList();
        }
        String q = query.trim();
        return userRepository.findByDisplayNameContainingIgnoreCaseOrEmailContainingIgnoreCaseOrVerifiedPhoneContaining(q, q, q);
    }
}
