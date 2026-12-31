# Backend Java Spring Boot — Lộc Xuân Đinh Mùi 2027

Backend viết bằng **Java 21 + Spring Boot 4.2.1 + Spring Data JPA + H2 file DB** (tự lưu dữ liệu vào `./data/locxuan.mv.db`, không mất khi restart).

## Chạy nhanh trên Windows PowerShell
```powershell
cd d:\tet2027\backend
$env:JAVA_HOME = "C:\Program Files\Java\jdk-21.0.12.1"
.\mvnw.cmd spring-boot:run
```

Backend chạy tại: **`http://localhost:8080`**
H2 Console (dev): **`http://localhost:8080/h2-console`** (JDBC URL: `jdbc:h2:file:./data/locxuan`, user: `sa`, password: *(trống)*).

## Tạo mã mời thật cho bạn bè
Không còn tự động tạo dữ liệu mẫu nữa. Mở trang quản trị **`/admin`** (đăng nhập bằng `X-Admin-Key`, mặc định ở local là `tet2027-admin`) để cấp mã mời riêng cho từng người bạn!

## Quản lý mã mời riêng (Admin API)
Mặc định `X-Admin-Key: tet2027-admin` (đổi bằng biến môi trường `ADMIN_KEY` khi deploy):

```powershell
# Xem danh sách bạn bè & số tiền đã trúng
curl.exe -H "X-Admin-Key: tet2027-admin" http://localhost:8080/api/v1/admin/invites

# Tạo mã mời mới cho 1 người bạn
curl.exe -X POST http://localhost:8080/api/v1/admin/invites `
  -H "Content-Type: application/json" `
  -H "X-Admin-Key: tet2027-admin" `
  -d '{"code":"LINH-2027","guestName":"Ngọc Linh"}'
```

Gửi link riêng cho bạn đó: **`https://tenmien.vn/?code=LINH-2027`**

## Deploy 0đ (không cần bật máy cá nhân): GitHub Pages + Render + Neon PostgreSQL

### Bước 1: Tạo database PostgreSQL miễn phí trên Neon
1. Đăng ký [neon.tech](https://neon.tech) → tạo 1 project mới (gói Free).
2. Lấy 3 thông số kết nối:
   - `DATABASE_URL` dạng JDBC: `jdbc:postgresql://<host>/<db>?sslmode=require`
   - `DATABASE_USERNAME`: username Neon cấp
   - `DATABASE_PASSWORD`: password Neon cấp

### Bước 2: Deploy Backend trên Render
1. Đẩy code lên GitHub *(file `.gitignore` đã chặn sẵn `backend/data/`, `*.mv.db`, `.env`)*.
2. Vào [render.com](https://render.com) → **New → Web Service** → chọn repo GitHub của bạn:
   - **Root Directory**: `backend`
   - **Runtime**: `Docker` *(Render tự dùng `backend/Dockerfile`)*
   - **Health Check Path**: `/api/v1/health`
   - **Instance Type**: `Free`
3. Thêm các biến môi trường (**Environment Variables**):
   - `SPRING_PROFILES_ACTIVE` = `prod`
   - `ADMIN_KEY` = `<chuỗi ngẫu nhiên dài >= 16 ký tự>`
   - `ALLOWED_ORIGINS` = `https://<username>.github.io` *(chỉ ghi origin, KHÔNG kèm `/ten-repo`)*
   - `DATABASE_URL` = `jdbc:postgresql://...`
   - `DATABASE_USERNAME` = `...`
   - `DATABASE_PASSWORD` = `...`
4. Deploy xong, bạn nhận được URL backend, ví dụ: `https://locxuan-2027.onrender.com`.

### Bước 3: Deploy Frontend trên GitHub Pages
1. Mở [config.js](../js/config.js) đổi `API_BASE_URL` thành:
   `https://<ten-app>.onrender.com/api/v1`
2. Đổi 2 dòng `TODO` của `og:image` / `twitter:image` trong `index.html` sang URL đầy đủ.
3. Trong repo GitHub → **Settings → Pages** → bật Pages từ nhánh `main` (root `/`).
4. Link chơi game: `https://<username>.github.io/<ten-repo>/`
   Link quản trị: `https://<username>.github.io/<ten-repo>/admin`

### Bước 4: Giữ Render Free không bị "ngủ" trong dịp Tết
- Đăng ký [cron-job.org](https://cron-job.org) hoặc [uptimerobot.com](https://uptimerobot.com) (miễn phí).
- Đặt lịch gọi `GET https://<ten-app>.onrender.com/api/v1/health` mỗi **10 phút**.

*(Mẹo: nếu gắn 1 tên miền riêng trỏ cả Frontend lẫn Backend về cùng domain gốc, đổi `same-site=none` → `same-site=lax` trong `application-prod.properties` để cookie mượt 100% trên mọi Safari iPhone / Zalo.)*
