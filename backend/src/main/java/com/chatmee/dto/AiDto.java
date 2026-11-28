package com.chatmee.dto;

import jakarta.validation.constraints.NotBlank;

import java.util.ArrayList;
import java.util.List;

public class AiDto {

    public static class CreateAiConversationRequest {
        private String title;

        public CreateAiConversationRequest() {}
        public CreateAiConversationRequest(String title) { this.title = title; }

        public String getTitle() { return title; }
        public void setTitle(String title) { this.title = title; }
    }

    public static class SendAiPromptRequest {
        @NotBlank(message = "Prompt content is required")
        private String prompt;
        private List<String> authorizedContext = new ArrayList<>();
        private boolean explicitConsentGranted = false;

        public SendAiPromptRequest() {}
        public SendAiPromptRequest(String prompt, List<String> authorizedContext, boolean explicitConsentGranted) {
            this.prompt = prompt;
            if (authorizedContext != null) this.authorizedContext = authorizedContext;
            this.explicitConsentGranted = explicitConsentGranted;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private String prompt;
            private List<String> authorizedContext = new ArrayList<>();
            private boolean explicitConsentGranted = false;

            public Builder prompt(String prompt) { this.prompt = prompt; return this; }
            public Builder authorizedContext(List<String> authorizedContext) { this.authorizedContext = authorizedContext; return this; }
            public Builder explicitConsentGranted(boolean explicitConsentGranted) { this.explicitConsentGranted = explicitConsentGranted; return this; }

            public SendAiPromptRequest build() {
                return new SendAiPromptRequest(prompt, authorizedContext, explicitConsentGranted);
            }
        }

        public String getPrompt() { return prompt; }
        public void setPrompt(String prompt) { this.prompt = prompt; }

        public List<String> getAuthorizedContext() { return authorizedContext; }
        public void setAuthorizedContext(List<String> authorizedContext) { this.authorizedContext = authorizedContext; }

        public boolean isExplicitConsentGranted() { return explicitConsentGranted; }
        public void setExplicitConsentGranted(boolean explicitConsentGranted) { this.explicitConsentGranted = explicitConsentGranted; }
    }

    public static class SmartRepliesRequest {
        private List<String> recentMessages = new ArrayList<>();
        private String targetLanguage;

        public SmartRepliesRequest() {}
        public SmartRepliesRequest(List<String> recentMessages, String targetLanguage) {
            if (recentMessages != null) this.recentMessages = recentMessages;
            this.targetLanguage = targetLanguage;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private List<String> recentMessages = new ArrayList<>();
            private String targetLanguage;

            public Builder recentMessages(List<String> recentMessages) { this.recentMessages = recentMessages; return this; }
            public Builder targetLanguage(String targetLanguage) { this.targetLanguage = targetLanguage; return this; }

            public SmartRepliesRequest build() {
                return new SmartRepliesRequest(recentMessages, targetLanguage);
            }
        }

        public List<String> getRecentMessages() { return recentMessages; }
        public void setRecentMessages(List<String> recentMessages) { this.recentMessages = recentMessages; }

        public String getTargetLanguage() { return targetLanguage; }
        public void setTargetLanguage(String targetLanguage) { this.targetLanguage = targetLanguage; }
    }

    public static class SmartRepliesResponse {
        private List<String> suggestions = new ArrayList<>();

        public SmartRepliesResponse() {}
        public SmartRepliesResponse(List<String> suggestions) {
            if (suggestions != null) this.suggestions = suggestions;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private List<String> suggestions = new ArrayList<>();
            public Builder suggestions(List<String> suggestions) { this.suggestions = suggestions; return this; }
            public SmartRepliesResponse build() { return new SmartRepliesResponse(suggestions); }
        }

        public List<String> getSuggestions() { return suggestions; }
        public void setSuggestions(List<String> suggestions) { this.suggestions = suggestions; }
    }

    public static class TranslateRequest {
        @NotBlank(message = "Text is required")
        private String text;

