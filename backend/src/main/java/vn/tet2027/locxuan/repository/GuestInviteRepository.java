package vn.tet2027.locxuan.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.tet2027.locxuan.entity.GuestInvite;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface GuestInviteRepository extends JpaRepository<GuestInvite, Long> {

    Optional<GuestInvite> findByCodeIgnoreCase(String code);

    List<GuestInvite> findTop20ByLixiPlayedTrueOrWheelPlayedTrueOrderByUpdatedAtDesc();

    @Query("SELECT COALESCE(SUM(g.balance), 0) FROM GuestInvite g")
    long sumAllBalance();

    @Query("""
        SELECT COALESCE(SUM(
            (CASE WHEN g.lixiPlayed = false THEN 1 ELSE 0 END) +
            (CASE WHEN g.wheelPlayed = false THEN 1 ELSE 0 END)
        ), 0)
        FROM GuestInvite g
        WHERE g.active = true
        """)
    long countUnplayedActiveTurns();

    /**
     * Atomic update ngăn race-condition nếu người dùng bấm mở bao 2 lần cùng lúc.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
        UPDATE GuestInvite g
           SET g.lixiPlayed = true,
               g.lixiWord = :word,
               g.lixiAmount = :amount,
               g.lixiLabel = :label,
               g.lixiCouplet = :couplet,
               g.lixiWish = :wish,
               g.lixiIcon = :icon,
               g.balance = g.balance + :amount,
               g.updatedAt = :now
         WHERE g.id = :id AND g.lixiPlayed = false AND g.active = true
        """)
    int claimLixiTurn(
        @Param("id") Long id,
        @Param("word") String word,
        @Param("amount") int amount,
        @Param("label") String label,
        @Param("couplet") String couplet,
        @Param("wish") String wish,
        @Param("icon") String icon,
        @Param("now") Instant now
    );

    /**
     * Atomic update ngăn race-condition khi bấm quay vòng quay liên tục.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
        UPDATE GuestInvite g
           SET g.wheelPlayed = true,
               g.wheelSegmentIndex = :segmentIndex,
               g.wheelLabel = :label,
               g.wheelMystery = :mystery,
               g.wheelAmount = :amount,
               g.wheelCouplet = :couplet,
               g.wheelWish = :wish,
               g.wheelIcon = :icon,
               g.balance = g.balance + :amount,
               g.updatedAt = :now
         WHERE g.id = :id AND g.wheelPlayed = false AND g.active = true
        """)
    int claimWheelTurn(
        @Param("id") Long id,
        @Param("segmentIndex") int segmentIndex,
        @Param("label") String label,
        @Param("mystery") boolean mystery,
        @Param("amount") int amount,
        @Param("couplet") String couplet,
        @Param("wish") String wish,
        @Param("icon") String icon,
        @Param("now") Instant now
    );
}
