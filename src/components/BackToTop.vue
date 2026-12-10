<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { isHolidayActive } from '../utils/holidayTheme';

const visible = ref(false);

const handleScroll = () => {
  visible.value = (window.scrollY || 0) > 520;
};

const scrollToTop = () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

onMounted(() => window.addEventListener('scroll', handleScroll, { passive: true }));
onUnmounted(() => window.removeEventListener('scroll', handleScroll));
</script>

<template>
  <transition name="btt-fade">
    <button
      v-if="visible"
      type="button"
      class="back-to-top-btn"
      :class="{ 'back-to-top-holiday': isHolidayActive }"
      :aria-label="$t('common.backToTop')"
      @click="scrollToTop"
    >
      <v-icon size="22">mdi-chevron-up</v-icon>
      <span v-if="isHolidayActive" class="btt-frost-badge" aria-hidden="true">
        <v-icon size="11">mdi-snowflake</v-icon>
      </span>
    </button>
  </transition>
</template>

<style scoped>
.back-to-top-btn {
  position: fixed;
  right: calc(24px + var(--safe-right, 0px));
  bottom: calc(24px + var(--safe-bottom, 0px));
  z-index: 950;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(23, 25, 34, 0.86);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  transition: transform 0.2s ease, background 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.back-to-top-btn:hover {
  transform: translateY(-3px);
  background: #8C52FF;
  border-color: #8C52FF;
}

:root[data-theme='light'] .back-to-top-btn {
  background: rgba(255, 255, 255, 0.92);
  border-color: rgba(0, 0, 0, 0.12);
  color: #1f2937;
}

:root[data-theme='light'] .back-to-top-btn:hover {
  background: #8C52FF;
  color: #ffffff;
}

.back-to-top-holiday {
  background: linear-gradient(145deg, rgba(18, 28, 44, 0.92), rgba(30, 41, 59, 0.88));
  border-color: rgba(125, 211, 252, 0.45);
  color: #e0f2fe;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.38), 0 0 14px rgba(125, 211, 252, 0.22);
}

:root[data-theme='light'] .back-to-top-holiday {
  background: linear-gradient(145deg, rgba(240, 249, 255, 0.96), rgba(224, 242, 254, 0.94));
  border-color: rgba(2, 132, 199, 0.38);
  color: #0369a1;
  box-shadow: 0 8px 22px rgba(2, 132, 199, 0.16);
}

.btt-frost-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #0f172a;
  border: 1px solid rgba(125, 211, 252, 0.65);
  color: #7dd3fc;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
  transition: transform 0.25s ease, background 0.2s ease, color 0.2s ease;
}

:root[data-theme='light'] .btt-frost-badge {
  background: #ffffff;
  border-color: rgba(2, 132, 199, 0.45);
  color: #0284c7;
  box-shadow: 0 2px 6px rgba(2, 132, 199, 0.2);
}

.back-to-top-holiday:hover .btt-frost-badge {
  transform: rotate(35deg) scale(1.08);
  background: #0c4a6e;
  color: #e0f2fe;
  border-color: #bae6fd;
}

.btt-fade-enter-active,
.btt-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.btt-fade-enter-from,
.btt-fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}
</style>