        @NotBlank(message = "Target language is required (e.g., 'es', 'fr', 'de', 'hi')")
        private String targetLanguage;
        private String sourceLanguage;

        public TranslateRequest() {}
        public TranslateRequest(String text, String targetLanguage, String sourceLanguage) {
            this.text = text;
            this.targetLanguage = targetLanguage;
            this.sourceLanguage = sourceLanguage;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private String text;
            private String targetLanguage;
            private String sourceLanguage;

            public Builder text(String text) { this.text = text; return this; }
            public Builder targetLanguage(String targetLanguage) { this.targetLanguage = targetLanguage; return this; }
            public Builder sourceLanguage(String sourceLanguage) { this.sourceLanguage = sourceLanguage; return this; }

            public TranslateRequest build() {
                return new TranslateRequest(text, targetLanguage, sourceLanguage);
            }
        }

        public String getText() { return text; }
        public void setText(String text) { this.text = text; }

        public String getTargetLanguage() { return targetLanguage; }
        public void setTargetLanguage(String targetLanguage) { this.targetLanguage = targetLanguage; }

        public String getSourceLanguage() { return sourceLanguage; }
        public void setSourceLanguage(String sourceLanguage) { this.sourceLanguage = sourceLanguage; }
    }

    public static class TranslateResponse {
        private String originalText;
        private String translatedText;
        private String sourceLanguage;
        private String targetLanguage;

        public TranslateResponse() {}
        public TranslateResponse(String originalText, String translatedText, String sourceLanguage, String targetLanguage) {
            this.originalText = originalText;
            this.translatedText = translatedText;
            this.sourceLanguage = sourceLanguage;
            this.targetLanguage = targetLanguage;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private String originalText;
            private String translatedText;
            private String sourceLanguage;
            private String targetLanguage;

            public Builder originalText(String originalText) { this.originalText = originalText; return this; }
            public Builder translatedText(String translatedText) { this.translatedText = translatedText; return this; }
            public Builder sourceLanguage(String sourceLanguage) { this.sourceLanguage = sourceLanguage; return this; }
            public Builder targetLanguage(String targetLanguage) { this.targetLanguage = targetLanguage; return this; }

            public TranslateResponse build() {
                return new TranslateResponse(originalText, translatedText, sourceLanguage, targetLanguage);
            }
        }

        public String getOriginalText() { return originalText; }
        public void setOriginalText(String originalText) { this.originalText = originalText; }

        public String getTranslatedText() { return translatedText; }
        public void setTranslatedText(String translatedText) { this.translatedText = translatedText; }

        public String getSourceLanguage() { return sourceLanguage; }
        public void setSourceLanguage(String sourceLanguage) { this.sourceLanguage = sourceLanguage; }

        public String getTargetLanguage() { return targetLanguage; }
        public void setTargetLanguage(String targetLanguage) { this.targetLanguage = targetLanguage; }
    }

    public static class SpamCheckRequest {
        @NotBlank(message = "Text is required")
        private String text;

        public SpamCheckRequest() {}
        public SpamCheckRequest(String text) { this.text = text; }

        public String getText() { return text; }
        public void setText(String text) { this.text = text; }
    }

    public static class SpamCheckResponse {
        private boolean isSpam;
        private double confidenceScore;
        private String category;
        private String warningMessage;

        public SpamCheckResponse() {}
        public SpamCheckResponse(boolean isSpam, double confidenceScore, String category, String warningMessage) {
            this.isSpam = isSpam;
            this.confidenceScore = confidenceScore;
            this.category = category;
            this.warningMessage = warningMessage;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private boolean isSpam;
            private double confidenceScore;
            private String category;
            private String warningMessage;

            public Builder isSpam(boolean isSpam) { this.isSpam = isSpam; return this; }
            public Builder confidenceScore(double confidenceScore) { this.confidenceScore = confidenceScore; return this; }
            public Builder category(String category) { this.category = category; return this; }
            public Builder warningMessage(String warningMessage) { this.warningMessage = warningMessage; return this; }

            public SpamCheckResponse build() {
                return new SpamCheckResponse(isSpam, confidenceScore, category, warningMessage);
            }
        }

