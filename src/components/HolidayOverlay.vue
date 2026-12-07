<script setup>
import { ref, watch, onMounted, onUnmounted, nextTick } from 'vue';
import { isHolidayActive } from '../utils/holidayTheme';

const canvasRef = ref(null);
const ready = ref(false);

let rafId = null;
let startTimer = null;
let flakes = [];
let sprites = null;
let vw = 0;
let vh = 0;
let dpr = 1;
let lastTime = 0;

const isReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const isLightTheme = () =>
  typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light';

/**
 * Pre-renders 3 subtle snowflake sprites (6-point crystal, soft frost star, bokeh puff).
 */
function buildSprites(light) {
  const mainColor = light ? '147, 197, 253' : '255, 255, 255';
  const accentColor = light ? '96, 165, 250' : '219, 234, 254';

  // 1. Delicate 6-point crystal
  const crystal = document.createElement('canvas');
  crystal.width = 24;
  crystal.height = 24;
  const cctx = crystal.getContext('2d');
  cctx.translate(12, 12);
  cctx.strokeStyle = `rgba(${mainColor}, 0.9)`;
  cctx.lineCap = 'round';
  cctx.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) {
    cctx.beginPath();
    cctx.moveTo(0, 0);
    cctx.lineTo(0, -9);
    cctx.moveTo(0, -4.5);
    cctx.lineTo(-2.5, -6.8);
    cctx.moveTo(0, -4.5);
    cctx.lineTo(2.5, -6.8);
    cctx.stroke();
    cctx.rotate(Math.PI / 3);
  }

  // 2. Subtle frost star
  const star = document.createElement('canvas');
  star.width = 18;
  star.height = 18;
  const sctx = star.getContext('2d');
  const sGrad = sctx.createRadialGradient(9, 9, 0.5, 9, 9, 8);
  sGrad.addColorStop(0, `rgba(${mainColor}, 0.9)`);
  sGrad.addColorStop(0.5, `rgba(${accentColor}, 0.35)`);
  sGrad.addColorStop(1, `rgba(${accentColor}, 0)`);
  sctx.fillStyle = sGrad;
  sctx.beginPath();
  sctx.arc(9, 9, 8, 0, Math.PI * 2);
  sctx.fill();

  // 3. Soft distant bokeh flake
  const puff = document.createElement('canvas');
  puff.width = 14;
  puff.height = 14;
  const pctx = puff.getContext('2d');
  const pGrad = pctx.createRadialGradient(7, 7, 0.5, 7, 7, 6.5);
  pGrad.addColorStop(0, `rgba(${mainColor}, 0.85)`);
  pGrad.addColorStop(0.6, `rgba(${accentColor}, 0.35)`);
  pGrad.addColorStop(1, `rgba(${accentColor}, 0)`);
  pctx.fillStyle = pGrad;
  pctx.beginPath();
  pctx.arc(7, 7, 6.5, 0, Math.PI * 2);
  pctx.fill();

  return { crystal, star, puff, light };
}

function createFlake(initialSpread = false) {
  const depth = Math.random();
  const kind = depth > 0.7 ? 'crystal' : depth > 0.34 ? 'star' : 'puff';
  const size = kind === 'crystal' ? 10 + Math.random() * 7 : kind === 'star' ? 6.5 + Math.random() * 4.5 : 4 + Math.random() * 4;
  return {
    x: Math.random() * vw,
    y: initialSpread ? Math.random() * vh : -16 - Math.random() * 30,
    vy: 20 + depth * 30 + Math.random() * 10,
    swayAmp: 9 + Math.random() * 15,
    swayFreq: 0.38 + Math.random() * 0.58,
    phase: Math.random() * Math.PI * 2,
    rot: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.85,
    size,
    kind,
    opacity: 0.3 + depth * 0.38
  };
}

function resizeCanvas() {
  const canvas = canvasRef.value;
  if (!canvas) return;
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  canvas.style.width = `${vw}px`;
  canvas.style.height = `${vh}px`;

  // Balanced ambient snowfall density (visible yet unobtrusive)
  const targetCount = vw < 768 ? 18 : 30;
  while (flakes.length < targetCount) flakes.push(createFlake(true));
  if (flakes.length > targetCount) flakes.length = targetCount;
}

function step(now) {
  rafId = requestAnimationFrame(step);
  if (document.hidden || !canvasRef.value) {
    lastTime = now;
    return;
  }

  const dt = Math.min(0.05, lastTime ? (now - lastTime) / 1000 : 0.016);
  lastTime = now;
  const tSec = now * 0.001;

  const light = isLightTheme();
  if (!sprites || sprites.light !== light) {
    sprites = buildSprites(light);
  }

  const ctx = canvasRef.value.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, vw, vh);

  for (let i = 0; i < flakes.length; i++) {
    const f = flakes[i];
    f.y += f.vy * dt;
    f.x += Math.sin(tSec * f.swayFreq + f.phase) * f.swayAmp * dt;
    f.rot += f.rotSpeed * dt;

    if (f.x < -16) f.x = vw + 16;
    else if (f.x > vw + 16) f.x = -16;

    if (f.y > vh + 16) {
      Object.assign(f, createFlake(false));
      continue;
    }

    const sprite = sprites[f.kind];
    ctx.save();
    ctx.globalAlpha = f.opacity;
    ctx.translate(f.x, f.y);
    if (f.kind === 'crystal') ctx.rotate(f.rot);
    const half = f.size * 0.5;
    ctx.drawImage(sprite, -half, -half, f.size, f.size);
    ctx.restore();
  }
}

function startEngine() {
  if (isReducedMotion() || !isHolidayActive.value) return;
  ready.value = true;

  nextTick(() => {
    if (!canvasRef.value) return;
    resizeCanvas();
    sprites = buildSprites(isLightTheme());
    window.addEventListener('resize', resizeCanvas, { passive: true });
    lastTime = performance.now();
    rafId = requestAnimationFrame(step);
  });
}

function stopEngine() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  clearTimeout(startTimer);
  window.removeEventListener('resize', resizeCanvas);
  flakes = [];
  ready.value = false;
}

function scheduleDeferredStart() {
  stopEngine();
  if (!isHolidayActive.value || isReducedMotion()) return;
  startTimer = setTimeout(() => {
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(startEngine, { timeout: 1000 });
    } else {
      startEngine();
    }
  }, 1200);
}

watch(isHolidayActive, (active) => {
  if (active) startEngine();
  else stopEngine();
});

onMounted(scheduleDeferredStart);
onUnmounted(stopEngine);
</script>

<template>
  <div v-if="isHolidayActive && ready" class="holiday-layer" aria-hidden="true">
    <canvas ref="canvasRef" class="holiday-canvas"></canvas>
  </div>
</template>

<style scoped>
.holiday-layer {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 1004;
  overflow: hidden;
  contain: strict;
}

.holiday-canvas {
  display: block;
  position: absolute;
  inset: 0;
  pointer-events: none;
}
</style>
