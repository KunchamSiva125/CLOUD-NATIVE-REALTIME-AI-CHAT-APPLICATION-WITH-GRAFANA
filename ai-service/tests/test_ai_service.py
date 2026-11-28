import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)
AUTH_HEADER = {"Authorization": "Bearer chatmee-internal-ai-service-token-2026"}

def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "UP"

def test_metrics():
    res = client.get("/metrics")
    assert res.status_code == 200
    assert b"chatmee_ai_requests_total" in res.content

def test_unauthorized_access():
    res = client.post("/api/v1/ai/chat", json={"prompt": "Hello"})
    assert res.status_code in [401, 403]

def test_chat_endpoint():
    payload = {
        "prompt": "Hello",
        "context": "Previous topic: Capstone milestone"
    }
    res = client.post("/api/v1/ai/chat", json=payload, headers=AUTH_HEADER)
    assert res.status_code == 200
    data = res.json()
    assert "response" in data
    assert data["latency_ms"] >= 0

def test_smart_replies():
    payload = {
        "recentMessages": ["Can we meet at 3pm today?"],
        "targetLanguage": "en"
    }
    res = client.post("/api/v1/ai/smart-replies", json=payload, headers=AUTH_HEADER)
    assert res.status_code == 200
    data = res.json()
    assert len(data["suggestions"]) == 3

def test_translate_preserves_original():
    payload = {
        "text": "hello",
        "targetLanguage": "es"
    }
    res = client.post("/api/v1/ai/translate", json=payload, headers=AUTH_HEADER)
    assert res.status_code == 200
    data = res.json()
    assert data["originalText"] == "hello"
    assert data["translatedText"].lower().rstrip(".") == "hola"
    assert data["targetLanguage"] == "es"

def test_translate_hindi_and_vernacular():
    # 1. HELLO to Hindi
    res_hello = client.post("/api/v1/ai/translate", json={"text": "HELLO", "targetLanguage": "hi"}, headers=AUTH_HEADER)
    assert res_hello.status_code == 200
    assert res_hello.json()["translatedText"] == "नमस्ते"

    # 2. YEM CHESTUNNAV (Romanized Telugu) to Hindi
    res_yem = client.post("/api/v1/ai/translate", json={"text": "YEM CHESTUNNAV", "targetLanguage": "hi"}, headers=AUTH_HEADER)
    assert res_yem.status_code == 200
    assert "क्या कर रहे" in res_yem.json()["translatedText"]

    # 3. Ela unnavu (Romanized Telugu) to Hindi
    res_ela = client.post("/api/v1/ai/translate", json={"text": "Ela unnavu", "targetLanguage": "hi"}, headers=AUTH_HEADER)
    assert res_ela.status_code == 200
    assert "कैसे" in res_ela.json()["translatedText"]

def test_spam_detection():
    phishing_payload = {"text": "Urgent wire transfer needed. Claim your prize immediately at bit.ly/unverified."}
    res = client.post("/api/v1/ai/spam-check", json=phishing_payload, headers=AUTH_HEADER)
    assert res.status_code == 200
    data = res.json()
    assert data["isSpam"] is True
    assert data["confidenceScore"] > 0.8
    assert "Warning" in data["warningMessage"]

    clean_payload = {"text": "Hey team, the standup meeting notes have been updated."}
    res2 = client.post("/api/v1/ai/spam-check", json=clean_payload, headers=AUTH_HEADER)
    assert res2.status_code == 200
    data2 = res2.json()
    assert data2["isSpam"] is False

def test_importance_detection():
    urgent_payload = {"text": "CRITICAL: The production server is down ASAP!"}
    res = client.post("/api/v1/ai/importance-check", json=urgent_payload, headers=AUTH_HEADER)
    assert res.status_code == 200
    data = res.json()
    assert data["isUrgent"] is True
    assert data["importanceScore"] == 5

def test_writing_assistant():
    payload = {
        "text": "we need to finish the tasks",
        "tone": "PROFESSIONAL"
    }
    res = client.post("/api/v1/ai/writing-assistant", json=payload, headers=AUTH_HEADER)
    assert res.status_code == 200
    data = res.json()
    assert data["toneApplied"] == "PROFESSIONAL"
    assert "clarification" in data["suggestedRewrite"]

def test_summarize_and_action_items():
    messages = [
        "Alice: I will prepare the slides for the demo.",
        "Bob: I need to verify the test suite.",
        "Charlie: Sounds great, let's meet tomorrow."
    ]
    res_sum = client.post("/api/v1/ai/summarize", json={"messages": messages}, headers=AUTH_HEADER)
    assert res_sum.status_code == 200
    assert "Summary" in res_sum.json()["summary"]

    res_act = client.post("/api/v1/ai/action-items", json={"messages": messages}, headers=AUTH_HEADER)
    assert res_act.status_code == 200
    items = res_act.json()["actionItems"]
    assert len(items) >= 2

def test_audio_transcription_and_summary():
    res_tr = client.post("/api/v1/ai/transcribe-audio", json={"language": "en"}, headers=AUTH_HEADER)
    assert res_tr.status_code == 200
    assert "Thank you" in res_tr.json()["transcription"]
    assert len(res_tr.json()["segments"]) > 0

    res_sm = client.post("/api/v1/ai/summarize-audio", json={"transcription": res_tr.json()["transcription"]}, headers=AUTH_HEADER)
    assert res_sm.status_code == 200
    assert "summary" in res_sm.json()["summary"].lower()
    assert len(res_sm.json()["keyActionPoints"]) > 0

def test_url_check_endpoint():
    # Malicious URL
    mal_payload = {"url": "http://192.168.1.100/login", "text": "Click here to login: http://192.168.1.100/login"}
    res = client.post("/api/v1/ai/url-check", json=mal_payload, headers=AUTH_HEADER)
    assert res.status_code == 200
    data = res.json()
    assert data["hasMaliciousUrl"] is True
    assert len(data["maliciousUrls"]) > 0

    # Clean URL
    clean_payload = {"url": "https://docs.github.com/en", "text": "Check the docs at https://docs.github.com/en"}
    res_clean = client.post("/api/v1/ai/url-check", json=clean_payload, headers=AUTH_HEADER)
    assert res_clean.status_code == 200
    assert res_clean.json()["hasMaliciousUrl"] is False

def test_pdf_inspect_endpoint():
    import base64
    # Clean PDF simulation
    clean_pdf_bytes = b"%PDF-1.4 1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj trailer << /Root 1 0 R >> %%EOF"
    b64_clean = base64.b64encode(clean_pdf_bytes).decode("utf-8")
    res_clean = client.post("/api/v1/ai/pdf-inspect", json={"pdfBase64": b64_clean, "fileName": "report.pdf"}, headers=AUTH_HEADER)
    assert res_clean.status_code == 200
    assert res_clean.json()["isMalicious"] is False

    # Malicious PDF simulation with /Launch and /JavaScript /OpenAction
    mal_pdf_bytes = b"%PDF-1.4 1 0 obj << /Type /Catalog /Pages 2 0 R /OpenAction << /S /Launch /F (cmd.exe) >> /JavaScript 3 0 R >> endobj %%EOF"
    b64_mal = base64.b64encode(mal_pdf_bytes).decode("utf-8")
    res_mal = client.post("/api/v1/ai/pdf-inspect", json={"pdfBase64": b64_mal, "fileName": "invoice.pdf"}, headers=AUTH_HEADER)
    assert res_mal.status_code == 200
    assert res_mal.json()["isMalicious"] is True
    assert len(res_mal.json()["suspiciousFeatures"]) > 0


