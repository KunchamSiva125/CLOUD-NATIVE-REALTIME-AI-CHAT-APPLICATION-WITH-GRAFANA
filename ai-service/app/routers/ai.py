from fastapi import APIRouter, Header, HTTPException, status
from app.schemas import (
    ChatRequest, ChatResponse,
    SmartRepliesRequest, SmartRepliesResponse,
    TranslateRequest, TranslateResponse,
    SpamCheckRequest, SpamCheckResponse,
    ImportanceCheckRequest, ImportanceCheckResponse,
    WritingAssistantRequest, WritingAssistantResponse,
    SummarizeRequest, SummarizeResponse,
    ActionItemsRequest, ActionItemsResponse,
    AudioTranscriptionRequest, AudioTranscriptionResponse,
    AudioSummaryRequest, AudioSummaryResponse,
    UrlCheckRequest, UrlCheckResponse,
    PdfInspectRequest, PdfInspectResponse
)
from app.services.ai_engine import ai_engine

router = APIRouter(prefix="/api/v1/ai", tags=["AI Capabilities"])

EXPECTED_TOKEN = "chatmee-internal-ai-service-token-2026"

def verify_token(authorization: str = Header(None)):
    if not authorization:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing authorization header")
    token = authorization.replace("Bearer ", "").strip()
    if token != EXPECTED_TOKEN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid internal service token")

@router.post("/chat", response_model=ChatResponse)
def chat_endpoint(request: ChatRequest, authorization: str = Header(None)):
    verify_token(authorization)
    return ai_engine.chat(request.prompt, request.context or "")

@router.post("/smart-replies", response_model=SmartRepliesResponse)
def smart_replies_endpoint(request: SmartRepliesRequest, authorization: str = Header(None)):
    verify_token(authorization)
    return ai_engine.smart_replies(request.recentMessages, request.targetLanguage or "en")

@router.post("/translate", response_model=TranslateResponse)
def translate_endpoint(request: TranslateRequest, authorization: str = Header(None)):
    verify_token(authorization)
    return ai_engine.translate(request.text, request.targetLanguage, request.sourceLanguage or "auto")

@router.post("/spam-check", response_model=SpamCheckResponse)
def spam_check_endpoint(request: SpamCheckRequest, authorization: str = Header(None)):
    verify_token(authorization)
    return ai_engine.spam_check(request.text)

@router.post("/importance-check", response_model=ImportanceCheckResponse)
def importance_check_endpoint(request: ImportanceCheckRequest, authorization: str = Header(None)):
    verify_token(authorization)
    return ai_engine.importance_check(request.text)

@router.post("/writing-assistant", response_model=WritingAssistantResponse)
def writing_assistant_endpoint(request: WritingAssistantRequest, authorization: str = Header(None)):
    verify_token(authorization)
    return ai_engine.writing_assistant(request.text, request.tone)

@router.post("/summarize", response_model=SummarizeResponse)
def summarize_endpoint(request: SummarizeRequest, authorization: str = Header(None)):
    verify_token(authorization)
    return ai_engine.summarize(request.messages)

@router.post("/action-items", response_model=ActionItemsResponse)
def action_items_endpoint(request: ActionItemsRequest, authorization: str = Header(None)):
    verify_token(authorization)
    return ai_engine.action_items(request.messages)

@router.post("/transcribe-audio", response_model=AudioTranscriptionResponse)
def transcribe_audio_endpoint(request: AudioTranscriptionRequest, authorization: str = Header(None)):
    verify_token(authorization)
    return ai_engine.transcribe_audio(request.language or "en", request.sourceDataUrl)

@router.post("/summarize-audio", response_model=AudioSummaryResponse)
def summarize_audio_endpoint(request: AudioSummaryRequest, authorization: str = Header(None)):
    verify_token(authorization)
    return ai_engine.summarize_audio(request.transcription)

@router.post("/url-check", response_model=UrlCheckResponse)
def url_check_endpoint(request: UrlCheckRequest, authorization: str = Header(None)):
    verify_token(authorization)
    return ai_engine.check_urls(request.url, request.text)

@router.post("/pdf-inspect", response_model=PdfInspectResponse)
def pdf_inspect_endpoint(request: PdfInspectRequest, authorization: str = Header(None)):
    verify_token(authorization)
    return ai_engine.inspect_pdf(request.pdfBase64, request.fileName, request.filePath)


