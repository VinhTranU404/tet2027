/* =====================================================================
   Admin Dashboard Logic (ES Module) — Lộc Xuân Đinh Mùi 2027
   ===================================================================== */

import { APP_CONFIG } from "./config.js";
import { $, $$, escapeHtml, formatVND, toast, watchServerWake } from "./ui.js?v=8";
import { buildDynamicVietQr } from "./vietqr.js";

const SESSION_KEY = "loc_xuan_admin_key";
const API_BASE = APP_CONFIG.API_BASE_URL;
const ADMIN_POLL_MS = 4000;

let adminKey = sessionStorage.getItem(SESSION_KEY) || "";
let budgetVnd = 2000000;
let expectedGuests = 0;
let minRecommendedVnd = 0;
let invites = [];
let prevInvitesById = null;
let lastInvitesHash = "";
let currentFilter = "all";
let activeQrInvite = null;
let activeDynamicQrUrl = "";
let showingOriginalQr = false;
let confirmResolver = null;
let openMenuId = null;
let pollTimer = null;
let loading = false;

function closeAllMenus() {
  openMenuId = null;
  const fm = $("#floating-menu");
  if (fm) fm.hidden = true;
  $$(".more-btn").forEach((b) => b.setAttribute("aria-expanded", "false"));
}

function buildInviteMessage(inv) {
  const link = buildShareLink(inv.code);
  return `Chúc mừng năm mới Đinh Mùi 2027! Mình gửi ${inv.guestName} link mở lì xì đầu năm nè: ${link} (Mã mời: ${inv.code}). Chơi đủ 2 lượt rồi gửi ảnh QR nhận lộc nha!`;
}

function openFloatingMenu(btn, inv) {
  const fm = $("#floating-menu");
  const canPay = Number(inv.balance || 0) > 0;
  fm.innerHTML = `
    <button type="button" class="menu-item" role="menuitem" data-action="copy-msg" data-id="${inv.id}">Copy lời nhắn mời</button>
    ${canPay ? `<button type="button" class="menu-item" role="menuitem" data-action="copy" data-code="${escapeHtml(inv.code)}">Copy link mời</button>` : ""}
    <button type="button" class="menu-item" role="menuitem" data-action="toggle" data-id="${inv.id}" data-next-active="${!inv.active}">${inv.active ? "Khóa mã mời" : "Mở lại mã mời"}</button>
    <button type="button" class="menu-item" role="menuitem" data-action="reset" data-id="${inv.id}">Reset lượt chơi</button>
    <div class="menu-divider" aria-hidden="true"></div>
    <button type="button" class="menu-item is-danger" role="menuitem" data-action="delete" data-id="${inv.id}" data-name="${escapeHtml(inv.guestName)}">Xóa mã mời</button>
  `;
  fm.querySelectorAll("[data-action]").forEach((item) => item.addEventListener("click", handleAction));

  fm.style.visibility = "hidden";
  fm.hidden = false;

  const rect = btn.getBoundingClientRect();
  const menuW = fm.offsetWidth || 190;
  const menuH = fm.offsetHeight || 160;
  const margin = 12;

  let left = rect.right - menuW;
  left = Math.max(margin, Math.min(left, window.innerWidth - menuW - margin));

  let top = rect.bottom + 6;
  if (top + menuH + margin > window.innerHeight && rect.top - menuH - 6 >= margin) {
    top = rect.top - menuH - 6;
  } else if (top + menuH + margin > window.innerHeight) {
    top = Math.max(margin, window.innerHeight - menuH - margin);
  }

  fm.style.left = `${Math.round(left)}px`;
  fm.style.top = `${Math.round(top)}px`;
  fm.style.visibility = "visible";

  openMenuId = String(inv.id);
  btn.setAttribute("aria-expanded", "true");
}

function openCreateDrawer() {
  closeAllMenus();
  $("#create-drawer").hidden = false;
  setTimeout(() => $("#new-guest-name").focus(), 40);
}

function closeCreateDrawer() {
  $("#create-drawer").hidden = true;
}

