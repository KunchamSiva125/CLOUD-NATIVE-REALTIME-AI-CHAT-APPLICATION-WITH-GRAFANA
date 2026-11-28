package com.chatmee.repository;

import com.chatmee.model.AiMemory;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AiMemoryRepository extends MongoRepository<AiMemory, String> {
    List<AiMemory> findByOwnerUserId(String ownerUserId);
    Optional<AiMemory> findByOwnerUserIdAndKey(String ownerUserId, String key);
    void deleteByOwnerUserId(String ownerUserId);
}
