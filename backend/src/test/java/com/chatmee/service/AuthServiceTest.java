package com.chatmee.service;

import com.chatmee.dto.AuthDto;
import com.chatmee.model.DeviceSession;
import com.chatmee.model.OtpChallenge;
import com.chatmee.model.User;
import com.chatmee.repository.DeviceSessionRepository;
import com.chatmee.repository.OtpChallengeRepository;
import com.chatmee.repository.UserRepository;
import com.chatmee.security.JwtTokenProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private DeviceSessionRepository deviceSessionRepository;

    @Mock
    private OtpChallengeRepository otpChallengeRepository;

    @Mock
    private JwtTokenProvider tokenProvider;

    @Mock
    private PasswordEncoder passwordEncoder;

    private AuthService authService;

    @BeforeEach
    void setUp() {
        authService = new AuthService(userRepository, deviceSessionRepository, otpChallengeRepository, tokenProvider, passwordEncoder);
    }

    @Test
    void testSendMobileOtpGeneratesCanonicalE164AndSavesChallenge() {
        AuthDto.SendMobileOtpRequest request = new AuthDto.SendMobileOtpRequest();
        request.setCountryCode("+1");
        request.setMobileNumber("(415) 555-2671");
        request.setPurpose("SIGNUP");

        when(otpChallengeRepository.findTopByTargetAndPurposeOrderByCreatedAtDesc(any(), any()))
                .thenReturn(Optional.empty());

        AuthDto.OtpChallengeResponse response = authService.sendMobileOtp(request);

        assertTrue(response.isSuccess());
        assertEquals("+14155552671", response.getTarget());
        verify(otpChallengeRepository, times(1)).save(any(OtpChallenge.class));
    }

    @Test
    void testVerifyMobileOtpRejectsExpiredCode() {
        AuthDto.VerifyMobileOtpRequest request = new AuthDto.VerifyMobileOtpRequest();
        request.setCountryCode("+1");
        request.setMobileNumber("4155552671");
        request.setOtpCode("123456");
        request.setPurpose("LOGIN");

        OtpChallenge expired = OtpChallenge.builder()
                .target("+14155552671")
                .otpCode("123456")
                .expiresAt(Instant.now().minusSeconds(10))
                .build();

        when(otpChallengeRepository.findTopByTargetAndPurposeOrderByCreatedAtDesc(any(), any()))
                .thenReturn(Optional.of(expired));

        assertThrows(IllegalArgumentException.class, () -> authService.verifyMobileOtp(request));
    }

    @Test
    void testMobileRegisterRejectsPasswordMismatch() {
        AuthDto.MobileRegisterRequest request = new AuthDto.MobileRegisterRequest();
        request.setFirstName("Jane");
        request.setLastName("Doe");
        request.setCountryCode("+1");
        request.setMobileNumber("4155552671");
        request.setVerificationToken("valid-token");
        request.setPassword("SecurePassword1!");
        request.setConfirmPassword("DifferentPassword2!");

        assertThrows(IllegalArgumentException.class, () -> authService.registerWithMobile(request, "127.0.0.1", "TestAgent"));
    }

    @Test
    void testEmailRegisterEnforcesUniqueness() {
        AuthDto.EmailRegisterRequest request = new AuthDto.EmailRegisterRequest();
        request.setFirstName("Alice");
        request.setLastName("Smith");
        request.setEmail("Alice@ChatMee.app");
        request.setVerificationToken("tok-verified-123");
        request.setPassword("SuperSecurePass123");
        request.setConfirmPassword("SuperSecurePass123");

        OtpChallenge validChallenge = OtpChallenge.builder()
                .target("alice@chatmee.app")
                .verified(true)
                .verificationToken("tok-verified-123")
                .build();

        when(otpChallengeRepository.findByVerificationTokenAndVerifiedTrue("tok-verified-123"))
                .thenReturn(Optional.of(validChallenge));
        when(userRepository.existsByEmail("alice@chatmee.app")).thenReturn(true);

        assertThrows(IllegalArgumentException.class, () -> authService.registerWithEmail(request, "127.0.0.1", "TestAgent"));
    }

    @Test
    void testSessionRefreshRotatesToken() {
        DeviceSession session = DeviceSession.builder()
                .id("session-1")
                .userId("user-100")
                .refreshToken("old-refresh-token")
                .build();

        User user = User.builder()
                .id("user-100")
                .email("user@chatmee.app")
                .displayName("Test User")
                .build();

        when(deviceSessionRepository.findByRefreshTokenAndRevokedAtIsNull("old-refresh-token"))
                .thenReturn(Optional.of(session));
        when(userRepository.findById("user-100")).thenReturn(Optional.of(user));
        when(tokenProvider.generateToken(any(), any(), any(), any())).thenReturn("new-access-jwt");

        AuthDto.AuthResponse response = authService.refreshSession("old-refresh-token", "127.0.0.1", "Browser");

        assertNotNull(response);
        assertEquals("new-access-jwt", response.getToken());
        assertNotEquals("old-refresh-token", response.getRefreshToken());
        verify(deviceSessionRepository, times(1)).save(session);
    }

    @Test
    void testSessionRefreshRejectsRevokedSession() {
        when(deviceSessionRepository.findByRefreshTokenAndRevokedAtIsNull("revoked-token"))
                .thenReturn(Optional.empty());

        assertThrows(BadCredentialsException.class, () -> authService.refreshSession("revoked-token", "127.0.0.1", "Browser"));
    }
}
