/* =====================================================================
   VietQR / EMVCo Dynamic Injector — Chạy 100% trên trình duyệt Admin
   Giải mã ảnh QR tĩnh của bạn bè → gắn Tag 54 (số tiền) + Tag 62.08 (nội dung)
   → tính lại CRC-16/CCITT-FALSE → vẽ mã VietQR động mới để quét 1 giây.
   ===================================================================== */

export function crc16Ccitt(str) {
  const bytes = new TextEncoder().encode(str);
  let crc = 0xffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i] << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function parseTLV(str) {
  const items = [];
  let i = 0;
  while (i + 4 <= str.length) {
    const tag = str.slice(i, i + 2);
    const len = parseInt(str.slice(i + 2, i + 4), 10);
    if (Number.isNaN(len) || len < 0 || i + 4 + len > str.length) {
      return null;
    }
    items.push({ tag, value: str.slice(i + 4, i + 4 + len) });
    i += 4 + len;
  }
  return i === str.length ? items : null;
}

export function encodeTLV(tag, value) {
  const v = String(value);
  return `${tag}${String(v.length).padStart(2, "0")}${v}`;
}

export function isValidVietQrPayload(payload) {
  if (!payload || typeof payload !== "string" || !payload.startsWith("000201")) {
    return false;
  }
  const fields = parseTLV(payload);
  if (!fields) return false;
  const crcField = fields.find((f) => f.tag === "63");
  if (!crcField || crcField.value.length !== 4) return false;

  const withoutCrc = payload.slice(0, payload.length - 4);
  if (crc16Ccitt(withoutCrc) !== crcField.value.toUpperCase()) {
    return false;
  }
  const hasMerchant = fields.some((f) => f.tag === "38" || f.tag === "26" || f.tag === "27" || f.tag === "28");
  return hasMerchant;
}

/**
 * Nhận chuỗi EMVCo tĩnh & trả về chuỗi EMVCo động đã gắn số tiền + nội dung.
 */
export function injectAmountAndNote(staticPayload, amount, note) {
  if (!isValidVietQrPayload(staticPayload)) {
    return null;
  }
  const fields = parseTLV(staticPayload);
  const map = new Map();
  for (const f of fields) {
    if (f.tag !== "63") map.set(f.tag, f.value);
  }

  // Dynamic QR & VND currency
  map.set("01", "12");
  if (!map.has("53")) map.set("53", "704");
  if (!map.has("58")) map.set("58", "VN");

  const intAmount = Math.round(Number(amount) || 0);
  if (intAmount > 0) {
    map.set("54", String(intAmount));
  } else {
    map.delete("54");
  }

  // Merge Tag 62 (Additional Data Field Template) & set sub-tag 08 (Purpose)
  const cleanNote = String(note || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 25);

  if (cleanNote) {
    const existing62 = map.has("62") ? parseTLV(map.get("62")) : [];
    const subMap = new Map();
    if (existing62) {
      for (const sf of existing62) subMap.set(sf.tag, sf.value);
    }
    subMap.set("08", cleanNote);
    const orderedSub = [...subMap.keys()]
      .sort()
      .map((k) => encodeTLV(k, subMap.get(k)))
      .join("");
    map.set("62", orderedSub);
  }

  const orderedTags = [...map.keys()].sort();
  const body = orderedTags.map((t) => encodeTLV(t, map.get(t))).join("") + "6304";
  return body + crc16Ccitt(body);
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Không đọc được ảnh QR."));
    img.src = src;
  });
}

async function decodeQrFromImage(dataUrl) {
  if (typeof window.jsQR !== "function") return null;
  const img = await loadImage(dataUrl);

  // Thử nhiều tỷ lệ để nhận diện tốt cả ảnh chụp màn hình ngân hàng có nền tối/nhiều chữ
  const scales = [1, 1.5, 0.75];
  for (const scale of scales) {
    const w = Math.max(120, Math.round(img.naturalWidth * scale));
    const h = Math.max(120, Math.round(img.naturalHeight * scale));
    if (w > 1400 || h > 1400) continue;

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const code = window.jsQR(imgData.data, w, h, { inversionAttempts: "attemptBoth" });
    if (code?.data) return code.data.trim();
  }
  return null;
}

function renderQrDataUrl(payload) {
  if (typeof window.qrcode !== "function") return null;
  const qr = window.qrcode(0, "M");
  qr.addData(payload);
  qr.make();
  return qr.createDataURL(7, 14);
}

/**
 * Pipeline đầy đủ: Ảnh QR gốc → giải mã → nhúng số tiền + nội dung → ảnh QR động Data URL.
 * Trả về { ok, dataUrl, payload } (nếu thất bại trả { ok: false }).
 */
export async function buildDynamicVietQr(originalDataUrl, amount, note) {
  try {
    const rawPayload = await decodeQrFromImage(originalDataUrl);
    if (!rawPayload) return { ok: false, reason: "decode" };

    const dynamicPayload = injectAmountAndNote(rawPayload, amount, note);
    if (!dynamicPayload) return { ok: false, reason: "format" };

    const dataUrl = renderQrDataUrl(dynamicPayload);
    if (!dataUrl) return { ok: false, reason: "render" };

    return { ok: true, dataUrl, payload: dynamicPayload };
  } catch {
    return { ok: false, reason: "error" };
  }
}
