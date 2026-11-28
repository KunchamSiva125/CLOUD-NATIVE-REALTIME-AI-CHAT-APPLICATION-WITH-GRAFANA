package com.chatmee.repository;

import com.chatmee.model.OtpChallenge;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface OtpChallengeRepository extends MongoRepository<OtpChallenge, String> {
    Optional<OtpChallenge> findTopByTargetAndPurposeOrderByCreatedAtDesc(String target, String purpose);
    Optional<OtpChallenge> findByVerificationTokenAndVerifiedTrue(String verificationToken);
}
