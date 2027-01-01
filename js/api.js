/* =====================================================================
   GameAPI — Spring Boot REST Client (100% Real Backend Data)
   ===================================================================== */

import { APP_CONFIG } from "./config.js";
import { toast } from "./ui.js?v=8";

const TOKEN_KEY = "loc_xuan_2027_session_token";
let memoryToken = "";

function readToken() {
  if (memoryToken) return memoryToken;
  try {
    return localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

function writeToken(token) {
  memoryToken = token || "";
  try {
    if (memoryToken) localStorage.setItem(TOKEN_KEY, memoryToken);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage errors (private mode / strict webviews)
  }
}

async function request(path, options = {}) {
  const url = `${APP_CONFIG.API_BASE_URL}${path}`;
  const token = readToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };
  const isGameAction = path.startsWith("/game/") && options.method && options.method !== "GET";
  const slowTimer = isGameAction
    ? setTimeout(() => toast("Máy chủ đang phản hồi hơi chậm, bạn đợi thêm chút nhé..."), 5000)
    : 0;
  let res;
  try {
    res = await fetch(url, {
      credentials: "include",
      ...options,
      headers
    });
  } catch {
    const err = new Error("Không kết nối được máy chủ. Vui lòng thử lại sau ít phút.");
    err.status = 0;
    throw err;
  } finally {
    if (slowTimer) clearTimeout(slowTimer);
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
  clearSessionToken() {
    writeToken("");
  },

  async enter(inviteCode) {
    const code = String(inviteCode || "").trim().toUpperCase();
    const data = await request("/auth/enter", { method: "POST", body: JSON.stringify({ inviteCode: code }) });
    if (data?.sessionToken) {
      writeToken(data.sessionToken);
    }
    return data;
  },

  async logout() {
    try {
      return await request("/auth/logout", { method: "POST" });
    } finally {
      writeToken("");
    }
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
