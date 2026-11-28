package com.chatmee.repository;

import com.chatmee.model.MultipartUploadSession;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface MultipartUploadSessionRepository extends MongoRepository<MultipartUploadSession, String> {
    Optional<MultipartUploadSession> findByIdAndOwnerUserId(String id, String ownerUserId);
}
