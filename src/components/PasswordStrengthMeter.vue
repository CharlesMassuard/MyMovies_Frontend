<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  password: {
    type: String,
    default: ''
  }
});

const { t } = useI18n();

const strength = computed(() => {
  const pwd = props.password || '';
  if (!pwd) return { score: 0, label: '', color: '' };

  let score = 0;
  if (pwd.length >= 6) score += 1;
  if (pwd.length >= 10) score += 1;
  if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score += 1;
  else if (/[a-zA-Z]/.test(pwd) && /\d/.test(pwd)) score += 1;
  if (/[^a-zA-Z0-9]/.test(pwd) || (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd) && /\d/.test(pwd) && pwd.length >= 8)) {
    score += 1;
  }

  // Cap below 2 if shorter than minimum 6 characters
  if (pwd.length < 6) score = 1;
  score = Math.min(4, Math.max(1, score));

  const levels = {
    1: { label: t('auth.strengthWeak'), color: '#ef4444' },
    2: { label: t('auth.strengthFair'), color: '#f59e0b' },
    3: { label: t('auth.strengthGood'), color: '#38bdf8' },
    4: { label: t('auth.strengthStrong'), color: '#22c55e' }
  };

  return { score, ...levels[score] };
});
</script>

<template>
  <div v-if="password" class="strength-wrap mb-4">
    <div class="strength-bars" role="meter" :aria-valuenow="strength.score" aria-valuemin="0" aria-valuemax="4" :aria-label="strength.label">
      <span
        v-for="idx in 4"
        :key="idx"
        class="strength-seg"
        :style="{
          backgroundColor: idx <= strength.score ? strength.color : undefined
        }"
      ></span>
    </div>
    <div class="d-flex align-center justify-space-between mt-1">
      <span class="strength-hint">
        {{ password.length < 6 ? $t('auth.strengthMinChars') : $t('auth.strengthTip') }}
      </span>
      <span class="strength-label" :style="{ color: strength.color }">
        {{ strength.label }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.strength-wrap {
  padding: 0 2px;
}

.strength-bars {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}

.strength-seg {
  height: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  transition: background-color 0.25s ease;
}

:root[data-theme='light'] .strength-seg {
  background: rgba(0, 0, 0, 0.1);
}

.strength-hint {
  font-size: 0.72rem;
  opacity: 0.6;
}

.strength-label {
  font-size: 0.72rem;
  font-weight: 700;
}
</style>
