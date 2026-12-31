package vn.tet2027.locxuan.web;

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

import java.util.List;
import java.util.function.Function;

@RestController
@RequestMapping("/api/v1/game")
public class GameController {

    private final GameService gameService;

    public GameController(GameService gameService) {
        this.gameService = gameService;
    }

    @GetMapping("/state")
    public GameStateResponse getState(HttpSession session) {
        return withActiveSession(session, gameService::getState);
    }

    @GetMapping("/feed")
    public List<FeedItemDto> getFeed(HttpSession session) {
        return withActiveSession(session, gameService::getRecentWins);
    }

    @PostMapping("/lixi/open")
    public LixiResultDto openLixi(@Valid @RequestBody OpenLixiRequest request, HttpSession session) {
        return withActiveSession(session, id -> gameService.openLixi(id, request.word()));
    }

    @PostMapping("/wheel/spin")
    public WheelResultDto spinWheel(HttpSession session) {
        return withActiveSession(session, gameService::spinWheel);
    }

    @PutMapping("/payout-info")
    public PayoutInfoDto savePayoutInfo(@Valid @RequestBody SavePayoutInfoRequest request, HttpSession session) {
        return withActiveSession(session, id -> gameService.savePayoutInfo(id, request));
    }

    private <T> T withActiveSession(HttpSession session, Function<Long, T> action) {
        Long inviteId = requireInviteId(session);
        try {
            return action.apply(inviteId);
        } catch (ApiException ex) {
            if ("INVITE_LOCKED".equals(ex.getCode()) || ex.getStatus() == HttpStatus.UNAUTHORIZED) {
                session.invalidate();
            }
            throw ex;
        }
    }

    private Long requireInviteId(HttpSession session) {
        Object id = session.getAttribute(AuthController.SESSION_INVITE_ID);
        if (id instanceof Long inviteId) {
            return inviteId;
        }
        throw new ApiException(HttpStatus.UNAUTHORIZED, "Bạn chưa nhập mã mời — vui lòng mở cửa Khai Xuân trước.");
    }
}