async function adminFetch(path, options = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Key": adminKey,
        ...(options.headers || {})
      },
      ...options
    });
  } catch {
    throw new Error(`Không kết nối được backend Spring Boot (${API_BASE}).`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `Lỗi (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function generateRandomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) suffix += chars[Math.floor(Math.random() * chars.length)];

  const rawName = ($("#new-guest-name").value || "").trim();
  const prefix = rawName
    ? rawName
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/gi, "d")
        .replace(/[^a-zA-Z0-9]/g, "")
        .toUpperCase()
        .slice(0, 6)
    : "DM27";
  return `${prefix || "DM27"}-${suffix}`;
}

function buildShareLink(code) {
  const basePath = window.location.pathname.replace(/\/admin(\/index\.html|\/)?$/i, "/");
  return `${window.location.origin}${basePath}?code=${encodeURIComponent(code)}`;
}

async function loadInvites({ silent = false } = {}) {
  if (loading) return;
  loading = true;
  try {
    const fresh = await adminFetch("/admin/invites", { method: "GET" });
    const hash = JSON.stringify(fresh);
    if (!silent || hash !== lastInvitesHash) {
      if (silent && prevInvitesById) {
        const events = [];
        for (const inv of fresh) {
          const prev = prevInvitesById.get(inv.id);
          if (!prev) continue;
          if (!prev.payoutQrImage && inv.payoutQrImage) {
            events.push(`${inv.guestName} vừa gửi ảnh QR nhận lì xì!`);
          }
          if (!prev.lixiPlayed && inv.lixiPlayed) {
            events.push(`${inv.guestName} vừa mở lì xì ${formatVND(inv.lixiAmount)}!`);
          }
          if (!prev.wheelPlayed && inv.wheelPlayed) {
            events.push(`${inv.guestName} vừa quay trúng ${formatVND(inv.wheelAmount)}!`);
          }
        }
        events.slice(0, 2).forEach((msg) => toast(msg));
      }
      invites = fresh;
      prevInvitesById = new Map(fresh.map((i) => [i.id, {
        payoutQrImage: Boolean(i.payoutQrImage),
        lixiPlayed: Boolean(i.lixiPlayed),
        wheelPlayed: Boolean(i.wheelPlayed)
      }]));
      lastInvitesHash = hash;
      render();
    }
  } catch (err) {
    if (silent && err?.status === 403) {
      stopAutoRefresh();
      sessionStorage.removeItem(SESSION_KEY);
      adminKey = "";
      $("#admin-app").hidden = true;
      $("#admin-auth").hidden = false;
      $("#auth-error").textContent = err.message || "Phiên quản trị không hợp lệ.";
      $("#auth-error").hidden = false;
      return;
    }
    if (!silent) throw err;
  } finally {
    loading = false;
  }
  if (silent && adminKey) {
    loadAdminConfig();
  }
}

function startAutoRefresh() {
  stopAutoRefresh();
  pollTimer = setInterval(() => {
    if (adminKey && !document.hidden && !$("#admin-app").hidden) {
      loadInvites({ silent: true });
    }
  }, ADMIN_POLL_MS);
}

function stopAutoRefresh() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

function renderBudget() {
  const allocated = invites.reduce((s, i) => s + Number(i.balance || 0), 0);
  const pct = budgetVnd > 0 ? (allocated / budgetVnd) * 100 : 0;
  const clamped = Math.min(100, Math.max(0, pct));
  const remaining = budgetVnd - allocated;
  const pctText = `${pct.toFixed(pct >= 10 || pct === 0 ? 0 : 1)}%`;

  $("#budget-summary").textContent = `${formatVND(allocated)} / ${formatVND(budgetVnd)}`;
  const pctPill = $("#budget-pct-pill");
  if (pctPill) {
    pctPill.textContent = pctText;
    pctPill.classList.toggle("is-warn", pct >= 80 && pct < 100);
    pctPill.classList.toggle("is-over", pct >= 100);
  }
  const guestsBtn = $("#edit-guests-btn");
  if (guestsBtn) {
    guestsBtn.textContent = expectedGuests > 0
      ? `Dự kiến: ${expectedGuests} người`
      : `Dự kiến: Tự động (${invites.length})`;
  }
  const remEl = $("#budget-remaining");
  if (remaining < 0) {
    remEl.textContent = `Đã vượt ngân sách ${formatVND(Math.abs(remaining))}!`;
    remEl.classList.add("is-over");
  } else if (minRecommendedVnd > budgetVnd) {
    remEl.textContent = `Còn lại ${formatVND(remaining)} • Khuyến nghị tổng ≥ ${formatVND(minRecommendedVnd)} để đủ 10.000đ/lượt.`;
    remEl.classList.add("is-over");
  } else {
    remEl.textContent = `Còn lại ${formatVND(remaining)} • Dự trữ an toàn cho mọi lượt chưa chơi.`;
    remEl.classList.remove("is-over");
  }

  const fill = $("#budget-fill");
  fill.style.width = `${clamped}%`;
  fill.classList.toggle("is-warn", pct >= 80 && pct < 100);
  fill.classList.toggle("is-over", pct >= 100);
  $("#budget-track").setAttribute("aria-valuenow", String(Math.round(clamped)));
}

function getInitials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function render() {
  const total = invites.length;
  const activeCount = invites.filter((i) => i.active).length;
  const lixiCount = invites.filter((i) => i.lixiPlayed).length;
  const wheelCount = invites.filter((i) => i.wheelPlayed).length;
  const winners = invites.filter((i) => Number(i.balance || 0) > 0);
  const unpaidCount = winners.filter((i) => !i.payoutPaid).length;
  const playedCount = invites.filter((i) => i.lixiPlayed || i.wheelPlayed).length;
  const pendingCount = invites.filter((i) => !i.lixiPlayed && !i.wheelPlayed).length;
  const paidInvites = winners.filter((i) => i.payoutPaid);
  const paidAmount = paidInvites.reduce((s, i) => s + Number(i.balance || 0), 0);
  const unpaidAmount = winners.filter((i) => !i.payoutPaid).reduce((s, i) => s + Number(i.balance || 0), 0);

  $("#kpi-total").textContent = total;
  const guestsSub = $("#kpi-guests-sub");
  if (guestsSub) guestsSub.textContent = `${activeCount} đang mở${expectedGuests > 0 ? ` / dự kiến ${expectedGuests}` : ""}`;
  $("#kpi-lixi").textContent = `${lixiCount}/${total}`;
  $("#kpi-wheel").textContent = `${wheelCount}/${total}`;
  $("#kpi-payout").textContent = formatVND(unpaidAmount);
  $("#kpi-paid-sub").textContent = `Đã trao: ${formatVND(paidAmount)} (${paidInvites.length}/${winners.length})`;
  const setCnt = (sel, val) => { const el = $(sel); if (el) el.textContent = val; };
  setCnt("#count-all", total);
  setCnt("#count-unpaid", unpaidCount);
  setCnt("#count-played", playedCount);
  setCnt("#count-pending", pendingCount);
  const wishesCount = invites.filter((i) => i.guestWish && String(i.guestWish).trim()).length;
  const wishesBtn = $("#open-wishes-btn");
  if (wishesBtn) wishesBtn.textContent = `Lời chúc (${wishesCount})`;
  const insightsEl = $("#budget-insights");
  if (insightsEl) {
    if (total === 0) {
      insightsEl.hidden = true;
    } else {
      const doneBoth = invites.filter((i) => i.lixiPlayed && i.wheelPlayed).length;
      const donePct = Math.round((doneBoth / total) * 100);
      const qrCount = winners.filter((i) => Boolean(i.payoutQrImage)).length;
      const topWinner = winners.reduce(
        (best, i) => (!best || Number(i.balance || 0) > Number(best.balance || 0) ? i : best),
        null
      );
      const avgWin = winners.length
        ? Math.round(winners.reduce((s, i) => s + Number(i.balance || 0), 0) / winners.length)
        : 0;
      insightsEl.hidden = false;
      insightsEl.innerHTML = `
        <span class="insight-item">Lộc cao nhất: <strong>${topWinner ? `${formatVND(topWinner.balance)} (${escapeHtml(topWinner.guestName)})` : "Chưa có"}</strong></span>
        <span class="insight-item">Trung bình: <strong>${winners.length ? `${formatVND(avgWin)}/người` : "—"}</strong></span>
        <span class="insight-item">Đã gửi QR: <strong>${qrCount}/${winners.length}</strong></span>
        <span class="insight-item">Xong 2 game: <strong>${doneBoth}/${total} (${donePct}%)</strong></span>
      `;
    }
  }
  renderBudget();

  const rowPriority = (inv) => {
    const hasMoney = Number(inv.balance || 0) > 0;
    if (hasMoney && inv.payoutQrImage && !inv.payoutPaid) return 0; // Đã gửi QR chờ trao
    if (hasMoney && !inv.payoutPaid) return 1; // Có tiền chờ trao
    if (!inv.payoutPaid && inv.active) return 2; // Đang mở / chưa chơi
    if (inv.payoutPaid) return 3; // Đã trao xong
    return 4; // Đã khóa
  };

  const q = ($("#search-input").value || "").trim().toLowerCase();
  const filtered = invites
    .filter((inv) => {
      const match = !q || inv.guestName.toLowerCase().includes(q) || inv.code.toLowerCase().includes(q);
      if (!match) return false;
      if (currentFilter === "unpaid") return Number(inv.balance || 0) > 0 && !inv.payoutPaid;
      if (currentFilter === "played") return inv.lixiPlayed || inv.wheelPlayed;
      if (currentFilter === "pending") return !inv.lixiPlayed && !inv.wheelPlayed;
      return true;
    })
    .sort((a, b) => rowPriority(a) - rowPriority(b) || Number(b.id || 0) - Number(a.id || 0));

  const countSub = $("#table-count-sub");
  if (countSub) countSub.textContent = `Đang hiển thị ${filtered.length}/${total} khách mời`;

  const tbody = $("#invite-tbody");
  if (filtered.length === 0) {
    closeAllMenus();
    tbody.innerHTML = `<tr><td colspan="7" class="empty-row">${total === 0 ? "Chưa có mã mời nào — bấm “+ Cấp mã mời” ở góc trên để tạo mã đầu tiên nhé!" : "Không tìm thấy khách mời phù hợp bộ lọc."}</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered
    .map((inv) => {
      const lixiText = inv.lixiPlayed ? formatVND(inv.lixiAmount) : "Chưa mở";
      const wheelText = inv.wheelPlayed ? formatVND(inv.wheelAmount) : "Chưa quay";
      const payoutCell = renderPayoutCell(inv);
      const canPay = Number(inv.balance || 0) > 0;
      const canQr = Boolean(inv.payoutQrImage);
      const isReadyToPay = canPay && canQr && !inv.payoutPaid;
      const rowCls = isReadyToPay ? "is-ready" : inv.payoutPaid ? "is-paid" : !inv.active ? "is-locked" : "";
      const statusCell = `
        <div class="status-stack">
          ${inv.active
            ? `<span class="status-pill status-active">Đang mở</span>`
            : `<span class="status-pill status-locked">Đã khóa</span>`}
          ${isReadyToPay ? `<span class="status-pill status-ready">Chờ trao QR</span>` : ""}
          ${inv.payoutPaid ? `<span class="status-pill status-paid">Đã trao</span>` : ""}
        </div>`;
      return `
        <tr class="${rowCls}">
          <td>
            <div class="guest-cell">
              <span class="guest-avatar" aria-hidden="true">${escapeHtml(getInitials(inv.guestName))}</span>
              <div class="guest-info">
                <strong>${escapeHtml(inv.guestName)}</strong>
                ${inv.guestWish ? `<span class="guest-wish-quote">“${escapeHtml(inv.guestWish)}”</span>` : ""}
              </div>
            </div>
          </td>
          <td><span class="code-pill">${escapeHtml(inv.code)}</span></td>
          <td>
            <div class="results-cell">
              <div class="res-row ${inv.lixiPlayed ? "" : "is-empty"}"><span>Hái Lộc</span><strong>${lixiText}</strong></div>
              <div class="res-row ${inv.wheelPlayed ? "" : "is-empty"}"><span>Vòng Quay</span><strong>${wheelText}</strong></div>
            </div>
          </td>
          <td><span class="total-amount">${formatVND(inv.balance)}</span></td>
          <td>${payoutCell}</td>
          <td>${statusCell}</td>
          <td>
            <div class="row-actions-bar">
              ${canQr ? `<button type="button" class="btn ${canPay && !inv.payoutPaid ? "btn-gold" : "btn-soft-gold"} row-btn" data-action="qr" data-id="${inv.id}">Quét QR</button>` : ""}
              ${canPay
                ? `<button type="button" class="btn ${inv.payoutPaid ? "btn-outline" : "btn-soft-gold"} row-btn" data-action="paid" data-id="${inv.id}" data-next-paid="${!inv.payoutPaid}">${inv.payoutPaid ? "Hoàn tác" : "Đã trao"}</button>`
                : `<button type="button" class="btn btn-outline row-btn" data-action="copy" data-code="${escapeHtml(inv.code)}">Copy link</button>`}
              <button type="button" class="more-btn" data-menu-toggle="${inv.id}" aria-expanded="${openMenuId === String(inv.id)}" aria-label="Thao tác khác" title="Thao tác khác">⋮</button>
            </div>
          </td>
        </tr>`;
    })
    .join("");

  tbody.querySelectorAll("[data-menu-toggle]").forEach((btn) => {
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const id = btn.dataset.menuToggle;
      if (openMenuId === id && !$("#floating-menu").hidden) {
        closeAllMenus();
        return;
      }
      const inv = invites.find((i) => String(i.id) === String(id));
      if (!inv) return;
      closeAllMenus();
      openFloatingMenu(btn, inv);
    });
  });

  tbody.querySelectorAll("[data-action]").forEach((btn) => btn.addEventListener("click", handleAction));

  // If a silent refresh ran while floating menu was open, close only if row vanished
  if (openMenuId && !filtered.some((i) => String(i.id) === openMenuId)) {
    closeAllMenus();
  }
}

