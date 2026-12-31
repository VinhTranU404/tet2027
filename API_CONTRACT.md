# Hợp đồng API — Lộc Xuân Đinh Mùi 2027 (Spring Boot)

Frontend kết nối **100% trực tiếp** backend Spring Boot thật (không còn dữ liệu giả lập) trong [config.js](file:///d:/tet2027/js/config.js) và [api.js](file:///d:/tet2027/js/api.js).
Khi deploy thật, chỉ cần đổi `API_BASE_URL` trong [config.js](file:///d:/tet2027/js/config.js):

```js
export const APP_CONFIG = {
  API_BASE_URL: "https://api-cua-ban.vn/api/v1"
};
```

> **Bảo mật khuyến nghị:** Xác thực bằng `HttpOnly` Session Cookie hoặc JWT Cookie (`SameSite=Lax; Secure`), bật CORS với `allowCredentials(true)` nếu frontend và backend khác domain. Toàn bộ logic **chặn trùng lượt** và **random số tiền lì xì** thực hiện ở server Spring Boot.

---

## 1. Xác thực mã mời (mở cửa Khai Xuân)
- **Endpoint:** `POST /api/v1/auth/enter`
- **Request Body:**
  ```json
  { "inviteCode": "TET2027" }
  ```
- **Response `200 OK`:**
  ```json
  { "ok": true, "guestName": "Minh Anh" }
  ```
- **Response `401 Unauthorized`:**
  ```json
  { "message": "Mã mời không đúng hoặc đã hết hạn." }
  ```

---

## 2. Lấy trạng thái người chơi hiện tại
- **Endpoint:** `GET /api/v1/game/state`
- **Response `200 OK`:**
  ```json
  {
    "guestName": "Minh Anh",
    "balance": 68686,
    "played": {
      "lixi": true,
      "wheel": false
    },
    "results": {
      "lixi": {
        "gameKey": "lixi",
        "source": "Hái Lộc • Bao \"Phúc\"",
        "word": "Phúc",
        "amount": 68686,
        "label": "Lộc Phát Đạt",
        "couplet": "Tấn Tài Tấn Lộc",
        "wish": "Chúc bạn năm mới Đinh Mùi an khang thịnh vượng...",
        "icon": "lixi"
      },
      "wheel": null
    },
    "prizePool": {
      "topPrize": 666666,
      "lixiMin": 10000,
      "lixiMax": 666666,
      "wheelMax": 666666,
      "mysteryMin": 39000,
      "mysteryMax": 128000,
      "wheelLabels": ["10.000đ", "50.000đ", "39.000đ", "88.888đ", "20.000đ", "168.000đ", "Lì xì bí ẩn", "666.666đ"]
    }
  }
  ```

---

## 3. Mở 1 bao lì xì (giới hạn 1 lượt / người)
- **Endpoint:** `POST /api/v1/game/lixi/open`
- **Request Body:**
  ```json
  { "word": "Phúc" }
  ```
- **Response `200 OK`:**
  ```json
  {
    "gameKey": "lixi",
    "source": "Hái Lộc • Bao \"Phúc\"",
    "word": "Phúc",
    "amount": 50000,
    "label": "Lộc May Mắn",
    "couplet": "Vạn Sự Hanh Thông",
    "wish": "Xuân 2027 gõ cửa...",
    "icon": "lixi",
    "balance": 50000
  }
  ```
- **Response `409 Conflict` (đã chơi rồi):**
  ```json
  { "message": "Bạn đã dùng hết 1 lượt Hái Lộc Lì Xì rồi!" }
  ```

---

## 4. Quay Vòng Quay Khai Xuân (giới hạn 1 lượt / người)
Frontend nhận `segmentIndex` (`0..7`) do backend quyết định và quay kim dừng đúng ô đó:

| `segmentIndex` | Nhãn trên vòng quay |
|---:|---|
| `0` | `10.000đ` |
| `1` | `50.000đ` |
| `2` | `39.000đ` |
| `3` | `88.888đ` |
| `4` | `20.000đ` |
| `5` | `168.000đ` |
| `6` | `Lì xì bí ẩn` (`mystery: true`) |
| `7` | `666.666đ` |

- **Endpoint:** `POST /api/v1/game/wheel/spin`
- **Response `200 OK`:**
  ```json
  {
    "gameKey": "wheel",
    "segmentIndex": 6,
    "source": "Vòng Quay Khai Xuân",
    "label": "Lì xì bí ẩn",
    "mystery": true,
    "amount": 88888,
    "couplet": "Đinh Mùi Đại Cát",
    "wish": "Tân niên Đinh Mùi chúc vạn sự cát tường...",
    "icon": "wheel",
    "balance": 138888
  }
  ```
- **Response `409 Conflict`:**
  ```json
  { "message": "Bạn đã dùng hết 1 lượt Vòng Quay Khai Xuân rồi!" }
  ```

---

## 5. Đăng xuất phiên khách mời
- **Endpoint:** `POST /api/v1/auth/logout`
- **Response `200 OK`:** `{ "ok": true }`

---

## 6. API Quản trị (yêu cầu header `X-Admin-Key`)

| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/api/v1/admin/config` | Lấy ngân sách & số người dự kiến (`budgetVnd`, `expectedGuests`, `allocatedVnd`, `remainingVnd`, `unplayedTurns`, `minRecommendedVnd`) |
| `PUT` | `/api/v1/admin/config` | Cập nhật ngân sách và/hoặc số người dự kiến (`{ "budgetVnd"?: 2000000, "expectedGuests"?: 15 }`) |
| `GET` | `/api/v1/admin/invites` | Lấy danh sách mã mời, ảnh QR, lời chúc & kết quả trúng lì xì |
| `POST` | `/api/v1/admin/invites` | Tạo mã mời mới (`{ "code", "guestName" }`) |
| `PATCH` | `/api/v1/admin/invites/{id}` | Cập nhật khóa/mở hoặc đánh dấu đã trao (`{ "active"?: boolean, "payoutPaid"?: boolean }`) |
| `POST` | `/api/v1/admin/invites/{id}/reset` | Reset 2 lượt chơi, số tiền về `0đ` & reset `payoutPaid` |
| `DELETE` | `/api/v1/admin/invites/{id}` | Xóa mã mời |

## 7. Gửi ảnh QR nhận lì xì & lời chúc (yêu cầu session & đã chơi đủ 2 mini game)
- **Endpoint:** `PUT /api/v1/game/payout-info`
- **Request Body:** `{ "qrImage": "data:image/jpeg;base64,...", "guestWish"?: "Chúc năm mới vui vẻ!" }`
- **Response `200 OK`:** `{ "qrImage": "data:image/jpeg;base64,...", "guestWish": "..." }`
- *(Chỉ chấp nhận ảnh PNG/JPG/WEBP hợp lệ, tối đa 450KB Data URL; lời chúc tối đa 160 ký tự; riêng tư tuyệt đối — chỉ Admin API trả thông tin này, không bao giờ lộ ra `/game/feed`.)*

## 8. Bảng tin trúng lộc thật (Live Ticker — yêu cầu session)
- **Endpoint:** `GET /api/v1/game/feed`
- **Response `200 OK`:** Danh sách tối đa 16 lượt trúng thật gần nhất (không trả mã mời):
  ```json
  [
    {
      "guestName": "Gia Bảo",
      "game": "Hái Lộc Lì Xì",
      "amount": 88888,
      "icon": "lixi",
      "playedAt": "2027-02-06T01:02:03Z"
    }
  ]
  ```

## 9. Kiểm tra server sống (Health Check)
- **Endpoint:** `GET /api/v1/health`
- **Response `200 OK`:** `{ "status": "ok" }`

---

## Gợi ý giá trị `icon` trả về
Frontend đang hỗ trợ sẵn: `"lixi"`, `"wheel"`, `"ingot"`, `"coin"`, `"hoamai"`, `"lantern"`, `"crest"`.

## Lưu ý chia sẻ link tự điền mã mời
Khi gửi link cho bạn bè dạng `https://tenmien.vn/?code=TET2027`, frontend sẽ tự điền sẵn mã mời vào ô trên màn mở đầu.
