package vn.tet2027.locxuan.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.tet2027.locxuan.config.AppProperties;
import vn.tet2027.locxuan.dto.Dtos.AdminConfigDto;
import vn.tet2027.locxuan.dto.Dtos.AdminInviteSummary;
import vn.tet2027.locxuan.dto.Dtos.CreateInviteRequest;
import vn.tet2027.locxuan.dto.Dtos.UpdateAdminConfigRequest;
import vn.tet2027.locxuan.dto.Dtos.UpdateInviteRequest;
import vn.tet2027.locxuan.exception.ApiException;
import vn.tet2027.locxuan.service.AuthRateLimiter;
import vn.tet2027.locxuan.service.BudgetService;
import vn.tet2027.locxuan.service.GameService;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;
import java.util.Map;

/**
 * API quản trị để tạo mã mời riêng cho từng bạn bè & xem kết quả trúng lì xì.
 * Bảo vệ bằng header `X-Admin-Key` (cấu hình qua env `ADMIN_KEY`) kèm rate limit chống dò khóa.
 */
@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {

    private final GameService gameService;
    private final BudgetService budgetService;
    private final AppProperties appProperties;
    private final AuthRateLimiter rateLimiter;

    public AdminController(
        GameService gameService,
        BudgetService budgetService,
        AppProperties appProperties,
        AuthRateLimiter rateLimiter
    ) {
        this.gameService = gameService;
        this.budgetService = budgetService;
        this.appProperties = appProperties;
        this.rateLimiter = rateLimiter;
    }

    @GetMapping("/config")
    public AdminConfigDto getConfig(
        @RequestHeader(value = "X-Admin-Key", required = false) String key,
        HttpServletRequest httpReq
    ) {
        checkAdminKey(key, httpReq);
        return toConfigDto(budgetService.getSnapshot());
    }

    @PutMapping("/config")
    public AdminConfigDto updateConfig(
        @RequestHeader(value = "X-Admin-Key", required = false) String key,
        @Valid @RequestBody UpdateAdminConfigRequest request,
        HttpServletRequest httpReq
    ) {
        checkAdminKey(key, httpReq);
        return toConfigDto(budgetService.updateConfig(request.budgetVnd(), request.expectedGuests()));
    }

    private AdminConfigDto toConfigDto(BudgetService.BudgetSnapshot s) {
        return new AdminConfigDto(
            s.budgetVnd(),
            s.expectedGuests(),
            s.allocatedVnd(),
            s.remainingVnd(),
            s.unplayedActiveTurns(),
            s.minRecommendedVnd()
        );
    }

    @GetMapping("/invites")
    public List<AdminInviteSummary> listInvites(
        @RequestHeader(value = "X-Admin-Key", required = false) String key,
        HttpServletRequest httpReq
    ) {
        checkAdminKey(key, httpReq);
        return gameService.listAllInvites();
    }

    @PostMapping("/invites")
    public AdminInviteSummary createInvite(
        @RequestHeader(value = "X-Admin-Key", required = false) String key,
        @Valid @RequestBody CreateInviteRequest request,
        HttpServletRequest httpReq
    ) {
        checkAdminKey(key, httpReq);
        return gameService.createInvite(request.code(), request.guestName());
    }

    @PatchMapping("/invites/{id}")
    public AdminInviteSummary updateInvite(
        @RequestHeader(value = "X-Admin-Key", required = false) String key,
        @PathVariable Long id,
        @Valid @RequestBody UpdateInviteRequest request,
        HttpServletRequest httpReq
    ) {
        checkAdminKey(key, httpReq);
        return gameService.updateInvite(id, request);
    }

    @PostMapping("/invites/{id}/reset")
    public AdminInviteSummary resetInvite(
        @RequestHeader(value = "X-Admin-Key", required = false) String key,
        @PathVariable Long id,
        HttpServletRequest httpReq
    ) {
        checkAdminKey(key, httpReq);
        return gameService.resetInviteTurns(id);
    }

    @DeleteMapping("/invites/{id}")
    public Map<String, Boolean> deleteInvite(
        @RequestHeader(value = "X-Admin-Key", required = false) String key,
        @PathVariable Long id,
        HttpServletRequest httpReq
    ) {
        checkAdminKey(key, httpReq);
        gameService.deleteInvite(id);
        return Map.of("ok", true);
    }

    private void checkAdminKey(String providedKey, HttpServletRequest httpReq) {
        String bucket = "admin:" + RequestUtils.clientIp(httpReq);
        if (rateLimiter.isBlocked(bucket)) {
            throw new ApiException(
                HttpStatus.TOO_MANY_REQUESTS,
                "Bạn nhập sai Admin Key quá nhiều lần — vui lòng đợi 1 phút rồi thử lại."
            );
        }

        String expected = appProperties.getAdminKey();
        boolean match = providedKey != null
            && expected != null
            && !expected.isBlank()
            && MessageDigest.isEqual(
                providedKey.getBytes(StandardCharsets.UTF_8),
                expected.getBytes(StandardCharsets.UTF_8)
            );

        if (!match) {
            rateLimiter.recordFailure(bucket);
            throw new ApiException(HttpStatus.FORBIDDEN, "Sai X-Admin-Key.");
        }
        rateLimiter.reset(bucket);
    }
}
