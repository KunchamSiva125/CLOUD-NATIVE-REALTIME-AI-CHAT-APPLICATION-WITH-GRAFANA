package com.chatmee.repository;

import com.chatmee.model.TaskReminder;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TaskReminderRepository extends MongoRepository<TaskReminder, String> {
    List<TaskReminder> findByOwnerIdOrderByCreatedAtDesc(String ownerId);
    List<TaskReminder> findByOwnerIdAndStatus(String ownerId, String status);
}
