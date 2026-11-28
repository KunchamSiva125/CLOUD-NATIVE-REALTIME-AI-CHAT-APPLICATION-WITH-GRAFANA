package com.chatmee.repository;

import com.chatmee.model.AiConversation;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AiConversationRepository extends MongoRepository<AiConversation, String> {
    List<AiConversation> findByOwnerUserIdOrderByCreatedAtDesc(String ownerUserId);
    Optional<AiConversation> findByIdAndOwnerUserId(String id, String ownerUserId);
}
