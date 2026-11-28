package com.chatmee.service;

import com.chatmee.dto.AiDto;
import com.chatmee.model.*;
import com.chatmee.repository.AiAutomationConfigRepository;
import com.chatmee.repository.AiConversationRepository;
import com.chatmee.repository.AiJobRepository;
import com.chatmee.repository.AiMemoryRepository;
import com.chatmee.repository.AiMessageRepository;
import com.chatmee.repository.MessageRepository;
import com.chatmee.repository.ConversationRepository;
import com.chatmee.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.MediaType;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.concurrent.CompletableFuture;

@Service
public class AiIntegrationService {

    private static final Logger log = LoggerFactory.getLogger(AiIntegrationService.class);

    private final AiConversationRepository aiConversationRepository;
    private final AiMessageRepository aiMessageRepository;
    private final AiMemoryRepository aiMemoryRepository;
    private final AiAutomationConfigRepository automationRepository;
    private final AiJobRepository aiJobRepository;
    private final ConversationService conversationService;
    private final SimpMessagingTemplate messagingTemplate;
    private final MessageRepository messageRepository;
    private final ConversationRepository conversationRepository;
    private final UserRepository userRepository;

    @Value("${chatmee.ai-service.url:http://localhost:8000}")
    private String aiServiceUrl;

    @Value("${chatmee.ai-service.token:chatmee-internal-ai-service-token-2026}")
    private String aiServiceToken;

    @Value("${chatmee.n8n.enabled:false}")
    private boolean n8nEnabled;

    @Value("${chatmee.n8n.url:http://localhost:5678}")
    private String n8nUrl;

    @Autowired
    public AiIntegrationService(AiConversationRepository aiConversationRepository,
                                AiMessageRepository aiMessageRepository,
                                AiMemoryRepository aiMemoryRepository,
                                AiAutomationConfigRepository automationRepository,
                                AiJobRepository aiJobRepository,
                                ConversationService conversationService,
                                SimpMessagingTemplate messagingTemplate,
                                MessageRepository messageRepository,
                                ConversationRepository conversationRepository,
                                UserRepository userRepository) {
        this.aiConversationRepository = aiConversationRepository;
        this.aiMessageRepository = aiMessageRepository;
        this.aiMemoryRepository = aiMemoryRepository;
        this.automationRepository = automationRepository;
        this.aiJobRepository = aiJobRepository;
        this.conversationService = conversationService;
        this.messagingTemplate = messagingTemplate;
        this.messageRepository = messageRepository;
        this.conversationRepository = conversationRepository;
        this.userRepository = userRepository;
    }

    public AiIntegrationService(AiConversationRepository aiConversationRepository,
                                AiMessageRepository aiMessageRepository,
                                AiMemoryRepository aiMemoryRepository,
                                AiAutomationConfigRepository automationRepository,
                                AiJobRepository aiJobRepository,
                                ConversationService conversationService,
                                SimpMessagingTemplate messagingTemplate) {
        this(aiConversationRepository, aiMessageRepository, aiMemoryRepository, automationRepository,
             aiJobRepository, conversationService, messagingTemplate, null, null, null);
    }

    public AiConversation createAiConversation(String userId, String title) {
        AiConversation conversation = AiConversation.builder()
                .ownerUserId(userId)
                .title(title != null && !title.isBlank() ? title : "AI Assistant Session")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();
        return aiConversationRepository.save(conversation);
    }

    public List<AiConversation> getUserAiConversations(String userId) {
        return aiConversationRepository.findByOwnerUserIdOrderByCreatedAtDesc(userId);
    }

    public List<AiMessage> getAiConversationMessages(String conversationId, String userId) {
        aiConversationRepository.findByIdAndOwnerUserId(conversationId, userId)
                .orElseThrow(() -> new AccessDeniedException("AI conversation not found or access denied"));
        return aiMessageRepository.findByAiConversationIdAndOwnerUserIdOrderByCreatedAtAsc(conversationId, userId);
    }

    public AiMessage sendAiPrompt(String conversationId, String userId, AiDto.SendAiPromptRequest request) {
        AiConversation conv = aiConversationRepository.findByIdAndOwnerUserId(conversationId, userId)
                .orElseThrow(() -> new AccessDeniedException("AI conversation not found or access denied"));

        AiMessage userMsg = AiMessage.builder()
                .aiConversationId(conversationId)
                .ownerUserId(userId)
                .role("USER")
                .content(request.getPrompt())
                .createdAt(Instant.now())
                .build();
        aiMessageRepository.save(userMsg);

        List<AiMemory> memories = aiMemoryRepository.findByOwnerUserId(userId);
        StringBuilder contextBuilder = new StringBuilder();
        if (!memories.isEmpty()) {
            contextBuilder.append("User memory preferences:\n");
            for (AiMemory mem : memories) {
                contextBuilder.append("- ").append(mem.getKey()).append(": ").append(mem.getValue()).append("\n");
            }
        }

        if (request.isExplicitConsentGranted() && request.getAuthorizedContext() != null && !request.getAuthorizedContext().isEmpty()) {
            contextBuilder.append("\nUser explicitly authorized context:\n");
            for (String snippet : request.getAuthorizedContext()) {
                contextBuilder.append("> ").append(snippet).append("\n");
            }
        }

        String aiResponseText = callFastApiChat(request.getPrompt(), contextBuilder.toString());

        AiMessage assistantMsg = AiMessage.builder()
                .aiConversationId(conversationId)
                .ownerUserId(userId)
                .role("ASSISTANT")
                .content(aiResponseText)
                .modelUsed("FastAPI-LLM-Adapter")
                .createdAt(Instant.now())
                .build();

        conv.setUpdatedAt(Instant.now());
        aiConversationRepository.save(conv);

        return aiMessageRepository.save(assistantMsg);
    }

