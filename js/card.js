/* =====================================================================
   Thiệp Lộc Xuân 2027 PNG Generator (100% Client-Side Canvas)
   Vẽ tấm thiệp 1080×1350 sắc nét để bạn bè lưu / đăng Story Zalo, FB, IG.
   ===================================================================== */

import { ICON_PATHS } from "./config.js";
import { formatVND } from "./ui.js?v=9";

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapTextLines(ctx, text, maxWidth) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function renderGreetingCardBlob({
  guestName = "",
  source = "Lộc Xuân Đinh Mùi 2027",
  amount = 0,
  couplet = "An Khang Thịnh Vượng",
  wish = "Chúc mừng năm mới Đinh Mùi 2027 — An khang thịnh vượng, vạn sự như ý!"
}) {
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback fonts
    }
  }

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  // Background deep royal crimson lacquer gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#4a060f");
  bg.addColorStop(0.45, "#6a0c18");
  bg.addColorStop(1, "#2a0308");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Warm ambient glows
  const glowTop = ctx.createRadialGradient(W / 2, 270, 40, W / 2, 270, 520);
  glowTop.addColorStop(0, "rgba(245, 204, 102, 0.28)");
  glowTop.addColorStop(1, "rgba(245, 204, 102, 0)");
  ctx.fillStyle = glowTop;
  ctx.fillRect(0, 0, W, H);

  const glowMid = ctx.createRadialGradient(W / 2, 700, 30, W / 2, 700, 440);
  glowMid.addColorStop(0, "rgba(217, 161, 59, 0.16)");
  glowMid.addColorStop(1, "rgba(217, 161, 59, 0)");
  ctx.fillStyle = glowMid;
  ctx.fillRect(0, 0, W, H);

  // Subtle gold lattice dots
  ctx.fillStyle = "rgba(252, 230, 162, 0.065)";
  for (let y = 42; y < H; y += 54) {
    for (let x = 42; x < W; x += 54) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Double gold frame
  ctx.strokeStyle = "rgba(245, 212, 126, 0.68)";
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 44);
  ctx.stroke();

  ctx.strokeStyle = "rgba(245, 212, 126, 0.28)";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 64, 64, W - 128, H - 128, 32);
  ctx.stroke();

  // Subtle corner blossoms
  const [crestImg, maiImg] = await Promise.all([
    loadImage(ICON_PATHS.crest),
    loadImage(ICON_PATHS.hoamai)
  ]);

  if (maiImg) {
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.drawImage(maiImg, 88, 92, 84, 84);
    ctx.translate(W - 130, 134);
    ctx.rotate(0.45);
    ctx.drawImage(maiImg, -42, -42, 84, 84);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.drawImage(maiImg, 96, H - 178, 70, 70);
    ctx.drawImage(maiImg, W - 166, H - 178, 70, 70);
    ctx.restore();
  }

  // Golden crest medallion
  const cx = W / 2;
  const crestY = 250;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, crestY, 108, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(245, 204, 102, 0.12)";
  ctx.fill();
  ctx.strokeStyle = "rgba(245, 212, 126, 0.62)";
  ctx.lineWidth = 3;
  ctx.stroke();
  if (crestImg) {
    ctx.beginPath();
    ctx.arc(cx, crestY, 92, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(crestImg, cx - 92, crestY - 92, 184, 184);
  }
  ctx.restore();

  // Eyebrow
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fbe4a2";
  ctx.font = "700 24px 'Be Vietnam Pro', system-ui, sans-serif";
  ctx.fillText("XUÂN ĐINH MÙI 2027 • 06/02/2027", cx, 420);

  // Guest name title
  const displayName = String(guestName || "").trim();
  ctx.fillStyle = "#fff8e2";
  ctx.font = "800 54px 'Playfair Display', Georgia, serif";
  ctx.fillText(displayName ? `Lộc Xuân Của ${displayName}` : "Chúc Mừng Năm Mới 2027", cx, 495);

  // Source pill
  const srcText = String(source || "Lộc Xuân Đinh Mùi 2027");
  ctx.font = "700 25px 'Be Vietnam Pro', system-ui, sans-serif";
  const srcW = Math.min(W - 220, ctx.measureText(srcText).width + 64);
  drawRoundedRect(ctx, cx - srcW / 2, 548, srcW, 54, 27);
  ctx.fillStyle = "rgba(43, 138, 107, 0.34)";
  ctx.fill();
  ctx.strokeStyle = "rgba(110, 231, 183, 0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#b9f5dc";
  ctx.fillText(srcText, cx, 576);

  // Giant golden prize value
  const valueText = Number(amount || 0) > 0 ? formatVND(amount) : "An Khang Thịnh Vượng";
  const valueGrad = ctx.createLinearGradient(cx - 260, 650, cx + 260, 770);
  valueGrad.addColorStop(0, "#fff6d2");
  valueGrad.addColorStop(0.5, "#f6cd68");
  valueGrad.addColorStop(1, "#dfa133");
  ctx.fillStyle = valueGrad;
  ctx.font = Number(amount || 0) > 0
    ? "800 116px 'Playfair Display', Georgia, serif"
    : "800 66px 'Playfair Display', Georgia, serif";
  ctx.fillText(valueText, cx, 704);

  // Couplet pill
  const coupletText = String(couplet || "An Khang Thịnh Vượng");
  ctx.font = "700 32px 'Playfair Display', Georgia, serif";
  const cplW = Math.min(W - 200, ctx.measureText(coupletText).width + 78);
  const cplGrad = ctx.createLinearGradient(cx - cplW / 2, 790, cx + cplW / 2, 854);
  cplGrad.addColorStop(0, "#fff8e2");
  cplGrad.addColorStop(0.55, "#f0c969");
  cplGrad.addColorStop(1, "#d9a13b");
  drawRoundedRect(ctx, cx - cplW / 2, 796, cplW, 64, 32);
  ctx.fillStyle = cplGrad;
  ctx.fill();
  ctx.fillStyle = "#3a050b";
  ctx.fillText(coupletText, cx, 829);

  // Wish box
  const boxX = 112;
  const boxY = 918;
  const boxW = W - 224;
  const boxH = 236;
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 28);
  ctx.fillStyle = "rgba(32, 3, 7, 0.62)";
  ctx.fill();
  ctx.save();
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = "rgba(245, 212, 126, 0.48)";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = "#fff4d1";
  ctx.font = "500 30px 'Be Vietnam Pro', system-ui, sans-serif";
  const lines = wrapTextLines(ctx, wish, boxW - 92).slice(0, 4);
  const lineH = 44;
  const startY = boxY + boxH / 2 - ((lines.length - 1) * lineH) / 2;
  lines.forEach((line, idx) => {
    ctx.fillText(line, cx, startY + idx * lineH);
  });

  // Footer signature
  ctx.fillStyle = "rgba(251, 228, 162, 0.78)";
  ctx.font = "700 22px 'Be Vietnam Pro', system-ui, sans-serif";
  ctx.fillText("LỘC XUÂN ĐINH MÙI 2027 • TẤN TÀI TẤN LỘC • VẠN SỰ NHƯ Ý", cx, 1226);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Không tạo được ảnh thiệp."))),
      "image/png"
    );
  });
}

export async function saveOrShareGreetingCard(cardData) {
  const blob = await renderGreetingCardBlob(cardData);
  const safeSlug = String(cardData.guestName || "2027")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()
    .slice(0, 24) || "2027";
  const fileName = `loc-xuan-${safeSlug}.png`;

  // Mobile native share sheet (Save to Photos / Zalo / Story)
  try {
    const file = new File([blob], fileName, { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && window.matchMedia("(pointer: coarse)").matches) {
      await navigator.share({
        title: "Lộc Xuân Đinh Mùi 2027",
        text: `Chúc mừng năm mới Đinh Mùi 2027!`,
        files: [file]
      });
      return "shared";
    }
  } catch (err) {
    if (err?.name === "AbortError") return "cancelled";
    // Fallback to download below
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "downloaded";
}
