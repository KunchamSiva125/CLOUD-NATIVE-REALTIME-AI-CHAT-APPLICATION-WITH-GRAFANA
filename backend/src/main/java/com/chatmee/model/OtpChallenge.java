package com.chatmee.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "otp_challenges")
@CompoundIndex(name = "target_purpose_idx", def = "{'target': 1, 'purpose': 1, 'createdAt': -1}")
public class OtpChallenge {

    @Id
    private String id;

    @Indexed
    private String target; // canonical E.164 phone or lowercase email

    private String purpose; // MOBILE_SIGNUP, MOBILE_LOGIN, MOBILE_FORGOT_PW, EMAIL_SIGNUP, EMAIL_FORGOT_PW
    private String otpCode;
    private Instant expiresAt;
    private boolean verified = false;
    private int attempts = 0;
    private String verificationToken; // Proof of successful verification to submit with final action
    private Instant createdAt = Instant.now();

    public OtpChallenge() {}

    public OtpChallenge(String id, String target, String purpose, String otpCode, Instant expiresAt,
                        boolean verified, int attempts, String verificationToken, Instant createdAt) {
        this.id = id;
        this.target = target;
        this.purpose = purpose;
        this.otpCode = otpCode;
        this.expiresAt = expiresAt;
        this.verified = verified;
        this.attempts = attempts;
        this.verificationToken = verificationToken;
        if (createdAt != null) this.createdAt = createdAt;
    }

    public static Builder builder() { return new Builder(); }

    public static class Builder {
        private String id;
        private String target;
        private String purpose;
        private String otpCode;
        private Instant expiresAt;
        private boolean verified = false;
        private int attempts = 0;
        private String verificationToken;
        private Instant createdAt = Instant.now();

        public Builder id(String id) { this.id = id; return this; }
        public Builder target(String target) { this.target = target; return this; }
        public Builder purpose(String purpose) { this.purpose = purpose; return this; }
        public Builder otpCode(String otpCode) { this.otpCode = otpCode; return this; }
        public Builder expiresAt(Instant expiresAt) { this.expiresAt = expiresAt; return this; }
        public Builder verified(boolean verified) { this.verified = verified; return this; }
        public Builder attempts(int attempts) { this.attempts = attempts; return this; }
        public Builder verificationToken(String verificationToken) { this.verificationToken = verificationToken; return this; }
        public Builder createdAt(Instant createdAt) { this.createdAt = createdAt; return this; }

        public OtpChallenge build() {
            return new OtpChallenge(id, target, purpose, otpCode, expiresAt, verified, attempts, verificationToken, createdAt);
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getTarget() { return target; }
    public void setTarget(String target) { this.target = target; }

    public String getPurpose() { return purpose; }
    public void setPurpose(String purpose) { this.purpose = purpose; }

    public String getOtpCode() { return otpCode; }
    public void setOtpCode(String otpCode) { this.otpCode = otpCode; }

    public Instant getExpiresAt() { return expiresAt; }
    public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }

    public boolean isVerified() { return verified; }
    public void setVerified(boolean verified) { this.verified = verified; }

    public int getAttempts() { return attempts; }
    public void setAttempts(int attempts) { this.attempts = attempts; }

    public String getVerificationToken() { return verificationToken; }
    public void setVerificationToken(String verificationToken) { this.verificationToken = verificationToken; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
