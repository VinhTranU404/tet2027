package vn.tet2027.locxuan.service;

import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Rate limiter chống brute-force mã mời & Admin Key.
 * Giới hạn: tối đa 10 lần nhập sai / IP / 60 giây, tự dọn bucket cũ tránh phình bộ nhớ.
 */
@Service
public class AuthRateLimiter {

    private static final int MAX_FAILURES = 10;
    private static final long WINDOW_SECONDS = 60;
    private static final int MAX_TRACKED_KEYS = 5000;
    private static final int SWEEP_INTERVAL = 200;

    private final ConcurrentHashMap<String, Deque<Instant>> failuresByIp = new ConcurrentHashMap<>();
    private final AtomicInteger ops = new AtomicInteger();

    public boolean isBlocked(String key) {
        maybeSweep();
        Deque<Instant> q = failuresByIp.get(key);
        if (q == null) return false;
        synchronized (q) {
            prune(q);
            if (q.isEmpty()) {
                failuresByIp.remove(key, q);
                return false;
            }
            return q.size() >= MAX_FAILURES;
        }
    }

    public void recordFailure(String key) {
        maybeSweep();
        if (failuresByIp.size() >= MAX_TRACKED_KEYS && !failuresByIp.containsKey(key)) {
            sweepExpired();
            if (failuresByIp.size() >= MAX_TRACKED_KEYS) {
                return;
            }
        }
        Deque<Instant> q = failuresByIp.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (q) {
            prune(q);
            q.addLast(Instant.now());
        }
    }

    public void reset(String key) {
        failuresByIp.remove(key);
    }

    private void maybeSweep() {
        if (ops.incrementAndGet() % SWEEP_INTERVAL == 0) {
            sweepExpired();
        }
    }

    private void sweepExpired() {
        failuresByIp.forEach((k, q) -> {
            synchronized (q) {
                prune(q);
                if (q.isEmpty()) {
                    failuresByIp.remove(k, q);
                }
            }
        });
    }

    private void prune(Deque<Instant> q) {
        Instant cutoff = Instant.now().minusSeconds(WINDOW_SECONDS);
        while (!q.isEmpty() && q.peekFirst().isBefore(cutoff)) {
            q.pollFirst();
        }
    }
}
