package vn.tet2027.locxuan.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@ConfigurationProperties(prefix = "app")
public class AppProperties {

    private String adminKey = "";
    private long budgetVnd = 2_000_000L;
    private List<String> allowedOrigins = List.of(
        "http://localhost:4173",
        "http://127.0.0.1:4173"
    );

    public String getAdminKey() {
        return adminKey;
    }

    public void setAdminKey(String adminKey) {
        this.adminKey = adminKey;
    }

    public long getBudgetVnd() {
        return budgetVnd;
    }

    public void setBudgetVnd(long budgetVnd) {
        this.budgetVnd = budgetVnd;
    }

    public List<String> getAllowedOrigins() {
        return allowedOrigins;
    }

    public void setAllowedOrigins(List<String> allowedOrigins) {
        this.allowedOrigins = allowedOrigins;
    }
}
