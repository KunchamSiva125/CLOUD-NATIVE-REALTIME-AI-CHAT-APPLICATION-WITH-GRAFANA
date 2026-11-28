# ChatMee AI Microservice Architecture & The 6 Capabilities

## 1. Architectural Overview
The AI subsystem operates as an isolated intelligence layer consisting of:
1. **Spring Boot Mediation**: The backend acts as the authorization guardian. It ensures requests are authenticated and verifies user consent before any ordinary chat context is passed to the AI.
2. **n8n Workflow Engine**: Orchestrates complex AI workflows, conditional consent gates, and external LLM API calls.
3. **FastAPI Microservice (`ai-service`)**:
   - Built with Python 3.11, FastAPI, and Pydantic v2.
   - Houses provider adapters and local rule-based fallback engines.
   - Exposes Prometheus metrics on `/metrics`.

## 2. The 6 Core AI Capabilities

| Capability | Endpoint | Input / Context Scope | Output Schema & Safety Rules |
|:---|:---|:---|:---|
| **1. Conversational AI with Isolated Memory** | `POST /api/v1/ai/chat` | User prompt + User's private memory records. Explicitly selected snippets only. | Scoped to owner. Never accesses general chat history implicitly. |
| **2. Smart Replies** | `POST /api/v1/ai/smart-replies` | Last 3 messages of conversation. | 3 short reply suggestions. Drafts only; NEVER sent automatically. |
| **3. On-Demand Translation** | `POST /api/v1/ai/translate` | Selected message text + target language. | Original text is always preserved. Distinguishable UI display. |
| **4. Spam & Phishing Detection** | `POST /api/v1/ai/spam-check` | Message text and links. | Risk score and advisory warning. No automatic destructive deletion. |
| **5. Important-Message Detection** | `POST /api/v1/ai/importance-check` | Message text. | Urgency score (1-5) and explanation. User can dismiss/adjust. |
| **6. Writing Assistant** | `POST /api/v1/ai/writing-assistant` | Draft text + tone (Professional, Casual, Concise, Friendly, Fix Grammar). | Polish rewrite. Placed in editable input draft; never auto-sent. |
