package vn.tet2027.locxuan.config;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Chặn khởi động Production nếu cấu hình bảo mật còn ở chế độ dev/yếu.
 */
@Component
@Profile("prod")
public class ProdSecurityGuard implements ApplicationRunner {

    private final AppProperties appProperties;

    public ProdSecurityGuard(AppProperties appProperties) {
        this.appProperties = appProperties;
    }

    @Override
    public void run(ApplicationArguments args) {
        String adminKey = appProperties.getAdminKey();
        if (adminKey == null || adminKey.isBlank() || "tet2027-admin".equals(adminKey) || adminKey.length() < 16) {
            throw new IllegalStateException(
                "PRODUCTION ERROR: Biến môi trường ADMIN_KEY bắt buộc dài >= 16 ký tự và không được dùng mặc định 'tet2027-admin'."
            );
        }
        if (appProperties.getAllowedOrigins() == null || appProperties.getAllowedOrigins().isEmpty()) {
            throw new IllegalStateException("PRODUCTION ERROR: Phải cấu hình ALLOWED_ORIGINS hợp lệ ở môi trường prod.");
        }
    }
}
