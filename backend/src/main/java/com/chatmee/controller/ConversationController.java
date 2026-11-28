package com.chatmee.controller;

import com.chatmee.dto.ConversationDto;
import com.chatmee.model.Conversation;
import com.chatmee.model.ConversationMember;
import com.chatmee.security.UserPrincipal;
import com.chatmee.service.ConversationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/conversations")
public class ConversationController {

    private final ConversationService conversationService;

    public ConversationController(ConversationService conversationService) {
        this.conversationService = conversationService;
    }

    @GetMapping
    public ResponseEntity<List<Conversation>> getMyConversations(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(conversationService.getUserConversations(principal.getId()));
    }

    @PostMapping
    public ResponseEntity<Conversation> createConversation(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ConversationDto.CreateConversationRequest request) {
        return ResponseEntity.ok(conversationService.createConversation(principal.getId(), request));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Conversation> getConversation(
            @PathVariable String id,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(conversationService.getConversationById(id, principal.getId()));
    }

    @GetMapping("/{id}/members")
    public ResponseEntity<List<ConversationMember>> getMembers(
            @PathVariable String id,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(conversationService.getConversationMembers(id, principal.getId()));
    }

    @PostMapping("/{id}/members")
    public ResponseEntity<ConversationMember> addMember(
            @PathVariable String id,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ConversationDto.AddMemberRequest request) {
        return ResponseEntity.ok(conversationService.addMember(id, principal.getId(), request));
    }

    @DeleteMapping("/{id}/members/{userId}")
    public ResponseEntity<Void> removeMember(
            @PathVariable String id,
            @PathVariable String userId,
            @AuthenticationPrincipal UserPrincipal principal) {
        conversationService.removeMember(id, principal.getId(), userId);
        return ResponseEntity.noContent().build();
    }
}
