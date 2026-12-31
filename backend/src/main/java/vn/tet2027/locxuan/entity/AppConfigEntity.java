package vn.tet2027.locxuan.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * Cấu hình toàn hệ thống lưu trong DB (1 dòng duy nhất id = 1).
 */
@Entity
@Table(name = "app_config")
public class AppConfigEntity {

    public static final long SINGLETON_ID = 1L;

    @Id
    private Long id = SINGLETON_ID;

    @Column(nullable = false, columnDefinition = "bigint default 2000000")
    private long budgetVnd = 2_000_000L;

    @Column(nullable = false, columnDefinition = "integer default 0")
    private int expectedGuests = 0;

    @Column(nullable = false)
    private Instant updatedAt;

    public AppConfigEntity() {}

    public AppConfigEntity(long budgetVnd) {
        this.id = SINGLETON_ID;
        this.budgetVnd = budgetVnd;
    }

    @PrePersist
    @PreUpdate
    void touch() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public long getBudgetVnd() { return budgetVnd; }
    public void setBudgetVnd(long budgetVnd) { this.budgetVnd = budgetVnd; }
    public int getExpectedGuests() { return expectedGuests; }
    public void setExpectedGuests(int expectedGuests) { this.expectedGuests = expectedGuests; }
    public Instant getUpdatedAt() { return updatedAt; }
}
