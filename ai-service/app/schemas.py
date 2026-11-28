from pydantic import BaseModel, Field
from typing import List, Optional

class ChatRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=4000)
    context: Optional[str] = Field(default="", max_length=8000)

class ChatResponse(BaseModel):
    response: str
    model: str = "ChatMee-LLM-Engine"
    latency_ms: float

class SmartRepliesRequest(BaseModel):
    recentMessages: List[str] = Field(default_factory=list, max_length=10)
    targetLanguage: Optional[str] = "en"

class SmartRepliesResponse(BaseModel):
    suggestions: List[str]

class TranslateRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)
    targetLanguage: str = Field(..., min_length=2, max_length=10)
    sourceLanguage: Optional[str] = "auto"

class TranslateResponse(BaseModel):
    originalText: str
    translatedText: str
    sourceLanguage: str
    targetLanguage: str

class SpamCheckRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)

class SpamCheckResponse(BaseModel):
    isSpam: bool
    confidenceScore: float
    category: str
    warningMessage: str

class ImportanceCheckRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)

class ImportanceCheckResponse(BaseModel):
    isUrgent: bool
    importanceScore: int
    reasoning: str

class WritingAssistantRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)
    tone: str = Field(..., description="PROFESSIONAL, CASUAL, CONCISE, FRIENDLY, FIX_GRAMMAR")

class WritingAssistantResponse(BaseModel):
    originalText: str
    suggestedRewrite: str
    toneApplied: str

class SummarizeRequest(BaseModel):
    messages: List[str] = Field(default_factory=list, max_length=50)

class SummarizeResponse(BaseModel):
    summary: str
    keyPoints: List[str]

class ActionItemsRequest(BaseModel):
    messages: List[str] = Field(default_factory=list, max_length=50)

class ActionItemsResponse(BaseModel):
    actionItems: List[str]

class AudioTranscriptionRequest(BaseModel):
    audioAttachmentId: Optional[str] = None
    language: Optional[str] = "en"
    sourceDataUrl: Optional[str] = None

class AudioTranscriptionResponse(BaseModel):
    transcription: str
    detectedLanguage: str = "en"
    durationSeconds: float = 7.2
    segments: List[str] = []

class AudioSummaryRequest(BaseModel):
    audioAttachmentId: Optional[str] = None
    transcription: str

class AudioSummaryResponse(BaseModel):
    summary: str
    keyActionPoints: List[str] = []

class UrlCheckRequest(BaseModel):
    url: Optional[str] = None
    text: Optional[str] = None

class UrlCheckResponse(BaseModel):
    hasMaliciousUrl: bool
    maliciousUrls: List[str] = []
    confidenceScore: float = 0.0
    threatCategory: str = "CLEAN"
    warningMessage: str = ""

class PdfInspectRequest(BaseModel):
    pdfBase64: Optional[str] = None
    fileName: Optional[str] = "document.pdf"
    filePath: Optional[str] = None

class PdfInspectResponse(BaseModel):
    isMalicious: bool
    riskScore: float = 0.0
    suspiciousFeatures: List[str] = []
    details: str = ""


