/* =====================================================================
   Application Entry Point — Lộc Xuân Đinh Mùi 2027
   ===================================================================== */

import { APP_CONFIG, ICON_PATHS } from "./config.js";
import { GameAPI } from "./api.js?v=8";
import { $, $$, closeModal, escapeHtml, formatVND, loadPrefs, openModal, savePrefs, toast, watchServerWake } from "./ui.js?v=8";
import { createEffects } from "./effects.js";
import { createAudioController } from "./audio.js?v=4";
import { createLixiGame } from "./lixi.js?v=7";
import { createWheelGame } from "./wheel.js?v=7";
import { saveOrShareGreetingCard } from "./card.js?v=9";

const STATE_POLL_MS = 5000;

const prefs = loadPrefs();
function createEmptyState() {
  return {
    guestName: "",
    balance: 0,
    played: { lixi: false, wheel: false },
    results: { lixi: null, wheel: null },
    payoutInfo: null,
    payoutPaid: false
  };
}

let gameState = createEmptyState();
let isAuthenticated = false;
let nyeTriggered = false;
let syncTimer = null;
let syncing = false;
let lastStateHash = "";
let lastFeedHash = "";
let lastPayoutHash = "";
let pendingQrDataUrl = "";

const effects = createEffects(prefs);
const audio = createAudioController(prefs);
const welcomeGate = $("#welcome-gate");

const lixiGame = createLixiGame({
  api: GameAPI,
  getGameState: () => gameState,
  onReward: handleReward,
  onAuthRevoked: forceLockout
});

const wheelGame = createWheelGame({
  api: GameAPI,
  getGameState: () => gameState,
  onReward: handleReward,
  onSync: syncUI,
  onAuthRevoked: forceLockout
});

function getNextAction() {
  const lixiDone = Boolean(gameState.played?.lixi);
  const wheelDone = Boolean(gameState.played?.wheel);
  if (!lixiDone) return { type: "tab", tab: "lixi", label: "Chơi tiếp Hái Lộc Lì Xì →", short: "Sang Hái Lộc →" };
  if (!wheelDone) return { type: "tab", tab: "wheel", label: "Chơi tiếp Vòng Quay Khai Xuân →", short: "Sang Vòng Quay →" };
  if (gameState.payoutPaid) return { type: "done", label: "Đóng" };
  return { type: "qr", label: "Gửi ảnh QR nhận lộc →" };
}

let revealCountRaf = 0;
let activeRevealResult = null;
let nyeBannerTimer = null;

function getFirstName(fullName) {
  const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : "";
}

function triggerNyeCelebration(salvos = 8, confettiCount = 72) {
  effects.launchFireworkShow(salvos);
  effects.launchConfetti(confettiCount);
  const banner = $("#nye-banner");
  if (!banner) return;
  if (nyeBannerTimer) {
    clearTimeout(nyeBannerTimer);
    nyeBannerTimer = null;
  }
  banner.hidden = false;
  banner.classList.remove("is-showing");
  void banner.offsetWidth;
  banner.classList.add("is-showing");
  nyeBannerTimer = setTimeout(() => {
    banner.classList.remove("is-showing");
    nyeBannerTimer = setTimeout(() => {
      banner.hidden = true;
      nyeBannerTimer = null;
    }, 420);
  }, 3800);
}

function animateRevealValue(targetAmount) {
  const el = $("#reveal-value");
  if (!el) return;
  if (revealCountRaf) {
    cancelAnimationFrame(revealCountRaf);
    revealCountRaf = 0;
  }
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (targetAmount <= 0 || reduceMotion) {
    el.textContent = targetAmount > 0 ? formatVND(targetAmount) : "Chúc Mừng Năm Mới";
    return;
  }
  const duration = 740;
  const startTime = performance.now();
  function frame(now) {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    const current = Math.round(targetAmount * eased);
    el.textContent = formatVND(current);
    if (t < 1) {
      revealCountRaf = requestAnimationFrame(frame);
    } else {
      el.textContent = formatVND(targetAmount);
      revealCountRaf = 0;
    }
  }
  el.textContent = formatVND(0);
  revealCountRaf = requestAnimationFrame(frame);
}

function showRevealModal(result) {
  activeRevealResult = result;
  const wonMoney = Number(result.amount || 0) > 0;
  $("#reveal-source").textContent = result.source;
  $("#reveal-img").src = ICON_PATHS[result.icon] || ICON_PATHS.lixi;
  $("#reveal-couplet").textContent = result.couplet;
  const firstName = getFirstName(gameState.guestName);
  $("#reveal-title").textContent = !wonMoney
    ? `Lộc Tinh Thần Đầu Năm${firstName ? `, ${firstName}` : ""}!`
    : result.amount >= 200000
      ? `Đại Lộc Đinh Mùi${firstName ? ` Cho ${firstName}` : ""}!`
      : `Chúc Mừng ${firstName || "Bạn"} Trúng Lộc!`;
  $("#reveal-wish").textContent = result.wish;
  $("#reveal-cta-btn").textContent = getNextAction().label;
  openModal("reveal-modal");
  animateRevealValue(wonMoney ? Number(result.amount) : 0);
}

