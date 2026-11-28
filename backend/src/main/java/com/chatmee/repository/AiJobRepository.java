package com.chatmee.repository;

import com.chatmee.model.AiJob;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AiJobRepository extends MongoRepository<AiJob, String> {
    Optional<AiJob> findByIdAndOwnerUserId(String id, String ownerUserId);
    Optional<AiJob> findByIdempotencyKey(String idempotencyKey);
    List<AiJob> findByConversationIdOrderByCreatedAtDesc(String conversationId);
    List<AiJob> findByStatus(String status);
}
