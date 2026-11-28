package com.chatmee.repository;

import com.chatmee.model.AiAutomationConfig;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AiAutomationConfigRepository extends MongoRepository<AiAutomationConfig, String> {
    Optional<AiAutomationConfig> findByConversationIdAndOwnerUserId(String conversationId, String ownerUserId);
    List<AiAutomationConfig> findByConversationIdAndEnabledTrue(String conversationId);
    List<AiAutomationConfig> findByOwnerUserId(String ownerUserId);
}