function handleReward(result) {
  gameState.balance = result.balance;
  if (result.gameKey) {
    gameState.played[result.gameKey] = true;
    gameState.results[result.gameKey] = result;
  }
  syncUI();
  showRevealModal(result);
  loadTicker();

  if (result.amount >= 168000) {
    effects.launchConfetti(96);
    effects.launchFireworkShow(4);
  } else {
    effects.launchConfetti(54);
    effects.burstCelebrationCenter();
  }
}

function syncUI() {
  const heroEyebrow = $("#hero-eyebrow");
  if (heroEyebrow) {
    const cleanFull = String(gameState.guestName || "").trim();
    heroEyebrow.textContent = isAuthenticated && cleanFull
      ? `Chào ${cleanFull} • Mùng 1: 06/02/2027`
      : "Tết Đinh Mùi • Mùng 1: 06/02/2027";
  }
  $("#header-balance").textContent = formatVND(gameState.balance);
  $("#petals-toggle").setAttribute("aria-pressed", String(prefs.petalsOn));
  $("#fireworks-toggle").setAttribute("aria-pressed", String(prefs.fireworksOn));
  audio.syncUI();

  const lixiDone = Boolean(gameState.played?.lixi);
  const wheelDone = Boolean(gameState.played?.wheel);

  $("#tab-done-lixi").hidden = !lixiDone;
  $("#tab-done-wheel").hidden = !wheelDone;

  $("#shuffle-envelopes-btn").hidden = lixiDone;
  $("#review-lixi-btn").hidden = !lixiDone;
  const lixiBanner = $("#lixi-played-banner");
  if (lixiDone && gameState.results?.lixi) {
    lixiBanner.hidden = false;
    lixiBanner.innerHTML = `Bạn đã dùng hết 1 lượt Hái Lộc (chọn bao <strong>"${escapeHtml(gameState.results.lixi.word)}"</strong> — nhận <strong>${formatVND(gameState.results.lixi.amount)}</strong>).`;
  } else {
    lixiBanner.hidden = true;
  }

  const spinBtn = $("#spin-btn");
  spinBtn.disabled = wheelDone || wheelGame.isSpinning();
  spinBtn.classList.toggle("is-done", wheelDone);
  spinBtn.innerHTML = wheelDone
    ? `<span>XONG</span><small>Đã quay</small>`
    : `<span>QUAY</span><small>1 lượt</small>`;

  $("#review-wheel-btn").hidden = !wheelDone;
  const wheelStatus = $("#wheel-status");
  if (wheelDone && gameState.results?.wheel) {
    wheelStatus.textContent = `Bạn đã dùng hết 1 lượt quay và trúng ${formatVND(gameState.results.wheel.amount)}. Chúc mừng năm mới!`;
  } else if (!wheelGame.isSpinning() && !wheelDone) {
    const firstName = getFirstName(gameState.guestName);
    wheelStatus.textContent = firstName
      ? `Chào ${firstName}, bạn có 1 lượt quay khai xuân — chúc trúng Lộc Đại Phát!`
      : "Bạn có 1 lượt quay khai xuân — chúc bạn trúng Lộc Đại Phát!";
  }

  syncPayoutCard();
  applyPrizePool(gameState.prizePool);
}

function applyPrizePool(pool) {
  if (!pool) return;
  const heroTop = $("#hero-top-prize");
  if (heroTop && Number.isFinite(pool.topPrize)) {
    heroTop.textContent = pool.topPrize > 0 ? formatVND(pool.topPrize) : "Chúc mừng năm mới";
  }
  const lixiMin = $("#lixi-min-label");
  const lixiMax = $("#lixi-max-label");
  if (lixiMin && lixiMax && Number.isFinite(pool.lixiMin) && Number.isFinite(pool.lixiMax)) {
    lixiMin.textContent = formatVND(pool.lixiMin);
    lixiMax.textContent = pool.lixiMax > 0 ? formatVND(pool.lixiMax) : "0đ (đã hết quỹ)";
  }

  const wheelTop = $("#wheel-top-label");
  if (wheelTop && Number.isFinite(pool.wheelMax)) {
    wheelTop.textContent =
      pool.wheelMax > 0 ? `Giải đặc biệt ${formatVND(pool.wheelMax)}` : "Quỹ lộc tạm hết";
  }

  const mysteryCard = $("#wheel-mystery-card");
  const mysteryLabel = $("#wheel-mystery-label");
  if (mysteryCard && mysteryLabel) {
    if (Number(pool.mysteryMax) > 0) {
      mysteryCard.hidden = false;
      mysteryLabel.textContent =
        pool.mysteryMin === pool.mysteryMax
          ? `Nhận ngay ${formatVND(pool.mysteryMax)}`
          : `Ngẫu nhiên ${formatVND(pool.mysteryMin)} – ${formatVND(pool.mysteryMax)}`;
    } else {
      mysteryCard.hidden = true;
    }
  }

  if (Array.isArray(pool.wheelLabels) && !wheelGame.isSpinning()) {
    wheelGame.setLabels(pool.wheelLabels);
  }
}

