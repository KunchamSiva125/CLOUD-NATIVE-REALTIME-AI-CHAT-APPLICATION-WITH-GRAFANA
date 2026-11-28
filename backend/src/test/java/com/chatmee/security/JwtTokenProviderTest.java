package com.chatmee.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class JwtTokenProviderTest {

    private JwtTokenProvider tokenProvider;
    private final String secret = "test-secret-key-that-is-at-least-256-bits-long-for-hmac-sha-256!";

    @BeforeEach
    void setUp() {
        tokenProvider = new JwtTokenProvider(secret, 3600000L);
    }

    @Test
    void testGenerateAndValidateToken() {
        String token = tokenProvider.generateToken("user-123", "alice@chatmee.app", "Alice Smith", "cognito-sub-123");
        assertNotNull(token);
        assertTrue(tokenProvider.validateToken(token));

        UserPrincipal principal = tokenProvider.getUserPrincipalFromToken(token);
        assertEquals("user-123", principal.getId());
        assertEquals("alice@chatmee.app", principal.getEmail());
        assertEquals("Alice Smith", principal.getDisplayName());
        assertEquals("cognito-sub-123", principal.getCognitoSubject());
    }

    @Test
    void testInvalidTokenFailsValidation() {
        assertFalse(tokenProvider.validateToken("invalid.jwt.token"));
        assertFalse(tokenProvider.validateToken(""));
        assertFalse(tokenProvider.validateToken(null));
    }
}
