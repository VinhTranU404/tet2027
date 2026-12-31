/* =====================================================================
   Hái Lộc 8 Bao Lì Xì Module (1 lượt / người, dữ liệu từ GameAPI)
   ===================================================================== */

import { ENVELOPE_FACES, ICON_PATHS } from "./config.js";
import { $, formatVND, toast } from "./ui.js";

export function createLixiGame({ api, getGameState, onReward, onAuthRevoked }) {
  let order = [...ENVELOPE_FACES];
  let opening = false;

  function render(animate = false) {
    const grid = $("#envelope-grid");
    if (!grid) return;
    const gs = getGameState();
    const done = Boolean(gs.played?.lixi);
    const pickedWord = gs.results?.lixi?.word;
    const pickedAmt = gs.results?.lixi?.amount;

    grid.innerHTML = "";
    order.forEach((face, idx) => {
      const btn = document.createElement("button");
      const isPicked = done && pickedWord === face.word;
      btn.type = "button";
      btn.style.setProperty("--stagger", String(idx));
      btn.className =
        "lixi-card" +
        (animate ? " is-shuffling" : "") +
        (isPicked ? " is-picked" : done ? " is-locked" : "");
      btn.disabled = done;
      btn.setAttribute("aria-label", `Mở bao lì xì chữ ${face.word}`);
      btn.innerHTML = `
        <span class="lixi-glyph-badge" aria-hidden="true">${face.glyph}</span>
        <img src="${ICON_PATHS.lixi}" alt="" class="lixi-art" width="108" height="108" />
        <div class="lixi-bottom">
          <span class="lixi-word">${face.word}</span>
          ${
            isPicked
              ? `<span class="lixi-opened-amt">${formatVND(pickedAmt)}</span>`
              : `<span class="lixi-sub">${face.sub}</span>`
          }
        </div>
      `;
      btn.addEventListener("click", () => handlePick(btn, face));
      grid.appendChild(btn);
    });
  }

  async function handlePick(btn, face) {
    if (getGameState().played?.lixi) {
      toast("Bạn đã dùng hết 1 lượt Hái Lộc Lì Xì rồi!");
      return;
    }
    if (opening) return;
    opening = true;
    btn.classList.add("is-opening");

    try {
      const [result] = await Promise.all([
        api.openLixi(face.word),
        new Promise((r) => setTimeout(r, 380))
      ]);
      btn.classList.remove("is-opening");
      onReward(result);
      render(false);
    } catch (err) {
      btn.classList.remove("is-opening");
      if (err?.data?.code === "INVITE_LOCKED" || err?.status === 401) {
        onAuthRevoked?.(err.message);
        return;
      }
      toast(err.message || "Không mở được bao lì xì — vui lòng thử lại.");
    } finally {
      opening = false;
    }
  }

  function shuffle(animate = false) {
    opening = false;
    order = [...ENVELOPE_FACES].sort(() => Math.random() - 0.5);
    render(animate);
  }

  return { render, shuffle };
}
