package com.chatmee.repository;

import com.chatmee.model.User;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends MongoRepository<User, String> {
    Optional<User> findByCognitoSubject(String cognitoSubject);
    Optional<User> findByEmail(String email);
    Optional<User> findByVerifiedPhone(String verifiedPhone);
    boolean existsByEmail(String email);
    boolean existsByVerifiedPhone(String verifiedPhone);
    List<User> findByDisplayNameContainingIgnoreCase(String displayName);
    List<User> findByDisplayNameContainingIgnoreCaseOrEmailContainingIgnoreCaseOrVerifiedPhoneContaining(
            String displayName, String email, String verifiedPhone);
}