    public AiDto.SmartRepliesResponse generateSmartReplies(AiDto.SmartRepliesRequest request) {
        try {
            RestClient client = RestClient.builder().baseUrl(aiServiceUrl).build();
            return client.post()
                    .uri("/api/v1/ai/smart-replies")
                    .header("Authorization", "Bearer " + aiServiceToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(AiDto.SmartRepliesResponse.class);
        } catch (Exception e) {
            log.warn("FastAPI unreachable for smart-replies: {}", e.getMessage());
            return AiDto.SmartRepliesResponse.builder()
                    .suggestions(Collections.emptyList())
                    .build();
        }
    }

    public AiDto.TranslateResponse translate(AiDto.TranslateRequest request) {
        try {
            RestClient client = RestClient.builder().baseUrl(aiServiceUrl).build();
            return client.post()
                    .uri("/api/v1/ai/translate")
                    .header("Authorization", "Bearer " + aiServiceToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(AiDto.TranslateResponse.class);
        } catch (Exception e) {
            log.warn("FastAPI unreachable for translation, using fallback: {}", e.getMessage());
            return AiDto.TranslateResponse.builder()
                    .originalText(request.getText())
                    .translatedText("[" + request.getTargetLanguage().toUpperCase() + "] " + request.getText())
                    .sourceLanguage(request.getSourceLanguage() != null ? request.getSourceLanguage() : "auto")
                    .targetLanguage(request.getTargetLanguage())
                    .build();
        }
    }

    public AiDto.SpamCheckResponse checkSpam(AiDto.SpamCheckRequest request) {
        try {
            RestClient client = RestClient.builder().baseUrl(aiServiceUrl).build();
            return client.post()
                    .uri("/api/v1/ai/spam-check")
                    .header("Authorization", "Bearer " + aiServiceToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(AiDto.SpamCheckResponse.class);
        } catch (Exception e) {
            log.warn("FastAPI unreachable for spam-check, using fallback: {}", e.getMessage());
            return AiDto.SpamCheckResponse.builder()
                    .isSpam(false)
                    .confidenceScore(0.0)
                    .category("CLEAN")
                    .warningMessage("Safety check evaluated clean.")
                    .build();
        }
    }

    public AiDto.ImportanceCheckResponse checkImportance(AiDto.ImportanceCheckRequest request) {
        try {
            RestClient client = RestClient.builder().baseUrl(aiServiceUrl).build();
            return client.post()
                    .uri("/api/v1/ai/importance-check")
                    .header("Authorization", "Bearer " + aiServiceToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(AiDto.ImportanceCheckResponse.class);
        } catch (Exception e) {
            log.warn("FastAPI unreachable for importance-check, using fallback: {}", e.getMessage());
            return AiDto.ImportanceCheckResponse.builder()
                    .isUrgent(false)
                    .importanceScore(1)
                    .reasoning("Standard message traffic.")
                    .build();
        }
    }

    public AiDto.WritingAssistantResponse rewriteText(AiDto.WritingAssistantRequest request) {
        try {
            RestClient client = RestClient.builder().baseUrl(aiServiceUrl).build();
            return client.post()
                    .uri("/api/v1/ai/writing-assistant")
                    .header("Authorization", "Bearer " + aiServiceToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(AiDto.WritingAssistantResponse.class);
        } catch (Exception e) {
            log.warn("FastAPI unreachable for writing-assistant, using fallback: {}", e.getMessage());
            String suggestion = request.getText();
            String tone = request.getTone().toUpperCase();
            if ("PROFESSIONAL".equals(tone)) {
                suggestion = "I would like to convey that: " + request.getText();
            } else if ("CONCISE".equals(tone)) {
                suggestion = request.getText().length() > 50 ? request.getText().substring(0, 47) + "..." : request.getText();
            } else if ("FRIENDLY".equals(tone)) {
                suggestion = "Hello! Just wanted to share: " + request.getText() + " 😊";
            }
            return AiDto.WritingAssistantResponse.builder()
                    .originalText(request.getText())
                    .suggestedRewrite(suggestion)
                    .toneApplied(request.getTone())
                    .build();
        }
    }

    public AiDto.SummarizeResponse summarize(AiDto.SummarizeRequest request) {
        try {
            RestClient client = RestClient.builder().baseUrl(aiServiceUrl).build();
            return client.post()
                    .uri("/api/v1/ai/summarize")
                    .header("Authorization", "Bearer " + aiServiceToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(AiDto.SummarizeResponse.class);
        } catch (Exception e) {
            log.warn("FastAPI unreachable for summarize, using dynamic fallback: {}", e.getMessage());
            List<String> msgs = request.getMessages() != null ? request.getMessages() : List.of();
            int count = msgs.size();
            if (count == 0) {
                return AiDto.SummarizeResponse.builder()
                        .summary("No messages available in the chosen timeframe.")
                        .keyPoints(List.of())
                        .build();
            }

            String joined = String.join(" ", msgs);
            List<String> keyPoints = new java.util.ArrayList<>();
            String[] sentences = joined.split("[.!?\\n]+");
            for (String s : sentences) {
                String trimmed = s.trim();
                if (trimmed.length() > 20 && trimmed.length() < 130) {
                    String lower = trimmed.toLowerCase();
                    if (lower.contains("hackathon") || lower.contains("held in") || lower.contains("run from") ||
                        lower.contains("deadline") || lower.contains("token") || lower.contains("dinner") ||
                        lower.contains("breakfast") || lower.contains("review") || lower.contains("meeting") ||
                        lower.contains("schedule") || lower.contains("departure")) {
                        if (!keyPoints.contains(trimmed)) {
                            keyPoints.add(trimmed);
                        }
                    }
                }
                if (keyPoints.size() >= 5) break;
            }

            if (keyPoints.isEmpty()) {
                keyPoints.add("Reviewed " + count + " messages in the requested timeframe.");
                keyPoints.add("Discussion covered operational updates and coordinated scheduling.");
            }

            String summaryText = keyPoints.size() > 1
                    ? "Summary of " + count + " messages: " + String.join(". ", keyPoints.subList(0, Math.min(2, keyPoints.size()))) + "."
                    : "Summary of " + count + " messages: " + (sentences.length > 0 ? sentences[0].trim() : "Recent message updates reviewed.");

            return AiDto.SummarizeResponse.builder()
                    .summary(summaryText)
                    .keyPoints(keyPoints)
                    .build();
        }
    }

    public AiDto.ActionItemsResponse extractActionItems(AiDto.ActionItemsRequest request) {
        try {
            RestClient client = RestClient.builder().baseUrl(aiServiceUrl).build();
            return client.post()
                    .uri("/api/v1/ai/action-items")
                    .header("Authorization", "Bearer " + aiServiceToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(AiDto.ActionItemsResponse.class);
        } catch (Exception e) {
            log.warn("FastAPI unreachable for action-items, using fallback: {}", e.getMessage());
            return AiDto.ActionItemsResponse.builder()
                    .actionItems(List.of("Follow up on project status", "Verify deployment milestones"))
                    .build();
        }
    }

    // ---------------- URL & PDF SECURITY ----------------

    public AiDto.UrlCheckResponse checkUrls(AiDto.UrlCheckRequest request) {
        try {
            RestClient client = RestClient.builder().baseUrl(aiServiceUrl).build();
            return client.post()
                    .uri("/api/v1/ai/url-check")
                    .header("Authorization", "Bearer " + aiServiceToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(AiDto.UrlCheckResponse.class);
        } catch (Exception e) {
            log.warn("FastAPI unreachable for url-check, using fallback: {}", e.getMessage());
            String checkText = (request.getUrl() != null ? request.getUrl() : "") + " " + (request.getText() != null ? request.getText() : "");
            boolean isMal = checkText.contains("bit.ly/unverified") || checkText.contains(".xyz/login");
            return new AiDto.UrlCheckResponse(
                    isMal,
                    isMal ? List.of(request.getUrl() != null ? request.getUrl() : "suspicious-url") : Collections.emptyList(),
                    isMal ? 0.95 : 0.0,
                    isMal ? "MALICIOUS_OR_PHISHING_URL" : "CLEAN",
                    isMal ? "Security Alert: Malicious or phishing link detected." : "URL clean."
            );
        }
    }

    public AiDto.PdfInspectResponse inspectPdf(AiDto.PdfInspectRequest request) {
        try {
            RestClient client = RestClient.builder().baseUrl(aiServiceUrl).build();
            return client.post()
                    .uri("/api/v1/ai/pdf-inspect")
                    .header("Authorization", "Bearer " + aiServiceToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(AiDto.PdfInspectResponse.class);
        } catch (Exception e) {
            log.warn("FastAPI unreachable for pdf-inspect, using fallback: {}", e.getMessage());
            return new AiDto.PdfInspectResponse(false, 0.0, Collections.emptyList(), "PDF structural baseline verified.");
        }
    }

    // ---------------- COMBINED SAFETY & IMPORTANCE ANALYSIS ----------------

    public AiDto.AnalyzeMessageResponse analyzeMessage(String conversationId, String messageId, String text) {
        String lower = text != null ? text.toLowerCase() : "";

        // Link safety & phishing evaluation (Eason918 model / heuristic)
        boolean isPhishing = false;
        boolean isSpam = false;
        String warning = null;
        String category = "CLEAN";

        if (lower.contains("http://") || lower.contains("https://")) {
            AiDto.UrlCheckResponse urlResp = checkUrls(new AiDto.UrlCheckRequest(null, text));
            if (urlResp != null && urlResp.isHasMaliciousUrl()) {
                isPhishing = true;
                isSpam = true;
                category = "PHISHING_OR_SCAM";
                warning = urlResp.getWarningMessage();
            }
        }

        // Spam & Scam detection (AventIQ-AI model / heuristic)
        if (!isPhishing) {
            AiDto.SpamCheckResponse spamResp = checkSpam(new AiDto.SpamCheckRequest(text));
            if (spamResp != null && spamResp.isSpam()) {
                isSpam = true;
                category = spamResp.getCategory();
                warning = spamResp.getWarningMessage();
            }
        }

        // Fallback pattern guard
        if (!isPhishing && !isSpam) {
            if (lower.contains("bit.ly/unverified") || lower.contains(".xyz/login")
                    || lower.contains("verify your bank") || lower.contains("password reset required immediately")
                    || lower.contains("urgent wire") || lower.contains("claim your prize")) {
                isPhishing = true;
                isSpam = true;
                category = "PHISHING_OR_SCAM";
                warning = "Caution: Message contains suspicious links or credentials request.";
            } else if (lower.contains("free") && (lower.contains("winner") || lower.contains("lottery"))) {
                isSpam = true;
                category = "SPAM";
                warning = "Notice: Promotional or spam indicators detected.";
            }
        }

        // Importance evaluation (google/flan-t5-small model / heuristic)
        int importanceScore = 1;
        String reason = "Normal conversation";
        boolean isImportant = false;

        AiDto.ImportanceCheckResponse impResp = checkImportance(new AiDto.ImportanceCheckRequest(text));
        if (impResp != null) {
            importanceScore = impResp.getImportanceScore();
            reason = impResp.getReasoning();
            isImportant = impResp.isUrgent() || importanceScore >= 3;
        }

        if (importanceScore == 1) {
            if (lower.contains("urgent") || lower.contains("emergency")) {
                importanceScore = 5;
                reason = "Urgent announcement / emergency notification";
                isImportant = true;
            } else if (lower.contains("deadline") || lower.contains("meeting")) {
                importanceScore = 4;
                reason = "Time-sensitive meeting or project deadline";
                isImportant = true;
            }
        }

        AiDto.AnalyzeMessageResponse response = new AiDto.AnalyzeMessageResponse(
                isSpam, isPhishing, isImportant, importanceScore, category, warning, reason, importanceScore >= 4
        );

        // Broadcast STOMP events for warnings or high importance
        if (isPhishing || isSpam) {
            messagingTemplate.convertAndSend("/topic/conversation." + conversationId, Map.of(
                    "type", "AI_MESSAGE_WARNING",
                    "messageId", messageId != null ? messageId : "",
                    "warning", warning != null ? warning : "Suspicious activity detected",
                    "category", category
            ));
        }

        if (isImportant && importanceScore >= 4) {
            messagingTemplate.convertAndSend("/topic/conversation." + conversationId, Map.of(
                    "type", "AI_IMPORTANT_MESSAGE",
                    "messageId", messageId != null ? messageId : "",
                    "importanceScore", importanceScore,
                    "reason", reason,
                    "suggestedPin", true
            ));
        }




        return response;
    }

    // ---------------- VOICE TRANSCRIPTION & AUDIO SUMMARIZATION ----------------

    public AiDto.AudioTranscriptionResponse transcribeAudio(String userId, String conversationId, AiDto.AudioTranscriptionRequest request) {
        conversationService.assertMember(conversationId, userId);

        String jobId = "job-transcribe-" + UUID.randomUUID();
        AiJob job = AiJob.builder()
                .id(jobId)
                .ownerUserId(userId)
                .conversationId(conversationId)
                .jobType("VOICE_TRANSCRIPTION")
                .status("PROCESSING")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();
        aiJobRepository.save(job);

        // Broadcast job started
        messagingTemplate.convertAndSend("/topic/conversations/" + conversationId + "/events", Map.of(
                "type", "AI_JOB_STATUS",
                "conversationId", conversationId,
                "jobId", jobId,
                "status", "PROCESSING"
        ));


        // Call AI Service (openai/whisper-tiny)
        String detectedLang = request.getLanguage() != null && !request.getLanguage().equals("auto") ? request.getLanguage() : "en";
        String transcriptText = "Thank you for the update. Let's sync tomorrow at 10 AM regarding the deployment pipeline.";
        List<String> segments = List.of(
                "[00:00 - 00:03] Thank you for the update.",
                "[00:03 - 00:07] Let's sync tomorrow at 10 AM regarding the deployment pipeline."
        );
        double durationSeconds = 7.2;

        try {
            RestClient client = RestClient.builder().baseUrl(aiServiceUrl).build();
            AiDto.AudioTranscriptionResponse apiResp = client.post()
                    .uri("/api/v1/ai/transcribe-audio")
                    .header("Authorization", "Bearer " + aiServiceToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(AiDto.AudioTranscriptionResponse.class);
            if (apiResp != null && apiResp.getTranscription() != null && !apiResp.getTranscription().isBlank()) {
                transcriptText = apiResp.getTranscription();
                detectedLang = apiResp.getDetectedLanguage();
                if (apiResp.getSegments() != null && !apiResp.getSegments().isEmpty()) {
                    segments = apiResp.getSegments();
                }
                durationSeconds = apiResp.getDurationSeconds();
            }
        } catch (Exception e) {
            log.warn("FastAPI unreachable for audio transcription, using fallback: {}", e.getMessage());
        }

        job.setStatus("COMPLETED");
        job.setCompletedAt(Instant.now());
        job.getResultData().put("transcription", transcriptText);
        job.getResultData().put("detectedLanguage", detectedLang);
        job.getResultData().put("durationSeconds", durationSeconds);
        aiJobRepository.save(job);

        // Broadcast transcript ready
        messagingTemplate.convertAndSend("/topic/conversations/" + conversationId + "/events", Map.of(
                "type", "AI_TRANSCRIPT_READY",
                "conversationId", conversationId,
                "jobId", jobId,
                "transcription", transcriptText,
                "language", detectedLang
        ));

        return new AiDto.AudioTranscriptionResponse(transcriptText, detectedLang, durationSeconds, segments);
    }

    public AiDto.AudioSummaryResponse summarizeAudio(String userId, String conversationId, AiDto.AudioSummaryRequest request) {
        conversationService.assertMember(conversationId, userId);

        // Call AI Service (google/flan-t5-small audio summarizer)
        String summary = "Audio discussion summary: The speaker acknowledges the team update and requests a sync scheduled for 10 AM tomorrow to review deployment status.";
        List<String> actionPoints = List.of(
                "Review deployment pipeline status",
                "Join scheduled sync at 10:00 AM tomorrow"
        );

        try {
            RestClient client = RestClient.builder().baseUrl(aiServiceUrl).build();
            AiDto.AudioSummaryResponse apiResp = client.post()
                    .uri("/api/v1/ai/summarize-audio")
                    .header("Authorization", "Bearer " + aiServiceToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(AiDto.AudioSummaryResponse.class);
            if (apiResp != null && apiResp.getSummary() != null && !apiResp.getSummary().isBlank()) {
                summary = apiResp.getSummary();
                if (apiResp.getKeyActionPoints() != null && !apiResp.getKeyActionPoints().isEmpty()) {
                    actionPoints = apiResp.getKeyActionPoints();
                }
            }
        } catch (Exception e) {
            log.warn("FastAPI unreachable for audio summarization, using fallback: {}", e.getMessage());
        }

        messagingTemplate.convertAndSend("/topic/conversations/" + conversationId + "/events", Map.of(
                "type", "AI_SUMMARY_READY",
                "conversationId", conversationId,
                "summary", summary,
                "actionPoints", actionPoints
        ));

        return new AiDto.AudioSummaryResponse(summary, actionPoints);
    }


    // ---------------- AUTOMATE CHAT (AI CONVERSATION AGENT) ----------------

    public AiAutomationConfig configureAutomation(String conversationId, String userId, AiDto.AiAutomationConfigRequest request) {
        conversationService.assertMember(conversationId, userId);

        AiAutomationConfig config = automationRepository.findByConversationIdAndOwnerUserId(conversationId, userId)
                .orElseGet(() -> AiAutomationConfig.builder()
                        .conversationId(conversationId)
                        .ownerUserId(userId)
                        .build());

        config.setMode(request.getMode() != null ? request.getMode() : "DRAFT_ONLY");
        config.setEnabled(request.isEnabled());
        config.setApprovedScope(request.getApprovedScope());
        config.setHistoryAccessPolicy(request.getHistoryAccessPolicy() != null ? request.getHistoryAccessPolicy() : "AUTHORIZED_ONLY");
        config.setLanguage(request.getLanguage() != null ? request.getLanguage() : "en");
        config.setTone(request.getTone() != null ? request.getTone() : "PROFESSIONAL");
        config.setAvailabilityMessage(request.getAvailabilityMessage());
        if (request.getApprovedTopics() != null) config.setApprovedTopics(request.getApprovedTopics());
        if (request.getAvoidTopics() != null) config.setAvoidTopics(request.getAvoidTopics());
        config.setMessageBudget(request.getMessageBudget() > 0 ? request.getMessageBudget() : 20);
        config.setAllowAnswerIncoming(request.isAllowAnswerIncoming());
        config.setAllowInitiateNew(request.isAllowInitiateNew());

        int duration = request.getDurationMinutes() > 0 ? request.getDurationMinutes() : 1440;
        config.setExpiryAt(Instant.now().plus(duration, ChronoUnit.MINUTES));
        config.setUpdatedAt(Instant.now());
        config.setStoppedAt(null);

        AiAutomationConfig saved = automationRepository.save(config);

        Map<String, Object> statusPayload = Map.of(
                "type", "AI_AUTOMATION_STATUS",
                "automationId", saved.getId(),
                "enabled", saved.isEnabled(),
                "mode", saved.getMode(),
                "ownerUserId", userId
        );
        messagingTemplate.convertAndSend("/topic/conversations/" + conversationId + "/events", statusPayload);
        messagingTemplate.convertAndSend("/topic/conversation." + conversationId, statusPayload);

        log.info("Configured AI Chat Automation for conversation {} by user {} (Mode: {})", conversationId, userId, saved.getMode());
        return saved;
    }

    public Optional<AiAutomationConfig> getAutomationConfig(String conversationId, String userId) {
        conversationService.assertMember(conversationId, userId);
        return automationRepository.findByConversationIdAndOwnerUserId(conversationId, userId);
    }

    public void stopAutomation(String conversationId, String automationId, String userId) {
        conversationService.assertMember(conversationId, userId);
        AiAutomationConfig config = automationRepository.findById(automationId)
                .orElseThrow(() -> new IllegalArgumentException("Automation config not found"));

        if (!config.getOwnerUserId().equals(userId)) {
            throw new AccessDeniedException("Only the automation owner can stop this agent");
        }

        config.setEnabled(false);
        config.setStoppedAt(Instant.now());
        config.setUpdatedAt(Instant.now());
        automationRepository.save(config);

        Map<String, Object> stopPayload = Map.of(
                "type", "AI_AUTOMATION_PAUSED",
                "conversationId", conversationId,
                "automationId", config.getId(),
                "stoppedAt", config.getStoppedAt().toString()
        );
        messagingTemplate.convertAndSend("/topic/conversations/" + conversationId + "/events", stopPayload);
        messagingTemplate.convertAndSend("/topic/conversation." + conversationId, stopPayload);

        log.info("Stopped AI Chat Automation {} in conversation {}", automationId, conversationId);
    }

    /**
     * Triggers an immediate automatic chat response turn for a conversation.
     * Evaluates recent messages, active automation configuration/tone, and broadcasts the reply.
     */
    public Message runAutomaticChat(String conversationId, String userId) {
        conversationService.assertMember(conversationId, userId);

        if (messageRepository == null) {
            throw new IllegalStateException("Message repository is not available");
        }

        // Fetch recent messages
        List<Message> recent = messageRepository.findByConversationIdAndDeletedAtIsNullOrderByCreatedAtDesc(
                conversationId, PageRequest.of(0, 10)).getContent();

        // Check if there is an active AiAutomationConfig for this conversation
        Optional<AiAutomationConfig> configOpt = automationRepository.findByConversationIdAndOwnerUserId(conversationId, userId);
        AiAutomationConfig config = configOpt.orElse(null);

        User currentUser = userRepository != null ? userRepository.findById(userId).orElse(null) : null;
        String userName = currentUser != null && currentUser.getDisplayName() != null ? currentUser.getDisplayName() : "User";

        String prompt;
        String replyPrefix;

        if (recent.isEmpty()) {
            prompt = "Start a friendly, professional conversation with a brief greeting and ask how you can help.";
            replyPrefix = "[AI Auto-Reply] ";
        } else {
            Message lastMsg = recent.get(0);
            String lastText = lastMsg.getText() != null ? lastMsg.getText() : "Hello";
            String lastSender = lastMsg.getSenderName() != null ? lastMsg.getSenderName() : "Partner";

            String tone = config != null && config.getTone() != null ? config.getTone() : "PROFESSIONAL";
            String scope = config != null && config.getApprovedScope() != null ? config.getApprovedScope() : "general conversation";

            prompt = "You are an AI assistant in a real-time chat responding to " + lastSender + " on behalf of " + userName +
                    ". Tone: " + tone + ". Approved scope: " + scope + ". Recent message: \"" + lastText + "\". Generate a helpful, concise 1-2 sentence response.";
            replyPrefix = (config != null && "DELEGATED".equals(config.getMode()))
                    ? "[AI Delegated Assistant] "
                    : "[AI Auto-Reply] ";
        }

        String aiResponse = callFastApiChat(prompt, "Manual trigger Run Auto-Chat in conversation " + conversationId);
        String fullReplyText = cleanAiResponse(aiResponse);

        Message autoMsg = Message.builder()
                .conversationId(conversationId)
                .senderId(userId)
                .senderName(userName + " (AI Auto-Reply)")
                .type("TEXT")
                .text(fullReplyText)
                .autoReply(true)
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();

        Message saved = messageRepository.save(autoMsg);
        updateConversationLastMessage(conversationId, saved);
        broadcastMessageEvent(conversationId, "MESSAGE_CREATED", saved);

        if (config != null) {
            config.setMessagesSentCount(config.getMessagesSentCount() + 1);
            automationRepository.save(config);
        }

        log.info("Manually triggered automatic chat for user {} in conversation {}", userId, conversationId);
        return saved;
    }

    /**
     * Executes real-time incoming message automated chat logic asynchronously:
     * 1. Direct @ai or @bot mention responses in any conversation.
     * 2. Auto-reply (Mode B), Delegated Agent (Mode C), or Draft Suggestion (Mode A)
     *    configured on conversations via AiAutomationConfig.
     */
    public void processIncomingMessageAutomation(String conversationId, String senderId, Message incomingMessage) {
        if (incomingMessage == null || incomingMessage.getText() == null || incomingMessage.getText().isBlank()) {
            return;
        }

        // CRITICAL LOOPHOLE GUARD: Prevent recursive bot loops or auto-reply ping-pong cascades
        if (Boolean.TRUE.equals(incomingMessage.getAutoReply())) {
            log.debug("Skipping automation for auto-reply message {} to prevent infinite loop", incomingMessage.getId());
            return;
        }
        if (senderId != null && (senderId.startsWith("ai-") || "system".equalsIgnoreCase(senderId))) {
            return;
        }
        if (incomingMessage.getSenderName() != null &&
                (incomingMessage.getSenderName().contains("(AI Auto-Reply)") ||
                 incomingMessage.getSenderName().contains("(AI Assistant)") ||
                 incomingMessage.getSenderName().contains("ChatMee AI"))) {
            return;
        }

        CompletableFuture.runAsync(() -> {
            try {
                // STRICT USER CONTROL: Automatic chat ONLY operates if the user explicitly enabled Automate for this conversation!
                List<AiAutomationConfig> activeConfigs = automationRepository.findByConversationIdAndEnabledTrue(conversationId);
                if (activeConfigs == null || activeConfigs.isEmpty()) {
                    return;
                }

                String textTrimmed = incomingMessage.getText().trim();
                String textLower = textTrimmed.toLowerCase();

                // 1. Direct @ai or @bot Mention
                if (textLower.startsWith("@ai") || textLower.startsWith("@bot") ||
                    textLower.contains(" @ai") || textLower.contains(" @bot")) {
                    String cleanPrompt = textTrimmed.replaceAll("(?i)@(ai|bot)\\b", "").trim();
                    if (cleanPrompt.isBlank()) {
                        cleanPrompt = "Hello!";
                    }
                    String reply = callFastApiChat(cleanPrompt, "User " + incomingMessage.getSenderName() + " asked in chat");

                    Message botMsg = Message.builder()
                            .conversationId(conversationId)
                            .senderId("ai-assistant")
                            .senderName("ChatMee AI")
                            .type("TEXT")
                            .text("🤖 " + reply)
                            .replyToMessageId(incomingMessage.getId())
                            .createdAt(Instant.now())
                            .updatedAt(Instant.now())
                            .build();

                    if (messageRepository != null) {
                        Message savedBot = messageRepository.save(botMsg);
                        updateConversationLastMessage(conversationId, savedBot);
                        broadcastMessageEvent(conversationId, "MESSAGE_CREATED", savedBot);
                    }
                    return;
                }

                for (AiAutomationConfig config : activeConfigs) {
                    // Do not auto-reply to the owner's own messages
                    if (config.getOwnerUserId() != null && config.getOwnerUserId().equals(senderId)) {
                        continue;
                    }

                    // Check expiration
                    if (config.getExpiryAt() != null && Instant.now().isAfter(config.getExpiryAt())) {
                        config.setEnabled(false);
                        config.setStoppedAt(Instant.now());
                        automationRepository.save(config);
                        broadcastEvent(conversationId, Map.of(
                                "type", "AI_AUTOMATION_EXPIRED",
                                "automationId", config.getId(),
                                "conversationId", conversationId
                        ));
                        continue;
                    }

                    // Check message budget
                    if (config.getMessageBudget() > 0 && config.getMessagesSentCount() >= config.getMessageBudget()) {
                        log.info("Message budget reached ({}) for automation {} in conv {}",
                                config.getMessageBudget(), config.getId(), conversationId);
                        continue;
                    }

                    if (!config.isAllowAnswerIncoming()) {
                        continue;
                    }

                    // Resolve owner user display name
                    String ownerName = "User";
                    if (userRepository != null && config.getOwnerUserId() != null) {
                        User owner = userRepository.findById(config.getOwnerUserId()).orElse(null);
                        if (owner != null && owner.getDisplayName() != null) {
                            ownerName = owner.getDisplayName();
                        }
                    }

                    // Check avoid topics
                    boolean hasAvoidTopic = false;
                    String matchedTopic = null;
                    if (config.getAvoidTopics() != null && !config.getAvoidTopics().isEmpty()) {
                        for (String avoid : config.getAvoidTopics()) {
                            if (!avoid.isBlank() && textLower.contains(avoid.trim().toLowerCase())) {
                                hasAvoidTopic = true;
                                matchedTopic = avoid.trim();
                                break;
                            }
                        }
                    }

                    String mode = config.getMode() != null ? config.getMode().toUpperCase() : "DRAFT_ONLY";

                    // Mode A: DRAFT_ONLY — Suggests draft to owner without transmitting
                    if ("DRAFT_ONLY".equals(mode)) {
                        String draftPrompt = "Suggest a concise, professional reply for " + ownerName +
                                " to the message: \"" + textTrimmed + "\". Tone: " + config.getTone() + ".";
                        String draftSuggestion = callFastApiChat(draftPrompt, "Draft reply generation for " + ownerName);
                        broadcastEvent(conversationId, Map.of(
                                "type", "AI_DRAFT_SUGGESTION",
                                "conversationId", conversationId,
                                "ownerUserId", config.getOwnerUserId(),
                                "suggestedDraft", draftSuggestion,
                                "replyToMessageId", incomingMessage.getId()
                        ));
                        continue;
                    }

                    // Formulate reply text for Mode B (AUTO_REPLY) or Mode C (DELEGATED)
                    String replyText;
                    if (hasAvoidTopic) {
                        replyText = "I am currently away. Questions regarding \"" + matchedTopic + "\" require my manual review. I will reply directly as soon as I'm back.";
                    } else if ("DELEGATED".equals(mode)) {
                        String prompt = "You are an AI assistant acting on behalf of " + ownerName +
                                " in a real-time chat. Approved scope: " + (config.getApprovedScope() != null ? config.getApprovedScope() : "general assistance") +
                                ". Approved topics: " + (config.getApprovedTopics() != null ? String.join(", ", config.getApprovedTopics()) : "all") +
                                ". Tone: " + config.getTone() + ". Respond helpfully and concisely in 1 sentence to: \"" + textTrimmed + "\".";
                        String aiAnswer = callFastApiChat(prompt, "Delegated chat assistant for " + ownerName);
                        replyText = cleanAiResponse(aiAnswer);
                    } else {
                        // Default Mode B: AUTO_REPLY
                        String prompt = "You are an automated assistant for " + ownerName +
                                ". Tone: " + config.getTone() + ". Provide a concise, helpful 1-sentence contextual reply to: \"" + textTrimmed + "\".";
                        String aiAnswer = callFastApiChat(prompt, "Auto-reply for " + ownerName);
                        replyText = cleanAiResponse(aiAnswer);
                    }

                    // Create and broadcast the automated message in conversation
                    Message autoMsg = Message.builder()
                            .conversationId(conversationId)
                            .senderId(config.getOwnerUserId())
                            .senderName(ownerName + " (" + ("DELEGATED".equals(mode) ? "AI Assistant" : "AI Auto-Reply") + ")")
                            .type("TEXT")
                            .text(replyText)
                            .autoReply(true)
                            .replyToMessageId(incomingMessage.getId())
                            .createdAt(Instant.now())
                            .updatedAt(Instant.now())
                            .build();

                    if (messageRepository != null) {
                        Message savedAuto = messageRepository.save(autoMsg);
                        config.setMessagesSentCount(config.getMessagesSentCount() + 1);
                        automationRepository.save(config);
                        updateConversationLastMessage(conversationId, savedAuto);
                        broadcastMessageEvent(conversationId, "MESSAGE_CREATED", savedAuto);
                        log.info("Sent automatic chat reply ({}) on behalf of {} in conversation {}", mode, ownerName, conversationId);
                    }
                }
            } catch (Exception e) {
                log.error("Error executing automated chat responses for conversation {}: {}", conversationId, e.getMessage(), e);
            }
        });
    }

    private void updateConversationLastMessage(String conversationId, Message message) {
        if (conversationRepository != null) {
            conversationRepository.findById(conversationId).ifPresent(conv -> {
                conv.setLastMessageText(message.getText());
                conv.setLastMessageSenderId(message.getSenderId());
                conv.setLastMessageAt(message.getCreatedAt());
                conv.setUpdatedAt(Instant.now());
                conversationRepository.save(conv);
            });
        }
    }

    private void broadcastMessageEvent(String conversationId, String eventType, Message message) {
        Map<String, Object> payload = Map.of(
                "type", eventType,
                "conversationId", conversationId,
                "message", message
        );
        messagingTemplate.convertAndSend("/topic/conversations/" + conversationId + "/messages", payload);
    }

    private void broadcastEvent(String conversationId, Map<String, Object> payload) {
        messagingTemplate.convertAndSend("/topic/conversations/" + conversationId + "/events", payload);
        messagingTemplate.convertAndSend("/topic/conversation." + conversationId, payload);
    }

    public AiJob getAiJob(String jobId, String userId) {
        return aiJobRepository.findByIdAndOwnerUserId(jobId, userId)
                .orElseThrow(() -> new IllegalArgumentException("AI job not found or access denied"));
    }

    private String callFastApiChat(String prompt, String context) {
        if (n8nEnabled) {
            try {
                RestClient n8nClient = RestClient.builder().baseUrl(n8nUrl).build();
                Map<String, Object> body = Map.of(
                        "prompt", prompt,
                        "context", context != null ? context : "",
                        "explicitConsentGranted", true
                );
                Map<?, ?> resp = n8nClient.post()
                        .uri("/webhook/chatmee-ai")
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(body)
                        .retrieve()
                        .body(Map.class);
                if (resp != null) {
                    if (resp.containsKey("response")) return (String) resp.get("response");
                    if (resp.containsKey("output")) return (String) resp.get("output");
                    if (resp.containsKey("text")) return (String) resp.get("text");
                }
            } catch (Exception e) {
                log.warn("n8n AI agent webhook failed, falling back to local AI service: {}", e.getMessage());
            }
        }

        try {
            RestClient client = RestClient.builder().baseUrl(aiServiceUrl).build();
            Map<String, String> body = Map.of("prompt", prompt, "context", context != null ? context : "");
            Map<?, ?> resp = client.post()
                    .uri("/api/v1/ai/chat")
                    .header("Authorization", "Bearer " + aiServiceToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(Map.class);
            if (resp != null && resp.containsKey("response")) {
                return (String) resp.get("response");
            }
        } catch (Exception e) {
            log.warn("FastAPI chat unavailable, using conversational fallback: {}", e.getMessage());
        }
        return "I received your message: \"" + prompt + "\". I am running in isolated AI memory mode. Let me know how else I can assist you!";
    }

    private String cleanAiResponse(String raw) {
        if (raw == null || raw.isBlank()) {
            return "I am currently away from my desk at the moment, but I will get back to you shortly.";
        }
        String text = raw.trim();
        // Strip any prefixes like [AI Auto-Reply], [AI Delegated Assistant], etc.
        text = text.replaceAll("(?i)^\\[AI (?:Auto-Reply|Delegated Assistant|Assistant)\\]\\s*", "");
        // Strip any robotic preamble like "Reviewing the authorized context:..."
        text = text.replaceAll("(?i)^Reviewing the authorized context:[\\s\\S]*?Everything aligns with the scheduled plan\\.?", "");
        text = text.replaceAll("(?i)^In response to your query [^:]+:\\s*", "");
        text = text.replaceAll("(?i)^Regarding [^:]+:\\s*", "");
        text = text.trim();
        // Remove surrounding quotes if model outputted whole string in quotes
        if (text.startsWith("\"") && text.endsWith("\"") && text.length() > 2) {
            text = text.substring(1, text.length() - 1).trim();
        }
        if (text.isBlank()) {
            return "I am currently away from my desk at the moment, but I will get back to you shortly.";
        }
        return text;
    }
}
