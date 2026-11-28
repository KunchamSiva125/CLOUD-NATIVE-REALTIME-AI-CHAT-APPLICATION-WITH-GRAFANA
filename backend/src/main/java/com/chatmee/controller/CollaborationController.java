package com.chatmee.controller;

import com.chatmee.dto.CollaborationDto;
import com.chatmee.model.Report;
import com.chatmee.model.ScheduledMessage;
import com.chatmee.model.TaskReminder;
import com.chatmee.security.UserPrincipal;
import com.chatmee.service.CollaborationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class CollaborationController {

    private final CollaborationService collaborationService;

    public CollaborationController(CollaborationService collaborationService) {
        this.collaborationService = collaborationService;
    }

    @GetMapping("/tasks")
    public ResponseEntity<List<TaskReminder>> getTasks(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(collaborationService.getUserTasks(principal.getId()));
    }

    @PostMapping("/tasks")
    public ResponseEntity<TaskReminder> createTask(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CollaborationDto.CreateTaskRequest request) {
        return ResponseEntity.ok(collaborationService.createTask(principal.getId(), request));
    }

    @PatchMapping("/tasks/{id}")
    public ResponseEntity<TaskReminder> updateTaskStatus(
            @PathVariable String id,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CollaborationDto.UpdateTaskStatusRequest request) {
        return ResponseEntity.ok(collaborationService.updateTaskStatus(id, principal.getId(), request.getStatus()));
    }

    @GetMapping("/scheduled-messages")
    public ResponseEntity<List<ScheduledMessage>> getScheduledMessages(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(collaborationService.getUserScheduledMessages(principal.getId()));
    }

    @PostMapping("/scheduled-messages")
    public ResponseEntity<ScheduledMessage> scheduleMessage(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CollaborationDto.ScheduleMessageRequest request) {
        return ResponseEntity.ok(collaborationService.scheduleMessage(principal.getId(), request));
    }

    @DeleteMapping("/scheduled-messages/{id}")
    public ResponseEntity<Void> cancelScheduledMessage(
            @PathVariable String id,
            @AuthenticationPrincipal UserPrincipal principal) {
        collaborationService.cancelScheduledMessage(id, principal.getId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/reports")
    public ResponseEntity<Report> createReport(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CollaborationDto.CreateReportRequest request) {
        return ResponseEntity.ok(collaborationService.createReport(principal.getId(), request));
    }

    @GetMapping("/reports")
    public ResponseEntity<List<Report>> getReports() {
        return ResponseEntity.ok(collaborationService.getPendingReports());
    }

    @GetMapping("/search")
    public ResponseEntity<Map<String, Object>> search(
            @RequestParam(required = false) String q,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(collaborationService.globalSearch(principal.getId(), q));
    }
}
