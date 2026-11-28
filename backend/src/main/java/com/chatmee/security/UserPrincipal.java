package com.chatmee.security;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.Collections;

public class UserPrincipal implements UserDetails {

    private String id;
    private String email;
    private String displayName;
    private String cognitoSubject;
    private String role;

    public UserPrincipal() {}

    public UserPrincipal(String id, String email, String displayName, String cognitoSubject, String role) {
        this.id = id;
        this.email = email;
        this.displayName = displayName;
        this.cognitoSubject = cognitoSubject;
        this.role = role != null ? role : "USER";
    }

    public static Builder builder() {
        return new Builder();
    }

    public static class Builder {
        private String id;
        private String email;
        private String displayName;
        private String cognitoSubject;
        private String role;

        public Builder id(String id) { this.id = id; return this; }
        public Builder email(String email) { this.email = email; return this; }
        public Builder displayName(String displayName) { this.displayName = displayName; return this; }
        public Builder cognitoSubject(String cognitoSubject) { this.cognitoSubject = cognitoSubject; return this; }
        public Builder role(String role) { this.role = role; return this; }

        public UserPrincipal build() {
            return new UserPrincipal(id, email, displayName, cognitoSubject, role);
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }

    public String getCognitoSubject() { return cognitoSubject; }
    public void setCognitoSubject(String cognitoSubject) { this.cognitoSubject = cognitoSubject; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return Collections.singletonList(new SimpleGrantedAuthority("ROLE_" + (role != null ? role : "USER")));
    }

    @Override
    public String getPassword() {
        return null;
    }

    @Override
    public String getUsername() {
        return email != null ? email : id;
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return true;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isEnabled() {
        return true;
    }
}
