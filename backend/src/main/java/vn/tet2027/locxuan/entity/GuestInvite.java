package vn.tet2027.locxuan.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "guest_invite")
public class GuestInvite {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 32)
    private String code;

    @Column(nullable = false, length = 80)
    private String guestName;

    @Column(nullable = false)
    private boolean active = true;

    @Column(nullable = false)
    private int balance = 0;

    // Hái Lộc Lì Xì (1 lượt)
    @Column(nullable = false)
    private boolean lixiPlayed = false;

    @Column(length = 24)
    private String lixiWord;

    private Integer lixiAmount;

    @Column(length = 64)
    private String lixiLabel;

    @Column(length = 64)
    private String lixiCouplet;

    @Column(length = 400)
    private String lixiWish;

    @Column(length = 24)
    private String lixiIcon;

    // Vòng Quay Khai Xuân (1 lượt)
    @Column(nullable = false)
    private boolean wheelPlayed = false;

    private Integer wheelSegmentIndex;

    @Column(length = 40)
    private String wheelLabel;

    private Boolean wheelMystery;

    private Integer wheelAmount;

    @Column(length = 64)
    private String wheelCouplet;

    @Column(length = 400)
    private String wheelWish;

    @Column(length = 24)
    private String wheelIcon;

    // Thông tin nhận lì xì — chỉ ảnh QR, chỉ Admin xem được
    @Column(columnDefinition = "TEXT")
    private String payoutQrImage;

    @Column(length = 160)
    private String guestWish;

    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean payoutPaid = false;

    private Instant payoutPaidAt;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;

    public GuestInvite() {}

    public GuestInvite(String code, String guestName) {
        this.code = code.trim().toUpperCase();
        this.guestName = guestName.trim();
        this.active = true;
    }

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getGuestName() { return guestName; }
    public void setGuestName(String guestName) { this.guestName = guestName; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public int getBalance() { return balance; }
    public void setBalance(int balance) { this.balance = balance; }

    public boolean isLixiPlayed() { return lixiPlayed; }
    public void setLixiPlayed(boolean lixiPlayed) { this.lixiPlayed = lixiPlayed; }
    public String getLixiWord() { return lixiWord; }
    public void setLixiWord(String lixiWord) { this.lixiWord = lixiWord; }
    public Integer getLixiAmount() { return lixiAmount; }
    public void setLixiAmount(Integer lixiAmount) { this.lixiAmount = lixiAmount; }
    public String getLixiLabel() { return lixiLabel; }
    public void setLixiLabel(String lixiLabel) { this.lixiLabel = lixiLabel; }
    public String getLixiCouplet() { return lixiCouplet; }
    public void setLixiCouplet(String lixiCouplet) { this.lixiCouplet = lixiCouplet; }
    public String getLixiWish() { return lixiWish; }
    public void setLixiWish(String lixiWish) { this.lixiWish = lixiWish; }
    public String getLixiIcon() { return lixiIcon; }
    public void setLixiIcon(String lixiIcon) { this.lixiIcon = lixiIcon; }

    public boolean isWheelPlayed() { return wheelPlayed; }
    public void setWheelPlayed(boolean wheelPlayed) { this.wheelPlayed = wheelPlayed; }
    public Integer getWheelSegmentIndex() { return wheelSegmentIndex; }
    public void setWheelSegmentIndex(Integer wheelSegmentIndex) { this.wheelSegmentIndex = wheelSegmentIndex; }
    public String getWheelLabel() { return wheelLabel; }
    public void setWheelLabel(String wheelLabel) { this.wheelLabel = wheelLabel; }
    public Boolean getWheelMystery() { return wheelMystery; }
    public void setWheelMystery(Boolean wheelMystery) { this.wheelMystery = wheelMystery; }
    public Integer getWheelAmount() { return wheelAmount; }
    public void setWheelAmount(Integer wheelAmount) { this.wheelAmount = wheelAmount; }
    public String getWheelCouplet() { return wheelCouplet; }
    public void setWheelCouplet(String wheelCouplet) { this.wheelCouplet = wheelCouplet; }
    public String getWheelWish() { return wheelWish; }
    public void setWheelWish(String wheelWish) { this.wheelWish = wheelWish; }
    public String getWheelIcon() { return wheelIcon; }
    public void setWheelIcon(String wheelIcon) { this.wheelIcon = wheelIcon; }

    public String getPayoutQrImage() { return payoutQrImage; }
    public void setPayoutQrImage(String payoutQrImage) { this.payoutQrImage = payoutQrImage; }
    public String getGuestWish() { return guestWish; }
    public void setGuestWish(String guestWish) { this.guestWish = guestWish; }
    public boolean isPayoutPaid() { return payoutPaid; }
    public void setPayoutPaid(boolean payoutPaid) { this.payoutPaid = payoutPaid; }
    public Instant getPayoutPaidAt() { return payoutPaidAt; }
    public void setPayoutPaidAt(Instant payoutPaidAt) { this.payoutPaidAt = payoutPaidAt; }

    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
