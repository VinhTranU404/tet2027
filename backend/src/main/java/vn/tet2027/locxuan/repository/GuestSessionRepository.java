package vn.tet2027.locxuan.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.tet2027.locxuan.entity.GuestSession;

import java.time.Instant;
import java.util.Optional;

public interface GuestSessionRepository extends JpaRepository<GuestSession, String> {

    Optional<GuestSession> findByTokenHashAndExpiresAtAfter(String tokenHash, Instant now);

    @Modifying
    @Query("DELETE FROM GuestSession s WHERE s.inviteId = :inviteId")
    void deleteByInviteId(@Param("inviteId") Long inviteId);

    @Modifying
    @Query("DELETE FROM GuestSession s WHERE s.expiresAt <= :now")
    void deleteExpired(@Param("now") Instant now);
}
