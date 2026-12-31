/* =====================================================================
   Ambient Petals, Gold Dust Bokeh, Fireworks & Harmonized Confetti
   ===================================================================== */

import { ICON_PATHS } from "./config.js";
import { $ } from "./ui.js";

const FW_PALETTES = [
  ["#fff6d1", "#ffd166", "#f4a261"],
  ["#ffe28a", "#ef476f", "#ff8fa3"],
  ["#fff1b8", "#f7c948", "#d97706"],
  ["#fff8e1", "#fca5a5", "#fbbf24"]
];

const CONFETTI_COLORS = ["#f7cf68", "#fff3cb", "#d49a2f", "#c9202a", "#f5b0ba", "#e8b956"];
const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function createEffects(prefs) {
  const petalsCanvas = $("#petals-canvas");
  const petalsCtx = petalsCanvas.getContext("2d");
  const fxCanvas = $("#fx-canvas");
  const fxCtx = fxCanvas.getContext("2d");
  const heroFwCanvas = $("#hero-fw-canvas");
  const heroFwCtx = heroFwCanvas.getContext("2d");
  const heroSection = $("#trang-chu");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const maiImg = new Image();
  maiImg.src = ICON_PATHS.hoamai;

  let petals = [];
  let goldDust = [];
  const confetti = [];
  const fxParticles = [];
  const heroParticles = [];
  let heroFwTimer = null;

  function resize() {
    petalsCanvas.width = window.innerWidth;
    petalsCanvas.height = window.innerHeight;
    fxCanvas.width = window.innerWidth;
    fxCanvas.height = window.innerHeight;
    heroFwCanvas.width = heroSection.clientWidth || window.innerWidth;
    heroFwCanvas.height = heroSection.clientHeight || 620;
  }

  function initParticles() {
    petals = Array.from({ length: 18 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 4 + Math.random() * 4.5,
      vy: 0.4 + Math.random() * 0.65,
      vx: -0.25 + Math.random() * 0.5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.025,
      pink: Math.random() > 0.6,
      useFlower: Math.random() > 0.82
    }));

    goldDust = Array.from({ length: 28 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 1.5 + Math.random() * 3,
      vy: -0.18 - Math.random() * 0.28,
      vx: (Math.random() - 0.5) * 0.22,
      alpha: 0.16 + Math.random() * 0.34,
      phase: Math.random() * Math.PI * 2
    }));
  }

  function spawnBurst(list, x, y, count = 42, speedScale = 1, alphaScale = 1) {
    if (reduceMotion) return;
    const palette = pickRandom(FW_PALETTES);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
      const speed = (1.8 + Math.random() * 4.2) * speedScale;
      list.push({
        x, y, px: x, py: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: palette[i % palette.length],
        size: 1.8 + Math.random() * 2.1,
        life: 52 + Math.random() * 28,
        maxLife: 80,
        alphaScale
      });
    }
  }

  function updateFireworks(ctx, list, width, height) {
    ctx.clearRect(0, 0, width, height);
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.px = p.x;
      p.py = p.y;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.048;
      p.vx *= 0.975;
      p.vy *= 0.975;
      p.life -= 1;
      if (p.life <= 0) { list.splice(i, 1); continue; }

      ctx.save();
      ctx.globalAlpha = Math.max(0, (p.life / p.maxLife) * p.alphaScale);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.px, p.py);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      ctx.fillStyle = "#fff9e6";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function launchConfetti(count = 64) {
    if (reduceMotion) return;
    const ox = window.innerWidth / 2;
    const oy = window.innerHeight * 0.36;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.8 + Math.random() * 8;
      confetti.push({
        x: ox, y: oy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3.5,
        w: 5 + Math.random() * 6.5,
        h: 3.5 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.24,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        round: i % 4 === 0,
        life: 90 + Math.random() * 42
      });
    }
  }

  function launchFireworkShow(salvos = 5) {
    if (reduceMotion) return;
    for (let i = 0; i < salvos; i++) {
      setTimeout(() => {
        const x = window.innerWidth * (0.18 + Math.random() * 0.64);
        const y = window.innerHeight * (0.14 + Math.random() * 0.32);
        spawnBurst(fxParticles, x, y, 56, 1.35, 1);
      }, i * 320);
    }
  }

  function burstAtHero(clientX, clientY) {
    const rect = heroFwCanvas.getBoundingClientRect();
    spawnBurst(heroParticles, clientX - rect.left, clientY - rect.top, 46, 1.15, 0.95);
  }

  function burstHeroSample() {
    spawnBurst(heroParticles, heroFwCanvas.width * 0.72, heroFwCanvas.height * 0.25, 40, 1, 0.8);
  }

  function burstCelebrationCenter() {
    spawnBurst(fxParticles, window.innerWidth / 2, window.innerHeight * 0.28, 36, 1.05, 0.9);
  }

  function loop(now = 0) {
    petalsCtx.clearRect(0, 0, petalsCanvas.width, petalsCanvas.height);
    if (!reduceMotion) {
      for (const g of goldDust) {
        g.x += g.vx;
        g.y += g.vy;
        if (g.y < -10) { g.y = petalsCanvas.height + 10; g.x = Math.random() * petalsCanvas.width; }
        const twinkle = 0.65 + 0.35 * Math.sin(now * 0.0018 + g.phase);
        petalsCtx.save();
        petalsCtx.globalAlpha = g.alpha * twinkle;
        petalsCtx.fillStyle = "#ffe596";
        petalsCtx.beginPath();
        petalsCtx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
        petalsCtx.fill();
        petalsCtx.restore();
      }

      if (prefs.petalsOn) {
        for (const p of petals) {
          p.x += p.vx + Math.sin(p.y * 0.015) * 0.35;
          p.y += p.vy;
          p.rot += p.vrot;
          if (p.y > petalsCanvas.height + 24) { p.y = -24; p.x = Math.random() * petalsCanvas.width; }
          petalsCtx.save();
          petalsCtx.translate(p.x, p.y);
          petalsCtx.rotate(p.rot);
          if (p.useFlower && maiImg.complete && maiImg.naturalWidth > 0) {
            petalsCtx.globalAlpha = 0.72;
            petalsCtx.drawImage(maiImg, -10, -10, 20, 20);
          } else {
            petalsCtx.fillStyle = p.pink ? "rgba(247, 178, 189, 0.65)" : "rgba(250, 204, 72, 0.68)";
            petalsCtx.beginPath();
            petalsCtx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, Math.PI * 2);
            petalsCtx.fill();
          }
          petalsCtx.restore();
        }
      }
    }

    if (prefs.fireworksOn) {
      updateFireworks(heroFwCtx, heroParticles, heroFwCanvas.width, heroFwCanvas.height);
    } else {
      heroFwCtx.clearRect(0, 0, heroFwCanvas.width, heroFwCanvas.height);
    }

    updateFireworks(fxCtx, fxParticles, fxCanvas.width, fxCanvas.height);
    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.x += c.vx;
      c.y += c.vy;
      c.vy += 0.22;
      c.vx *= 0.985;
      c.rot += c.vrot;
      c.life -= 1;
      if (c.life <= 0) { confetti.splice(i, 1); continue; }
      fxCtx.save();
      fxCtx.globalAlpha = Math.min(1, c.life / 35);
      fxCtx.translate(c.x, c.y);
      fxCtx.rotate(c.rot);
      fxCtx.fillStyle = c.color;
      if (c.round) {
        fxCtx.beginPath();
        fxCtx.arc(0, 0, c.h * 0.85, 0, Math.PI * 2);
        fxCtx.fill();
      } else {
        fxCtx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      }
      fxCtx.restore();
    }

    requestAnimationFrame(loop);
  }

  function start() {
    resize();
    initParticles();
    window.addEventListener("resize", resize);
    if (heroFwTimer) clearInterval(heroFwTimer);
    heroFwTimer = setInterval(() => {
      if (!prefs.fireworksOn || reduceMotion || document.hidden) return;
      const w = heroFwCanvas.width;
      const h = heroFwCanvas.height;
      const x = w * (Math.random() > 0.5 ? 0.14 + Math.random() * 0.24 : 0.64 + Math.random() * 0.26);
      const y = h * (0.14 + Math.random() * 0.32);
      spawnBurst(heroParticles, x, y, 36, 0.92, 0.65);
    }, 3400);
    loop();
  }

  return { start, launchConfetti, launchFireworkShow, burstAtHero, burstHeroSample, burstCelebrationCenter };
}
