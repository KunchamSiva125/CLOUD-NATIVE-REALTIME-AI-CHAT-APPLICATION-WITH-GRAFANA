package com.chatmee.service;

import com.chatmee.dto.ConversationDto;
import com.chatmee.model.Conversation;
import com.chatmee.model.ConversationMember;
import com.chatmee.model.User;
import com.chatmee.repository.ConversationMemberRepository;
import com.chatmee.repository.ConversationRepository;
import com.chatmee.repository.UserRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class ConversationService {

    private final ConversationRepository conversationRepository;
    private final ConversationMemberRepository memberRepository;
    private final UserRepository userRepository;

    public ConversationService(ConversationRepository conversationRepository,
                               ConversationMemberRepository memberRepository,
                               UserRepository userRepository) {
        this.conversationRepository = conversationRepository;
        this.memberRepository = memberRepository;
        this.userRepository = userRepository;
    }

    public Conversation createConversation(String creatorUserId, ConversationDto.CreateConversationRequest request) {
        Set<String> memberIds = new HashSet<>(request.getMemberIds());
        memberIds.add(creatorUserId);

        String title = request.getTitle();
        if ("DIRECT".equalsIgnoreCase(request.getType()) && (title == null || title.isBlank())) {
            String otherUserId = memberIds.stream()
                    .filter(id -> !id.equals(creatorUserId))
                    .findFirst()
                    .orElse(creatorUserId);
            title = userRepository.findById(otherUserId)
                    .map(User::getDisplayName)
                    .orElse("Direct Chat");
        } else if (title == null || title.isBlank()) {
            title = "New Group";
        }

        Conversation conversation = Conversation.builder()
                .type(request.getType().toUpperCase())
                .title(title)
                .description(request.getDescription())
                .createdBy(creatorUserId)
                .memberIds(new ArrayList<>(memberIds))
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();

        Conversation saved = conversationRepository.save(conversation);

        for (String memberId : memberIds) {
            String role = memberId.equals(creatorUserId) ? "OWNER" : "MEMBER";
            ConversationMember member = ConversationMember.builder()
                    .conversationId(saved.getId())
                    .userId(memberId)
                    .role(role)
                    .joinedAt(Instant.now())
                    .build();
            memberRepository.save(member);
        }

        enrichDirectConversationTitle(saved, creatorUserId);
        return saved;
    }

    public List<Conversation> getUserConversations(String userId) {
        List<Conversation> conversations = conversationRepository.findByMemberIdsContainingOrderByLastMessageAtDesc(userId);
        conversations.forEach(c -> enrichDirectConversationTitle(c, userId));
        return conversations;
    }

    public Conversation getConversationById(String conversationId, String userId) {
        assertMember(conversationId, userId);
        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new IllegalArgumentException("Conversation not found"));
        enrichDirectConversationTitle(conversation, userId);
        return conversation;
    }

    public void enrichDirectConversationTitle(Conversation conv, String currentUserId) {
        if ("DIRECT".equalsIgnoreCase(conv.getType()) && conv.getMemberIds() != null) {
            String otherUserId = conv.getMemberIds().stream()
                    .filter(id -> !id.equals(currentUserId))
                    .findFirst()
                    .orElse(null);
            if (otherUserId != null) {
                userRepository.findById(otherUserId)
                        .ifPresent(u -> {
                            if (u.getDisplayName() != null && !u.getDisplayName().isBlank()) {
                                conv.setTitle(u.getDisplayName());
                            }
                        });
            }
        }
    }

    public List<ConversationMember> getConversationMembers(String conversationId, String userId) {
        assertMember(conversationId, userId);
        return memberRepository.findByConversationId(conversationId);
    }

    public ConversationMember addMember(String conversationId, String currentUserId, ConversationDto.AddMemberRequest request) {
        assertMember(conversationId, currentUserId);
        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new IllegalArgumentException("Conversation not found"));

        if (!conversation.getMemberIds().contains(request.getUserId())) {
            conversation.getMemberIds().add(request.getUserId());
            conversation.setUpdatedAt(Instant.now());
            conversationRepository.save(conversation);
        }

        return memberRepository.findByConversationIdAndUserId(conversationId, request.getUserId())
                .orElseGet(() -> memberRepository.save(ConversationMember.builder()
                        .conversationId(conversationId)
                        .userId(request.getUserId())
                        .role(request.getRole() != null ? request.getRole() : "MEMBER")
                        .joinedAt(Instant.now())
                        .build()));
    }

    public void removeMember(String conversationId, String currentUserId, String targetUserId) {
        assertMember(conversationId, currentUserId);
        ConversationMember currentMember = memberRepository.findByConversationIdAndUserId(conversationId, currentUserId)
                .orElseThrow(() -> new AccessDeniedException("Member not found"));

        if (!currentUserId.equals(targetUserId) && !"OWNER".equals(currentMember.getRole()) && !"ADMIN".equals(currentMember.getRole())) {
            throw new AccessDeniedException("Only conversation owners or admins can remove other members");
        }

        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new IllegalArgumentException("Conversation not found"));

        conversation.getMemberIds().remove(targetUserId);
        conversation.setUpdatedAt(Instant.now());
        conversationRepository.save(conversation);

        memberRepository.deleteByConversationIdAndUserId(conversationId, targetUserId);
    }

    public void assertMember(String conversationId, String userId) {
        boolean isMember = memberRepository.existsByConversationIdAndUserId(conversationId, userId);
        if (!isMember) {
            throw new AccessDeniedException("User " + userId + " is not an authorized member of conversation " + conversationId);
        }
    }
}
