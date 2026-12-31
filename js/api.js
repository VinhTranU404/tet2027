/* =====================================================================
   GameAPI — Spring Boot REST Client (100% Real Backend Data)
   ===================================================================== */

import { APP_CONFIG } from "./config.js";

async function request(path, options = {}) {
  const url = `${APP_CONFIG.API_BASE_URL}${path}`;
  let res;
  try {
    res = await fetch(url, {
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      },
      ...options
    });
  } catch {
    const err = new Error("Không kết nối được máy chủ. Vui lòng thử lại sau ít phút.");
    err.status = 0;
    throw err;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `Lỗi máy chủ (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const GameAPI = {
  enter(inviteCode) {
    const code = String(inviteCode || "").trim().toUpperCase();
    return request("/auth/enter", { method: "POST", body: JSON.stringify({ inviteCode: code }) });
  },

  logout() {
    return request("/auth/logout", { method: "POST" });
  },

  getState() {
    return request("/game/state", { method: "GET" });
  },

  getFeed() {
    return request("/game/feed", { method: "GET" });
  },

  openLixi(word) {
    return request("/game/lixi/open", { method: "POST", body: JSON.stringify({ word }) });
  },

  spinWheel() {
    return request("/game/wheel/spin", { method: "POST" });
  },

  savePayoutInfo(payload) {
    return request("/game/payout-info", { method: "PUT", body: JSON.stringify(payload) });
  }
};
