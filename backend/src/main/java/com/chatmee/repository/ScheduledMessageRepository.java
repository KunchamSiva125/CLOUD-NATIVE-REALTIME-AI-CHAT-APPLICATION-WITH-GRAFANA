package com.chatmee.repository;

import com.chatmee.model.ScheduledMessage;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;

@Repository
public interface ScheduledMessageRepository extends MongoRepository<ScheduledMessage, String> {
    List<ScheduledMessage> findByOwnerIdOrderByScheduledAtDesc(String ownerId);
    List<ScheduledMessage> findByStatusAndScheduledAtLessThanEqual(String status, Instant threshold);
}
