package vn.tet2027.locxuan.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.tet2027.locxuan.entity.GuestSession;
import vn.tet2027.locxuan.repository.GuestSessionRepository;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;

@Service
public class GuestSessionService {

    private static final Duration SESSION_TTL = Duration.ofDays(7);
    private static final int TOKEN_BYTES = 32;

    private final GuestSessionRepository repository;
    private final SecureRandom random = new SecureRandom();

    public GuestSessionService(GuestSessionRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public String createSession(Long inviteId) {
        Instant now = Instant.now();
        repository.deleteExpired(now);

        byte[] bytes = new byte[TOKEN_BYTES];
        random.nextBytes(bytes);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        String hash = sha256Hex(rawToken);
        repository.save(new GuestSession(hash, inviteId, now.plus(SESSION_TTL)));
        return rawToken;
    }

    @Transactional(readOnly = true)
    public Optional<Long> resolveInviteId(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return Optional.empty();
        }
        String hash = sha256Hex(rawToken.trim());
        return repository.findByTokenHashAndExpiresAtAfter(hash, Instant.now())
            .map(GuestSession::getInviteId);
    }

    @Transactional
    public void revokeByToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return;
        }
        repository.deleteById(sha256Hex(rawToken.trim()));
    }

    @Transactional
    public void revokeAllForInvite(Long inviteId) {
        if (inviteId == null) {
            return;
        }
        repository.deleteByInviteId(inviteId);
    }

    private String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(input.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", e);
        }
    }
}