        public boolean isSpam() { return isSpam; }
        public void setSpam(boolean spam) { isSpam = spam; }

        public double getConfidenceScore() { return confidenceScore; }
        public void setConfidenceScore(double confidenceScore) { this.confidenceScore = confidenceScore; }

        public String getCategory() { return category; }
        public void setCategory(String category) { this.category = category; }

        public String getWarningMessage() { return warningMessage; }
        public void setWarningMessage(String warningMessage) { this.warningMessage = warningMessage; }
    }

    public static class ImportanceCheckRequest {
        @NotBlank(message = "Text is required")
        private String text;

        public ImportanceCheckRequest() {}
        public ImportanceCheckRequest(String text) { this.text = text; }

        public String getText() { return text; }
        public void setText(String text) { this.text = text; }
    }

    public static class ImportanceCheckResponse {
        private boolean isUrgent;
        private int importanceScore;
        private String reasoning;

        public ImportanceCheckResponse() {}
        public ImportanceCheckResponse(boolean isUrgent, int importanceScore, String reasoning) {
            this.isUrgent = isUrgent;
            this.importanceScore = importanceScore;
            this.reasoning = reasoning;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private boolean isUrgent;
            private int importanceScore;
            private String reasoning;

            public Builder isUrgent(boolean isUrgent) { this.isUrgent = isUrgent; return this; }
            public Builder importanceScore(int importanceScore) { this.importanceScore = importanceScore; return this; }
            public Builder reasoning(String reasoning) { this.reasoning = reasoning; return this; }

            public ImportanceCheckResponse build() {
                return new ImportanceCheckResponse(isUrgent, importanceScore, reasoning);
            }
        }

        public boolean isUrgent() { return isUrgent; }
        public void setUrgent(boolean urgent) { isUrgent = urgent; }

        public int getImportanceScore() { return importanceScore; }
        public void setImportanceScore(int importanceScore) { this.importanceScore = importanceScore; }

        public String getReasoning() { return reasoning; }
        public void setReasoning(String reasoning) { this.reasoning = reasoning; }
    }

    public static class WritingAssistantRequest {
        @NotBlank(message = "Text is required")
        private String text;

        @NotBlank(message = "Tone is required")
        private String tone;

        public WritingAssistantRequest() {}
        public WritingAssistantRequest(String text, String tone) {
            this.text = text;
            this.tone = tone;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private String text;
            private String tone;

            public Builder text(String text) { this.text = text; return this; }
            public Builder tone(String tone) { this.tone = tone; return this; }

            public WritingAssistantRequest build() {
                return new WritingAssistantRequest(text, tone);
            }
        }

        public String getText() { return text; }
        public void setText(String text) { this.text = text; }

        public String getTone() { return tone; }
        public void setTone(String tone) { this.tone = tone; }
    }

    public static class WritingAssistantResponse {
        private String originalText;
        private String suggestedRewrite;
        private String toneApplied;

        public WritingAssistantResponse() {}
        public WritingAssistantResponse(String originalText, String suggestedRewrite, String toneApplied) {
            this.originalText = originalText;
            this.suggestedRewrite = suggestedRewrite;
            this.toneApplied = toneApplied;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private String originalText;
            private String suggestedRewrite;
            private String toneApplied;

            public Builder originalText(String originalText) { this.originalText = originalText; return this; }
            public Builder suggestedRewrite(String suggestedRewrite) { this.suggestedRewrite = suggestedRewrite; return this; }
            public Builder toneApplied(String toneApplied) { this.toneApplied = toneApplied; return this; }

            public WritingAssistantResponse build() {
                return new WritingAssistantResponse(originalText, suggestedRewrite, toneApplied);
            }
        }

        public String getOriginalText() { return originalText; }
        public void setOriginalText(String originalText) { this.originalText = originalText; }

        public String getSuggestedRewrite() { return suggestedRewrite; }
        public void setSuggestedRewrite(String suggestedRewrite) { this.suggestedRewrite = suggestedRewrite; }

