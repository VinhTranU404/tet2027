package vn.tet2027.locxuan.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * Phiên đăng nhập khách mời lưu dạng mã băm SHA-256 trong DB.
 * Hỗ trợ Authorization: Bearer <token> để hoạt động mượt trên iOS Safari / Zalo / Messenger
 * (nơi cookie chéo domain SameSite=None bị chặn bởi ITP).
 */
@Entity
@Table(name = "guest_session")
public class GuestSession {

    @Id
    @Column(length = 64)
    private String tokenHash;

    @Column(nullable = false)
    private Long inviteId;

    @Column(nullable = false)
    private Instant expiresAt;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    public GuestSession() {}

    public GuestSession(String tokenHash, Long inviteId, Instant expiresAt) {
        this.tokenHash = tokenHash;
        this.inviteId = inviteId;
        this.expiresAt = expiresAt;
    }

    @PrePersist
    void onCreate() {
        this.createdAt = Instant.now();
    }

    public String getTokenHash() { return tokenHash; }
    public Long getInviteId() { return inviteId; }
    public Instant getExpiresAt() { return expiresAt; }
    public Instant getCreatedAt() { return createdAt; }
}
