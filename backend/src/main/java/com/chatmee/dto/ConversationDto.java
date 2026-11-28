package com.chatmee.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;

import java.util.ArrayList;
import java.util.List;

public class ConversationDto {

    public static class CreateConversationRequest {
        @NotBlank(message = "Type must be DIRECT or GROUP")
        private String type;

        private String title;
        private String description;

        @NotEmpty(message = "At least one member is required")
        private List<String> memberIds = new ArrayList<>();

        public CreateConversationRequest() {}
        public CreateConversationRequest(String type, String title, String description, List<String> memberIds) {
            this.type = type;
            this.title = title;
            this.description = description;
            if (memberIds != null) this.memberIds = memberIds;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private String type;
            private String title;
            private String description;
            private List<String> memberIds = new ArrayList<>();

            public Builder type(String type) { this.type = type; return this; }
            public Builder title(String title) { this.title = title; return this; }
            public Builder description(String description) { this.description = description; return this; }
            public Builder memberIds(List<String> memberIds) { this.memberIds = memberIds; return this; }

            public CreateConversationRequest build() {
                return new CreateConversationRequest(type, title, description, memberIds);
            }
        }

        public String getType() { return type; }
        public void setType(String type) { this.type = type; }

        public String getTitle() { return title; }
        public void setTitle(String title) { this.title = title; }

        public String getDescription() { return description; }
        public void setDescription(String description) { this.description = description; }

        public List<String> getMemberIds() { return memberIds; }
        public void setMemberIds(List<String> memberIds) { this.memberIds = memberIds; }
    }

    public static class AddMemberRequest {
        @NotBlank(message = "User ID is required")
        private String userId;
        private String role = "MEMBER";

        public AddMemberRequest() {}
        public AddMemberRequest(String userId, String role) {
            this.userId = userId;
            if (role != null) this.role = role;
        }

        public static Builder builder() { return new Builder(); }

        public static class Builder {
            private String userId;
            private String role = "MEMBER";

            public Builder userId(String userId) { this.userId = userId; return this; }
            public Builder role(String role) { this.role = role; return this; }

            public AddMemberRequest build() {
                return new AddMemberRequest(userId, role);
            }
        }

        public String getUserId() { return userId; }
        public void setUserId(String userId) { this.userId = userId; }

        public String getRole() { return role; }
        public void setRole(String role) { this.role = role; }
    }
}
