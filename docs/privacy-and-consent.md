# ChatMee Privacy & Context Consent Architecture

## 1. Zero Implicit Context Guarantee
A fundamental security property of ChatMee is that **AI services never have ambient or automatic access to ordinary group or direct message history**.
- Conversational AI turns (`/api/v1/ai/conversations/**`) run in an isolated memory container tied strictly to `ownerUserId`.
- When an AI assistant session is open, it has NO access to conversation messages from other channels by default.

## 2. Explicit Context Authorization Flow
When a user wishes to ask the AI assistant about specific conversation messages:
1. **User Selection**: The user opens the "Attach Context" modal in the AI Assistant tab and clicks the exact messages to include.
2. **Explicit Consent Checkbox**: The user MUST check the explicit consent declaration:
   *"I grant explicit authorization to transmit the selected message(s) to the AI assistant solely for this prompt turn."*
3. **Backend Verification**: Spring Boot verifies that the user is currently an authorized member of the source conversation before passing snippets.
4. **Per-Turn Scope**: The authorization expires immediately after the single request turn. No ongoing permissions are granted.

## 3. Storage Privacy
- `ai_messages` and `ai_memory` are persisted in separate MongoDB collections from `messages`.
- Indexed by `ownerUserId`.
- Users can purge their AI memory at any time via settings.
