package com.chatmee.service;

import com.chatmee.dto.CollaborationDto;
import com.chatmee.dto.MessageDto;
import com.chatmee.model.Conversation;
import com.chatmee.model.Message;
import com.chatmee.model.Report;
import com.chatmee.model.ScheduledMessage;
import com.chatmee.model.TaskReminder;
import com.chatmee.repository.ConversationRepository;
import com.chatmee.repository.MessageRepository;
import com.chatmee.repository.ReportRepository;
import com.chatmee.repository.ScheduledMessageRepository;
import com.chatmee.repository.TaskReminderRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;

@Service
public class CollaborationService {

    private static final Logger log = LoggerFactory.getLogger(CollaborationService.class);

    private final TaskReminderRepository taskRepository;
    private final ScheduledMessageRepository scheduledMessageRepository;
    private final ReportRepository reportRepository;
    private final ConversationRepository conversationRepository;
    private final MessageRepository messageRepository;
    private final ConversationService conversationService;
    private final MessageService messageService;

    public CollaborationService(TaskReminderRepository taskRepository,
                                ScheduledMessageRepository scheduledMessageRepository,
                                ReportRepository reportRepository,
                                ConversationRepository conversationRepository,
                                MessageRepository messageRepository,
                                ConversationService conversationService,
                                MessageService messageService) {
        this.taskRepository = taskRepository;
        this.scheduledMessageRepository = scheduledMessageRepository;
        this.reportRepository = reportRepository;
        this.conversationRepository = conversationRepository;
        this.messageRepository = messageRepository;
        this.conversationService = conversationService;
        this.messageService = messageService;
    }

    public TaskReminder createTask(String userId, CollaborationDto.CreateTaskRequest request) {
        if (request.getSourceConversationId() != null) {
            conversationService.assertMember(request.getSourceConversationId(), userId);
        }

        TaskReminder task = TaskReminder.builder()
                .ownerId(userId)
                .title(request.getTitle())
                .description(request.getDescription())
                .sourceConversationId(request.getSourceConversationId())
                .sourceMessageId(request.getSourceMessageId())
                .dueAt(request.getDueAt())
                .status("PENDING")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();

        return taskRepository.save(task);
    }

    public List<TaskReminder> getUserTasks(String userId) {
        return taskRepository.findByOwnerIdOrderByCreatedAtDesc(userId);
    }

    public TaskReminder updateTaskStatus(String taskId, String userId, String status) {
        TaskReminder task = taskRepository.findById(taskId)
                .orElseThrow(() -> new IllegalArgumentException("Task not found"));

        if (!task.getOwnerId().equals(userId)) {
            throw new AccessDeniedException("Unauthorized to modify this task");
        }

        task.setStatus(status.toUpperCase());
        task.setUpdatedAt(Instant.now());
        return taskRepository.save(task);
    }

    public ScheduledMessage scheduleMessage(String userId, CollaborationDto.ScheduleMessageRequest request) {
        conversationService.assertMember(request.getConversationId(), userId);

        ScheduledMessage scheduled = ScheduledMessage.builder()
                .ownerId(userId)
                .conversationId(request.getConversationId())
                .text(request.getText())
                .scheduledAt(request.getScheduledAt())
                .status("SCHEDULED")
                .idempotencyKey(request.getIdempotencyKey() != null ? request.getIdempotencyKey() : UUID.randomUUID().toString())
                .createdAt(Instant.now())
                .build();

        return scheduledMessageRepository.save(scheduled);
    }

    public List<ScheduledMessage> getUserScheduledMessages(String userId) {
        return scheduledMessageRepository.findByOwnerIdOrderByScheduledAtDesc(userId);
    }

    public void cancelScheduledMessage(String scheduledMessageId, String userId) {
        ScheduledMessage msg = scheduledMessageRepository.findById(scheduledMessageId)
                .orElseThrow(() -> new IllegalArgumentException("Scheduled message not found"));

        if (!msg.getOwnerId().equals(userId)) {
            throw new AccessDeniedException("Unauthorized to cancel this scheduled message");
        }

        msg.setStatus("CANCELLED");
        scheduledMessageRepository.save(msg);
    }

    @Scheduled(fixedRate = 30000)
    public void processDueScheduledMessages() {
        List<ScheduledMessage> due = scheduledMessageRepository.findByStatusAndScheduledAtLessThanEqual("SCHEDULED", Instant.now());
        for (ScheduledMessage msg : due) {
            try {
                log.info("Dispatching scheduled message ID: {} for user: {}", msg.getId(), msg.getOwnerId());
                MessageDto.SendMessageRequest sendReq = MessageDto.SendMessageRequest.builder()
                        .clientMessageId("scheduled-" + msg.getId())
                        .text(msg.getText())
                        .build();

                messageService.sendMessage(msg.getConversationId(), msg.getOwnerId(), sendReq);
                msg.setStatus("SENT");
                scheduledMessageRepository.save(msg);
            } catch (Exception e) {
                log.error("Failed to send scheduled message {}: {}", msg.getId(), e.getMessage());
                msg.setStatus("FAILED");
                scheduledMessageRepository.save(msg);
            }
        }
    }

    public Report createReport(String userId, CollaborationDto.CreateReportRequest request) {
        Report report = Report.builder()
                .reporterId(userId)
                .targetType(request.getTargetType().toUpperCase())
                .targetId(request.getTargetId())
                .reason(request.getReason())
                .additionalDetails(request.getAdditionalDetails())
                .status("PENDING_REVIEW")
                .createdAt(Instant.now())
                .build();

        return reportRepository.save(report);
    }

    public List<Report> getPendingReports() {
        return reportRepository.findByStatusOrderByCreatedAtDesc("PENDING_REVIEW");
    }

    public Map<String, Object> globalSearch(String userId, String query) {
        if (query == null || query.isBlank()) {
            return Map.of("conversations", List.of(), "messages", List.of());
        }

        List<Conversation> authorizedConversations = conversationService.getUserConversations(userId);
        List<String> convIds = authorizedConversations.stream().map(Conversation::getId).toList();

        List<Conversation> matchingConversations = authorizedConversations.stream()
                .filter(c -> c.getTitle() != null && c.getTitle().toLowerCase().contains(query.toLowerCase()))
                .toList();

        List<Message> matchingMessages = messageRepository.findByConversationIdInAndTextContainingIgnoreCase(convIds, query);

        return Map.of(
                "conversations", matchingConversations,
                "messages", matchingMessages
        );
    }
}
