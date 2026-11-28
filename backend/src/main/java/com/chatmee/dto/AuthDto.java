package com.chatmee.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public class AuthDto {

    public static class DevLoginRequest {
        @NotBlank(message = "Email is required")
        @Email(message = "Invalid email format")
        private String email;

        @NotBlank(message = "Display name is required")
        private String displayName;

        public DevLoginRequest() {}
        public DevLoginRequest(String email, String displayName) {
            this.email = email;
            this.displayName = displayName;
        }

        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }

        public String getDisplayName() { return displayName; }
        public void setDisplayName(String displayName) { this.displayName = displayName; }
    }

    // ---------------- MOBILE AUTH REQUESTS ----------------

    public static class SendMobileOtpRequest {
        @NotBlank(message = "Country code is required")
        private String countryCode;

        @NotBlank(message = "Mobile number is required")
        private String mobileNumber;

        private String purpose = "LOGIN"; // LOGIN, SIGNUP, FORGOT_PASSWORD

        public SendMobileOtpRequest() {}

        public String getCountryCode() { return countryCode; }
        public void setCountryCode(String countryCode) { this.countryCode = countryCode; }

        public String getMobileNumber() { return mobileNumber; }
        public void setMobileNumber(String mobileNumber) { this.mobileNumber = mobileNumber; }

        public String getPurpose() { return purpose; }
        public void setPurpose(String purpose) { this.purpose = purpose; }
    }

    public static class VerifyMobileOtpRequest {
        @NotBlank(message = "Country code is required")
        private String countryCode;

        @NotBlank(message = "Mobile number is required")
        private String mobileNumber;

        @NotBlank(message = "OTP code is required")
        private String otpCode;

        private String purpose = "LOGIN";

        public VerifyMobileOtpRequest() {}

        public String getCountryCode() { return countryCode; }
        public void setCountryCode(String countryCode) { this.countryCode = countryCode; }

        public String getMobileNumber() { return mobileNumber; }
        public void setMobileNumber(String mobileNumber) { this.mobileNumber = mobileNumber; }

        public String getOtpCode() { return otpCode; }
        public void setOtpCode(String otpCode) { this.otpCode = otpCode; }

        public String getPurpose() { return purpose; }
        public void setPurpose(String purpose) { this.purpose = purpose; }
    }

    public static class MobileRegisterRequest {
        @NotBlank(message = "First name is required")
        private String firstName;

        @NotBlank(message = "Last name is required")
        private String lastName;

        @NotBlank(message = "Country code is required")
        private String countryCode;

        @NotBlank(message = "Mobile number is required")
        private String mobileNumber;

        @NotBlank(message = "Verification token is required from verified OTP step")
        private String verificationToken;

        @NotBlank(message = "Password is required")
        @Size(min = 8, message = "Password must be at least 8 characters")
        private String password;

        @NotBlank(message = "Confirm password is required")
        private String confirmPassword;

        public MobileRegisterRequest() {}

        public String getFirstName() { return firstName; }
        public void setFirstName(String firstName) { this.firstName = firstName; }

        public String getLastName() { return lastName; }
        public void setLastName(String lastName) { this.lastName = lastName; }

        public String getCountryCode() { return countryCode; }
        public void setCountryCode(String countryCode) { this.countryCode = countryCode; }

        public String getMobileNumber() { return mobileNumber; }
        public void setMobileNumber(String mobileNumber) { this.mobileNumber = mobileNumber; }

        public String getVerificationToken() { return verificationToken; }
        public void setVerificationToken(String verificationToken) { this.verificationToken = verificationToken; }

        public String getPassword() { return password; }
        public void setPassword(String password) { this.password = password; }

        public String getConfirmPassword() { return confirmPassword; }
        public void setConfirmPassword(String confirmPassword) { this.confirmPassword = confirmPassword; }
    }

    public static class MobileLoginRequest {
        @NotBlank(message = "Country code is required")
        private String countryCode;

        @NotBlank(message = "Mobile number is required")
        private String mobileNumber;

        private String otpCode;
        private String password;
        private String verificationToken;

        public MobileLoginRequest() {}

        public String getCountryCode() { return countryCode; }
        public void setCountryCode(String countryCode) { this.countryCode = countryCode; }

        public String getMobileNumber() { return mobileNumber; }
        public void setMobileNumber(String mobileNumber) { this.mobileNumber = mobileNumber; }

        public String getOtpCode() { return otpCode; }
        public void setOtpCode(String otpCode) { this.otpCode = otpCode; }

        public String getPassword() { return password; }
        public void setPassword(String password) { this.password = password; }

        public String getVerificationToken() { return verificationToken; }
        public void setVerificationToken(String verificationToken) { this.verificationToken = verificationToken; }
    }

    public static class MobileForgotPasswordRequest {
        @NotBlank(message = "Country code is required")
        private String countryCode;

        @NotBlank(message = "Mobile number is required")
        private String mobileNumber;

        public MobileForgotPasswordRequest() {}
        public MobileForgotPasswordRequest(String countryCode, String mobileNumber) {
            this.countryCode = countryCode;
            this.mobileNumber = mobileNumber;
        }

        public String getCountryCode() { return countryCode; }
        public void setCountryCode(String countryCode) { this.countryCode = countryCode; }

        public String getMobileNumber() { return mobileNumber; }
        public void setMobileNumber(String mobileNumber) { this.mobileNumber = mobileNumber; }
    }

    public static class MobileResetPasswordRequest {
        @NotBlank(message = "Country code is required")
        private String countryCode;

        @NotBlank(message = "Mobile number is required")
        private String mobileNumber;

        @NotBlank(message = "Verification token is required")
        private String verificationToken;

        @NotBlank(message = "New password is required")
        @Size(min = 8, message = "Password must be at least 8 characters")
        private String newPassword;

        @NotBlank(message = "Confirm password is required")
        private String confirmPassword;

        public MobileResetPasswordRequest() {}

        public String getCountryCode() { return countryCode; }
        public void setCountryCode(String countryCode) { this.countryCode = countryCode; }

        public String getMobileNumber() { return mobileNumber; }
        public void setMobileNumber(String mobileNumber) { this.mobileNumber = mobileNumber; }

        public String getVerificationToken() { return verificationToken; }
        public void setVerificationToken(String verificationToken) { this.verificationToken = verificationToken; }

        public String getNewPassword() { return newPassword; }
        public void setNewPassword(String newPassword) { this.newPassword = newPassword; }

        public String getConfirmPassword() { return confirmPassword; }
        public void setConfirmPassword(String confirmPassword) { this.confirmPassword = confirmPassword; }
    }

    // ---------------- EMAIL / GMAIL AUTH REQUESTS ----------------

    public static class SendEmailOtpRequest {
        @NotBlank(message = "Email is required")
        @Email(message = "Invalid email format")
        private String email;

        private String purpose = "SIGNUP"; // SIGNUP, FORGOT_PASSWORD

        public SendEmailOtpRequest() {}

        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }

        public String getPurpose() { return purpose; }
        public void setPurpose(String purpose) { this.purpose = purpose; }
    }

    public static class VerifyEmailOtpRequest {
        @NotBlank(message = "Email is required")
        @Email(message = "Invalid email format")
        private String email;

        @NotBlank(message = "OTP code is required")
        private String otpCode;

        private String purpose = "SIGNUP";

        public VerifyEmailOtpRequest() {}

        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }

        public String getOtpCode() { return otpCode; }
        public void setOtpCode(String otpCode) { this.otpCode = otpCode; }

        public String getPurpose() { return purpose; }
        public void setPurpose(String purpose) { this.purpose = purpose; }
    }

    public static class EmailRegisterRequest {
        @NotBlank(message = "First name is required")
        private String firstName;

        @NotBlank(message = "Last name is required")
        private String lastName;

        @NotBlank(message = "Email is required")
        @Email(message = "Invalid email format")
        private String email;

        @NotBlank(message = "Verification token is required from verified OTP step")
        private String verificationToken;

        @NotBlank(message = "Password is required")
        @Size(min = 8, message = "Password must be at least 8 characters")
        private String password;

        @NotBlank(message = "Confirm password is required")
        private String confirmPassword;

        public EmailRegisterRequest() {}

        public String getFirstName() { return firstName; }
        public void setFirstName(String firstName) { this.firstName = firstName; }

        public String getLastName() { return lastName; }
        public void setLastName(String lastName) { this.lastName = lastName; }

        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }

        public String getVerificationToken() { return verificationToken; }
        public void setVerificationToken(String verificationToken) { this.verificationToken = verificationToken; }

        public String getPassword() { return password; }
        public void setPassword(String password) { this.password = password; }

        public String getConfirmPassword() { return confirmPassword; }
        public void setConfirmPassword(String confirmPassword) { this.confirmPassword = confirmPassword; }
    }

    public static class EmailLoginRequest {
        @NotBlank(message = "Email is required")
        @Email(message = "Invalid email format")
        private String email;

        @NotBlank(message = "Password is required")
        private String password;

        private String mfaCode;

        public EmailLoginRequest() {}

        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }

        public String getPassword() { return password; }
        public void setPassword(String password) { this.password = password; }

        public String getMfaCode() { return mfaCode; }
        public void setMfaCode(String mfaCode) { this.mfaCode = mfaCode; }
    }

    public static class EmailForgotPasswordRequest {
        @NotBlank(message = "Email is required")
        @Email(message = "Invalid email format")
        private String email;

        public EmailForgotPasswordRequest() {}
        public EmailForgotPasswordRequest(String email) {
            this.email = email;
        }

        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }
    }

    public static class EmailResetPasswordRequest {
        @NotBlank(message = "Email is required")
        @Email(message = "Invalid email format")
        private String email;

        @NotBlank(message = "Verification token is required")
        private String verificationToken;

        @NotBlank(message = "New password is required")
        @Size(min = 8, message = "Password must be at least 8 characters")
        private String newPassword;

        @NotBlank(message = "Confirm password is required")
        private String confirmPassword;

        public EmailResetPasswordRequest() {}

        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }

        public String getVerificationToken() { return verificationToken; }
        public void setVerificationToken(String verificationToken) { this.verificationToken = verificationToken; }

        public String getNewPassword() { return newPassword; }
        public void setNewPassword(String newPassword) { this.newPassword = newPassword; }

        public String getConfirmPassword() { return confirmPassword; }
        public void setConfirmPassword(String confirmPassword) { this.confirmPassword = confirmPassword; }
    }

    // ---------------- COMMON RESPONSES & GENERAL DTOs ----------------

    public static class OtpChallengeResponse {
        private boolean success;
        private String message;
        private String target;
        private int expiresInSeconds;
        private int cooldownSeconds;
        private String testOtpPreview; // In development mode, allows visual testing of challenge

        public OtpChallengeResponse() {}
        public OtpChallengeResponse(boolean success, String message, String target, int expiresInSeconds, int cooldownSeconds, String testOtpPreview) {
            this.success = success;
            this.message = message;
            this.target = target;
            this.expiresInSeconds = expiresInSeconds;
            this.cooldownSeconds = cooldownSeconds;
            this.testOtpPreview = testOtpPreview;
        }

        public boolean isSuccess() { return success; }
        public void setSuccess(boolean success) { this.success = success; }

        public String getMessage() { return message; }
        public void setMessage(String message) { this.message = message; }

        public String getTarget() { return target; }
        public void setTarget(String target) { this.target = target; }

        public int getExpiresInSeconds() { return expiresInSeconds; }
        public void setExpiresInSeconds(int expiresInSeconds) { this.expiresInSeconds = expiresInSeconds; }

        public int getCooldownSeconds() { return cooldownSeconds; }
        public void setCooldownSeconds(int cooldownSeconds) { this.cooldownSeconds = cooldownSeconds; }

        public String getTestOtpPreview() { return testOtpPreview; }
        public void setTestOtpPreview(String testOtpPreview) { this.testOtpPreview = testOtpPreview; }
    }

    public static class VerifyOtpResponse {
        private boolean verified;
        private String verificationToken;
        private String message;
        private boolean userExists;

        public VerifyOtpResponse() {}
        public VerifyOtpResponse(boolean verified, String verificationToken, String message, boolean userExists) {
            this.verified = verified;
            this.verificationToken = verificationToken;
            this.message = message;
            this.userExists = userExists;
        }

        public boolean isVerified() { return verified; }
        public void setVerified(boolean verified) { this.verified = verified; }

        public String getVerificationToken() { return verificationToken; }
        public void setVerificationToken(String verificationToken) { this.verificationToken = verificationToken; }

        public String getMessage() { return message; }
        public void setMessage(String message) { this.message = message; }

        public boolean isUserExists() { return userExists; }
        public void setUserExists(boolean userExists) { this.userExists = userExists; }
    }

    public static class RefreshTokenRequest {
        @NotBlank(message = "Refresh token is required")
        private String refreshToken;

        public RefreshTokenRequest() {}
        public RefreshTokenRequest(String refreshToken) { this.refreshToken = refreshToken; }

        public String getRefreshToken() { return refreshToken; }
        public void setRefreshToken(String refreshToken) { this.refreshToken = refreshToken; }
    }

    public static class DeviceSessionDto {
        private String sessionId;
        private String deviceLabel;
        private String platform;
        private String ipAddress;
        private Instant lastActiveAt;
        private Instant createdAt;
        private boolean current;

        public DeviceSessionDto() {}

        public String getSessionId() { return sessionId; }
        public void setSessionId(String sessionId) { this.sessionId = sessionId; }

        public String getDeviceLabel() { return deviceLabel; }
        public void setDeviceLabel(String deviceLabel) { this.deviceLabel = deviceLabel; }

        public String getPlatform() { return platform; }
        public void setPlatform(String platform) { this.platform = platform; }

        public String getIpAddress() { return ipAddress; }
        public void setIpAddress(String ipAddress) { this.ipAddress = ipAddress; }

        public Instant getLastActiveAt() { return lastActiveAt; }
        public void setLastActiveAt(Instant lastActiveAt) { this.lastActiveAt = lastActiveAt; }

        public Instant getCreatedAt() { return createdAt; }
        public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

        public boolean isCurrent() { return current; }
        public void setCurrent(boolean current) { this.current = current; }
    }

    public static class AuthResponse {
        private String token;
        private String refreshToken;
        private String userId;
        private String email;
        private String verifiedPhone;
        private String displayName;
        private String firstName;
        private String lastName;
        private String cognitoSubject;
        private String status;

        public AuthResponse() {}

        public AuthResponse(String token, String refreshToken, String userId, String email, String verifiedPhone,
                            String displayName, String firstName, String lastName, String cognitoSubject, String status) {
            this.token = token;
            this.refreshToken = refreshToken;
            this.userId = userId;
            this.email = email;
            this.verifiedPhone = verifiedPhone;
            this.displayName = displayName;
            this.firstName = firstName;
            this.lastName = lastName;
            this.cognitoSubject = cognitoSubject;
            this.status = status;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private String token;
            private String refreshToken;
            private String userId;
            private String email;
            private String verifiedPhone;
            private String displayName;
            private String firstName;
            private String lastName;
            private String cognitoSubject;
            private String status;

            public Builder token(String token) { this.token = token; return this; }
            public Builder refreshToken(String refreshToken) { this.refreshToken = refreshToken; return this; }
            public Builder userId(String userId) { this.userId = userId; return this; }
            public Builder email(String email) { this.email = email; return this; }
            public Builder verifiedPhone(String verifiedPhone) { this.verifiedPhone = verifiedPhone; return this; }
            public Builder displayName(String displayName) { this.displayName = displayName; return this; }
            public Builder firstName(String firstName) { this.firstName = firstName; return this; }
            public Builder lastName(String lastName) { this.lastName = lastName; return this; }
            public Builder cognitoSubject(String cognitoSubject) { this.cognitoSubject = cognitoSubject; return this; }
            public Builder status(String status) { this.status = status; return this; }

            public AuthResponse build() {
                return new AuthResponse(token, refreshToken, userId, email, verifiedPhone, displayName, firstName, lastName, cognitoSubject, status);
            }
        }

        public String getToken() { return token; }
        public void setToken(String token) { this.token = token; }

        public String getRefreshToken() { return refreshToken; }
        public void setRefreshToken(String refreshToken) { this.refreshToken = refreshToken; }

        public String getUserId() { return userId; }
        public void setUserId(String userId) { this.userId = userId; }

        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }

        public String getVerifiedPhone() { return verifiedPhone; }
        public void setVerifiedPhone(String verifiedPhone) { this.verifiedPhone = verifiedPhone; }

        public String getDisplayName() { return displayName; }
        public void setDisplayName(String displayName) { this.displayName = displayName; }

        public String getFirstName() { return firstName; }
        public void setFirstName(String firstName) { this.firstName = firstName; }

        public String getLastName() { return lastName; }
        public void setLastName(String lastName) { this.lastName = lastName; }

        public String getCognitoSubject() { return cognitoSubject; }
        public void setCognitoSubject(String cognitoSubject) { this.cognitoSubject = cognitoSubject; }

        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
    }
}