function renderPayoutCell(inv) {
  if (!inv.payoutQrImage) return `<span class="muted">Chưa gửi</span>`;
  return `<span class="payout-cell"><img class="payout-qr-thumb" data-action="qr" data-id="${inv.id}" src="${inv.payoutQrImage}" alt="Ảnh QR" title="Bấm để phóng to" /><small>Bấm để xem</small></span>`;
}

function buildTransferNote(inv) {
  const cleanName = String(inv.guestName || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 14);
  return `Li xi 2027 ${cleanName}`.trim();
}

async function openQrModal(inv) {
  activeQrInvite = inv;
  activeDynamicQrUrl = "";
  showingOriginalQr = false;

  const note = buildTransferNote(inv);
  const statusPill = $("#qr-status-pill");
  const toggleBtn = $("#qr-toggle-orig-btn");
  const markPaidBtn = $("#qr-mark-paid-btn");

  $("#qr-title").textContent = `Trao lì xì • ${inv.guestName}`;
  $("#qr-img").src = inv.payoutQrImage;
  markPaidBtn.hidden = Boolean(inv.payoutPaid) || Number(inv.balance || 0) <= 0;
  toggleBtn.hidden = true;
  statusPill.hidden = false;
  statusPill.className = "qr-status-pill is-fallback";
  statusPill.textContent = "Đang tự gắn số tiền & nội dung...";

  $("#qr-meta").innerHTML = `
    <div>Số tiền cần chuyển: <strong>${formatVND(inv.balance)}</strong></div>
    <div>Nội dung chuyển khoản: <strong>${escapeHtml(note)}</strong></div>
    ${inv.guestWish ? `<div>Lời chúc: <strong>“${escapeHtml(inv.guestWish)}”</strong></div>` : ""}
  `;
  $("#qr-modal").hidden = false;

  // Giải mã EMVCo & tạo mã VietQR động nếu ảnh hợp lệ
  const amount = Number(inv.balance || 0);
  if (amount <= 0) {
    statusPill.hidden = true;
    return;
  }

  const result = await buildDynamicVietQr(inv.payoutQrImage, amount, note);
  // Người dùng đã đóng hoặc đổi sang khách khác trong lúc đang xử lý
  if (activeQrInvite?.id !== inv.id) return;

  if (result.ok) {
    activeDynamicQrUrl = result.dataUrl;
    $("#qr-img").src = activeDynamicQrUrl;
    statusPill.className = "qr-status-pill";
    statusPill.textContent = "✓ Đã tự gắn đúng số tiền & nội dung — quét 1 giây là xong!";
    toggleBtn.hidden = false;
    toggleBtn.textContent = "Xem ảnh gốc bạn bè gửi";
  } else {
    statusPill.className = "qr-status-pill is-fallback";
    statusPill.textContent = "Ảnh gốc chưa đọc được chuẩn VietQR — hãy nhập tay số tiền & nội dung";
  }
}

