package vn.tet2027.locxuan.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.tet2027.locxuan.dto.Dtos.EnterRequest;
import vn.tet2027.locxuan.dto.Dtos.EnterResponse;
import vn.tet2027.locxuan.entity.GuestInvite;
import vn.tet2027.locxuan.exception.ApiException;
import vn.tet2027.locxuan.service.AuthRateLimiter;
import vn.tet2027.locxuan.service.GameService;
import vn.tet2027.locxuan.service.GuestSessionService;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    public static final String SESSION_INVITE_ID = "LOCXUAN_INVITE_ID";

    private final GameService gameService;
    private final AuthRateLimiter rateLimiter;
    private final GuestSessionService guestSessionService;

    public AuthController(
        GameService gameService,
        AuthRateLimiter rateLimiter,
        GuestSessionService guestSessionService
    ) {
        this.gameService = gameService;
        this.rateLimiter = rateLimiter;
        this.guestSessionService = guestSessionService;
    }

    @PostMapping("/enter")
    public EnterResponse enter(@Valid @RequestBody EnterRequest request, HttpServletRequest httpReq) {
        String ip = RequestUtils.clientIp(httpReq);
        if (rateLimiter.isBlocked(ip)) {
            throw new ApiException(
                HttpStatus.TOO_MANY_REQUESTS,
                "Bạn nhập sai quá nhiều lần — vui lòng đợi 1 phút rồi thử lại."
            );
        }

        try {
            GuestInvite invite = gameService.verifyInviteCode(request.inviteCode());
            rateLimiter.reset(ip);

            HttpSession existing = httpReq.getSession(false);
            if (existing != null) {
                existing.invalidate();
            }
            HttpSession session = httpReq.getSession(true);
            session.setAttribute(SESSION_INVITE_ID, invite.getId());

            String token = guestSessionService.createSession(invite.getId());
            return new EnterResponse(true, invite.getGuestName(), token);
        } catch (ApiException ex) {
            if (ex.getStatus() == HttpStatus.UNAUTHORIZED) {
                rateLimiter.recordFailure(ip);
            }
            throw ex;
        }
    }

    @PostMapping("/logout")
    public Map<String, Boolean> logout(HttpServletRequest httpReq) {
        String bearer = RequestUtils.extractBearerToken(httpReq);
        if (bearer != null) {
            guestSessionService.revokeByToken(bearer);
        }
        HttpSession session = httpReq.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        return Map.of("ok", true);
    }
}
