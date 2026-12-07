<script setup>
import { ref, nextTick, onMounted, onUnmounted } from 'vue';

const visible = ref(false);
const text = ref('');
const stylePos = ref({ top: '0px', left: '0px' });
const placement = ref('bottom');
const tooltipEl = ref(null);
let activeTarget = null;
let showTimer = null;

const isTouchDevice = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(hover: none)').matches;

const positionTooltip = (target) => {
  const el = tooltipEl.value;
  if (!el || !target) return;

  const rect = target.getBoundingClientRect();
  const tipRect = el.getBoundingClientRect();
  const margin = 10;
  const gap = 8;

  // Prefer below the element; flip above if not enough space below
  let top = rect.bottom + gap;
  let nextPlacement = 'bottom';
  if (top + tipRect.height + margin > window.innerHeight && rect.top - tipRect.height - gap >= margin) {
    top = rect.top - tipRect.height - gap;
    nextPlacement = 'top';
  } else if (top + tipRect.height + margin > window.innerHeight) {
    top = Math.max(margin, window.innerHeight - tipRect.height - margin);
  }

  // Center horizontally on element, clamped inside viewport edges
  let left = rect.left + rect.width / 2 - tipRect.width / 2;
  left = Math.max(margin, Math.min(left, window.innerWidth - tipRect.width - margin));

  placement.value = nextPlacement;
  stylePos.value = {
    top: `${Math.round(top)}px`,
    left: `${Math.round(left)}px`
  };
};

const showFor = (target) => {
  const content = target?.getAttribute('data-tooltip');
  if (!content) return;

  clearTimeout(showTimer);
  activeTarget = target;
  const delay = Number(target.getAttribute('data-tooltip-delay') || 120);

  showTimer = setTimeout(async () => {
    if (activeTarget !== target) return;
    text.value = content;
    visible.value = true;
    await nextTick();
    positionTooltip(target);
  }, delay);
};

const hide = () => {
  clearTimeout(showTimer);
  activeTarget = null;
  visible.value = false;
};

const onMouseOver = (e) => {
  if (isTouchDevice()) return;
  const target = e.target?.closest?.('[data-tooltip]');
  if (!target) {
    if (activeTarget) hide();
    return;
  }
  if (target !== activeTarget) {
    showFor(target);
  }
};

const onMouseOut = (e) => {
  if (!activeTarget) return;
  const related = e.relatedTarget?.closest?.('[data-tooltip]');
  if (related !== activeTarget) {
    if (related) {
      showFor(related);
    } else {
      hide();
    }
  }
};

onMounted(() => {
  document.addEventListener('mouseover', onMouseOver, true);
  document.addEventListener('mouseout', onMouseOut, true);
  window.addEventListener('scroll', hide, { passive: true, capture: true });
  window.addEventListener('resize', hide, { passive: true });
  document.addEventListener('mousedown', hide, true);
});

onUnmounted(() => {
  clearTimeout(showTimer);
  document.removeEventListener('mouseover', onMouseOver, true);
  document.removeEventListener('mouseout', onMouseOut, true);
  window.removeEventListener('scroll', hide, true);
  window.removeEventListener('resize', hide);
  document.removeEventListener('mousedown', hide, true);
});
</script>

<template>
  <transition name="gtooltip-fade">
    <div
      v-if="visible"
      ref="tooltipEl"
      class="global-tooltip"
      :class="`global-tooltip-${placement}`"
      :style="stylePos"
    >
      {{ text }}
    </div>
  </transition>
</template>

<style scoped>
.global-tooltip {
  position: fixed;
  z-index: 2500;
  pointer-events: none;
  max-width: min(300px, calc(100vw - 24px));
  padding: 6px 12px;
  border-radius: 6px;
  background: rgba(24, 26, 34, 0.96);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #f5f5f7;
  font-size: 0.8rem;
  font-weight: 500;
  line-height: 1.4;
  text-align: center;
  white-space: normal;
  word-wrap: break-word;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.42);
}

:root[data-theme='light'] .global-tooltip {
  background: rgba(33, 37, 45, 0.94);
  color: #ffffff;
}

.gtooltip-fade-enter-active,
.gtooltip-fade-leave-active {
  transition: opacity 0.14s ease, transform 0.14s ease;
}

.gtooltip-fade-enter-from,
.gtooltip-fade-leave-to {
  opacity: 0;
  transform: scale(0.96);
}
</style>