        public String getToneApplied() { return toneApplied; }
        public void setToneApplied(String toneApplied) { this.toneApplied = toneApplied; }
    }

    public static class SummarizeRequest {
        private List<String> messages = new ArrayList<>();

        public SummarizeRequest() {}
        public SummarizeRequest(List<String> messages) {
            if (messages != null) this.messages = messages;
        }

        public List<String> getMessages() { return messages; }
        public void setMessages(List<String> messages) { this.messages = messages; }
    }

    public static class SummarizeResponse {
        private String summary;
        private List<String> keyPoints = new ArrayList<>();

        public SummarizeResponse() {}
        public SummarizeResponse(String summary, List<String> keyPoints) {
            this.summary = summary;
            if (keyPoints != null) this.keyPoints = keyPoints;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private String summary;
            private List<String> keyPoints = new ArrayList<>();

            public Builder summary(String summary) { this.summary = summary; return this; }
            public Builder keyPoints(List<String> keyPoints) { this.keyPoints = keyPoints; return this; }

            public SummarizeResponse build() {
                return new SummarizeResponse(summary, keyPoints);
            }
        }

        public String getSummary() { return summary; }
        public void setSummary(String summary) { this.summary = summary; }

        public List<String> getKeyPoints() { return keyPoints; }
        public void setKeyPoints(List<String> keyPoints) { this.keyPoints = keyPoints; }
    }

    public static class ActionItemsRequest {
        private List<String> messages = new ArrayList<>();

        public ActionItemsRequest() {}
        public ActionItemsRequest(List<String> messages) {
            if (messages != null) this.messages = messages;
        }

        public List<String> getMessages() { return messages; }
        public void setMessages(List<String> messages) { this.messages = messages; }
    }

    public static class ActionItemsResponse {
        private List<String> actionItems = new ArrayList<>();

        public ActionItemsResponse() {}
        public ActionItemsResponse(List<String> actionItems) {
            if (actionItems != null) this.actionItems = actionItems;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private List<String> actionItems = new ArrayList<>();
            public Builder actionItems(List<String> actionItems) { this.actionItems = actionItems; return this; }
            public ActionItemsResponse build() { return new ActionItemsResponse(actionItems); }
        }

        public List<String> getActionItems() { return actionItems; }
        public void setActionItems(List<String> actionItems) { this.actionItems = actionItems; }
    }

    // ---------------- AUDIO & VOICE TRANSCRIPTION / SUMMARIZATION ----------------

    public static class AudioTranscriptionRequest {
        private String audioAttachmentId;
        private String language = "auto";
        private String sourceDataUrl;

        public AudioTranscriptionRequest() {}
        public AudioTranscriptionRequest(String audioAttachmentId, String language, String sourceDataUrl) {
            this.audioAttachmentId = audioAttachmentId;
            this.language = language;
            this.sourceDataUrl = sourceDataUrl;
        }

        public String getAudioAttachmentId() { return audioAttachmentId; }
        public void setAudioAttachmentId(String audioAttachmentId) { this.audioAttachmentId = audioAttachmentId; }

        public String getLanguage() { return language; }
        public void setLanguage(String language) { this.language = language; }

        public String getSourceDataUrl() { return sourceDataUrl; }
        public void setSourceDataUrl(String sourceDataUrl) { this.sourceDataUrl = sourceDataUrl; }
    }

    public static class AudioTranscriptionResponse {
        private String transcription;
        private String detectedLanguage = "en";
        private double durationSeconds = 0.0;
        private List<String> segments = new ArrayList<>();

        public AudioTranscriptionResponse() {}
        public AudioTranscriptionResponse(String transcription, String detectedLanguage, double durationSeconds, List<String> segments) {
            this.transcription = transcription;
            this.detectedLanguage = detectedLanguage;
            this.durationSeconds = durationSeconds;
            if (segments != null) this.segments = segments;
        }

        public String getTranscription() { return transcription; }
        public void setTranscription(String transcription) { this.transcription = transcription; }

