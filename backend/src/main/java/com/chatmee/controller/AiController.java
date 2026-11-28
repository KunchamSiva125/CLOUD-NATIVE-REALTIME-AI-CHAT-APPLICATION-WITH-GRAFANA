package com.chatmee.controller;

import com.chatmee.dto.AiDto;
import com.chatmee.model.AiAutomationConfig;
import com.chatmee.model.AiConversation;
import com.chatmee.model.AiJob;
import com.chatmee.model.AiMessage;
import com.chatmee.security.UserPrincipal;
import com.chatmee.service.AiIntegrationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class AiController {

    private final AiIntegrationService aiService;

    public AiController(AiIntegrationService aiService) {
        this.aiService = aiService;
    }

    // ---------------- GENERAL AI ASSISTANT WORKSPACE ----------------

    @GetMapping("/ai/conversations")
    public ResponseEntity<List<AiConversation>> getAiConversations(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(aiService.getUserAiConversations(principal.getId()));
    }

    @PostMapping("/ai/conversations")
    public ResponseEntity<AiConversation> createAiConversation(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody(required = false) AiDto.CreateAiConversationRequest request) {
        String title = request != null ? request.getTitle() : "AI Assistant Session";
        return ResponseEntity.ok(aiService.createAiConversation(principal.getId(), title));
    }

    @GetMapping("/ai/conversations/{id}/messages")
    public ResponseEntity<List<AiMessage>> getAiMessages(
            @PathVariable String id,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(aiService.getAiConversationMessages(id, principal.getId()));
    }

    @PostMapping("/ai/conversations/{id}/messages")
    public ResponseEntity<AiMessage> sendAiPrompt(
            @PathVariable String id,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AiDto.SendAiPromptRequest request) {
        return ResponseEntity.ok(aiService.sendAiPrompt(id, principal.getId(), request));
    }

    @PostMapping("/ai/smart-replies")
    public ResponseEntity<AiDto.SmartRepliesResponse> getSmartReplies(
            @Valid @RequestBody AiDto.SmartRepliesRequest request) {
        return ResponseEntity.ok(aiService.generateSmartReplies(request));
    }

    @PostMapping("/ai/translate")
    public ResponseEntity<AiDto.TranslateResponse> translate(
            @Valid @RequestBody AiDto.TranslateRequest request) {
        return ResponseEntity.ok(aiService.translate(request));
    }

    @PostMapping("/ai/spam-check")
    public ResponseEntity<AiDto.SpamCheckResponse> checkSpam(
            @Valid @RequestBody AiDto.SpamCheckRequest request) {
        return ResponseEntity.ok(aiService.checkSpam(request));
    }

    @PostMapping("/ai/importance-check")
    public ResponseEntity<AiDto.ImportanceCheckResponse> checkImportance(
            @Valid @RequestBody AiDto.ImportanceCheckRequest request) {
        return ResponseEntity.ok(aiService.checkImportance(request));
    }

    @PostMapping("/ai/writing-assistant")
    public ResponseEntity<AiDto.WritingAssistantResponse> rewriteText(
            @Valid @RequestBody AiDto.WritingAssistantRequest request) {
        return ResponseEntity.ok(aiService.rewriteText(request));
    }

    @PostMapping({ "/ai/summarize", "/ai/summarize-chat" })
    public ResponseEntity<AiDto.SummarizeResponse> summarize(
            @Valid @RequestBody AiDto.SummarizeRequest request) {
        return ResponseEntity.ok(aiService.summarize(request));
    }

    @PostMapping("/ai/action-items")
    public ResponseEntity<AiDto.ActionItemsResponse> extractActionItems(
            @Valid @RequestBody AiDto.ActionItemsRequest request) {
        return ResponseEntity.ok(aiService.extractActionItems(request));
    }

    @PostMapping("/ai/url-check")
    public ResponseEntity<AiDto.UrlCheckResponse> checkUrls(
            @RequestBody AiDto.UrlCheckRequest request) {
        return ResponseEntity.ok(aiService.checkUrls(request));
    }

    @PostMapping("/ai/pdf-inspect")
    public ResponseEntity<AiDto.PdfInspectResponse> inspectPdf(
            @RequestBody AiDto.PdfInspectRequest request) {
        return ResponseEntity.ok(aiService.inspectPdf(request));
    }

    // ---------------- CONVERSATION-SCOPED AI ASSISTANT & AUTOMATION ENDPOINTS
    // ----------------

    @PostMapping("/conversations/{conversationId}/ai/smart-replies")
    public ResponseEntity<AiDto.SmartRepliesResponse> getConversationSmartReplies(
            @PathVariable String conversationId,
            @Valid @RequestBody AiDto.SmartRepliesRequest request) {
        return ResponseEntity.ok(aiService.generateSmartReplies(request));
    }

    @PostMapping("/conversations/{conversationId}/ai/analyze-message")
    public ResponseEntity<AiDto.AnalyzeMessageResponse> analyzeConversationMessage(
            @PathVariable String conversationId,
            @Valid @RequestBody AiDto.AnalyzeMessageRequest request) {
        return ResponseEntity.ok(aiService.analyzeMessage(conversationId, request.getMessageId(), request.getText()));
    }

    @PostMapping("/conversations/{conversationId}/ai/transcribe-audio")
    public ResponseEntity<AiDto.AudioTranscriptionResponse> transcribeAudio(
            @PathVariable String conversationId,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AiDto.AudioTranscriptionRequest request) {
        return ResponseEntity.ok(aiService.transcribeAudio(principal.getId(), conversationId, request));
    }

    @PostMapping("/conversations/{conversationId}/ai/summarize-audio")
    public ResponseEntity<AiDto.AudioSummaryResponse> summarizeAudio(
            @PathVariable String conversationId,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AiDto.AudioSummaryRequest request) {
        return ResponseEntity.ok(aiService.summarizeAudio(principal.getId(), conversationId, request));
    }

    @PostMapping("/conversations/{conversationId}/ai/automations")
    public ResponseEntity<AiAutomationConfig> configureAutomation(
            @PathVariable String conversationId,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AiDto.AiAutomationConfigRequest request) {
        return ResponseEntity.ok(aiService.configureAutomation(conversationId, principal.getId(), request));
    }

    @GetMapping("/conversations/{conversationId}/ai/automations")
    public ResponseEntity<AiAutomationConfig> getAutomation(
            @PathVariable String conversationId,
            @AuthenticationPrincipal UserPrincipal principal) {
        return aiService.getAutomationConfig(conversationId, principal.getId())
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.noContent().build());
    }

    @PatchMapping("/conversations/{conversationId}/ai/automations/{automationId}")
    public ResponseEntity<AiAutomationConfig> updateAutomation(
            @PathVariable String conversationId,
            @PathVariable String automationId,
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AiDto.AiAutomationConfigRequest request) {
        return ResponseEntity.ok(aiService.configureAutomation(conversationId, principal.getId(), request));
    }

    @PostMapping("/conversations/{conversationId}/ai/automations/{automationId}/stop")
    public ResponseEntity<Void> stopAutomation(
            @PathVariable String conversationId,
            @PathVariable String automationId,
            @AuthenticationPrincipal UserPrincipal principal) {
        aiService.stopAutomation(conversationId, automationId, principal.getId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/conversations/{conversationId}/ai/run-automatic-chat")
    public ResponseEntity<com.chatmee.model.Message> runAutomaticChat(
            @PathVariable String conversationId,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(aiService.runAutomaticChat(conversationId, principal.getId()));
    }

    @GetMapping("/conversations/{conversationId}/ai/jobs/{jobId}")
    public ResponseEntity<AiJob> getJobStatus(
            @PathVariable String conversationId,
            @PathVariable String jobId,
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(aiService.getAiJob(jobId, principal.getId()));
    }
}
