package com.chatmee.repository;

import com.chatmee.model.AiMessage;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AiMessageRepository extends MongoRepository<AiMessage, String> {
    List<AiMessage> findByAiConversationIdAndOwnerUserIdOrderByCreatedAtAsc(String aiConversationId, String ownerUserId);
    void deleteByAiConversationIdAndOwnerUserId(String aiConversationId, String ownerUserId);
}
