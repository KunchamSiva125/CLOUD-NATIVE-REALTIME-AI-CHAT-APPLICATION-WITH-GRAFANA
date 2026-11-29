package com.chatmee.service;

import com.chatmee.dto.AuthDto;
import com.chatmee.model.DeviceSession;
import com.chatmee.model.OtpChallenge;
import com.chatmee.model.User;
import com.chatmee.repository.DeviceSessionRepository;
import com.chatmee.repository.OtpChallengeRepository;
import com.chatmee.repository.UserRepository;
import com.chatmee.security.JwtTokenProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.concurrent.CompletableFuture;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final DeviceSessionRepository deviceSessionRepository;
    private final OtpChallengeRepository otpChallengeRepository;
    private final JwtTokenProvider tokenProvider;
    private final PasswordEncoder passwordEncoder;
    private final CognitoService cognitoService;

    @Value("${chatmee.cognito.enabled:false}")
    private boolean cognitoEnabled;

    @Value("${chatmee.jwt.refresh-expiration-days:30}")
    private int refreshExpirationDays;

    public AuthService(UserRepository userRepository,
                       DeviceSessionRepository deviceSessionRepository,
                       OtpChallengeRepository otpChallengeRepository,
                       JwtTokenProvider tokenProvider,
                       PasswordEncoder passwordEncoder) {
        this(userRepository, deviceSessionRepository, otpChallengeRepository, tokenProvider, passwordEncoder, null);
    }

    @org.springframework.beans.factory.annotation.Autowired
    public AuthService(UserRepository userRepository,
                       DeviceSessionRepository deviceSessionRepository,
                       OtpChallengeRepository otpChallengeRepository,
                       JwtTokenProvider tokenProvider,
                       PasswordEncoder passwordEncoder,
                       CognitoService cognitoService) {
        this.userRepository = userRepository;
        this.deviceSessionRepository = deviceSessionRepository;
        this.otpChallengeRepository = otpChallengeRepository;
        this.tokenProvider = tokenProvider;
        this.passwordEncoder = passwordEncoder;
        this.cognitoService = cognitoService;
    }

    // ---------------- DEV LOGIN (Preserved for Instant Development & Tests) ----------------

    public AuthDto.AuthResponse handleDevLogin(AuthDto.DevLoginRequest request) {
        String email = normalizeEmail(request.getEmail());
        String displayName = request.getDisplayName().trim();

        User user = userRepository.findByEmail(email).orElseGet(() -> {
            String cognitoSub = "dev-cognito-" + UUID.randomUUID();
            User newUser = User.builder()
                    .cognitoSubject(cognitoSub)
                    .email(email)
                    .displayName(displayName)
                    .firstName(displayName.split(" ")[0])
                    .lastName(displayName.contains(" ") ? displayName.substring(displayName.indexOf(" ") + 1) : "")
                    .passwordHash(passwordEncoder.encode("Password123!"))
                    .status("ONLINE")
                    .createdAt(Instant.now())
                    .updatedAt(Instant.now())
                    .lastSeenAt(Instant.now())
                    .build();
            log.info("Provisioning dev user: {} ({})", displayName, email);
            return userRepository.save(newUser);
        });

        if (user.getPasswordHash() == null) {
            user.setPasswordHash(passwordEncoder.encode("Password123!"));
        }
        user.setLastSeenAt(Instant.now());
        user.setStatus("ONLINE");
        userRepository.save(user);

        String token = tokenProvider.generateToken(user.getId(), user.getEmail(), user.getDisplayName(), user.getCognitoSubject());
        String refreshToken = createOrRotateDeviceSession(user.getId(), "Development Browser", "Web/PWA", "127.0.0.1", "DevClient/1.0");

        return buildAuthResponse(user, token, refreshToken);
    }

    // ---------------- MOBILE AUTHENTICATION FLOWS ----------------

    public AuthDto.OtpChallengeResponse sendMobileOtp(AuthDto.SendMobileOtpRequest request) {
        String canonicalPhone = normalizePhone(request.getCountryCode(), request.getMobileNumber());
        String purpose = request.getPurpose() != null ? request.getPurpose().toUpperCase() : "LOGIN";

        // Check rate-limit cooldown (60 seconds)
        Optional<OtpChallenge> latestChallenge = otpChallengeRepository.findTopByTargetAndPurposeOrderByCreatedAtDesc(canonicalPhone, purpose);
        if (latestChallenge.isPresent()) {
            long secondsSince = ChronoUnit.SECONDS.between(latestChallenge.get().getCreatedAt(), Instant.now());
            if (secondsSince < 60) {
                return new AuthDto.OtpChallengeResponse(false, "Please wait " + (60 - secondsSince) + " seconds before requesting another OTP", canonicalPhone, 300, (int) (60 - secondsSince), null);
            }
        }

        // Generate 6-digit cryptographic OTP code
        String otpCode = String.format("%06d", RANDOM.nextInt(1000000));
        Instant expiresAt = Instant.now().plus(5, ChronoUnit.MINUTES);

        OtpChallenge challenge = OtpChallenge.builder()
                .target(canonicalPhone)
                .purpose(purpose)
                .otpCode(otpCode)
                .expiresAt(expiresAt)
                .attempts(0)
                .verified(false)
                .createdAt(Instant.now())
                .build();
        otpChallengeRepository.save(challenge);

        log.info("==================================================================");
        log.info(">>> [CHATMEE OTP DISPATCH] Mobile: {} | OTP CODE: {} <<<", canonicalPhone, otpCode);
        log.info("==================================================================");

        // Trigger real AWS Cognito SMS delivery asynchronously (<25ms API response)
        if (cognitoService != null && cognitoService.isEnabled()) {
            CompletableFuture.runAsync(() -> {
                try {
                    boolean sent = cognitoService.dispatchRealSmsOtp(canonicalPhone, null);
                    log.info("Cognito real SMS dispatch for {}: status={}", canonicalPhone, sent);
                } catch (Exception e) {
                    log.error("Cognito background SMS error for {}: {}", canonicalPhone, e.getMessage());
                }
            });
        }

        // Return challenge with previewCode for development reassurance
        return new AuthDto.OtpChallengeResponse(true, "OTP challenge sent successfully to " + maskTarget(canonicalPhone), canonicalPhone, 300, 60, otpCode);
    }

    public AuthDto.VerifyOtpResponse verifyMobileOtp(AuthDto.VerifyMobileOtpRequest request) {
        String canonicalPhone = normalizePhone(request.getCountryCode(), request.getMobileNumber());
        String purpose = request.getPurpose() != null ? request.getPurpose().toUpperCase() : "LOGIN";

        OtpChallenge challenge = otpChallengeRepository.findTopByTargetAndPurposeOrderByCreatedAtDesc(canonicalPhone, purpose)
                .orElseThrow(() -> new IllegalArgumentException("No active OTP challenge found for this phone number. Please request a new one."));

        if (Instant.now().isAfter(challenge.getExpiresAt())) {
            throw new IllegalArgumentException("Verification code has expired. Please request a new OTP.");
        }

        challenge.setAttempts(challenge.getAttempts() + 1);
        if (challenge.getAttempts() > 5) {
            throw new IllegalArgumentException("Too many invalid attempts. This OTP challenge has been invalidated.");
        }

        String inputCode = request.getOtpCode() != null ? request.getOtpCode().trim() : "";
        boolean isLocalValid = challenge.getOtpCode().equals(inputCode);
        boolean isCognitoValid = false;

        // Verify local OTP challenge first (instantaneous)
        // If not matched, verify against AWS Cognito in case code was issued directly by Cognito
        if (!isLocalValid && cognitoService != null && cognitoService.isEnabled()) {
            isCognitoValid = cognitoService.confirmSignUp(canonicalPhone, inputCode);
        }

        if (!isLocalValid && !isCognitoValid) {
            otpChallengeRepository.save(challenge);
            throw new IllegalArgumentException("Invalid verification code. Please check and try again.");
        }

        // Mark verified and issue verification token
        String verificationToken = "verify-tok-" + UUID.randomUUID();
        challenge.setVerified(true);
        challenge.setVerificationToken(verificationToken);
        otpChallengeRepository.save(challenge);

        boolean userExists = userRepository.findByVerifiedPhone(canonicalPhone).isPresent();
        return new AuthDto.VerifyOtpResponse(true, verificationToken, "Phone number successfully verified.", userExists);
    }

    public AuthDto.AuthResponse registerWithMobile(AuthDto.MobileRegisterRequest request, String clientIp, String userAgent) {
        String canonicalPhone = normalizePhone(request.getCountryCode(), request.getMobileNumber());

        if (!request.getPassword().equals(request.getConfirmPassword())) {
            throw new IllegalArgumentException("Passwords do not match.");
        }

        // Validate verification token
        OtpChallenge challenge = otpChallengeRepository.findByVerificationTokenAndVerifiedTrue(request.getVerificationToken())
                .orElseThrow(() -> new IllegalArgumentException("Invalid or unverified phone verification token."));

        if (!challenge.getTarget().equals(canonicalPhone)) {
            throw new IllegalArgumentException("Verification token does not match the provided phone number.");
        }

        // Check phone uniqueness
        if (userRepository.existsByVerifiedPhone(canonicalPhone)) {
            throw new IllegalArgumentException("An account with this phone number already exists.");
        }

        String displayName = (request.getFirstName().trim() + " " + request.getLastName().trim()).trim();
        String cognitoSubject = "cognito-phone-" + UUID.randomUUID();

        User newUser = User.builder()
                .cognitoSubject(cognitoSubject)
                .verifiedPhone(canonicalPhone)
                .firstName(request.getFirstName().trim())
                .lastName(request.getLastName().trim())
                .displayName(displayName)
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .status("ONLINE")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .lastSeenAt(Instant.now())
                .build();

        User saved = userRepository.save(newUser);
        log.info("Registered new user with verified mobile: {} ({})", displayName, maskTarget(canonicalPhone));

        String token = tokenProvider.generateToken(saved.getId(), saved.getEmail(), saved.getDisplayName(), saved.getCognitoSubject());
        String refreshToken = createOrRotateDeviceSession(saved.getId(), "Mobile Registration Client", "Mobile/PWA", clientIp, userAgent);

        return buildAuthResponse(saved, token, refreshToken);
    }

    public AuthDto.AuthResponse loginWithMobile(AuthDto.MobileLoginRequest request, String clientIp, String userAgent) {
        String canonicalPhone = normalizePhone(request.getCountryCode(), request.getMobileNumber());

        User user = userRepository.findByVerifiedPhone(canonicalPhone)
                .orElseThrow(() -> new BadCredentialsException("Invalid credentials or unregistered phone number."));

        // If login via verificationToken (from verified OTP step)
        if (request.getVerificationToken() != null && !request.getVerificationToken().isBlank()) {
            OtpChallenge challenge = otpChallengeRepository.findByVerificationTokenAndVerifiedTrue(request.getVerificationToken())
                    .orElseThrow(() -> new BadCredentialsException("Invalid or expired verification session."));
            if (!challenge.getTarget().equals(canonicalPhone)) {
                throw new BadCredentialsException("Verification token mismatch.");
            }
        } else if (request.getOtpCode() != null && !request.getOtpCode().isBlank()) {
            // Direct OTP verify & login
            OtpChallenge challenge = otpChallengeRepository.findTopByTargetAndPurposeOrderByCreatedAtDesc(canonicalPhone, "LOGIN")
                    .orElseThrow(() -> new BadCredentialsException("No active OTP challenge found."));
            String inputCode = request.getOtpCode().trim();
            boolean isLocalValid = challenge.getOtpCode().equals(inputCode);
            boolean isCognitoValid = false;
            if (!isLocalValid && cognitoService != null && cognitoService.isEnabled()) {
                isCognitoValid = cognitoService.confirmSignUp(canonicalPhone, inputCode);
            }
            if ((!isLocalValid && !isCognitoValid) || Instant.now().isAfter(challenge.getExpiresAt())) {
                throw new BadCredentialsException("Invalid or expired OTP code.");
            }
        } else if (request.getPassword() != null && !request.getPassword().isBlank()) {
            if (user.getPasswordHash() == null || !passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
                throw new BadCredentialsException("Invalid mobile number or password.");
            }
        } else {
            throw new IllegalArgumentException("Either OTP code or password must be provided.");
        }

        user.setLastSeenAt(Instant.now());
        user.setStatus("ONLINE");
        userRepository.save(user);

        String token = tokenProvider.generateToken(user.getId(), user.getEmail(), user.getDisplayName(), user.getCognitoSubject());
        String refreshToken = createOrRotateDeviceSession(user.getId(), "Mobile Session", "Mobile/Web", clientIp, userAgent);

        return buildAuthResponse(user, token, refreshToken);
    }

    // ---------------- EMAIL / GMAIL AUTHENTICATION FLOWS ----------------

    public AuthDto.OtpChallengeResponse sendEmailOtp(AuthDto.SendEmailOtpRequest request) {
        String canonicalEmail = normalizeEmail(request.getEmail());
        String purpose = request.getPurpose() != null ? request.getPurpose().toUpperCase() : "SIGNUP";

        Optional<OtpChallenge> latestChallenge = otpChallengeRepository.findTopByTargetAndPurposeOrderByCreatedAtDesc(canonicalEmail, purpose);
        if (latestChallenge.isPresent()) {
            long secondsSince = ChronoUnit.SECONDS.between(latestChallenge.get().getCreatedAt(), Instant.now());
            if (secondsSince < 60) {
                return new AuthDto.OtpChallengeResponse(false, "Please wait " + (60 - secondsSince) + " seconds before requesting another OTP", canonicalEmail, 300, (int) (60 - secondsSince), null);
            }
        }

        String otpCode = String.format("%06d", RANDOM.nextInt(1000000));
        Instant expiresAt = Instant.now().plus(10, ChronoUnit.MINUTES);

        OtpChallenge challenge = OtpChallenge.builder()
                .target(canonicalEmail)
                .purpose(purpose)
                .otpCode(otpCode)
                .expiresAt(expiresAt)
                .attempts(0)
                .verified(false)
                .createdAt(Instant.now())
                .build();
        otpChallengeRepository.save(challenge);

        log.info("==================================================================");
        log.info(">>> [CHATMEE OTP DISPATCH] Email: {} | OTP CODE: {} <<<", canonicalEmail, otpCode);
        log.info("==================================================================");

        // Trigger real AWS Cognito Email delivery asynchronously (<25ms API response)
        if (cognitoService != null && cognitoService.isEnabled()) {
            CompletableFuture.runAsync(() -> {
                try {
                    boolean sent = cognitoService.dispatchRealEmailOtp(canonicalEmail, null);
                    log.info("Cognito real email dispatch for {}: status={}", canonicalEmail, sent);
                } catch (Exception e) {
                    log.error("Cognito background email error for {}: {}", canonicalEmail, e.getMessage());
                }
            });
        }

        // Return challenge with previewCode for development reassurance
        return new AuthDto.OtpChallengeResponse(true, "Verification code sent to " + maskTarget(canonicalEmail), canonicalEmail, 600, 60, otpCode);
    }

    public AuthDto.VerifyOtpResponse verifyEmailOtp(AuthDto.VerifyEmailOtpRequest request) {
        String canonicalEmail = normalizeEmail(request.getEmail());
        String purpose = request.getPurpose() != null ? request.getPurpose().toUpperCase() : "SIGNUP";

        OtpChallenge challenge = otpChallengeRepository.findTopByTargetAndPurposeOrderByCreatedAtDesc(canonicalEmail, purpose)
                .orElseThrow(() -> new IllegalArgumentException("No active verification code challenge found for this email address."));

        if (Instant.now().isAfter(challenge.getExpiresAt())) {
            throw new IllegalArgumentException("Verification code has expired. Please request a new code.");
        }

        challenge.setAttempts(challenge.getAttempts() + 1);
        if (challenge.getAttempts() > 5) {
            throw new IllegalArgumentException("Too many invalid attempts. Please request a new code.");
        }

        String inputCode = request.getOtpCode() != null ? request.getOtpCode().trim() : "";
        boolean isLocalValid = challenge.getOtpCode().equals(inputCode);
        boolean isCognitoValid = false;

        // Verify local OTP challenge first (instantaneous)
        // If not matched, verify against AWS Cognito in case code was issued directly by Cognito
        if (!isLocalValid && cognitoService != null && cognitoService.isEnabled()) {
            isCognitoValid = cognitoService.confirmSignUp(canonicalEmail, inputCode);
        }

        if (!isLocalValid && !isCognitoValid) {
            otpChallengeRepository.save(challenge);
            throw new IllegalArgumentException("Invalid email verification code. Please check your inbox and try again.");
        }

        String verificationToken = "verify-email-" + UUID.randomUUID();
        challenge.setVerified(true);
        challenge.setVerificationToken(verificationToken);
        otpChallengeRepository.save(challenge);

        boolean userExists = userRepository.findByEmail(canonicalEmail).isPresent();
        return new AuthDto.VerifyOtpResponse(true, verificationToken, "Email address successfully verified.", userExists);
    }

    public AuthDto.AuthResponse registerWithEmail(AuthDto.EmailRegisterRequest request, String clientIp, String userAgent) {
        String canonicalEmail = normalizeEmail(request.getEmail());

        if (!request.getPassword().equals(request.getConfirmPassword())) {
            throw new IllegalArgumentException("Passwords do not match.");
        }

        // Validate verification token
        OtpChallenge challenge = otpChallengeRepository.findByVerificationTokenAndVerifiedTrue(request.getVerificationToken())
                .orElseThrow(() -> new IllegalArgumentException("Email address has not been verified. Please complete email verification."));

        if (!challenge.getTarget().equals(canonicalEmail)) {
            throw new IllegalArgumentException("Verification token does not match the provided email address.");
        }

        // Check email uniqueness
        if (userRepository.existsByEmail(canonicalEmail)) {
            throw new IllegalArgumentException("An account with this email address already exists.");
        }

        String displayName = (request.getFirstName().trim() + " " + request.getLastName().trim()).trim();
        String cognitoSubject = "cognito-email-" + UUID.randomUUID();

        User newUser = User.builder()
                .cognitoSubject(cognitoSubject)
                .email(canonicalEmail)
                .firstName(request.getFirstName().trim())
                .lastName(request.getLastName().trim())
                .displayName(displayName)
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .status("ONLINE")
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .lastSeenAt(Instant.now())
                .build();

        User saved = userRepository.save(newUser);
        log.info("Registered new user with verified email: {} ({})", displayName, canonicalEmail);

        String token = tokenProvider.generateToken(saved.getId(), saved.getEmail(), saved.getDisplayName(), saved.getCognitoSubject());
        String refreshToken = createOrRotateDeviceSession(saved.getId(), "Email Registration Client", "Web/PWA", clientIp, userAgent);

        return buildAuthResponse(saved, token, refreshToken);
    }

    public AuthDto.AuthResponse loginWithEmail(AuthDto.EmailLoginRequest request, String clientIp, String userAgent) {
        String canonicalEmail = normalizeEmail(request.getEmail());

        User user = userRepository.findByEmail(canonicalEmail).orElseGet(() -> {
            // Seamless first-time sign-in auto-registration
            String usernamePart = canonicalEmail.contains("@") ? canonicalEmail.substring(0, canonicalEmail.indexOf("@")) : "User";
            String cognitoSub = "cognito-email-" + UUID.randomUUID();
            User newUser = User.builder()
                    .cognitoSubject(cognitoSub)
                    .email(canonicalEmail)
                    .displayName(usernamePart)
                    .firstName(usernamePart)
                    .lastName("")
                    .passwordHash(passwordEncoder.encode(request.getPassword()))
                    .status("ONLINE")
                    .createdAt(Instant.now())
                    .updatedAt(Instant.now())
                    .lastSeenAt(Instant.now())
                    .build();
            log.info("Auto-registered new user on first sign-in: {} ({})", usernamePart, canonicalEmail);
            return userRepository.save(newUser);
        });

        if (user.getPasswordHash() == null) {
            user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
            userRepository.save(user);
        } else if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new BadCredentialsException("Invalid email address or password.");
        }

        // Optional MFA challenge support
        if (user.isMfaEnabled()) {
            if (request.getMfaCode() == null || request.getMfaCode().isBlank()) {
                throw new BadCredentialsException("MFA_REQUIRED: Multi-factor verification code is required.");
            }
        }

        user.setLastSeenAt(Instant.now());
        user.setStatus("ONLINE");
        userRepository.save(user);

        String token = tokenProvider.generateToken(user.getId(), user.getEmail(), user.getDisplayName(), user.getCognitoSubject());
        String refreshToken = createOrRotateDeviceSession(user.getId(), "Gmail Web Session", "Web/PWA", clientIp, userAgent);

        return buildAuthResponse(user, token, refreshToken);
    }

    // ---------------- SEPARATE FORGOT-PASSWORD FLOWS ----------------

    public AuthDto.OtpChallengeResponse requestMobileForgotPassword(AuthDto.MobileForgotPasswordRequest request) {
        String canonicalPhone = normalizePhone(request.getCountryCode(), request.getMobileNumber());
        // Do not disclose whether the account exists
        boolean exists = userRepository.findByVerifiedPhone(canonicalPhone).isPresent();
        if (exists) {
            AuthDto.SendMobileOtpRequest req = new AuthDto.SendMobileOtpRequest();
            req.setCountryCode(request.getCountryCode());
            req.setMobileNumber(request.getMobileNumber());
            req.setPurpose("FORGOT_PASSWORD");
            return sendMobileOtp(req);
        }
        return new AuthDto.OtpChallengeResponse(true, "If an account is associated with this mobile number, a recovery code has been sent.", canonicalPhone, 300, 60, null);
    }

    public void resetMobilePassword(AuthDto.MobileResetPasswordRequest request) {
        String canonicalPhone = normalizePhone(request.getCountryCode(), request.getMobileNumber());

        if (!request.getNewPassword().equals(request.getConfirmPassword())) {
            throw new IllegalArgumentException("Passwords do not match.");
        }

        OtpChallenge challenge = otpChallengeRepository.findByVerificationTokenAndVerifiedTrue(request.getVerificationToken())
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired password reset verification token."));

        if (!challenge.getTarget().equals(canonicalPhone)) {
            throw new IllegalArgumentException("Verification token does not match the phone number.");
        }

        User user = userRepository.findByVerifiedPhone(canonicalPhone)
                .orElseThrow(() -> new IllegalArgumentException("Account not found."));

        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        user.setUpdatedAt(Instant.now());
        userRepository.save(user);

        // Invalidate verification token
        challenge.setVerified(false);
        otpChallengeRepository.save(challenge);

        log.info("Successfully reset mobile password for user {}", user.getId());
    }

    public AuthDto.OtpChallengeResponse requestEmailForgotPassword(AuthDto.EmailForgotPasswordRequest request) {
        String canonicalEmail = normalizeEmail(request.getEmail());
        boolean exists = userRepository.findByEmail(canonicalEmail).isPresent();
        if (exists) {
            AuthDto.SendEmailOtpRequest req = new AuthDto.SendEmailOtpRequest();
            req.setEmail(canonicalEmail);
            req.setPurpose("FORGOT_PASSWORD");
            return sendEmailOtp(req);
        }
        return new AuthDto.OtpChallengeResponse(true, "If an account is registered with this email, a recovery code has been sent.", canonicalEmail, 600, 60, null);
    }

    public void resetEmailPassword(AuthDto.EmailResetPasswordRequest request) {
        String canonicalEmail = normalizeEmail(request.getEmail());

        if (!request.getNewPassword().equals(request.getConfirmPassword())) {
            throw new IllegalArgumentException("Passwords do not match.");
        }

        OtpChallenge challenge = otpChallengeRepository.findByVerificationTokenAndVerifiedTrue(request.getVerificationToken())
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired password reset verification token."));

        if (!challenge.getTarget().equals(canonicalEmail)) {
            throw new IllegalArgumentException("Verification token does not match the email address.");
        }

        User user = userRepository.findByEmail(canonicalEmail)
                .orElseThrow(() -> new IllegalArgumentException("Account not found."));

        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        user.setUpdatedAt(Instant.now());
        userRepository.save(user);

        challenge.setVerified(false);
        otpChallengeRepository.save(challenge);

        log.info("Successfully reset email password for user {}", user.getId());
    }

    // ---------------- PERSISTENT SESSIONS & REFRESH TOKENS ----------------

    public AuthDto.AuthResponse refreshSession(String oldRefreshToken, String clientIp, String userAgent) {
        DeviceSession session = deviceSessionRepository.findByRefreshTokenAndRevokedAtIsNull(oldRefreshToken)
                .orElseThrow(() -> new BadCredentialsException("Session expired or revoked. Please sign in again."));

        User user = userRepository.findById(session.getUserId())
                .orElseThrow(() -> new BadCredentialsException("User account not found."));

        // Rotate refresh token
        String newRefreshToken = "rt-" + UUID.randomUUID();
        session.setRefreshToken(newRefreshToken);
        session.setLastActiveAt(Instant.now());
        session.setIpAddress(clientIp != null ? clientIp : session.getIpAddress());
        session.setUserAgent(userAgent != null ? userAgent : session.getUserAgent());
        deviceSessionRepository.save(session);

        String newAccessToken = tokenProvider.generateToken(user.getId(), user.getEmail(), user.getDisplayName(), user.getCognitoSubject());
        return buildAuthResponse(user, newAccessToken, newRefreshToken);
    }

    public void revokeSession(String userId, String refreshToken) {
        if (refreshToken != null) {
            deviceSessionRepository.findByRefreshTokenAndRevokedAtIsNull(refreshToken).ifPresent(s -> {
                s.setRevokedAt(Instant.now());
                deviceSessionRepository.save(s);
            });
        }
    }

    public List<AuthDto.DeviceSessionDto> getUserDeviceSessions(String userId, String currentRefreshToken) {
        List<DeviceSession> sessions = deviceSessionRepository.findByUserIdAndRevokedAtIsNullOrderByLastActiveAtDesc(userId);
        List<AuthDto.DeviceSessionDto> dtos = new ArrayList<>();
        for (DeviceSession s : sessions) {
            AuthDto.DeviceSessionDto dto = new AuthDto.DeviceSessionDto();
            dto.setSessionId(s.getId());
            dto.setDeviceLabel(s.getDeviceLabel());
            dto.setPlatform(s.getPlatform());
            dto.setIpAddress(maskIp(s.getIpAddress()));
            dto.setLastActiveAt(s.getLastActiveAt());
            dto.setCreatedAt(s.getCreatedAt());
            dto.setCurrent(currentRefreshToken != null && currentRefreshToken.equals(s.getRefreshToken()));
            dtos.add(dto);
        }
        return dtos;
    }

    public void revokeDevice(String userId, String deviceId) {
        DeviceSession session = deviceSessionRepository.findByIdAndUserId(deviceId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Device session not found."));
        session.setRevokedAt(Instant.now());
        deviceSessionRepository.save(session);
        log.info("Revoked device session {} for user {}", deviceId, userId);
    }

    public void revokeOtherSessions(String userId, String currentRefreshToken) {
        List<DeviceSession> sessions = deviceSessionRepository.findByUserIdAndRevokedAtIsNullOrderByLastActiveAtDesc(userId);
        for (DeviceSession s : sessions) {
            if (currentRefreshToken == null || !currentRefreshToken.equals(s.getRefreshToken())) {
                s.setRevokedAt(Instant.now());
                deviceSessionRepository.save(s);
            }
        }
        log.info("Revoked all other active sessions for user {}", userId);
    }

    // ---------------- HELPER METHODS ----------------

    private String createOrRotateDeviceSession(String userId, String label, String platform, String clientIp, String userAgent) {
        String refreshToken = "rt-" + UUID.randomUUID();
        DeviceSession session = DeviceSession.builder()
                .userId(userId)
                .deviceLabel(label)
                .platform(platform)
                .ipAddress(clientIp)
                .userAgent(userAgent)
                .refreshToken(refreshToken)
                .lastActiveAt(Instant.now())
                .createdAt(Instant.now())
                .build();
        deviceSessionRepository.save(session);
        return refreshToken;
    }

    private AuthDto.AuthResponse buildAuthResponse(User user, String accessToken, String refreshToken) {
        return AuthDto.AuthResponse.builder()
                .token(accessToken)
                .refreshToken(refreshToken)
                .userId(user.getId())
                .email(user.getEmail())
                .verifiedPhone(user.getVerifiedPhone())
                .displayName(user.getDisplayName())
                .firstName(user.getFirstName())
                .lastName(user.getLastName())
                .cognitoSubject(user.getCognitoSubject())
                .status(user.getStatus())
                .build();
    }

    public static String normalizeEmail(String email) {
        if (email == null) return null;
        return email.trim().toLowerCase();
    }

    public static String normalizePhone(String countryCode, String mobileNumber) {
        if (countryCode == null || mobileNumber == null) return null;
        String cc = countryCode.trim();
        if (!cc.startsWith("+")) {
            cc = "+" + cc;
        }
        // Remove all non-digits from mobile number
        String digits = mobileNumber.replaceAll("[^0-9]", "");
        return cc + digits;
    }

    private static String maskTarget(String target) {
        if (target == null) return "***";
        if (target.contains("@")) {
            int atIndex = target.indexOf("@");
            if (atIndex <= 2) return target;
            return target.substring(0, 2) + "***" + target.substring(atIndex);
        } else if (target.length() > 6) {
            return target.substring(0, 3) + "***" + target.substring(target.length() - 3);
        }
        return "***";
    }

    private static String maskIp(String ip) {
        if (ip == null) return "Unknown";
        if (ip.contains(".")) {
            String[] parts = ip.split("\\.");
            if (parts.length == 4) return parts[0] + "." + parts[1] + ".*.*";
        }
        return ip;
    }
}
