package vn.tet2027.locxuan.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import vn.tet2027.locxuan.dto.Dtos.AdminInviteSummary;
import vn.tet2027.locxuan.dto.Dtos.FeedItemDto;
import vn.tet2027.locxuan.dto.Dtos.GameStateResponse;
import vn.tet2027.locxuan.dto.Dtos.LixiResultDto;
import vn.tet2027.locxuan.dto.Dtos.PayoutInfoDto;
import vn.tet2027.locxuan.dto.Dtos.PlayedDto;
import vn.tet2027.locxuan.dto.Dtos.ResultsDto;
import vn.tet2027.locxuan.dto.Dtos.SavePayoutInfoRequest;
import vn.tet2027.locxuan.dto.Dtos.UpdateInviteRequest;
import vn.tet2027.locxuan.dto.Dtos.WheelResultDto;
import vn.tet2027.locxuan.entity.GuestInvite;
import vn.tet2027.locxuan.repository.GuestInviteRepository;
import vn.tet2027.locxuan.exception.ApiException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Set;

@Service
public class GameService {

    private static final Set<String> ALLOWED_QR_PREFIXES = Set.of(
        "data:image/png;base64,",
        "data:image/jpeg;base64,",
        "data:image/webp;base64,"
    );
    private static final int MAX_QR_DATA_URL_LENGTH = 450_000;

    private final GuestInviteRepository repository;
    private final PrizeService prizeService;
    private final BudgetService budgetService;
    private final GuestSessionService guestSessionService;
    private final TransactionTemplate transactionTemplate;
    private final Object payoutLock = new Object();

    public GameService(
        GuestInviteRepository repository,
        PrizeService prizeService,
        BudgetService budgetService,
        GuestSessionService guestSessionService,
        TransactionTemplate transactionTemplate
    ) {
        this.repository = repository;
        this.prizeService = prizeService;
        this.budgetService = budgetService;
        this.guestSessionService = guestSessionService;
        this.transactionTemplate = transactionTemplate;
    }

    @Transactional(readOnly = true)
    public GuestInvite verifyInviteCode(String rawCode) {
        String code = rawCode == null ? "" : rawCode.trim().toUpperCase();
        GuestInvite invite = repository.findByCodeIgnoreCase(code)
            .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Mã mời không đúng hoặc chưa được cấp."));
        if (!invite.isActive()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVITE_LOCKED", "Mã mời này đã bị khóa — vui lòng liên hệ người tổ chức.");
        }
        return invite;
    }

    @Transactional(readOnly = true)
    public GameStateResponse getState(Long inviteId) {
        GuestInvite g = requireActiveInvite(inviteId);
        return toStateResponse(g);
    }

    @Transactional(readOnly = true)
    public List<FeedItemDto> getRecentWins(Long inviteId) {
        requireActiveInvite(inviteId);
        List<GuestInvite> playedInvites = repository.findTop20ByLixiPlayedTrueOrWheelPlayedTrueOrderByUpdatedAtDesc();
        List<FeedItemDto> items = new ArrayList<>();
        for (GuestInvite g : playedInvites) {
            if (g.isWheelPlayed() && g.getWheelAmount() != null) {
                items.add(new FeedItemDto(
                    g.getGuestName(),
                    "Vòng Quay Khai Xuân",
                    g.getWheelAmount(),
                    g.getWheelIcon() == null ? "wheel" : g.getWheelIcon(),
                    g.getUpdatedAt()
                ));
            }
            if (g.isLixiPlayed() && g.getLixiAmount() != null) {
                items.add(new FeedItemDto(
                    g.getGuestName(),
                    "Hái Lộc Lì Xì",
                    g.getLixiAmount(),
                    g.getLixiIcon() == null ? "lixi" : g.getLixiIcon(),
                    g.getUpdatedAt()
                ));
            }
        }
        return items.size() > 16 ? items.subList(0, 16) : items;
    }

    public LixiResultDto openLixi(Long inviteId, String rawWord) {
        String word = rawWord == null ? "" : rawWord.trim();
        if (!PrizeService.VALID_ENVELOPE_WORDS.contains(word)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Tên phong bao không hợp lệ.");
        }

        synchronized (payoutLock) {
            return transactionTemplate.execute(status -> {
                GuestInvite g = requireActiveInvite(inviteId);
                if (g.isLixiPlayed()) {
                    throw new ApiException(HttpStatus.CONFLICT, "Bạn đã dùng hết 1 lượt Hái Lộc Lì Xì rồi!");
                }

                BudgetService.BudgetSnapshot budget = budgetService.getSnapshot();
                PrizeService.LixiPrize prize = prizeService.rollLixiPrize(budget.maxPrizeForTurn());
                String couplet = prizeService.randomCouplet();
                String wish = prizeService.randomWish();
                String icon = prize.amount() >= 168000 ? "ingot" : "lixi";

                int updated = repository.claimLixiTurn(
                    g.getId(), word, prize.amount(), prize.label(), couplet, wish, icon, Instant.now()
                );
                if (updated == 0) {
                    GuestInvite latest = requireActiveInvite(inviteId);
                    if (latest.isLixiPlayed()) {
                        throw new ApiException(HttpStatus.CONFLICT, "Bạn đã dùng hết 1 lượt Hái Lộc Lì Xì rồi!");
                    }
                    throw new ApiException(HttpStatus.CONFLICT, "Không thể mở bao lúc này, vui lòng thử lại.");
                }

                GuestInvite fresh = requireInvite(inviteId);
                return new LixiResultDto(
                    "lixi",
                    "Hái Lộc • Bao \"" + word + "\"",
                    word,
                    prize.amount(),
                    prize.label(),
                    couplet,
                    wish,
                    icon,
                    fresh.getBalance()
                );
            });
        }
    }

