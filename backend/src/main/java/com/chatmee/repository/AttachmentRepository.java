package com.chatmee.repository;

import com.chatmee.model.Attachment;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AttachmentRepository extends MongoRepository<Attachment, String> {
    List<Attachment> findByConversationIdOrderByCreatedAtDesc(String conversationId);
    List<Attachment> findByIdIn(List<String> ids);
}
