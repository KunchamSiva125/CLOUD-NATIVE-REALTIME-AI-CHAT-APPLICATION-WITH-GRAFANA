package com.chatmee.repository;

import com.chatmee.model.Message;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MessageRepository extends MongoRepository<Message, String> {
    Page<Message> findByConversationIdAndDeletedAtIsNullOrderByCreatedAtDesc(String conversationId, Pageable pageable);
    List<Message> findByConversationIdAndDeletedAtIsNullOrderByCreatedAtAsc(String conversationId);
    Optional<Message> findByConversationIdAndClientMessageId(String conversationId, String clientMessageId);
    List<Message> findByConversationIdAndPinnedTrue(String conversationId);
    List<Message> findByConversationIdInAndTextContainingIgnoreCase(List<String> conversationIds, String text);
}
