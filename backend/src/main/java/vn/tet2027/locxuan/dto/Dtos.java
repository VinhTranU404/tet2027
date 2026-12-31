package vn.tet2027.locxuan.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class Dtos {

    private Dtos() {}

    public record EnterRequest(
        @NotBlank(message = "Vui lòng nhập mã mời.")
        @Size(max = 32, message = "Mã mời quá dài.")
        String inviteCode
    ) {}

    public record EnterResponse(
        boolean ok,
        String guestName,
        String sessionToken
    ) {}

    public record OpenLixiRequest(
        @NotBlank(message = "Vui lòng chọn một phong bao.")
        @Size(max = 24, message = "Tên phong bao không hợp lệ.")
        String word
    ) {}

    public record LixiResultDto(
        String gameKey,
        String source,
        String word,
        int amount,
        String label,
        String couplet,
        String wish,
        String icon,
        Integer balance
    ) {}

    public record WheelResultDto(
        String gameKey,
        int segmentIndex,
        String source,
        String label,
        boolean mystery,
        int amount,
        String couplet,
        String wish,
        String icon,
        Integer balance
    ) {}

    public record PlayedDto(
        boolean lixi,
        boolean wheel
    ) {}

    public record ResultsDto(
        LixiResultDto lixi,
        WheelResultDto wheel
    ) {}

    public record PayoutInfoDto(
        String qrImage,
        String guestWish
    ) {}

    public record SavePayoutInfoRequest(
        @NotBlank(message = "Vui lòng chọn ảnh QR nhận tiền.")
        @Size(max = 450000, message = "Ảnh QR quá lớn — vui lòng chọn ảnh nhỏ hơn.")
        String qrImage,
        @Size(max = 160, message = "Lời chúc tối đa 160 ký tự.")
        String guestWish
    ) {}

    public record PrizePoolDto(
        int topPrize,
        int lixiMin,
        int lixiMax,
        int wheelMax,
        int mysteryMin,
        int mysteryMax,
        List<String> wheelLabels
    ) {}

    public record GameStateResponse(
        String guestName,
        int balance,
        PlayedDto played,
        ResultsDto results,
        PayoutInfoDto payoutInfo,
        boolean payoutPaid,
        PrizePoolDto prizePool
    ) {}

    public record FeedItemDto(
        String guestName,
        String game,
        int amount,
        String icon,
        Instant playedAt
    ) {}

    public record CreateInviteRequest(
        @NotBlank(message = "Mã mời không được để trống.")
        @Pattern(
            regexp = "^[A-Za-z0-9_-]{3,32}$",
            message = "Mã mời dài 3–32 ký tự, chỉ gồm chữ không dấu, số, dấu '-' hoặc '_'."
        )
        String code,
        @NotBlank(message = "Tên khách mời không được để trống.")
        @Size(min = 2, max = 80, message = "Tên khách mời phải từ 2 đến 80 ký tự.")
        String guestName
    ) {}

    public record UpdateInviteRequest(
        Boolean active,
        Boolean payoutPaid
    ) {}

    public record AdminInviteSummary(
        Long id,
        String code,
        String guestName,
        boolean active,
        int balance,
        boolean lixiPlayed,
        Integer lixiAmount,
        boolean wheelPlayed,
        Integer wheelAmount,
        String payoutQrImage,
        String guestWish,
        boolean payoutPaid,
        Instant payoutPaidAt,
        Instant updatedAt
    ) {}

    public record AdminConfigDto(
        long budgetVnd,
        int expectedGuests,
        long allocatedVnd,
        long remainingVnd,
        long unplayedTurns,
        long minRecommendedVnd
    ) {}

    public record UpdateAdminConfigRequest(
        @Min(value = 0, message = "Ngân sách không được âm.")
        @Max(value = 1_000_000_000L, message = "Ngân sách tối đa 1.000.000.000đ.")
        Long budgetVnd,
        @Min(value = 0, message = "Số người dự kiến không được âm.")
        @Max(value = 5000, message = "Số người dự kiến tối đa 5.000.")
        Integer expectedGuests
    ) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ErrorResponse(String code, String message) {
        public ErrorResponse(String message) {
            this(null, message);
        }
    }
}