    public WheelResultDto spinWheel(Long inviteId) {
        synchronized (payoutLock) {
            return transactionTemplate.execute(status -> {
                GuestInvite g = requireActiveInvite(inviteId);
                if (g.isWheelPlayed()) {
                    throw new ApiException(HttpStatus.CONFLICT, "Bạn đã dùng hết 1 lượt Vòng Quay Khai Xuân rồi!");
                }

                BudgetService.BudgetSnapshot budget = budgetService.getSnapshot();
                PrizeService.WheelSegment seg = prizeService.rollWheelSegment(budget.maxPrizeForTurn());
                int amount = prizeService.resolveWheelAmount(seg, budget.maxPrizeForTurn());
                String couplet = prizeService.randomCouplet();
                String wish = prizeService.randomWish();
                String icon = amount >= 168000 ? "ingot" : "wheel";

                int updated = repository.claimWheelTurn(
                    g.getId(), seg.index(), seg.label(), seg.mystery(), amount, couplet, wish, icon, Instant.now()
                );
                if (updated == 0) {
                    GuestInvite latest = requireActiveInvite(inviteId);
                    if (latest.isWheelPlayed()) {
                        throw new ApiException(HttpStatus.CONFLICT, "Bạn đã dùng hết 1 lượt Vòng Quay Khai Xuân rồi!");
                    }
                    throw new ApiException(HttpStatus.CONFLICT, "Không thể quay lúc này, vui lòng thử lại.");
                }

                GuestInvite fresh = requireInvite(inviteId);
                return new WheelResultDto(
                    "wheel",
                    seg.index(),
                    "Vòng Quay Khai Xuân",
                    seg.label(),
                    seg.mystery(),
                    amount,
                    couplet,
                    wish,
                    icon,
                    fresh.getBalance()
                );
            });
        }
    }

    @Transactional(readOnly = true)
    public List<AdminInviteSummary> listAllInvites() {
        return repository.findAll().stream()
            .map(this::toAdminSummary)
            .toList();
    }