function closeQrModal() {
  activeQrInvite = null;
  activeDynamicQrUrl = "";
  showingOriginalQr = false;
  $("#qr-modal").hidden = true;
  $("#qr-img").src = "";
}

function updateConfigPreview() {
  const rawBudget = parseInt(($("#config-budget-input").value || "").replace(/[^0-9]/g, ""), 10) || 0;
  const rawGuests = parseInt(($("#config-guests-input").value || "").replace(/[^0-9]/g, ""), 10) || 0;
  const effectiveGuests = Math.max(invites.length, rawGuests);
  const minNeeded = effectiveGuests * 20000;
  const preview = $("#config-preview");

  if (effectiveGuests === 0) {
    preview.className = "config-preview";
    preview.innerHTML = `Ngân sách: <strong>${formatVND(rawBudget)}</strong> • Chưa có mã mời nào.`;
    return;
  }

  const avgPerPerson = Math.round(rawBudget / effectiveGuests);
  const tooLow = rawBudget < minNeeded;
  preview.className = `config-preview${tooLow ? " is-warn" : ""}`;
  preview.innerHTML = `
    <div>Tính quỹ cho <strong>${effectiveGuests} người</strong> (${effectiveGuests * 2} lượt chơi).</div>
    <div>Trung bình mỗi người: <strong>~${formatVND(avgPerPerson)}</strong></div>
    <div>${tooLow
      ? `Cảnh báo: cần tối thiểu <strong>${formatVND(minNeeded)}</strong> để mỗi lượt có ít nhất 10.000đ.`
      : `Khuyến nghị tối thiểu: <strong>${formatVND(minNeeded)}</strong> — đã đủ an toàn!`}</div>
  `;
}

