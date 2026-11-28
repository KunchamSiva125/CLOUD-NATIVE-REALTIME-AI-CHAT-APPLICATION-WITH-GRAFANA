# ChatMee Verification & Test Strategy

## 1. Automated Test Suites

### Backend (Spring Boot 3)
- **Suite**: JUnit 5, Spring Security Test, Mockito.
- **Command**:
  ```bash
  cd backend
  mvn clean test -Dnet.bytebuddy.experimental=true
  ```
- **Verified Tests**:
  - `JwtTokenProviderTest`: Verifies JWT generation, claim parsing, signature validation, and rejection of malformed tokens.
  - `ConversationAuthorizationTest`: Verifies that unauthorized users cannot read private conversation messages or metadata.
  - `MessageIdempotencyTest`: Verifies that messages submitted with duplicate `clientMessageId` return the existing record and do NOT create duplicate entries or duplicate STOMP broadcasts.
  - `AiMemoryIsolationTest`: Verifies that User A cannot read or access User B's AI conversation turns or isolated memory.
- **Outcome**: 8 tests passed, 0 failures, 0 errors.

### AI Service (FastAPI)
- **Suite**: Pytest, FastAPI TestClient.
- **Command**:
  ```bash
  cd ai-service
  py -m pytest -v
  ```
- **Verified Tests**:
  - `test_health`: Verifies `/health` returns status UP.
  - `test_metrics`: Verifies `/metrics` exposes Prometheus metric series.
  - `test_unauthorized_access`: Verifies missing/invalid internal tokens are rejected (401/403).
  - `test_chat_endpoint`: Verifies conversational AI with isolated context injection.
  - `test_smart_replies`: Verifies 3 draft suggestions generated for context.
  - `test_translate_preserves_original`: Verifies translations preserve source text.
  - `test_spam_detection`: Verifies phishing vs clean link scoring.
  - `test_importance_detection`: Verifies urgency score computation.
  - `test_writing_assistant`: Verifies tone rewriting.
  - `test_summarize_and_action_items`: Verifies summarization and task extraction.
- **Outcome**: 10 tests passed in 0.41s.

### Frontend (React & PWA)
- **Suite**: Vitest, React Testing Library, jsdom.
- **Command**:
  ```bash
  cd frontend
  npm test
  npm run build
  ```
- **Verified Tests**:
  - `src/test/Outbox.test.ts`: Verifies offline outbox queue item structure and state transitions.
  - `src/test/NavigationSidebar.test.tsx`: Verifies UI tab switching and accessibility.
  - `npm run build`: Production bundle compiles in 1.20s with zero errors.
- **Outcome**: 3 tests passed in 1.42s.
