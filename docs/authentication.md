# ChatMee Authentication & Identity Specification

## 1. Authentication Architecture
ChatMee supports a dual-mode authentication architecture:
1. **Production Mode (AWS Cognito)**:
   - Amazon Cognito User Pool with OAuth2/OIDC token issuance.
   - Email/Phone-based OTP verification flows.
   - Supported social providers (Google, Apple) federated via Cognito User Pool.
   - Multi-Factor Authentication (MFA) via SMS or TOTP.
   - Spring Boot validates incoming JWT signature, issuer, client_id, and expiration against Cognito JWKS endpoints.
2. **Local Development Mode (Dev Auth Provider)**:
   - Enabled via `chatmee.cognito.enabled=false`.
   - `/api/v1/auth/dev-login` issues signed HMAC-SHA256 JWT tokens.
   - Auto-provisions local user profile records in MongoDB on first login.
   - Enables multi-user pair testing between preset user personas (Alice, Bob, Charlie, Diana).

## 2. Token Claims & Principal Derivation
The JWT contains:
- `sub`: Internal user ID in MongoDB.
- `cognitoSubject`: The immutable subject ID from Cognito.
- `email`: Authenticated email address.
- `displayName`: Profile name.

The backend `JwtAuthenticationFilter` extracts the Bearer token, validates the signature, and mounts `UserPrincipal` into Spring's `SecurityContextHolder`.

## 3. Session Revocation & Sign-out
When a user signs out:
- Frontend wipes `chatmee_token` from `localStorage`.
- Frontend clears IndexedDB outbox cache.
- WebSocket STOMP connection is terminated.