function openWishesModal() {
  closeAllMenus();
  const list = invites
    .filter((i) => i.guestWish && String(i.guestWish).trim())
    .sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
  const grid = $("#wishes-grid");
  if (!list.length) {
    grid.innerHTML = `<div class="wishes-empty">Chưa có lời chúc nào từ bạn bè — khi mọi người chơi xong & gửi ảnh QR sẽ hiện ở đây nhé!</div>`;
  } else {
    grid.innerHTML = list
      .map(
        (inv) => `
        <article class="wish-tile">
          <div class="wish-tile-head">
            <span class="guest-avatar" aria-hidden="true">${escapeHtml(getInitials(inv.guestName))}</span>
            <div class="wish-tile-meta">
              <strong>${escapeHtml(inv.guestName)}</strong>
              <small>${escapeHtml(inv.code)}${Number(inv.balance || 0) > 0 ? ` • Lộc ${formatVND(inv.balance)}` : ""}</small>
            </div>
          </div>
          <p class="wish-tile-text">“${escapeHtml(inv.guestWish)}”</p>
        </article>`
      )
      .join("");
  }
  $("#wishes-modal").hidden = false;
}

function closeWishesModal() {
  $("#wishes-modal").hidden = true;
}

function openConfigModal(focusField = "budget") {
  $("#config-budget-input").value = String(budgetVnd);
  $("#config-guests-input").value = String(expectedGuests);
  updateConfigPreview();
  $("#config-modal").hidden = false;
  setTimeout(() => {
    const target = focusField === "guests" ? $("#config-guests-input") : $("#config-budget-input");
    target.focus();
    target.select();
  }, 40);
}

function closeConfigModal() {
  $("#config-modal").hidden = true;
}

function askConfirm({ kicker = "Xác Nhận Thao Tác", title, message, okLabel = "Xác nhận", danger = false }) {
  return new Promise((resolve) => {
    confirmResolver = resolve;
    $("#confirm-kicker").textContent = kicker;
    $("#confirm-title").textContent = title;
    $("#confirm-desc").innerHTML = message;
    const okBtn = $("#confirm-ok-btn");
    okBtn.textContent = okLabel;
    okBtn.className = danger ? "btn btn-danger btn-sm" : "btn btn-gold btn-sm";
    $("#confirm-modal").hidden = false;
    setTimeout(() => $("#confirm-cancel-btn").focus(), 30);
  });
}

function resolveConfirm(value) {
  $("#confirm-modal").hidden = true;
  if (confirmResolver) {
    const fn = confirmResolver;
    confirmResolver = null;
    fn(Boolean(value));
  }
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fallback below
    }
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  document.execCommand("copy");
  ta.remove();
}

