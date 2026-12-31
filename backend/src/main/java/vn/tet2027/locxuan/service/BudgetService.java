package vn.tet2027.locxuan.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.tet2027.locxuan.config.AppProperties;
import vn.tet2027.locxuan.entity.AppConfigEntity;
import vn.tet2027.locxuan.exception.ApiException;
import vn.tet2027.locxuan.repository.AppConfigRepository;
import vn.tet2027.locxuan.repository.GuestInviteRepository;

/**
 * Quản lý ngân sách lì xì tổng & số người dự kiến lưu trong DB (Cách 3):
 * Luôn chừa quỹ tối thiểu 10.000đ/lượt cho các lượt chưa chơi (cả mã đã tạo lẫn khách dự kiến chưa tạo mã).
 */
@Service
public class BudgetService {

    public static final long MIN_PRIZE_VND = 10_000L;
    public static final long MAX_BUDGET_VND = 1_000_000_000L;
    public static final int MAX_EXPECTED_GUESTS = 5000;

    public record BudgetSnapshot(
        long budgetVnd,
        int expectedGuests,
        long allocatedVnd,
        long remainingVnd,
        long unplayedActiveTurns,
        long minRecommendedVnd,
        long maxPrizeForTurn
    ) {}

    private final AppConfigRepository configRepository;
    private final GuestInviteRepository inviteRepository;
    private final AppProperties appProperties;

    public BudgetService(
        AppConfigRepository configRepository,
        GuestInviteRepository inviteRepository,
        AppProperties appProperties
    ) {
        this.configRepository = configRepository;
        this.inviteRepository = inviteRepository;
        this.appProperties = appProperties;
    }

    @Transactional
    public BudgetSnapshot updateConfig(Long budgetVnd, Integer expectedGuests) {
        if (budgetVnd == null && expectedGuests == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cần gửi ít nhất budgetVnd hoặc expectedGuests.");
        }
        AppConfigEntity entity = configRepository.findById(AppConfigEntity.SINGLETON_ID)
            .orElseGet(() -> new AppConfigEntity(Math.max(0L, appProperties.getBudgetVnd())));

        if (budgetVnd != null) {
            if (budgetVnd < 0 || budgetVnd > MAX_BUDGET_VND) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Ngân sách phải từ 0đ đến 1.000.000.000đ.");
            }
            entity.setBudgetVnd(budgetVnd);
        }
        if (expectedGuests != null) {
            if (expectedGuests < 0 || expectedGuests > MAX_EXPECTED_GUESTS) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Số người dự kiến phải từ 0 đến 5.000.");
            }
            entity.setExpectedGuests(expectedGuests);
        }

        configRepository.save(entity);
        return getSnapshot();
    }

    @Transactional(readOnly = true)
    public BudgetSnapshot getSnapshot() {
        AppConfigEntity cfg = configRepository.findById(AppConfigEntity.SINGLETON_ID).orElse(null);
        long budget = cfg != null ? cfg.getBudgetVnd() : Math.max(0L, appProperties.getBudgetVnd());
        int expected = cfg != null ? cfg.getExpectedGuests() : 0;

        long allocated = inviteRepository.sumAllBalance();
        long remaining = Math.max(0L, budget - allocated);
        long totalGuests = inviteRepository.count();
        long unplayedExistingActive = inviteRepository.countUnplayedActiveTurns();
        long futureGuests = Math.max(0L, expected - totalGuests);
        long unplayedTurns = unplayedExistingActive + (futureGuests * 2L);

        long unplayedAfterCurrent = Math.max(0L, unplayedTurns - 1L);
        long reserved = unplayedAfterCurrent * MIN_PRIZE_VND;
        long maxPrize = remaining - reserved;

        if (maxPrize < MIN_PRIZE_VND) {
            maxPrize = Math.min(remaining, MIN_PRIZE_VND);
        }

        long minRecommended = allocated + (unplayedTurns * MIN_PRIZE_VND);
        return new BudgetSnapshot(budget, expected, allocated, remaining, unplayedTurns, minRecommended, maxPrize);
    }
}