        public String getDetectedLanguage() { return detectedLanguage; }
        public void setDetectedLanguage(String detectedLanguage) { this.detectedLanguage = detectedLanguage; }

        public double getDurationSeconds() { return durationSeconds; }
        public void setDurationSeconds(double durationSeconds) { this.durationSeconds = durationSeconds; }

        public List<String> getSegments() { return segments; }
        public void setSegments(List<String> segments) { this.segments = segments; }
    }

    public static class AudioSummaryRequest {
        private String audioAttachmentId;
        private String transcription;

        public AudioSummaryRequest() {}
        public AudioSummaryRequest(String audioAttachmentId, String transcription) {
            this.audioAttachmentId = audioAttachmentId;
            this.transcription = transcription;
        }

        public String getAudioAttachmentId() { return audioAttachmentId; }
        public void setAudioAttachmentId(String audioAttachmentId) { this.audioAttachmentId = audioAttachmentId; }

        public String getTranscription() { return transcription; }
        public void setTranscription(String transcription) { this.transcription = transcription; }
    }

    public static class AudioSummaryResponse {
        private String summary;
        private List<String> keyActionPoints = new ArrayList<>();

        public AudioSummaryResponse() {}
        public AudioSummaryResponse(String summary, List<String> keyActionPoints) {
            this.summary = summary;
            if (keyActionPoints != null) this.keyActionPoints = keyActionPoints;
        }

        public String getSummary() { return summary; }
        public void setSummary(String summary) { this.summary = summary; }

        public List<String> getKeyActionPoints() { return keyActionPoints; }
        public void setKeyActionPoints(List<String> keyActionPoints) { this.keyActionPoints = keyActionPoints; }
    }

    // ---------------- MESSAGE SAFETY & IMPORTANCE ANALYSIS ----------------

    public static class AnalyzeMessageRequest {
        private String text;
        private String messageId;
        private String conversationId;

        public AnalyzeMessageRequest() {}
        public AnalyzeMessageRequest(String text, String messageId, String conversationId) {
            this.text = text;
            this.messageId = messageId;
            this.conversationId = conversationId;
        }

        public String getText() { return text; }
        public void setText(String text) { this.text = text; }

        public String getMessageId() { return messageId; }
        public void setMessageId(String messageId) { this.messageId = messageId; }

        public String getConversationId() { return conversationId; }
        public void setConversationId(String conversationId) { this.conversationId = conversationId; }
    }

    public static class AnalyzeMessageResponse {
        private boolean isSpam;
        private boolean isPhishing;
        private boolean isImportant;
        private int importanceScore = 1;
        private String category = "CLEAN";
        private String warningMessage;
        private String reason;
        private boolean suggestedPin = false;

        public AnalyzeMessageResponse() {}
        public AnalyzeMessageResponse(boolean isSpam, boolean isPhishing, boolean isImportant, int importanceScore, String category, String warningMessage, String reason, boolean suggestedPin) {
            this.isSpam = isSpam;
            this.isPhishing = isPhishing;
            this.isImportant = isImportant;
            this.importanceScore = importanceScore;
            this.category = category;
            this.warningMessage = warningMessage;
            this.reason = reason;
            this.suggestedPin = suggestedPin;
        }

        public boolean isSpam() { return isSpam; }
        public void setSpam(boolean spam) { isSpam = spam; }

        public boolean isPhishing() { return isPhishing; }
        public void setPhishing(boolean phishing) { isPhishing = phishing; }

        public boolean isImportant() { return isImportant; }
        public void setImportant(boolean important) { isImportant = important; }

        public int getImportanceScore() { return importanceScore; }
        public void setImportanceScore(int importanceScore) { this.importanceScore = importanceScore; }

        public String getCategory() { return category; }
        public void setCategory(String category) { this.category = category; }

        public String getWarningMessage() { return warningMessage; }
        public void setWarningMessage(String warningMessage) { this.warningMessage = warningMessage; }

        public String getReason() { return reason; }
        public void setReason(String reason) { this.reason = reason; }

