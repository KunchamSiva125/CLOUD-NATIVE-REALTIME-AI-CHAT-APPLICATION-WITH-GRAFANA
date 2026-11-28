package com.chatmee.controller;

import com.chatmee.dto.AuthDto;
import com.chatmee.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/dev-login")
    public ResponseEntity<AuthDto.AuthResponse> devLogin(@Valid @RequestBody AuthDto.DevLoginRequest request) {
        return ResponseEntity.ok(authService.handleDevLogin(request));
    }

    // ---------------- MOBILE ENDPOINTS ----------------

    @PostMapping("/mobile/send-otp")
    public ResponseEntity<AuthDto.OtpChallengeResponse> sendMobileOtp(@Valid @RequestBody AuthDto.SendMobileOtpRequest request) {
        return ResponseEntity.ok(authService.sendMobileOtp(request));
    }

    @PostMapping("/mobile/verify-otp")
    public ResponseEntity<AuthDto.VerifyOtpResponse> verifyMobileOtp(@Valid @RequestBody AuthDto.VerifyMobileOtpRequest request) {
        return ResponseEntity.ok(authService.verifyMobileOtp(request));
    }

    @PostMapping("/mobile/register")
    public ResponseEntity<AuthDto.AuthResponse> registerWithMobile(
            @Valid @RequestBody AuthDto.MobileRegisterRequest request,
            HttpServletRequest httpRequest) {
        String clientIp = getClientIp(httpRequest);
        String userAgent = httpRequest.getHeader("User-Agent");
        return ResponseEntity.ok(authService.registerWithMobile(request, clientIp, userAgent));
    }

    @PostMapping("/mobile/login")
    public ResponseEntity<AuthDto.AuthResponse> loginWithMobile(
            @Valid @RequestBody AuthDto.MobileLoginRequest request,
            HttpServletRequest httpRequest) {
        String clientIp = getClientIp(httpRequest);
        String userAgent = httpRequest.getHeader("User-Agent");
        return ResponseEntity.ok(authService.loginWithMobile(request, clientIp, userAgent));
    }

    @PostMapping("/mobile/forgot-password/request")
    public ResponseEntity<AuthDto.OtpChallengeResponse> requestMobileForgotPassword(
            @Valid @RequestBody AuthDto.MobileForgotPasswordRequest request) {
        return ResponseEntity.ok(authService.requestMobileForgotPassword(request));
    }

    @PostMapping("/mobile/forgot-password/reset")
    public ResponseEntity<Void> resetMobilePassword(@Valid @RequestBody AuthDto.MobileResetPasswordRequest request) {
        authService.resetMobilePassword(request);
        return ResponseEntity.noContent().build();
    }

    // ---------------- EMAIL / GMAIL ENDPOINTS ----------------

    @PostMapping("/email/send-otp")
    public ResponseEntity<AuthDto.OtpChallengeResponse> sendEmailOtp(@Valid @RequestBody AuthDto.SendEmailOtpRequest request) {
        return ResponseEntity.ok(authService.sendEmailOtp(request));
    }

    @PostMapping("/email/verify-otp")
    public ResponseEntity<AuthDto.VerifyOtpResponse> verifyEmailOtp(@Valid @RequestBody AuthDto.VerifyEmailOtpRequest request) {
        return ResponseEntity.ok(authService.verifyEmailOtp(request));
    }

    @PostMapping("/email/register")
    public ResponseEntity<AuthDto.AuthResponse> registerWithEmail(
            @Valid @RequestBody AuthDto.EmailRegisterRequest request,
            HttpServletRequest httpRequest) {
        String clientIp = getClientIp(httpRequest);
        String userAgent = httpRequest.getHeader("User-Agent");
        return ResponseEntity.ok(authService.registerWithEmail(request, clientIp, userAgent));
    }

    @PostMapping("/email/login")
    public ResponseEntity<AuthDto.AuthResponse> loginWithEmail(
            @Valid @RequestBody AuthDto.EmailLoginRequest request,
            HttpServletRequest httpRequest) {
        String clientIp = getClientIp(httpRequest);
        String userAgent = httpRequest.getHeader("User-Agent");
        return ResponseEntity.ok(authService.loginWithEmail(request, clientIp, userAgent));
    }

    @PostMapping("/email/forgot-password/request")
    public ResponseEntity<AuthDto.OtpChallengeResponse> requestEmailForgotPassword(
            @Valid @RequestBody AuthDto.EmailForgotPasswordRequest request) {
        return ResponseEntity.ok(authService.requestEmailForgotPassword(request));
    }

    @PostMapping("/email/forgot-password/reset")
    public ResponseEntity<Void> resetEmailPassword(@Valid @RequestBody AuthDto.EmailResetPasswordRequest request) {
        authService.resetEmailPassword(request);
        return ResponseEntity.noContent().build();
    }

    // ---------------- PERSISTENT SESSIONS ----------------

    @PostMapping("/refresh")
    public ResponseEntity<AuthDto.AuthResponse> refreshToken(
            @Valid @RequestBody AuthDto.RefreshTokenRequest request,
            HttpServletRequest httpRequest) {
        String clientIp = getClientIp(httpRequest);
        String userAgent = httpRequest.getHeader("User-Agent");
        return ResponseEntity.ok(authService.refreshSession(request.getRefreshToken(), clientIp, userAgent));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @RequestBody(required = false) AuthDto.RefreshTokenRequest request) {
        if (request != null && request.getRefreshToken() != null) {
            authService.revokeSession(null, request.getRefreshToken());
        }
        return ResponseEntity.noContent().build();
    }

    private String getClientIp(HttpServletRequest request) {
        String xf = request.getHeader("X-Forwarded-For");
        if (xf != null && !xf.isBlank()) {
            return xf.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
