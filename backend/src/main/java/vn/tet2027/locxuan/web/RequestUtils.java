package vn.tet2027.locxuan.web;

import jakarta.servlet.http.HttpServletRequest;

final class RequestUtils {

    private RequestUtils() {}

    /**
     * Dùng getRemoteAddr() thay vì đọc trực tiếp X-Forwarded-For để chống giả mạo IP bypass rate-limit.
     * Khi chạy sau reverse proxy (Nginx/Cloudflare/Render), bật server.forward-headers-strategy=native ở prod.
     */
    static String clientIp(HttpServletRequest req) {
        String ip = req.getRemoteAddr();
        return (ip == null || ip.isBlank()) ? "unknown" : ip;
    }

    static String extractBearerToken(HttpServletRequest req) {
        String header = req.getHeader("Authorization");
        if (header == null || header.length() < 8) {
            return null;
        }
        if (header.regionMatches(true, 0, "Bearer ", 0, 7)) {
            String token = header.substring(7).trim();
            return token.isEmpty() ? null : token;
        }
        return null;
    }
}
