/* =====================================================================
   Shared DOM, Formatting, Toast & Modal Helpers
   ===================================================================== */

import { APP_CONFIG } from "./config.js";

export const $ = (sel) => document.querySelector(sel);
export const $$ = (sel) => Array.from(document.querySelectorAll(sel));

export function formatVND(amount) {
  return `${Number(amount || 0).toLocaleString("vi-VN")}đ`;
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function toast(message) {
  const root = $("#toast-root");
  if (!root) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateY(8px)";
    el.style.transition = "all 0.25s ease";
    setTimeout(() => el.remove(), 260);
  }, APP_CONFIG.TOAST_DURATION_MS);
}

export function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.hidden = false;
  document.body.style.overflow = "hidden";
}

export function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.hidden = true;
  if ($$(".modal-backdrop").every((m) => m.hidden)) {
    document.body.style.overflow = "";
  }
}

export function loadPrefs() {
  const defaults = { bgmOn: true, bgmVolume: 0.55, petalsOn: true, fireworksOn: true };
  try {
    const raw = localStorage.getItem(APP_CONFIG.UI_PREFS_KEY);
    return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
  } catch {
    return defaults;
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(APP_CONFIG.UI_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

export function watchServerWake(pillSel) {
  const pill = $(pillSel);
  const textEl = pill ? pill.querySelector(".server-pill-text") : null;
  let shown = false;
  const slowTimer = setTimeout(() => {
    if (!pill || !textEl) return;
    shown = true;
    pill.className = "server-pill";
    textEl.textContent = "Máy chủ đang khởi động (~30–50s), bạn cứ nhập mã trước nhé...";
    pill.hidden = false;
  }, 1500);

  fetch(`${APP_CONFIG.API_BASE_URL}/health`, { method: "GET", cache: "no-store" })
    .then((res) => {
      clearTimeout(slowTimer);
      if (!pill || !textEl) return;
      if (!res.ok) throw new Error("health check failed");
      if (shown) {
        pill.className = "server-pill is-ready";
        textEl.textContent = "Máy chủ đã sẵn sàng!";
        setTimeout(() => { pill.hidden = true; }, 2500);
      }
    })
    .catch(() => {
      clearTimeout(slowTimer);
      if (!pill || !textEl) return;
      pill.className = "server-pill is-error";
      textEl.textContent = "Không kết nối được máy chủ — thử tải lại trang nhé.";
      pill.hidden = false;
    });
}
