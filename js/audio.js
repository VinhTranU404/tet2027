/* =====================================================================
   Background Music Controller — Web Audio GainNode (works on iOS Safari!)
   + Strict 3s Auto-Hide Volume Slider + Smooth Gate Duck/Swell Fade
   ===================================================================== */

import { APP_CONFIG } from "./config.js";
import { $, savePrefs, toast } from "./ui.js";

const GATE_DUCK_FACTOR = 0.4;

export function createAudioController(prefs) {
  const audio = $("#bgm-audio");
  const toggleBtn = $("#bgm-toggle");
  const wrap = $("#bgm-control-wrap");
  const slider = $("#bgm-volume");
  const volLabel = $("#bgm-vol-label");

  let hideTimer = null;
  let audioCtx = null;
  let gainNode = null;
  let graphFailed = false;
  let duckFactor = 1;

  function ensureAudioGraph() {
    if (!audio || graphFailed) return false;
    if (audioCtx && gainNode) {
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return true;
    }
    try {
      // iOS 17+: allow playback even when hardware Silent switch is toggled on
      if (navigator.audioSession && "type" in navigator.audioSession) {
        navigator.audioSession.type = "playback";
      }
    } catch {
      // Ignore unsupported audioSession
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      graphFailed = true;
      return false;
    }
    try {
      audioCtx = new AudioCtx();
      const src = audioCtx.createMediaElementSource(audio);
      gainNode = audioCtx.createGain();
      const initial = Math.max(0, Math.min(1, Number(prefs.bgmVolume ?? 0.55))) * duckFactor;
      gainNode.gain.setValueAtTime(initial, audioCtx.currentTime);
      src.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      // Keep native element at 1.0 so Web Audio controls volume cleanly without double-scaling
      audio.volume = 1;
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return true;
    } catch {
      graphFailed = true;
      audioCtx = null;
      gainNode = null;
      return false;
    }
  }

  function applyGain(target, fadeSec = 0) {
    const clamped = Math.max(0, Math.min(1, target));
    if (gainNode && audioCtx) {
      const now = audioCtx.currentTime;
      gainNode.gain.cancelScheduledValues(now);
      if (fadeSec > 0) {
        gainNode.gain.setValueAtTime(gainNode.gain.value, now);
        gainNode.gain.linearRampToValueAtTime(clamped, now + fadeSec);
      } else {
        gainNode.gain.setValueAtTime(clamped, now);
      }
    } else if (audio) {
      try {
        audio.volume = clamped;
      } catch {
        // Fallback ignored on locked iOS media element before Web Audio init
      }
    }
  }

  function applyVolume(vol, fadeSec = 0) {
    const clamped = Math.max(0, Math.min(1, Number(vol)));
    prefs.bgmVolume = clamped;
    applyGain(clamped * duckFactor, fadeSec);
    const pct = Math.round(clamped * 100);
    if (slider) slider.value = String(pct);
    if (volLabel) volLabel.textContent = `${pct}%`;
  }

  function setDucked(isDucked) {
    duckFactor = isDucked ? GATE_DUCK_FACTOR : 1;
    const target = Math.max(0, Math.min(1, Number(prefs.bgmVolume ?? 0.55))) * duckFactor;
    applyGain(target, isDucked ? 0.55 : 0.9);
  }

  function syncUI() {
    if (!toggleBtn || !audio) return;
    const isPlaying = prefs.bgmOn && !audio.paused;
    toggleBtn.setAttribute("aria-pressed", String(prefs.bgmOn));
    toggleBtn.classList.toggle("is-playing", isPlaying);
  }

  function tryPlay() {
    if (!audio || !prefs.bgmOn) return;
    ensureAudioGraph();
    applyGain(Math.max(0, Math.min(1, Number(prefs.bgmVolume ?? 0.55))) * duckFactor, 0);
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
    applyVolume(typeof prefs.bgmVolume === "number" ? prefs.bgmVolume : 0.55, 0);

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
        if (prefs.bgmOn) ensureAudioGraph();
        const vol = Number(slider.value) / 100;
        applyVolume(vol, 0);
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
        if (prefs.bgmOn && prefs.bgmVolume <= 0) applyVolume(0.55, 0);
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

  return { bind, syncUI, tryPlay, pause, setDucked };
}
