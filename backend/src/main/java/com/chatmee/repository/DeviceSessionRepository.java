package com.chatmee.repository;

import com.chatmee.model.DeviceSession;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DeviceSessionRepository extends MongoRepository<DeviceSession, String> {
    List<DeviceSession> findByUserIdAndRevokedAtIsNullOrderByLastActiveAtDesc(String userId);
    List<DeviceSession> findByUserIdOrderByLastActiveAtDesc(String userId);
    Optional<DeviceSession> findByRefreshTokenAndRevokedAtIsNull(String refreshToken);
    Optional<DeviceSession> findByIdAndUserId(String id, String userId);
}