    @Transactional
    public AdminInviteSummary createInvite(String rawCode, String rawGuestName) {
        String code = rawCode.trim().toUpperCase();
        String guestName = rawGuestName.trim();
        if (guestName.length() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Tên khách mời phải từ 2 đến 80 ký tự.");
        }
        if (repository.findByCodeIgnoreCase(code).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "Mã mời '" + code + "' đã tồn tại.");
        }
        GuestInvite saved = repository.save(new GuestInvite(code, guestName));
        return toAdminSummary(saved);
    }

    @Transactional
    public PayoutInfoDto savePayoutInfo(Long inviteId, SavePayoutInfoRequest req) {
        GuestInvite g = requireActiveInvite(inviteId);
        if (!g.isLixiPlayed() || !g.isWheelPlayed()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Hãy hoàn thành cả 2 mini game trước khi gửi ảnh QR nhận lì xì.");
        }
        if (g.getBalance() <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Bạn chưa có lộc xuân để nhận.");
        }
        if (g.isPayoutPaid()) {
            throw new ApiException(HttpStatus.CONFLICT, "Người tổ chức đã đánh dấu đã trao tiền — không thể sửa thông tin.");
        }

        String qrImage = validateQrDataUrl(req.qrImage());
        String guestWish = req.guestWish() == null ? null : req.guestWish().trim();
        if (guestWish != null && guestWish.isEmpty()) {
            guestWish = null;
        }
        g.setPayoutQrImage(qrImage);
        g.setGuestWish(guestWish);
        repository.save(g);
        return new PayoutInfoDto(qrImage, guestWish);
    }

    private String validateQrDataUrl(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng chọn ảnh QR nhận tiền.");
        }
        String value = raw.trim();
        if (value.length() > MAX_QR_DATA_URL_LENGTH) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Ảnh QR quá lớn — vui lòng chọn ảnh khác.");
        }
        String prefix = ALLOWED_QR_PREFIXES.stream()
            .filter(value::startsWith)
            .findFirst()
            .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Chỉ hỗ trợ ảnh PNG, JPG hoặc WEBP."));

        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(value.substring(prefix.length()));
        } catch (IllegalArgumentException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Dữ liệu ảnh QR không hợp lệ.");
        }
        if (!hasValidImageSignature(prefix, bytes)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "File tải lên không phải ảnh QR hợp lệ.");
        }
        return value;
    }

    private boolean hasValidImageSignature(String prefix, byte[] b) {
        if (prefix.contains("png")) {
            return b.length >= 8
                && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G';
        }
        if (prefix.contains("jpeg")) {
            return b.length >= 3
                && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF;
        }
        if (prefix.contains("webp")) {
            return b.length >= 12
                && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P';
        }
        return false;
    }

    @Transactional
    public AdminInviteSummary updateInvite(Long id, UpdateInviteRequest req) {
        if (req.active() == null && req.payoutPaid() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cần gửi ít nhất trạng thái active hoặc payoutPaid.");
        }
        GuestInvite g = repository.findById(id)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy mã mời."));
        if (req.active() != null) {
            g.setActive(req.active());
            if (!req.active()) {
                guestSessionService.revokeAllForInvite(id);
            }
        }
        if (req.payoutPaid() != null) {
            g.setPayoutPaid(req.payoutPaid());
            g.setPayoutPaidAt(req.payoutPaid() ? Instant.now() : null);
        }
        return toAdminSummary(repository.save(g));
    }

    @Transactional
    public AdminInviteSummary resetInviteTurns(Long id) {
        GuestInvite g = repository.findById(id)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy mã mời."));
        clearTurns(g);
        return toAdminSummary(repository.save(g));
    }

    @Transactional
    public void deleteInvite(Long id) {
        if (!repository.existsById(id)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy mã mời.");
        }
        guestSessionService.revokeAllForInvite(id);
        repository.deleteById(id);
    }

    private void clearTurns(GuestInvite g) {
        g.setBalance(0);
        g.setLixiPlayed(false);
        g.setLixiWord(null);
        g.setLixiAmount(null);
        g.setLixiLabel(null);
        g.setLixiCouplet(null);
        g.setLixiWish(null);
        g.setLixiIcon(null);
        g.setWheelPlayed(false);
        g.setWheelSegmentIndex(null);
        g.setWheelLabel(null);
        g.setWheelMystery(null);
        g.setWheelAmount(null);
        g.setWheelCouplet(null);
        g.setWheelWish(null);
        g.setWheelIcon(null);
        g.setPayoutPaid(false);
        g.setPayoutPaidAt(null);
    }

    private AdminInviteSummary toAdminSummary(GuestInvite g) {
        return new AdminInviteSummary(
            g.getId(),
            g.getCode(),
            g.getGuestName(),
            g.isActive(),
            g.getBalance(),
            g.isLixiPlayed(),
            g.getLixiAmount(),
            g.isWheelPlayed(),
            g.getWheelAmount(),
            g.getPayoutQrImage(),
            g.getGuestWish(),
            g.isPayoutPaid(),
            g.getPayoutPaidAt(),
            g.getUpdatedAt()
        );
    }

    private GuestInvite requireActiveInvite(Long inviteId) {
        GuestInvite g = requireInvite(inviteId);
        if (!g.isActive()) {
            throw new ApiException(
                HttpStatus.FORBIDDEN,
                "INVITE_LOCKED",
                "Mã mời này đã bị khóa — vui lòng liên hệ người tổ chức."
            );
        }
        return g;
    }

    private GuestInvite requireInvite(Long inviteId) {
        if (inviteId == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Phiên đăng nhập chưa hợp lệ — vui lòng nhập mã mời.");
        }
        return repository.findById(inviteId)
            .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Không tìm thấy mã mời — vui lòng đăng nhập lại."));
    }

    private GameStateResponse toStateResponse(GuestInvite g) {
        LixiResultDto lixiDto = g.isLixiPlayed()
            ? new LixiResultDto(
                "lixi",
                "Hái Lộc • Bao \"" + g.getLixiWord() + "\"",
                g.getLixiWord(),
                g.getLixiAmount() == null ? 0 : g.getLixiAmount(),
                g.getLixiLabel(),
                g.getLixiCouplet(),
                g.getLixiWish(),
                g.getLixiIcon(),
                g.getBalance()
            )
            : null;

        WheelResultDto wheelDto = g.isWheelPlayed()
            ? new WheelResultDto(
                "wheel",
                g.getWheelSegmentIndex() == null ? 0 : g.getWheelSegmentIndex(),
                "Vòng Quay Khai Xuân",
                g.getWheelLabel(),
                Boolean.TRUE.equals(g.getWheelMystery()),
                g.getWheelAmount() == null ? 0 : g.getWheelAmount(),
                g.getWheelCouplet(),
                g.getWheelWish(),
                g.getWheelIcon(),
                g.getBalance()
            )
            : null;

        PayoutInfoDto payoutInfo = g.getPayoutQrImage() != null
            ? new PayoutInfoDto(g.getPayoutQrImage(), g.getGuestWish())
            : null;
        long maxPrize = budgetService.getSnapshot().maxPrizeForTurn();

        return new GameStateResponse(
            g.getGuestName(),
            g.getBalance(),
            new PlayedDto(g.isLixiPlayed(), g.isWheelPlayed()),
            new ResultsDto(lixiDto, wheelDto),
            payoutInfo,
            g.isPayoutPaid(),
            prizeService.buildPrizePool(maxPrize)
        );
    }
}
