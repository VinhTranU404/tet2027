/* =====================================================================
   Background Music Controller & Strict 3s Auto-Hide Volume Slider
   ===================================================================== */

import { APP_CONFIG } from "./config.js";
import { $, savePrefs, toast } from "./ui.js";

export function createAudioController(prefs) {
  const audio = $("#bgm-audio");
  const toggleBtn = $("#bgm-toggle");
  const wrap = $("#bgm-control-wrap");
  const slider = $("#bgm-volume");
  const volLabel = $("#bgm-vol-label");

  let hideTimer = null;

  function applyVolume(vol) {
    const clamped = Math.max(0, Math.min(1, Number(vol)));
    prefs.bgmVolume = clamped;
    if (audio) audio.volume = clamped;
    const pct = Math.round(clamped * 100);
    if (slider) slider.value = String(pct);
    if (volLabel) volLabel.textContent = `${pct}%`;
  }

  function syncUI() {
    if (!toggleBtn || !audio) return;
    const isPlaying = prefs.bgmOn && !audio.paused;
    toggleBtn.setAttribute("aria-pressed", String(prefs.bgmOn));
    toggleBtn.classList.toggle("is-playing", isPlaying);
  }

  function tryPlay() {
    if (!audio || !prefs.bgmOn) return;
    const p = audio.play();
    if (p && typeof p.then === "function") {
      p.then(syncUI).catch(syncUI);
    }
  }

  function pause() {
    if (!audio) return;
    audio.pause();
    syncUI();
  }

  function hidePopover() {
    if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
    if (!wrap) return;
    wrap.classList.remove("is-open");
    if (wrap.contains(document.activeElement)) document.activeElement.blur();
  }

  function showPopover() {
    if (!wrap) return;
    wrap.classList.add("is-open");
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = setTimeout(hidePopover, APP_CONFIG.BGM_AUTO_HIDE_MS);
  }

  function bind() {
    applyVolume(typeof prefs.bgmVolume === "number" ? prefs.bgmVolume : 0.55);

    if (audio) {
      audio.addEventListener("play", syncUI);
      audio.addEventListener("pause", syncUI);
    }

    if (wrap) {
      wrap.addEventListener("pointerenter", showPopover);
      wrap.addEventListener("pointerdown", showPopover, { passive: true });
    }

    if (slider) {
      slider.addEventListener("input", () => {
        showPopover();
        const vol = Number(slider.value) / 100;
        applyVolume(vol);
        if (vol === 0 && prefs.bgmOn) {
          prefs.bgmOn = false;
          pause();
        } else if (vol > 0 && !prefs.bgmOn) {
          prefs.bgmOn = true;
          tryPlay();
        }
        savePrefs(prefs);
      });
      slider.addEventListener("change", showPopover);
      slider.addEventListener("pointerup", showPopover);
    }

    document.addEventListener("click", (e) => {
      if (wrap && !wrap.contains(e.target)) hidePopover();
    });

    if (toggleBtn) {
      let lastTouchOpen = 0;
      toggleBtn.addEventListener("touchstart", () => {
        if (wrap && !wrap.classList.contains("is-open")) {
          showPopover();
          lastTouchOpen = Date.now();
        }
      }, { passive: true });

      toggleBtn.addEventListener("click", () => {
        if (Date.now() - lastTouchOpen < 350) return;
        showPopover();
        prefs.bgmOn = !prefs.bgmOn;
        if (prefs.bgmOn && prefs.bgmVolume <= 0) applyVolume(0.55);
        savePrefs(prefs);
        if (prefs.bgmOn) {
          tryPlay();
          toast("Đã bật nhạc nền Tết 2027.");
        } else {
          pause();
          toast("Đã tắt nhạc nền.");
        }
      });
    }
  }

  return { bind, syncUI, tryPlay, pause };
}