function safeCsvCell(value) {
  let str = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

async function handleAction(e) {
  closeAllMenus();
  const { action, id, code, name, nextActive, nextPaid } = e.currentTarget.dataset;
  const inv = invites.find((i) => String(i.id) === String(id));
  const guestLabel = escapeHtml(inv?.guestName || name || "khách mời này");
  try {
    if (action === "qr") {
      if (inv) openQrModal(inv);
    } else if (action === "paid") {
      const markPaid = nextPaid === "true";
      if (!markPaid) {
        const ok = await askConfirm({
          kicker: "Hoàn Tác Trạng Thái",
          title: "Chuyển về chưa trao?",
          message: `Bạn muốn chuyển trạng thái lì xì của <strong>${guestLabel}</strong> về lại <strong>Chưa trao</strong>?`,
          okLabel: "Chuyển về chưa trao",
          danger: false
        });
        if (!ok) return;
      }
      await adminFetch(`/admin/invites/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ payoutPaid: markPaid })
      });
      await loadInvites();
      toast(markPaid ? "Đã đánh dấu đã trao lì xì!" : "Đã chuyển về chưa trao.");
    } else if (action === "copy") {
      const link = buildShareLink(code);
      await copyText(link);
      toast(`Đã copy link gửi bạn: ${link}`);
    } else if (action === "copy-msg") {
      if (inv) {
        await copyText(buildInviteMessage(inv));
        toast(`Đã copy lời nhắn mời cho ${inv.guestName}!`);
      }
    } else if (action === "toggle") {
      const enable = nextActive === "true";
      if (!enable) {
        const ok = await askConfirm({
          kicker: "Khóa Mã Mời",
          title: "Khóa mã mời này?",
          message: `Mã của <strong>${guestLabel}</strong> sẽ bị khóa và người chơi đang mở web sẽ <strong>bị đăng xuất ngay</strong>. Dữ liệu kết quả vẫn giữ nguyên.`,
          okLabel: "Khóa mã mời",
          danger: true
        });
        if (!ok) return;
      }
      await adminFetch(`/admin/invites/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: enable })
      });
      await loadInvites();
      toast(enable ? "Đã mở lại mã mời." : "Đã khóa mã mời.");
    } else if (action === "reset") {
      const ok = await askConfirm({
        kicker: "Reset Lượt Chơi",
        title: "Đặt lại 2 lượt chơi?",
        message: `Toàn bộ kết quả Hái Lộc, Vòng Quay và số tiền của <strong>${guestLabel}</strong> sẽ về <strong>0đ</strong> (và mở lại trạng thái chưa trao).`,
        okLabel: "Reset lượt chơi",
        danger: false
      });
      if (!ok) return;
      await adminFetch(`/admin/invites/${id}/reset`, { method: "POST" });
      await loadInvites();
      toast("Đã reset lượt chơi.");
    } else if (action === "delete") {
      const ok = await askConfirm({
        kicker: "Thao Tác Nguy Hiểm",
        title: "Xóa vĩnh viễn mã mời?",
        message: `Mã mời, kết quả trúng lì xì, lời chúc và ảnh QR của <strong>${guestLabel}</strong> sẽ bị <strong>xóa vĩnh viễn</strong> và không thể khôi phục.`,
        okLabel: "Xóa vĩnh viễn",
        danger: true
      });
      if (!ok) return;
      await adminFetch(`/admin/invites/${id}`, { method: "DELETE" });
      await loadInvites();
      toast("Đã xóa mã mời.");
    }
  } catch (err) {
    toast(err.message || "Thao tác thất bại.");
  }
}

