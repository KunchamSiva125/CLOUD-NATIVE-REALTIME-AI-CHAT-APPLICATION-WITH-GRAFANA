package com.chatmee.repository;

import com.chatmee.model.Conversation;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ConversationRepository extends MongoRepository<Conversation, String> {
    List<Conversation> findByMemberIdsContainingOrderByLastMessageAtDesc(String userId);
    List<Conversation> findByTitleContainingIgnoreCase(String title);
}
