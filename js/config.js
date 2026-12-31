/* =====================================================================
   Central Config & Shared Constants — Lộc Xuân Đinh Mùi 2027
   Đổi API_BASE_URL khi deploy Spring Boot thật.
   ===================================================================== */

const isLocalHost =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1";

export const APP_CONFIG = {
  API_BASE_URL: isLocalHost
    ? "http://localhost:8080/api/v1"
    : "https://locxuan-2027.onrender.com/api/v1",
  UI_PREFS_KEY: "loc_xuan_2027_ui_prefs",
  TET_TARGET_ISO: "2027-02-06T00:00:00+07:00",
  BGM_AUTO_HIDE_MS: 3000,
  TOAST_DURATION_MS: 3000
};

export const ICON_PATHS = {
  lixi: "assets/icons/lixi.png",
  wheel: "assets/icons/wheel.png",
  coin: "assets/icons/coin.png",
  ingot: "assets/icons/ingot.png",
  hoamai: "assets/icons/hoamai.png",
  lantern: "assets/icons/lantern.png",
  crest: "assets/icons/goat-crest.png"
};

export const ENVELOPE_FACES = [
  { glyph: "福", word: "Phúc", sub: "Phúc lộc đầy nhà" },
  { glyph: "祿", word: "Lộc", sub: "Tiền tài tấn tới" },
  { glyph: "壽", word: "Thọ", sub: "Sức khỏe dồi dào" },
  { glyph: "安", word: "An", sub: "Bình an trọn năm" },
  { glyph: "康", word: "Khang", sub: "Gia đạo hưng thịnh" },
  { glyph: "財", word: "Tài", sub: "Buôn may bán đắt" },
  { glyph: "旺", word: "Vượng", sub: "Sự nghiệp thăng hoa" },
  { glyph: "喜", word: "Hỷ", sub: "Niềm vui ngập tràn" }
];

// Thứ tự segment khớp tuyệt đối với `segmentIndex` (0..7) từ Spring Boot API
export const WHEEL_SEGMENTS = [
  { label: "10.000đ", color: "#9c1420", text: "#fff4d1" },
  { label: "50.000đ", color: "#fae9c6", text: "#5c0912" },
  { label: "39.000đ", color: "#1d6b52", text: "#fff9e8" },
  { label: "88.888đ", color: "#be222a", text: "#ffe8a3" },
  { label: "20.000đ", color: "#f3d89c", text: "#4f0810" },
  { label: "168.000đ", color: "#7f0c16", text: "#ffe596" },
  { label: "Lì xì bí ẩn", color: "#d49a2f", text: "#2f0409" },
  { label: "666.666đ", color: "#3d050c", text: "#ffe89e" }
];