function exportCSV() {
  const header = [
    "Tên bạn bè", "Mã mời", "Hái Lộc", "Vòng Quay", "Tổng tiền",
    "Ảnh QR", "Lời chúc gửi lại", "Đã trao", "Trạng thái mã"
  ];
  const rows = invites.map((i) => [
    safeCsvCell(i.guestName),
    safeCsvCell(i.code),
    i.lixiPlayed ? i.lixiAmount : 0,
    i.wheelPlayed ? i.wheelAmount : 0,
    i.balance,
    safeCsvCell(i.payoutQrImage ? "Đã gửi" : "Chưa gửi"),
    safeCsvCell(i.guestWish || ""),
    safeCsvCell(i.payoutPaid ? "Đã trao" : "Chưa trao"),
    safeCsvCell(i.active ? "Đang mở" : "Đã khóa")
  ]);
  const csv = "\uFEFF" + [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "danh-sach-li-xi-2027.csv";
  a.click();
  URL.revokeObjectURL(url);
  toast("Đã tải file danh-sach-li-xi-2027.csv");
}

async function loadAdminConfig() {
  try {
    const cfg = await adminFetch("/admin/config", { method: "GET" });
    if (cfg && Number.isFinite(Number(cfg.budgetVnd))) {
      budgetVnd = Number(cfg.budgetVnd);
      expectedGuests = Number(cfg.expectedGuests || 0);
      minRecommendedVnd = Number(cfg.minRecommendedVnd || 0);
      renderBudget();
    }
  } catch {
    // Keep current budget if endpoint unavailable
  }
}

async function tryLogin(key) {
  adminKey = key.trim();
  const errEl = $("#auth-error");
  errEl.hidden = true;
  if (!adminKey) {
    errEl.textContent = "Vui lòng nhập Admin Key để đăng nhập.";
    errEl.hidden = false;
    $("#admin-key-input").focus();
    return;
  }
  const submitBtn = $("#auth-submit-btn");
  submitBtn.disabled = true;
  submitBtn.textContent = "Đang đăng nhập...";
  const slowTimer = setTimeout(() => toast("Máy chủ đang khởi động, đợi thêm chút nhé..."), 5000);
  try {
    await loadInvites();
    await loadAdminConfig();
    sessionStorage.setItem(SESSION_KEY, adminKey);
    $("#admin-auth").hidden = true;
    $("#admin-app").hidden = false;
    startAutoRefresh();
  } catch (err) {
    stopAutoRefresh();
    sessionStorage.removeItem(SESSION_KEY);
    adminKey = "";
    errEl.textContent = err.message || "Sai Admin Key.";
    errEl.hidden = false;
  } finally {
    clearTimeout(slowTimer);
    submitBtn.disabled = false;
    submitBtn.textContent = "Đăng nhập quản trị";
  }
}

function bindEvents() {
  $("#auth-form").addEventListener("submit", (e) => {
    e.preventDefault();
    tryLogin($("#admin-key-input").value);
  });
  $("#admin-key-input").addEventListener("input", () => {
    $("#auth-error").hidden = true;
  });

  $("#logout-btn").addEventListener("click", () => {
    stopAutoRefresh();
    lastInvitesHash = "";
    prevInvitesById = null;
    sessionStorage.removeItem(SESSION_KEY);
    adminKey = "";
    $("#admin-app").hidden = true;
    $("#admin-auth").hidden = false;
    $("#admin-key-input").value = "";
    toast("Đã đăng xuất trang quản trị.");
  });

  window.addEventListener("offline", () => toast("Mất kết nối mạng — dữ liệu chưa thể đồng bộ."));
  window.addEventListener("online", () => {
    toast("Đã kết nối lại mạng!");
    if (adminKey && !$("#admin-app").hidden) loadInvites({ silent: true });
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && adminKey && !$("#admin-app").hidden) {
      loadInvites({ silent: true });
    }
  });
  window.addEventListener("focus", () => {
    if (adminKey && !$("#admin-app").hidden) {
      loadInvites({ silent: true });
    }
  });

  $("#refresh-btn").addEventListener("click", () => {
    loadInvites().then(() => toast("Đã làm mới dữ liệu!")).catch((err) => toast(err.message));
  });

  $("#open-create-btn").addEventListener("click", openCreateDrawer);
  $("#drawer-close-btn").addEventListener("click", closeCreateDrawer);
  $("#drawer-cancel-btn").addEventListener("click", closeCreateDrawer);
  $("#create-drawer").addEventListener("click", (e) => { if (e.target.id === "create-drawer") closeCreateDrawer(); });

  $("#open-wishes-btn").addEventListener("click", openWishesModal);
  $("#wishes-close-btn").addEventListener("click", closeWishesModal);
  $("#wishes-done-btn").addEventListener("click", closeWishesModal);
  $("#wishes-modal").addEventListener("click", (e) => { if (e.target.id === "wishes-modal") closeWishesModal(); });

  $("#export-csv-btn").addEventListener("click", exportCSV);
  $("#edit-guests-btn").addEventListener("click", () => openConfigModal("guests"));
  $("#edit-budget-btn").addEventListener("click", () => openConfigModal("budget"));
  $("#config-close-btn").addEventListener("click", closeConfigModal);
  $("#config-cancel-btn").addEventListener("click", closeConfigModal);
  $("#config-modal").addEventListener("click", (e) => { if (e.target.id === "config-modal") closeConfigModal(); });
  $("#config-budget-input").addEventListener("input", updateConfigPreview);
  $("#config-guests-input").addEventListener("input", updateConfigPreview);
  $("#config-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const budgetClean = parseInt(($("#config-budget-input").value || "").replace(/[^0-9]/g, ""), 10);
    const guestsRaw = ($("#config-guests-input").value || "").replace(/[^0-9]/g, "");
    const guestsClean = guestsRaw === "" ? 0 : parseInt(guestsRaw, 10);
    if (!Number.isFinite(budgetClean) || budgetClean < 0 || budgetClean > 1000000000) {
      toast("Ngân sách phải từ 0đ đến 1.000.000.000đ.");
      return;
    }
    if (!Number.isFinite(guestsClean) || guestsClean < 0 || guestsClean > 5000) {
      toast("Số người dự kiến phải từ 0 đến 5.000.");
      return;
    }
    const saveBtn = $("#config-save-btn");
    saveBtn.disabled = true;
    saveBtn.textContent = "Đang lưu...";
    try {
      const cfg = await adminFetch("/admin/config", {
        method: "PUT",
        body: JSON.stringify({ budgetVnd: budgetClean, expectedGuests: guestsClean })
      });
      budgetVnd = Number(cfg.budgetVnd);
      expectedGuests = Number(cfg.expectedGuests || 0);
      minRecommendedVnd = Number(cfg.minRecommendedVnd || 0);
      renderBudget();
      closeConfigModal();
      toast(`Đã lưu quỹ: ${formatVND(budgetVnd)}${expectedGuests > 0 ? ` • Dự kiến ${expectedGuests} người` : ""}!`);
    } catch (err) {
      toast(err.message || "Không lưu được cấu hình quỹ.");
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = "Lưu cấu hình";
    }
  });
  $("#gen-code-btn").addEventListener("click", () => ($("#new-code").value = generateRandomCode()));

  $("#create-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nameInput = $("#new-guest-name");
    const codeInput = $("#new-code");
    const guestName = nameInput.value.trim();
    const code = codeInput.value.trim().toUpperCase();

    if (guestName.length < 2 || guestName.length > 80) {
      toast("Tên bạn bè phải từ 2 đến 80 ký tự.");
      nameInput.focus();
      return;
    }
    if (!/^[A-Z0-9_-]{3,32}$/.test(code)) {
      toast("Mã mời dài 3–32 ký tự: chỉ chữ không dấu, số, '-' hoặc '_'.");
      codeInput.focus();
      return;
    }

    const btn = $("#create-submit-btn");
    btn.disabled = true;
    btn.textContent = "Đang tạo...";
    try {
      await adminFetch("/admin/invites", { method: "POST", body: JSON.stringify({ code, guestName }) });
      $("#new-guest-name").value = "";
      $("#new-code").value = "";
      closeCreateDrawer();
      await loadInvites();
      copyText(buildInviteMessage({ guestName, code })).catch(() => {});
      toast(`Đã tạo mã ${code} và copy sẵn lời nhắn mời gửi ${guestName}!`);
    } catch (err) {
      toast(err.message || "Không tạo được mã mời.");
    } finally {
      btn.disabled = false;
      btn.textContent = "+ Tạo & Copy link";
    }
  });

  $$(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentFilter = btn.dataset.filter;
      $$(".filter-btn").forEach((b) => b.classList.toggle("is-active", b === btn));
      render();
    });
  });

  $("#search-input").addEventListener("input", render);

  $("#qr-close-btn").addEventListener("click", closeQrModal);
  $("#qr-toggle-orig-btn").addEventListener("click", () => {
    if (!activeQrInvite || !activeDynamicQrUrl) return;
    showingOriginalQr = !showingOriginalQr;
    $("#qr-img").src = showingOriginalQr ? activeQrInvite.payoutQrImage : activeDynamicQrUrl;
    $("#qr-toggle-orig-btn").textContent = showingOriginalQr
      ? "Quay lại mã QR đã gắn số tiền"
      : "Xem ảnh gốc bạn bè gửi";
  });
  $("#qr-modal").addEventListener("click", (e) => { if (e.target.id === "qr-modal") closeQrModal(); });
  $("#confirm-close-btn").addEventListener("click", () => resolveConfirm(false));
  $("#confirm-cancel-btn").addEventListener("click", () => resolveConfirm(false));
  $("#confirm-ok-btn").addEventListener("click", () => resolveConfirm(true));
  $("#confirm-modal").addEventListener("click", (e) => { if (e.target.id === "confirm-modal") resolveConfirm(false); });

  document.addEventListener("click", (e) => {
    if (!e.target.closest("#floating-menu") && !e.target.closest("[data-menu-toggle]")) closeAllMenus();
  });
  $("#table-scroll")?.addEventListener("scroll", closeAllMenus, { passive: true });
  window.addEventListener("scroll", closeAllMenus, { passive: true });
  window.addEventListener("resize", closeAllMenus);

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (openMenuId) closeAllMenus();
      else if (!$("#confirm-modal").hidden) resolveConfirm(false);
      else if (!$("#qr-modal").hidden) closeQrModal();
      else if (!$("#wishes-modal").hidden) closeWishesModal();
      else if (!$("#config-modal").hidden) closeConfigModal();
      else if (!$("#create-drawer").hidden) closeCreateDrawer();
    }
  });

  $("#qr-copy-note-btn").addEventListener("click", async () => {
    if (!activeQrInvite) return;
    const note = buildTransferNote(activeQrInvite);
    await copyText(note);
    toast(`Đã copy nội dung: ${note}`);
  });
  $("#qr-mark-paid-btn").addEventListener("click", async () => {
    if (!activeQrInvite) return;
    try {
      await adminFetch(`/admin/invites/${activeQrInvite.id}`, {
        method: "PATCH",
        body: JSON.stringify({ payoutPaid: true })
      });
      closeQrModal();
      await loadInvites();
      toast("Đã đánh dấu đã trao lì xì!");
    } catch (err) {
      toast(err.message || "Không thể cập nhật trạng thái trao lì xì.");
    }
  });
}

bindEvents();
watchServerWake("#admin-server-pill");
if (adminKey) tryLogin(adminKey);
