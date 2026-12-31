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
}