function setQrPreview(dataUrl) {
  const wrap = $("#payout-qr-preview-wrap");
  const img = $("#payout-qr-preview");
  if (dataUrl) {
    img.src = dataUrl;
    wrap.hidden = false;
  } else {
    img.src = "";
    wrap.hidden = true;
  }
}

function compressQrImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được file ảnh."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("File tải lên không phải ảnh hợp lệ."));
      img.onload = () => {
        const maxSide = 720;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const scale = maxSide / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const out = canvas.toDataURL("image/jpeg", 0.88);
        if (out.length > 440000) {
          resolve(canvas.toDataURL("image/jpeg", 0.72));
        } else {
          resolve(out);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function syncPayoutCard() {
  const card = $("#payout-card");
  const progress = $("#payout-progress");
  if (!card || !progress) return;

  const lixiDone = Boolean(gameState.played?.lixi);
  const wheelDone = Boolean(gameState.played?.wheel);
  const doneCount = Number(lixiDone) + Number(wheelDone);
  const completedAll = lixiDone && wheelDone;
  const shouldShowQr = isAuthenticated && completedAll && Number(gameState.balance || 0) > 0;

  // Progress guidance strip when authenticated & not yet finished both games (or finished with 0đ)
  const shouldShowProgress = isAuthenticated && (!completedAll || Number(gameState.balance || 0) <= 0);
  progress.hidden = !shouldShowProgress;
  if (shouldShowProgress) {
    const pill = $("#progress-pill");
    const text = $("#progress-text");
    const cta = $("#progress-cta-btn");
    pill.textContent = `${doneCount}/2`;
    if (completedAll) {
      text.innerHTML = "Bạn đã hoàn thành cả <strong>2 mini game</strong> — chúc bạn năm mới Đinh Mùi 2027 an khang thịnh vượng!";
      cta.hidden = true;
    } else if (doneCount === 0) {
      text.innerHTML = "Chơi đủ cả <strong>2 mini game</strong> để mở khóa gửi ảnh QR nhận lì xì.";
      cta.hidden = true;
    } else if (lixiDone) {
      text.innerHTML = `Đã xong Hái Lộc! Chơi nốt <strong>Vòng Quay Khai Xuân</strong> để mở khóa gửi ảnh QR nhận <strong>${formatVND(gameState.balance)}</strong>.`;
      cta.textContent = "Sang Vòng Quay →";
      cta.dataset.targetTab = "wheel";
      cta.hidden = false;
    } else {
      text.innerHTML = `Đã xong Vòng Quay! Chơi nốt <strong>Hái Lộc Lì Xì</strong> để mở khóa gửi ảnh QR nhận <strong>${formatVND(gameState.balance)}</strong>.`;
      cta.textContent = "Sang Hái Lộc →";
      cta.dataset.targetTab = "lixi";
      cta.hidden = false;
    }
  }

  card.hidden = !shouldShowQr;
  if (!shouldShowQr) return;

  $("#payout-total-label").textContent = formatVND(gameState.balance);
  const badge = $("#payout-badge");
  const saveBtn = $("#payout-save-btn");
  const paid = Boolean(gameState.payoutPaid);
  const info = gameState.payoutInfo;

  const payoutHash = JSON.stringify({ qr: info?.qrImage || "", wish: info?.guestWish || "", paid });
  const editingWish = document.activeElement?.id === "payout-wish-input";
  if (payoutHash !== lastPayoutHash && (paid || !editingWish)) {
    pendingQrDataUrl = info?.qrImage || "";
    setQrPreview(pendingQrDataUrl);
    const wishInput = $("#payout-wish-input");
    wishInput.value = info?.guestWish || "";
    $("#payout-wish-count").textContent = `${wishInput.value.length}/160`;
    lastPayoutHash = payoutHash;
  }

  $("#payout-qr-input").disabled = paid;
  $("#payout-wish-input").disabled = paid;
  $("#payout-qr-drop").classList.toggle("is-disabled", paid);
  saveBtn.hidden = paid;
  saveBtn.textContent = info?.qrImage ? "Cập nhật ảnh QR & lời chúc" : "Gửi ảnh QR nhận lộc";
  const footerNote = $("#payout-footer-note");
  if (footerNote) {
    footerNote.textContent = paid
      ? "Lì xì đã được trao xong — thông tin ảnh QR đã được khóa an toàn."
      : "Ảnh QR được bảo mật, chỉ người tổ chức thấy trong trang quản trị.";
  }

  if (paid) {
    badge.hidden = false;
    badge.className = "payout-badge is-paid";
    badge.textContent = "Đã trao lì xì";
  } else if (info?.qrImage) {
    badge.hidden = false;
    badge.className = "payout-badge";
    badge.textContent = "Đã gửi ảnh QR";
  } else {
    badge.hidden = true;
  }
}

function updateCountdown() {
  const diff = new Date(APP_CONFIG.TET_TARGET_ISO).getTime() - Date.now();
  if (diff <= 0) {
    $("#countdown-label").textContent = "Chúc Mừng Năm Mới Đinh Mùi 2027!";
    ["#cd-days", "#cd-hours", "#cd-mins", "#cd-secs"].forEach((s) => ($(s).textContent = "00"));
    if (!nyeTriggered && prefs.fireworksOn) {
      nyeTriggered = true;
      triggerNyeCelebration(9, 84);
    }
    return;
  }
  $("#cd-days").textContent = String(Math.floor(diff / 86400000)).padStart(2, "0");
  $("#cd-hours").textContent = String(Math.floor((diff % 86400000) / 3600000)).padStart(2, "0");
  $("#cd-mins").textContent = String(Math.floor((diff % 3600000) / 60000)).padStart(2, "0");
  const secsEl = $("#cd-secs");
  const nextSecs = String(Math.floor((diff % 60000) / 1000)).padStart(2, "0");
  if (secsEl.textContent !== nextSecs) {
    secsEl.textContent = nextSecs;
    secsEl.classList.remove("is-tick");
    void secsEl.offsetWidth;
    secsEl.classList.add("is-tick");
  }
}

function renderTicker(items = []) {
  const track = $("#ticker-track");
  if (!track) return;

  if (!items.length) {
    track.classList.add("is-static");
    track.innerHTML = `<span class="ticker-item"><img src="${ICON_PATHS.hoamai}" alt="" width="18" height="18" style="object-fit:contain" /><span>Chưa có lượt trúng lộc nào — hãy là người đầu tiên khai xuân Đinh Mùi 2027!</span></span>`;
    return;
  }

  const shouldScroll = items.length >= 3;
  const list = shouldScroll ? [...items, ...items] : items;
  track.classList.toggle("is-static", !shouldScroll);
  track.innerHTML = list
    .map((item) => {
      const iconSrc = ICON_PATHS[item.icon] || ICON_PATHS.lixi;
      return `<span class="ticker-item"><img src="${iconSrc}" alt="" width="20" height="20" style="object-fit:contain" /><span>${escapeHtml(item.guestName)}</span> vừa trúng <strong>${formatVND(item.amount)}</strong> tại ${escapeHtml(item.game)}</span>`;
    })
    .join("");
}

async function loadTicker({ force = false } = {}) {
  if (!isAuthenticated) {
    lastFeedHash = "";
    renderTicker([]);
    return;
  }
  try {
    const items = await GameAPI.getFeed();
    const list = Array.isArray(items) ? items : [];
    const hash = JSON.stringify(list);
    if (force || hash !== lastFeedHash) {
      lastFeedHash = hash;
      renderTicker(list);
    }
  } catch {
    if (force) {
      lastFeedHash = "";
      renderTicker([]);
    }
  }
}

async function syncFromServer() {
  if (!isAuthenticated || syncing || wheelGame.isSpinning()) return;
  syncing = true;
  try {
    const fresh = await GameAPI.getState();
    const prevPaid = Boolean(gameState.payoutPaid);
    const prevHadPlayed = Boolean(gameState.played?.lixi || gameState.played?.wheel);
    const prevLixiKey = JSON.stringify({ played: gameState.played?.lixi, res: gameState.results?.lixi });
    const nextHash = JSON.stringify(fresh);
    if (nextHash !== lastStateHash) {
      lastStateHash = nextHash;
      gameState = fresh;
      const nextLixiKey = JSON.stringify({ played: gameState.played?.lixi, res: gameState.results?.lixi });
      if (nextLixiKey !== prevLixiKey) {
        lixiGame.render(false);
      }
      setGateMode(true, gameState.guestName || "");
      syncUI();

      if (!prevPaid && fresh.payoutPaid && Number(fresh.balance || 0) > 0) {
        toast(`Người tổ chức đã trao lì xì ${formatVND(fresh.balance)} cho bạn — Chúc mừng năm mới!`);
        effects.launchConfetti(48);
      } else if (prevHadPlayed && !fresh.played?.lixi && !fresh.played?.wheel) {
        toast("Người tổ chức đã làm mới lượt chơi cho bạn — vào chơi lại nhé!");
      }
    }
    await loadTicker();
  } catch (err) {
    if (err?.data?.code === "INVITE_LOCKED" || err?.status === 401) {
      forceLockout(err.message);
    }
  } finally {
    syncing = false;
  }
}

function startAutoSync() {
  stopAutoSync();
  syncTimer = setInterval(() => {
    if (isAuthenticated && !document.hidden) {
      syncFromServer();
    }
  }, STATE_POLL_MS);
}

function stopAutoSync() {
  if (syncTimer) {
    clearInterval(syncTimer);
    syncTimer = null;
  }
}

function switchGameTab(key) {
  $$(".game-tab").forEach((tab) => {
    const active = tab.dataset.game === key;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  $$(".game-panel").forEach((panel) => {
    const active = panel.id === `panel-${key}`;
    panel.classList.toggle("is-active", active);
    panel.hidden = !active;
  });
  if (key === "wheel") wheelGame.draw();
}

function resetClientSession() {
  stopAutoSync();
  GameAPI.clearSessionToken();
  lastStateHash = "";
  lastFeedHash = "";
  lastPayoutHash = "";
  pendingQrDataUrl = "";
  const qrInput = $("#payout-qr-input");
  if (qrInput) qrInput.value = "";
  setQrPreview("");
  isAuthenticated = false;
  gameState = createEmptyState();
}

function setGateLocked(locked) {
  document.documentElement.classList.toggle("is-gated", locked);
  document.body.style.overflow = locked ? "hidden" : "";
}

function forceLockout(message) {
  resetClientSession();
  $$(".modal-backdrop").forEach((m) => { if (!m.hidden) closeModal(m.id); });
  audio.setDucked(false);
  audio.pause();
  lixiGame.render(false);
  syncUI();
  renderTicker([]);
  setGateMode(false);

  welcomeGate.classList.remove("is-opening");
  welcomeGate.hidden = false;
  setGateLocked(true);
  window.scrollTo({ top: 0, behavior: "instant" });

  const errorEl = $("#gate-error");
  const codeInput = $("#invite-code-input");
  errorEl.textContent = message || "Mã mời này đã bị khóa — vui lòng liên hệ người tổ chức.";
  errorEl.hidden = false;
  codeInput.classList.add("is-error");
  codeInput.focus();
}

function setGateMode(authenticated, guestName = "") {
  const codeInput = $("#invite-code-input");
  const errorEl = $("#gate-error");
  const subEl = $("#gate-sub");
  const labelEl = $("#enter-gate-label");
  const switchBtn = $("#gate-switch-btn");

  errorEl.hidden = true;
  codeInput.classList.remove("is-error");

  if (authenticated) {
    const greeting = guestName ? `Chào mừng ${guestName} trở lại` : "Chào mừng bạn trở lại";
    subEl.textContent = `${greeting} — nhấn để mở cửa đón lộc và phát nhạc xuân!`;
    codeInput.hidden = true;
    codeInput.required = false;
    labelEl.textContent = "Mở Cửa • Phát Nhạc Xuân";
    switchBtn.hidden = false;
  } else {
    subEl.textContent = "Nhập mã mời dành riêng cho bạn bè để mở cửa đón lộc và phát nhạc xuân";
    codeInput.hidden = false;
    codeInput.required = true;
    labelEl.textContent = "Mở Lộc • Vào Đón Xuân";
    switchBtn.hidden = true;
  }
}

async function openWelcomeGate(e) {
  e.preventDefault();
  if (!welcomeGate || welcomeGate.classList.contains("is-opening") || welcomeGate.hidden) return;

  const codeInput = $("#invite-code-input");
  const errorEl = $("#gate-error");
  const enterBtn = $("#enter-gate-btn");

  errorEl.hidden = true;
  codeInput.classList.remove("is-error");

  // Already authenticated via HttpOnly session cookie — skip code input & unlock music!
  if (isAuthenticated) {
    prefs.bgmOn = true;
    savePrefs(prefs);
    audio.tryPlay();
    audio.setDucked(false);

    setGateLocked(false);
    welcomeGate.classList.add("is-opening");
    effects.launchFireworkShow(4);
    effects.launchConfetti(56);
    setTimeout(() => (welcomeGate.hidden = true), 980);
    return;
  }

  const code = codeInput.value.trim();
  if (!code) {
    errorEl.textContent = "Vui lòng nhập mã mời để mở cửa đón Xuân!";
    errorEl.hidden = false;
    codeInput.classList.add("is-error");
    codeInput.focus();
    return;
  }

  prefs.bgmOn = true;
  savePrefs(prefs);
  audio.tryPlay();

  enterBtn.disabled = true;
  const labelEl = $("#enter-gate-label");
  const prevLabel = labelEl.textContent;
  labelEl.textContent = "Đang mở cửa...";
  const slowTimer = setTimeout(() => {
    $("#gate-sub").textContent = "Máy chủ đang khởi động, bạn đợi thêm chút nhé (~30 giây)...";
  }, 5000);
  try {
    const entered = await GameAPI.enter(code);
    gameState = await GameAPI.getState();
    isAuthenticated = true;
    lastStateHash = JSON.stringify(gameState);
    setGateMode(true, gameState.guestName || entered.guestName || "");
    lixiGame.render(false);
    syncUI();
    loadTicker({ force: true });
    startAutoSync();

    audio.setDucked(false);
    setGateLocked(false);
    welcomeGate.classList.add("is-opening");
    effects.launchFireworkShow(4);
    effects.launchConfetti(56);
    setTimeout(() => (welcomeGate.hidden = true), 980);
  } catch (err) {
    audio.setDucked(false);
    audio.pause();
    labelEl.textContent = prevLabel;
    $("#gate-sub").textContent = "Nhập mã mời dành riêng cho bạn bè để mở cửa đón lộc và phát nhạc xuân";
    errorEl.textContent = err.message || "Mã mời không hợp lệ.";
    errorEl.hidden = false;
    codeInput.classList.add("is-error");
    codeInput.focus();
  } finally {
    clearTimeout(slowTimer);
    enterBtn.disabled = false;
  }
}

function bindEvents() {
  // Opening curtain invite form + ?code= auto-fill
  if (welcomeGate) {
    if (!welcomeGate.hidden) setGateLocked(true);
    const codeInput = $("#invite-code-input");
    const urlCode = new URLSearchParams(window.location.search).get("code");
    if (urlCode) codeInput.value = urlCode.trim().toUpperCase();

    $("#gate-form").addEventListener("submit", openWelcomeGate);
    codeInput.addEventListener("input", () => {
      $("#gate-error").hidden = true;
      codeInput.classList.remove("is-error");
    });
    $("#gate-crest-btn").addEventListener("click", () => {
      if (isAuthenticated) {
        $("#enter-gate-btn").click();
      } else {
        codeInput.focus();
      }
    });
    $("#gate-switch-btn").addEventListener("click", async () => {
      try {
        await GameAPI.logout();
      } catch {
        // Best-effort logout
      }
      resetClientSession();
      audio.setDucked(false);
      audio.pause();
      codeInput.value = urlCode ? urlCode.trim().toUpperCase() : "";
      setGateMode(false);
      lixiGame.render(false);
      syncUI();
      renderTicker([]);
      codeInput.focus();
      toast("Đã đăng xuất mã mời hiện tại.");
    });
  }

  // Subtle 3D tilt parallax on Hero lacquer frame (fine-pointer desktop only)
  const heroFrame = $(".hero-frame");
  if (
    heroFrame &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    heroFrame.addEventListener("pointermove", (e) => {
      const rect = heroFrame.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      heroFrame.style.transform = `rotateX(${(-py * 7).toFixed(2)}deg) rotateY(${(px * 8).toFixed(2)}deg)`;
    });
    heroFrame.addEventListener("pointerleave", () => {
      heroFrame.style.transform = "";
    });
  }

  // Click empty Hero background to shoot fireworks
  $("#trang-chu").addEventListener("click", (e) => {
    if (e.target.closest("a, button, .hero-frame, .cd-box")) return;
    if (!prefs.fireworksOn) {
      prefs.fireworksOn = true;
      savePrefs(prefs);
      syncUI();
    }
    effects.burstAtHero(e.clientX, e.clientY);
  });

  $("#nye-show-btn").addEventListener("click", () => {
    triggerNyeCelebration(8, 72);
    toast("Chúc Mừng Năm Mới Đinh Mùi 2027 — Vạn Sự Như Ý!");
  });

  $$(".game-tab").forEach((tab) => {
    tab.addEventListener("click", () => switchGameTab(tab.dataset.game));
  });

  $("#shuffle-envelopes-btn").addEventListener("click", () => {
    if (gameState.played?.lixi) return;
    lixiGame.shuffle(true);
    toast("Đã trộn lại 8 phong bao lì xì!");
  });

  $("#review-lixi-btn").addEventListener("click", () => {
    if (gameState.results?.lixi) showRevealModal(gameState.results.lixi);
  });

  $("#review-wheel-btn").addEventListener("click", () => {
    if (gameState.results?.wheel) showRevealModal(gameState.results.wheel);
  });

  $("#spin-btn").addEventListener("click", () => wheelGame.spin());

  window.addEventListener("keydown", (e) => {
    if (welcomeGate && !welcomeGate.hidden && !welcomeGate.classList.contains("is-opening")) return;
    const active = document.activeElement;
    const typingInField =
      active && (["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(active.tagName) || active.isContentEditable);
    const modalOpen = $$(".modal-backdrop").some((m) => !m.hidden);
    if (e.code === "Space" && !$("#panel-wheel").hidden && !typingInField && !modalOpen && !gameState.played?.wheel) {
      e.preventDefault();
      wheelGame.spin();
    }
    if (e.key === "Escape") {
      $$(".modal-backdrop").forEach((m) => { if (!m.hidden) closeModal(m.id); });
    }
  });

  $$("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
  });
  $$(".modal-backdrop").forEach((bd) => {
    bd.addEventListener("click", (e) => { if (e.target === bd) closeModal(bd.id); });
  });

  $("#fireworks-toggle").addEventListener("click", () => {
    prefs.fireworksOn = !prefs.fireworksOn;
    savePrefs(prefs);
    syncUI();
    toast(prefs.fireworksOn ? "Đã bật pháo hoa nền." : "Đã tắt pháo hoa nền.");
    if (prefs.fireworksOn) effects.burstHeroSample();
  });

  $("#petals-toggle").addEventListener("click", () => {
    prefs.petalsOn = !prefs.petalsOn;
    savePrefs(prefs);
    syncUI();
    toast(prefs.petalsOn ? "Đã bật hoa mai rơi." : "Đã tắt hoa mai rơi.");
  });

  $("#replay-gate-btn").addEventListener("click", () => {
    setGateMode(isAuthenticated, gameState.guestName);
    welcomeGate.classList.remove("is-opening");
    welcomeGate.hidden = false;
    setGateLocked(true);
    audio.setDucked(true);
    window.scrollTo({ top: 0, behavior: "instant" });
  });

  $("#progress-cta-btn").addEventListener("click", (e) => {
    const tab = e.currentTarget.dataset.targetTab;
    if (!tab) return;
    switchGameTab(tab);
    $("#mini-game").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  $("#reveal-cta-btn").addEventListener("click", () => {
    const next = getNextAction();
    if (next.type === "tab") {
      switchGameTab(next.tab);
      $("#mini-game").scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (next.type === "qr") {
      const card = $("#payout-card");
      if (card && !card.hidden) {
        setTimeout(() => card.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
      }
    }
  });

  $("#reveal-save-card-btn")?.addEventListener("click", async (e) => {
    if (!activeRevealResult) return;
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = "Đang vẽ thiệp...";
    try {
      const mode = await saveOrShareGreetingCard({
        guestName: gameState.guestName,
        source: activeRevealResult.source,
        amount: activeRevealResult.amount,
        couplet: activeRevealResult.couplet,
        wish: activeRevealResult.wish
      });
      if (mode === "downloaded") toast("Đã tải ảnh thiệp Lộc Xuân 2027!");
      else if (mode === "shared") toast("Đã mở chia sẻ ảnh thiệp!");
    } catch {
      toast("Không tạo được ảnh thiệp — thử lại nhé.");
    } finally {
      btn.disabled = false;
      btn.textContent = "Lưu ảnh thiệp";
    }
  });

  $("#payout-save-card-btn")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = "Đang vẽ thiệp...";
    try {
      const lastRes = gameState.results?.wheel || gameState.results?.lixi;
      const mode = await saveOrShareGreetingCard({
        guestName: gameState.guestName,
        source: "Tổng Lộc Xuân Đinh Mùi 2027",
        amount: gameState.balance,
        couplet: lastRes?.couplet || "An Khang Thịnh Vượng",
        wish: lastRes?.wish || "Chúc mừng năm mới Đinh Mùi 2027 — Tấn tài tấn lộc, vạn sự như ý!"
      });
      if (mode === "downloaded") toast("Đã tải ảnh thiệp tổng lộc 2027!");
      else if (mode === "shared") toast("Đã mở chia sẻ ảnh thiệp!");
    } catch {
      toast("Không tạo được ảnh thiệp — thử lại nhé.");
    } finally {
      btn.disabled = false;
      btn.textContent = "Lưu ảnh tổng lộc";
    }
  });

  $("#payout-qr-input").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    const errEl = $("#payout-error");
    errEl.hidden = true;
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      errEl.textContent = "Chỉ hỗ trợ ảnh PNG, JPG hoặc WEBP.";
      errEl.hidden = false;
      e.target.value = "";
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      errEl.textContent = "Ảnh quá lớn (tối đa 8MB).";
      errEl.hidden = false;
      e.target.value = "";
      return;
    }
    const dropBtn = $("#payout-qr-drop .payout-qr-btn");
    const origDropText = dropBtn ? dropBtn.textContent : "";
    if (dropBtn) dropBtn.textContent = "Đang xử lý ảnh QR...";
    try {
      pendingQrDataUrl = await compressQrImage(file);
      setQrPreview(pendingQrDataUrl);
      toast("Đã chọn ảnh QR — bấm gửi để hoàn tất nhé!");
    } catch (err) {
      errEl.textContent = err.message || "Không thể xử lý ảnh QR.";
      errEl.hidden = false;
      e.target.value = "";
    } finally {
      if (dropBtn) dropBtn.textContent = origDropText;
    }
  });

  $("#payout-wish-input").addEventListener("input", (e) => {
    $("#payout-error").hidden = true;
    $("#payout-wish-count").textContent = `${e.target.value.length}/160`;
  });

  $("#payout-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = $("#payout-error");
    const saveBtn = $("#payout-save-btn");
    errEl.hidden = true;

    if (!pendingQrDataUrl) {
      errEl.textContent = "Vui lòng chọn ảnh QR nhận tiền trước khi gửi.";
      errEl.hidden = false;
      return;
    }

    const guestWish = $("#payout-wish-input").value.trim();
    if (guestWish.length > 160) {
      errEl.textContent = "Lời chúc tối đa 160 ký tự.";
      errEl.hidden = false;
      return;
    }

    saveBtn.disabled = true;
    saveBtn.textContent = "Đang gửi ảnh QR...";
    try {
      gameState.payoutInfo = await GameAPI.savePayoutInfo({ qrImage: pendingQrDataUrl, guestWish });
      lastPayoutHash = JSON.stringify({
        qr: gameState.payoutInfo?.qrImage || "",
        wish: gameState.payoutInfo?.guestWish || "",
        paid: Boolean(gameState.payoutPaid)
      });
      syncPayoutCard();
      toast(guestWish ? "Đã gửi ảnh QR & lời chúc — cảm ơn bạn!" : "Đã gửi ảnh QR nhận lì xì — chúc mừng năm mới!");
    } catch (err) {
      if (err?.data?.code === "INVITE_LOCKED" || err?.status === 401) {
        forceLockout(err.message);
        return;
      }
      errEl.textContent = err.message || "Không thể lưu thông tin nhận lì xì.";
      errEl.hidden = false;
    } finally {
      saveBtn.disabled = false;
      syncPayoutCard();
    }
  });
  window.addEventListener("offline", () => toast("Mất kết nối mạng — vui lòng kiểm tra lại Internet."));
  window.addEventListener("online", () => {
    toast("Đã kết nối lại mạng!");
    if (isAuthenticated) syncFromServer();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && isAuthenticated) {
      syncFromServer();
    }
  });
  window.addEventListener("focus", () => {
    if (isAuthenticated) {
      syncFromServer();
    }
  });
}

function initScrollReveal() {
  if (
    !("IntersectionObserver" in window) ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return;
  }
  const targets = $$(".section-divider, .section-heading, .game-toolbar, .site-footer");
  if (!targets.length) return;
  targets.forEach((el) => el.classList.add("reveal-on-scroll"));
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
  );
  targets.forEach((el) => io.observe(el));
}

async function boot() {
  renderTicker([]);
  lixiGame.shuffle(false);
  wheelGame.startIdleTwinkle();
  updateCountdown();
  setInterval(updateCountdown, 1000);
  audio.bind();
  bindEvents();
  initScrollReveal();
  effects.start();
  watchServerWake("#server-pill");
  try {
    gameState = await GameAPI.getState();
    isAuthenticated = true;
    lastStateHash = JSON.stringify(gameState);
    setGateMode(true, gameState.guestName || "");
    loadTicker({ force: true });
    startAutoSync();
  } catch (err) {
    if (err?.data?.code === "INVITE_LOCKED") {
      forceLockout(err.message);
    } else {
      GameAPI.clearSessionToken();
      stopAutoSync();
      lastStateHash = "";
      lastFeedHash = "";
      lastPayoutHash = "";
      isAuthenticated = false;
      setGateMode(false);
    }
  }
  lixiGame.render(false);
  syncUI();
}

boot();
