package com.chatmee.controller;

import com.chatmee.dto.AuthDto;
import com.chatmee.model.User;
import com.chatmee.security.UserPrincipal;
import com.chatmee.service.AuthService;
import com.chatmee.service.UserService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class UserController {

    private final UserService userService;
    private final AuthService authService;

    public UserController(UserService userService, AuthService authService) {
        this.userService = userService;
        this.authService = authService;
    }

    // ---------------- PROFILE & SETTINGS ----------------

    @GetMapping({"/me", "/users/me"})
    public ResponseEntity<User> getCurrentUser(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(userService.getUserById(principal.getId()));
    }

    @PatchMapping({"/me", "/users/me"})
    public ResponseEntity<User> updateProfile(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, Object> updates) {
        return ResponseEntity.ok(userService.updateProfile(principal.getId(), updates));
    }

    @GetMapping({"/me/settings", "/users/me/settings"})
    public ResponseEntity<Map<String, Object>> getSettings(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(userService.getSettings(principal.getId()));
    }

    @PatchMapping({"/me/settings", "/users/me/settings"})
    public ResponseEntity<Map<String, Object>> updateSettings(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, Object> settings) {
        return ResponseEntity.ok(userService.updateSettings(principal.getId(), settings));
    }

    @GetMapping("/me/preferences")
    public ResponseEntity<Map<String, Object>> getPreferences(@AuthenticationPrincipal UserPrincipal principal) {
        User user = userService.getUserById(principal.getId());
        return ResponseEntity.ok(user.getPreferences());
    }

    @PatchMapping("/me/preferences")
    public ResponseEntity<User> updatePreferences(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody Map<String, Object> preferences) {
        return ResponseEntity.ok(userService.updatePreferences(principal.getId(), preferences));
    }

    // ---------------- LINKED DEVICES & SESSIONS ----------------

    @GetMapping("/users/me/devices")
    public ResponseEntity<List<AuthDto.DeviceSessionDto>> getLinkedDevices(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestHeader(value = "X-Session-Refresh-Token", required = false) String currentRefreshToken) {
        return ResponseEntity.ok(authService.getUserDeviceSessions(principal.getId(), currentRefreshToken));
    }

    @PostMapping("/users/me/devices/{deviceId}/revoke")
    public ResponseEntity<Void> revokeDevice(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String deviceId) {
        authService.revokeDevice(principal.getId(), deviceId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/users/me/sessions/revoke-others")
    public ResponseEntity<Void> revokeOtherSessions(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestHeader(value = "X-Session-Refresh-Token", required = false) String currentRefreshToken) {
        authService.revokeOtherSessions(principal.getId(), currentRefreshToken);
        return ResponseEntity.noContent().build();
    }

    // ---------------- PRIVACY & BLOCKING ----------------

    @PostMapping("/users/me/block/{targetUserId}")
    public ResponseEntity<Void> blockUser(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String targetUserId) {
        userService.blockUser(principal.getId(), targetUserId);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/users/me/block/{targetUserId}")
    public ResponseEntity<Void> unblockUser(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable String targetUserId) {
        userService.unblockUser(principal.getId(), targetUserId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/users/me/blocked")
    public ResponseEntity<List<User>> getBlockedUsers(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(userService.getBlockedUsers(principal.getId()));
    }

    // ---------------- ACCOUNT MANAGEMENT ----------------

    @DeleteMapping({"/me", "/users/me"})
    public ResponseEntity<Void> deleteAccount(@AuthenticationPrincipal UserPrincipal principal) {
        userService.deleteAccount(principal.getId());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/users/search")
    public ResponseEntity<List<User>> searchUsers(@RequestParam(required = false) String q) {
        return ResponseEntity.ok(userService.searchUsers(q));
    }
}
