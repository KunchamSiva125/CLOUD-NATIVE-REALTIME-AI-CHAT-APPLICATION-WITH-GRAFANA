package com.chatmee.repository;

import com.chatmee.model.ConversationMember;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ConversationMemberRepository extends MongoRepository<ConversationMember, String> {
    Optional<ConversationMember> findByConversationIdAndUserId(String conversationId, String userId);
    List<ConversationMember> findByConversationId(String conversationId);
    List<ConversationMember> findByUserId(String userId);
    boolean existsByConversationIdAndUserId(String conversationId, String userId);
    void deleteByConversationIdAndUserId(String conversationId, String userId);
}
