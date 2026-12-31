package vn.tet2027.locxuan.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.tet2027.locxuan.dto.Dtos.FeedItemDto;
import vn.tet2027.locxuan.dto.Dtos.GameStateResponse;
import vn.tet2027.locxuan.dto.Dtos.LixiResultDto;
import vn.tet2027.locxuan.dto.Dtos.OpenLixiRequest;
import vn.tet2027.locxuan.dto.Dtos.PayoutInfoDto;
import vn.tet2027.locxuan.dto.Dtos.SavePayoutInfoRequest;
import vn.tet2027.locxuan.dto.Dtos.WheelResultDto;
import vn.tet2027.locxuan.exception.ApiException;
import vn.tet2027.locxuan.service.GameService;
import vn.tet2027.locxuan.service.GuestSessionService;

import java.util.List;
import java.util.function.Function;

@RestController
@RequestMapping("/api/v1/game")
public class GameController {

    private final GameService gameService;
    private final GuestSessionService guestSessionService;

    public GameController(GameService gameService, GuestSessionService guestSessionService) {
        this.gameService = gameService;
        this.guestSessionService = guestSessionService;
    }

    @GetMapping("/state")
    public GameStateResponse getState(HttpServletRequest req) {
        return withActiveSession(req, gameService::getState);
    }

    @GetMapping("/feed")
    public List<FeedItemDto> getFeed(HttpServletRequest req) {
        return withActiveSession(req, gameService::getRecentWins);
    }

    @PostMapping("/lixi/open")
    public LixiResultDto openLixi(@Valid @RequestBody OpenLixiRequest request, HttpServletRequest req) {
        return withActiveSession(req, id -> gameService.openLixi(id, request.word()));
    }

    @PostMapping("/wheel/spin")
    public WheelResultDto spinWheel(HttpServletRequest req) {
        return withActiveSession(req, gameService::spinWheel);
    }

    @PutMapping("/payout-info")
    public PayoutInfoDto savePayoutInfo(@Valid @RequestBody SavePayoutInfoRequest request, HttpServletRequest req) {
        return withActiveSession(req, id -> gameService.savePayoutInfo(id, request));
    }

    private <T> T withActiveSession(HttpServletRequest req, Function<Long, T> action) {
        String bearer = RequestUtils.extractBearerToken(req);
        Long inviteId = resolveInviteId(req, bearer);
        try {
            return action.apply(inviteId);
        } catch (ApiException ex) {
            if ("INVITE_LOCKED".equals(ex.getCode()) || ex.getStatus() == HttpStatus.UNAUTHORIZED) {
                if (bearer != null) {
                    guestSessionService.revokeByToken(bearer);
                }
                HttpSession session = req.getSession(false);
                if (session != null) {
                    session.invalidate();
                }
            }
            throw ex;
        }
    }

    private Long resolveInviteId(HttpServletRequest req, String bearer) {
        if (bearer != null) {
            return guestSessionService.resolveInviteId(bearer)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Phiên đăng nhập đã hết hạn — vui lòng nhập lại mã mời."));
        }
        HttpSession session = req.getSession(false);
        if (session != null) {
            Object id = session.getAttribute(AuthController.SESSION_INVITE_ID);
            if (id instanceof Long inviteId) {
                return inviteId;
            }
        }
        throw new ApiException(HttpStatus.UNAUTHORIZED, "Bạn chưa nhập mã mời — vui lòng mở cửa Khai Xuân trước.");
    }
}
