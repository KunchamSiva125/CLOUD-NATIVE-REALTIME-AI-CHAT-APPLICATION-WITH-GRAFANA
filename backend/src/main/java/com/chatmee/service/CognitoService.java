package com.chatmee.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.auth.credentials.AnonymousCredentialsProvider;
import software.amazon.awssdk.core.client.config.ClientOverrideConfiguration;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.*;
import jakarta.annotation.PreDestroy;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;

@Service
public class CognitoService {

    private static final Logger log = LoggerFactory.getLogger(CognitoService.class);

    @Value("${chatmee.cognito.enabled:true}")
    private boolean enabled;

    @Value("${chatmee.cognito.user-pool-id:ap-south-1_J6uy2AyQf}")
    private String userPoolId;

    @Value("${chatmee.cognito.client-id:11doh0aqsfe47cfmkn4h2ctgq0}")
    private String clientId;

    @Value("${chatmee.cognito.client-secret:}")
    private String clientSecret;

    @Value("${chatmee.cognito.region:ap-south-1}")
    private String region;

    public boolean isEnabled() {
        return enabled;
    }

    private volatile CognitoIdentityProviderClient cachedClient;

    private synchronized CognitoIdentityProviderClient getClient() {
        if (cachedClient == null) {
            ClientOverrideConfiguration config = ClientOverrideConfiguration.builder()
                    .apiCallTimeout(Duration.ofSeconds(4))
                    .apiCallAttemptTimeout(Duration.ofSeconds(3))
                    .build();
            cachedClient = CognitoIdentityProviderClient.builder()
                    .region(Region.of(region))
                    .credentialsProvider(AnonymousCredentialsProvider.create())
                    .overrideConfiguration(config)
                    .build();
        }
        return cachedClient;
    }

    @PreDestroy
    public void cleanup() {
        if (cachedClient != null) {
            try {
                cachedClient.close();
            } catch (Exception ignored) {
            }
        }
    }

    public String calculateSecretHash(String username) {
        if (clientSecret == null || clientSecret.trim().isEmpty()) {
            return null;
        }
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec secretKeySpec = new SecretKeySpec(clientSecret.trim().getBytes(StandardCharsets.UTF_8),
                    "HmacSHA256");
            mac.init(secretKeySpec);
            mac.update(username.trim().getBytes(StandardCharsets.UTF_8));
            byte[] rawHmac = mac.doFinal(clientId.trim().getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(rawHmac);
        } catch (Exception e) {
            log.error("Failed to compute Cognito SECRET_HASH: {}", e.getMessage());
            return null;
        }
    }

    public boolean dispatchRealEmailOtp(String email, String password) {
        if (!enabled)
            return false;
        String pass = (password != null && password.length() >= 8) ? password : "ChatMee@Live2026!";
        try {
            CognitoIdentityProviderClient client = getClient();
            SignUpRequest.Builder builder = SignUpRequest.builder()
                    .clientId(clientId)
                    .username(email)
                    .password(pass)
                    .userAttributes(AttributeType.builder().name("email").value(email).build());

            String hash = calculateSecretHash(email);
            if (hash != null)
                builder.secretHash(hash);

            SignUpResponse response = client.signUp(builder.build());
            log.info(">>> [AWS COGNITO REAL EMAIL SENT] Successfully sent real OTP email to {} via delivery: {}", email,
                    response.codeDeliveryDetails());
            return true;
        } catch (UsernameExistsException e) {
            log.info("User {} already in Cognito, requesting resendConfirmationCode...", email);
            return resendConfirmationCode(email);
        } catch (Exception e) {
            log.error(">>> [AWS COGNITO EMAIL ERROR] Failed to send real email to {}: {}", email, e.getMessage());
            return false;
        }
    }

    public boolean dispatchRealSmsOtp(String phone, String password) {
        if (!enabled)
            return false;
        String pass = (password != null && password.length() >= 8) ? password : "ChatMee@Live2026!";
        try {
            CognitoIdentityProviderClient client = getClient();
            SignUpRequest.Builder builder = SignUpRequest.builder()
                    .clientId(clientId)
                    .username(phone)
                    .password(pass)
                    .userAttributes(AttributeType.builder().name("phone_number").value(phone).build());

            String hash = calculateSecretHash(phone);
            if (hash != null)
                builder.secretHash(hash);

            SignUpResponse response = client.signUp(builder.build());
            log.info(">>> [AWS COGNITO REAL SMS SENT] Successfully triggered real SMS to {} via delivery: {}", phone,
                    response.codeDeliveryDetails());
            return true;
        } catch (UsernameExistsException e) {
            log.info("Phone user {} already in Cognito, resending confirmation code...", phone);
            return resendConfirmationCode(phone);
        } catch (Exception e) {
            log.error(">>> [AWS COGNITO SMS ERROR] Failed to send real SMS to {}: {}", phone, e.getMessage());
            return false;
        }
    }

    public boolean resendConfirmationCode(String username) {
        if (!enabled)
            return false;
        try {
            CognitoIdentityProviderClient client = getClient();
            ResendConfirmationCodeRequest.Builder builder = ResendConfirmationCodeRequest.builder()
                    .clientId(clientId)
                    .username(username);

            String hash = calculateSecretHash(username);
            if (hash != null)
                builder.secretHash(hash);

            ResendConfirmationCodeResponse response = client.resendConfirmationCode(builder.build());
            log.info(">>> [AWS COGNITO RESEND] Re-sent verification code to {}: {}", username,
                    response.codeDeliveryDetails());
            return true;
        } catch (Exception e) {
            log.error(">>> [AWS COGNITO RESEND ERROR] Failed to resend code to {}: {}", username, e.getMessage());
            return false;
        }
    }

    public boolean confirmSignUp(String username, String confirmationCode) {
        if (!enabled)
            return false;
        try {
            CognitoIdentityProviderClient client = getClient();
            ConfirmSignUpRequest.Builder builder = ConfirmSignUpRequest.builder()
                    .clientId(clientId)
                    .username(username)
                    .confirmationCode(confirmationCode);

            String hash = calculateSecretHash(username);
            if (hash != null)
                builder.secretHash(hash);

            client.confirmSignUp(builder.build());
            log.info(">>> [AWS COGNITO CONFIRMED] User {} successfully CONFIRMED in AWS Cognito User Pool!", username);
            return true;
        } catch (NotAuthorizedException e) {
            if (e.getMessage() != null && e.getMessage().contains("Current status is CONFIRMED")) {
                log.info("User {} is already CONFIRMED in AWS Cognito User Pool.", username);
                return true;
            }
            log.error(">>> [AWS COGNITO CONFIRM ERROR] Confirmation failed in Cognito for {}: {}", username,
                    e.getMessage());
            return false;
        } catch (Exception e) {
            log.error(">>> [AWS COGNITO CONFIRM ERROR] Confirmation failed in Cognito for {}: {}", username,
                    e.getMessage());
            return false;
        }
    }
}
