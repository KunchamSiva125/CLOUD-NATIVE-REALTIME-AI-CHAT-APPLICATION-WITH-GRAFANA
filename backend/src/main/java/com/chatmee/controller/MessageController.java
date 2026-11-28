package com.chatmee.controller;

import com.chatmee.dto.MessageDto;
import com.chatmee.model.Message;
import com.chatmee.security.UserPrincipal;
import com.chatmee.service.MessageService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class MessageController {

    private final MessageService messageService;

    public MessageController(MessageService messageService) {
        this.messageService = messageService;
    }

    @GetMapping("/conversations/{id}/messages")
    public ResponseEntity<Page<Message>> getMessages(
            @PathVariable String id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(messageService.getConversationMessages(id, principal.getId(), page, size));
    }

    @PostMapping("/conversations/{id}/messages")
    public ResponseEntity<Message> sendMessage(
            @PathVariable String id,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody MessageDto.SendMessageRequest request) {
        return ResponseEntity.ok(messageService.sendMessage(id, principal.getId(), request));
    }

    @PatchMapping("/conversations/{id}/messages/{messageId}")
    public ResponseEntity<Message> editMessage(
            @PathVariable String id,
            @PathVariable String messageId,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody MessageDto.EditMessageRequest request) {
        return ResponseEntity.ok(messageService.editMessage(messageId, principal.getId(), request));
    }

    @DeleteMapping("/conversations/{id}/messages/{messageId}")
    public ResponseEntity<Void> deleteMessage(
            @PathVariable String id,
            @PathVariable String messageId,
            @AuthenticationPrincipal UserPrincipal principal) {
        messageService.deleteMessage(messageId, principal.getId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/messages/{messageId}/reactions")
    public ResponseEntity<Message> toggleReaction(
            @PathVariable String messageId,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody MessageDto.ReactionRequest request) {
        return ResponseEntity.ok(messageService.toggleReaction(messageId, principal.getId(), request.getEmoji()));
    }

    @PostMapping("/messages/{messageId}/poll-vote")
    public ResponseEntity<Message> votePoll(
            @PathVariable String messageId,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody MessageDto.PollVoteRequest request) {
        return ResponseEntity.ok(messageService.votePoll(messageId, principal.getId(), request.getOptionIndex()));
    }

    @PostMapping("/conversations/{id}/read-cursor")
    public ResponseEntity<Void> updateReadCursor(
            @PathVariable String id,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody MessageDto.ReadCursorRequest request) {
        messageService.updateReadCursor(id, principal.getId(), request.getMessageId());
        return ResponseEntity.noContent().build();
    }
}