        public boolean isSuggestedPin() { return suggestedPin; }
        public void setSuggestedPin(boolean suggestedPin) { this.suggestedPin = suggestedPin; }
    }

    // ---------------- URL & PHISHING THREAT DETECTION ----------------

    public static class UrlCheckRequest {
        private String url;
        private String text;

        public UrlCheckRequest() {}
        public UrlCheckRequest(String url, String text) {
            this.url = url;
            this.text = text;
        }

        public String getUrl() { return url; }
        public void setUrl(String url) { this.url = url; }

        public String getText() { return text; }
        public void setText(String text) { this.text = text; }
    }

    public static class UrlCheckResponse {
        private boolean hasMaliciousUrl;
        private List<String> maliciousUrls = new ArrayList<>();
        private double confidenceScore = 0.0;
        private String threatCategory = "CLEAN";
        private String warningMessage = "";

        public UrlCheckResponse() {}
        public UrlCheckResponse(boolean hasMaliciousUrl, List<String> maliciousUrls, double confidenceScore, String threatCategory, String warningMessage) {
            this.hasMaliciousUrl = hasMaliciousUrl;
            if (maliciousUrls != null) this.maliciousUrls = maliciousUrls;
            this.confidenceScore = confidenceScore;
            this.threatCategory = threatCategory;
            this.warningMessage = warningMessage;
        }

        public boolean isHasMaliciousUrl() { return hasMaliciousUrl; }
        public void setHasMaliciousUrl(boolean hasMaliciousUrl) { this.hasMaliciousUrl = hasMaliciousUrl; }

        public List<String> getMaliciousUrls() { return maliciousUrls; }
        public void setMaliciousUrls(List<String> maliciousUrls) { this.maliciousUrls = maliciousUrls; }

        public double getConfidenceScore() { return confidenceScore; }
        public void setConfidenceScore(double confidenceScore) { this.confidenceScore = confidenceScore; }

        public String getThreatCategory() { return threatCategory; }
        public void setThreatCategory(String threatCategory) { this.threatCategory = threatCategory; }

        public String getWarningMessage() { return warningMessage; }
        public void setWarningMessage(String warningMessage) { this.warningMessage = warningMessage; }
    }

    // ---------------- PDF SECURITY (PDFiD / RANDOM FOREST) ----------------

    public static class PdfInspectRequest {
        private String pdfBase64;
        private String fileName = "document.pdf";
        private String filePath;

        public PdfInspectRequest() {}
        public PdfInspectRequest(String pdfBase64, String fileName, String filePath) {
            this.pdfBase64 = pdfBase64;
            this.fileName = fileName;
            this.filePath = filePath;
        }

        public String getPdfBase64() { return pdfBase64; }
        public void setPdfBase64(String pdfBase64) { this.pdfBase64 = pdfBase64; }

        public String getFileName() { return fileName; }
        public void setFileName(String fileName) { this.fileName = fileName; }

        public String getFilePath() { return filePath; }
        public void setFilePath(String filePath) { this.filePath = filePath; }
    }

    public static class PdfInspectResponse {
        private boolean isMalicious;
        private double riskScore = 0.0;
        private List<String> suspiciousFeatures = new ArrayList<>();
        private String details = "";

        public PdfInspectResponse() {}
        public PdfInspectResponse(boolean isMalicious, double riskScore, List<String> suspiciousFeatures, String details) {
            this.isMalicious = isMalicious;
            this.riskScore = riskScore;
            if (suspiciousFeatures != null) this.suspiciousFeatures = suspiciousFeatures;
            this.details = details;
        }

        public boolean isMalicious() { return isMalicious; }
        public void setMalicious(boolean malicious) { isMalicious = malicious; }

        public double getRiskScore() { return riskScore; }
        public void setRiskScore(double riskScore) { this.riskScore = riskScore; }

        public List<String> getSuspiciousFeatures() { return suspiciousFeatures; }
        public void setSuspiciousFeatures(List<String> suspiciousFeatures) { this.suspiciousFeatures = suspiciousFeatures; }

