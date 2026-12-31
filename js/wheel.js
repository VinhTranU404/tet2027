/* =====================================================================
   Vòng Quay Khai Xuân Canvas Module (1 lượt / người, khớp segmentIndex BE)
   ===================================================================== */

import { WHEEL_SEGMENTS } from "./config.js";
import { $, toast } from "./ui.js";

export function createWheelGame({ api, getGameState, onReward, onSync, onAuthRevoked }) {
  const canvas = $("#wheel-canvas");
  const ctx = canvas.getContext("2d");

  let angle = 0;
  let spinning = false;
  let segmentLabels = WHEEL_SEGMENTS.map((s) => s.label);

  function setLabels(nextLabels) {
    if (!Array.isArray(nextLabels) || nextLabels.length !== WHEEL_SEGMENTS.length) return;
    segmentLabels = nextLabels.map((lbl, i) => String(lbl || WHEEL_SEGMENTS[i].label));
    draw(angle);
  }

  function draw(rotation = angle) {
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const bezelR = cx - 4;
    const r = cx - 28;
    const count = WHEEL_SEGMENTS.length;
    const arc = (Math.PI * 2) / count;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Outer crimson lacquer bezel
    ctx.beginPath();
    ctx.arc(cx, cy, bezelR, 0, Math.PI * 2);
    ctx.fillStyle = "#5c0913";
    ctx.fill();
    ctx.strokeStyle = "#f4d27c";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Segments
    WHEEL_SEGMENTS.forEach((seg, i) => {
      const start = rotation + i * arc - Math.PI / 2;
      const end = start + arc;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, end);
      ctx.closePath();
      ctx.fillStyle = seg.color;
      ctx.fill();
      ctx.strokeStyle = "#f2cb69";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      const mid = start + arc / 2;
      const normMid = ((mid % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const flip = normMid > Math.PI / 2 && normMid < (Math.PI * 3) / 2;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(flip ? mid + Math.PI : mid);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = seg.text;
      ctx.font = "800 18.5px 'Be Vietnam Pro', sans-serif";
      const dist = r * 0.65;
      const labelText = segmentLabels[i] || seg.label;
      if (seg.text === "#2f0409" || seg.text === "#4f0810" || seg.text === "#5c0912") {
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "rgba(255, 244, 210, 0.35)";
        ctx.strokeText(labelText, flip ? -dist : dist, 0);
      }
      ctx.fillText(labelText, flip ? -dist : dist, 0);
      ctx.restore();
    });

    // Gold inner ring
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = "#f6d98a";
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // 24 twinkling pearl bulbs
    const bulbs = 24;
    const pulse = Math.floor(performance.now() / 360);
    const bulbR = (bezelR + r) / 2;
    for (let i = 0; i < bulbs; i++) {
      const a = (i / bulbs) * Math.PI * 2;
      const bx = cx + Math.cos(a) * bulbR;
      const by = cy + Math.sin(a) * bulbR;
      const lit = (i + pulse) % 2 === 0;
      ctx.beginPath();
      ctx.arc(bx, by, lit ? 5.2 : 4, 0, Math.PI * 2);
      ctx.fillStyle = lit ? "#fff9dc" : "#d89c2e";
      ctx.fill();
    }
  }

  async function spin() {
    if (spinning) return;
    if (getGameState().played?.wheel) {
      toast("Bạn đã dùng hết 1 lượt Vòng Quay Khai Xuân rồi!");
      return;
    }

    spinning = true;
    $("#spin-btn").disabled = true;
    $("#wheel-status").textContent = "Đang quay lấy lộc đầu năm Đinh Mùi...";

    let result;
    try {
      result = await api.spinWheel();
    } catch (err) {
      spinning = false;
      if (err?.data?.code === "INVITE_LOCKED" || err?.status === 401) {
        onAuthRevoked?.(err.message);
        return;
      }
      onSync();
      toast(err.message || "Không thể quay vòng lúc này — vui lòng thử lại.");
      return;
    }

    // Đồng bộ nhãn ô trúng nếu ngân sách vừa đổi đúng tích tắc trước khi quay
    if (result?.label && typeof result.segmentIndex === "number" && segmentLabels[result.segmentIndex] !== result.label) {
      segmentLabels[result.segmentIndex] = result.label;
    }

    const arc = (Math.PI * 2) / WHEEL_SEGMENTS.length;
    const normCurrent = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const targetOffset = (Math.PI * 2 - (result.segmentIndex * arc + arc / 2)) % (Math.PI * 2);
    const jitter = (Math.random() - 0.5) * arc * 0.48;
    const delta =
      Math.PI * 2 * (6 + Math.floor(Math.random() * 2)) +
      ((targetOffset - normCurrent + Math.PI * 2) % (Math.PI * 2)) +
      jitter;

    const startAngle = angle;
    const endAngle = startAngle + delta;
    const duration = 4200;
    const startTime = performance.now();
    const pointerEl = $(".wheel-pointer");
    let lastTickIdx = -1;
    let tickTimer = null;

    function step(now) {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3.6);
      angle = startAngle + (endAngle - startAngle) * eased;
      draw(angle);

      if (pointerEl) {
        const norm = (((-angle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const curIdx = Math.floor(norm / arc);
        if (curIdx !== lastTickIdx) {
          lastTickIdx = curIdx;
          pointerEl.classList.remove("is-tick");
          void pointerEl.offsetWidth;
          pointerEl.classList.add("is-tick");
          if (tickTimer) clearTimeout(tickTimer);
          tickTimer = setTimeout(() => pointerEl.classList.remove("is-tick"), 130);
        }
      }

      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        spinning = false;
        if (pointerEl) pointerEl.classList.remove("is-tick");
        onReward(result);
      }
    }

    requestAnimationFrame(step);
  }

  function startIdleTwinkle() {
    draw(0);
    setInterval(() => {
      if (!spinning && !$("#panel-wheel").hidden) draw(angle);
    }, 380);
  }

  return { draw, setLabels, spin, startIdleTwinkle, isSpinning: () => spinning };
}