        public String getDetails() { return details; }
        public void setDetails(String details) { this.details = details; }
    }


    // ---------------- AUTOMATE CHAT CONFIG DTO ----------------

    public static class AiAutomationConfigRequest {
        private String mode = "DRAFT_ONLY"; // DRAFT_ONLY, AUTO_REPLY, DELEGATED
        private boolean enabled = true;
        private String approvedScope;
        private String historyAccessPolicy = "AUTHORIZED_ONLY";
        private String language = "en";
        private String tone = "PROFESSIONAL";
        private String availabilityMessage = "I am currently away. My AI Assistant is managing this chat.";
        private List<String> approvedTopics = new ArrayList<>();
        private List<String> avoidTopics = new ArrayList<>();
        private int messageBudget = 20;
        private boolean allowAnswerIncoming = true;
        private boolean allowInitiateNew = false;
        private int durationMinutes = 1440; // 24 hours default

        public AiAutomationConfigRequest() {}

        public String getMode() { return mode; }
        public void setMode(String mode) { this.mode = mode; }

        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean enabled) { this.enabled = enabled; }

        public String getApprovedScope() { return approvedScope; }
        public void setApprovedScope(String approvedScope) { this.approvedScope = approvedScope; }

        public String getHistoryAccessPolicy() { return historyAccessPolicy; }
        public void setHistoryAccessPolicy(String historyAccessPolicy) { this.historyAccessPolicy = historyAccessPolicy; }

        public String getLanguage() { return language; }
        public void setLanguage(String language) { this.language = language; }

        public String getTone() { return tone; }
        public void setTone(String tone) { this.tone = tone; }

        public String getAvailabilityMessage() { return availabilityMessage; }
        public void setAvailabilityMessage(String availabilityMessage) { this.availabilityMessage = availabilityMessage; }

        public List<String> getApprovedTopics() { return approvedTopics; }
        public void setApprovedTopics(List<String> approvedTopics) { this.approvedTopics = approvedTopics; }

        public List<String> getAvoidTopics() { return avoidTopics; }
        public void setAvoidTopics(List<String> avoidTopics) { this.avoidTopics = avoidTopics; }

        public int getMessageBudget() { return messageBudget; }
        public void setMessageBudget(int messageBudget) { this.messageBudget = messageBudget; }

        public boolean isAllowAnswerIncoming() { return allowAnswerIncoming; }
        public void setAllowAnswerIncoming(boolean allowAnswerIncoming) { this.allowAnswerIncoming = allowAnswerIncoming; }

        public boolean isAllowInitiateNew() { return allowInitiateNew; }
        public void setAllowInitiateNew(boolean allowInitiateNew) { this.allowInitiateNew = allowInitiateNew; }

        public int getDurationMinutes() { return durationMinutes; }
        public void setDurationMinutes(int durationMinutes) { this.durationMinutes = durationMinutes; }
    }

    public static class AiJobDto {
        private String jobId;
        private String jobType;
        private String status;
        private int attemptCount;
        private String failureCode;
        private Object resultData;
        private java.time.Instant createdAt;
        private java.time.Instant completedAt;

        public AiJobDto() {}

        public String getJobId() { return jobId; }
        public void setJobId(String jobId) { this.jobId = jobId; }

        public String getJobType() { return jobType; }
        public void setJobType(String jobType) { this.jobType = jobType; }

        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }

        public int getAttemptCount() { return attemptCount; }
        public void setAttemptCount(int attemptCount) { this.attemptCount = attemptCount; }

        public String getFailureCode() { return failureCode; }
        public void setFailureCode(String failureCode) { this.failureCode = failureCode; }

        public Object getResultData() { return resultData; }
        public void setResultData(Object resultData) { this.resultData = resultData; }

        public java.time.Instant getCreatedAt() { return createdAt; }
        public void setCreatedAt(java.time.Instant createdAt) { this.createdAt = createdAt; }

        public java.time.Instant getCompletedAt() { return completedAt; }
        public void setCompletedAt(java.time.Instant completedAt) { this.completedAt = completedAt; }
    }
}
