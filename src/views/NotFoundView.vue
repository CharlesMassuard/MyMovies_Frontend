<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useTheme } from 'vuetify';
import logoDark from '../assets/logoMyMoviesTxt.webp';
import logoWhite from '../assets/logoMyMoviesTxtWhite.webp';
import SantaHat from '../components/SantaHat.vue';
import { isHolidayActive } from '../utils/holidayTheme';

const router = useRouter();
const theme = useTheme();

const activeLogo = computed(() => (theme.global.current.value.dark ? logoWhite : logoDark));

const goHome = () => router.push('/');
const goExplore = () => router.push('/explore');
const goBack = () => {
  if (window.history.length > 1) {
    router.back();
  } else {
    router.push('/');
  }
};
</script>

<template>
  <section class="not-found-page">
    <div class="ambient-glow" :class="{ 'ambient-glow-holiday': isHolidayActive }" aria-hidden="true"></div>

    <v-container class="not-found-container">
      <div class="text-center mb-6">
        <button type="button" class="brand-logo-btn" :aria-label="$t('notFound.home')" @click="goHome">
          <img :src="activeLogo" alt="MyMovies" width="121" height="42" class="brand-logo" />
          <SantaHat v-if="isHolidayActive" class="brand-holiday-hat" />
        </button>
      </div>

      <div class="not-found-card rounded-xl pa-7 pa-sm-10 text-center" :class="{ 'not-found-card-holiday': isHolidayActive }">
        <div class="icon-emblem mx-auto mb-5" :class="{ 'icon-emblem-holiday': isHolidayActive }" aria-hidden="true">
          <v-icon size="34">{{ isHolidayActive ? 'mdi-snowflake' : 'mdi-filmstrip-off' }}</v-icon>
        </div>

        <span class="eyebrow-pill mb-3" :class="{ 'eyebrow-pill-holiday': isHolidayActive }">
          {{ $t('notFound.eyebrow') }}
        </span>

        <h1 class="code-404 mb-2" :class="{ 'code-404-holiday': isHolidayActive }">404</h1>

        <h2 class="text-h5 text-sm-h4 font-weight-bold mb-3 not-found-title">
          {{ isHolidayActive ? $t('notFound.holidayTitle') : $t('notFound.title') }}
        </h2>

        <p class="not-found-text mx-auto mb-7">
          {{ isHolidayActive ? $t('notFound.holidayText') : $t('notFound.text') }}
        </p>

        <div class="d-flex flex-column flex-sm-row align-center justify-center ga-3">
          <v-btn
            color="#8C52FF"
            variant="flat"
            rounded="pill"
            size="large"
            prepend-icon="mdi-home-variant-outline"
            class="text-none font-weight-bold px-6 action-btn"
            @click="goHome"
          >
            {{ $t('notFound.home') }}
          </v-btn>

          <v-btn
            color="#8C52FF"
            variant="tonal"
            rounded="pill"
            size="large"
            prepend-icon="mdi-compass-outline"
            class="text-none font-weight-semibold px-6 action-btn"
            @click="goExplore"
          >
            {{ $t('notFound.explore') }}
          </v-btn>
        </div>

        <button type="button" class="back-link-btn mt-5" @click="goBack">
          <v-icon size="16" class="mr-1">mdi-arrow-left</v-icon>
          <span>{{ $t('notFound.back') }}</span>
        </button>
      </div>
    </v-container>
  </section>
</template>

<style scoped>
.not-found-page {
  position: relative;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(40px + var(--safe-top, 0px)) max(16px, var(--safe-right, 0px)) calc(40px + var(--safe-bottom, 0px)) max(16px, var(--safe-left, 0px));
  background: var(--app-background);
  overflow: hidden;
}

.brand-logo-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  background: transparent;
  border: none;
  padding: 0;
  cursor: pointer;
}

.brand-logo {
  height: 42px;
  width: auto;
  display: block;
  object-fit: contain;
}

.brand-holiday-hat {
  position: absolute;
  top: -13px;
  left: -2px;
  width: 40px;
  height: 26px;
  pointer-events: none;
  transform: rotate(-15deg);
  filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.4));
}

.ambient-glow {
  position: absolute;
  width: 520px;
  height: 520px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(140, 82, 255, 0.2) 0%, transparent 68%);
  pointer-events: none;
  filter: blur(20px);
}

.ambient-glow-holiday {
  background: radial-gradient(circle, rgba(220, 38, 38, 0.2) 0%, rgba(125, 211, 252, 0.1) 45%, transparent 72%);
}

.not-found-container {
  position: relative;
  z-index: 1;
  max-width: 580px;
}

.not-found-card {
  background: var(--app-surface);
  border: 1px solid rgba(255, 255, 255, 0.09);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
}

:root[data-theme='light'] .not-found-card {
  border-color: rgba(0, 0, 0, 0.08);
  box-shadow: 0 20px 50px rgba(15, 23, 42, 0.08);
}

.not-found-card-holiday {
  border-color: rgba(125, 211, 252, 0.22);
}

:root[data-theme='light'] .not-found-card-holiday {
  border-color: rgba(2, 132, 199, 0.2);
}

.icon-emblem {
  width: 68px;
  height: 68px;
  border-radius: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(140, 82, 255, 0.14);
  border: 1px solid rgba(140, 82, 255, 0.3);
  color: #c4a7ff;
}

:root[data-theme='light'] .icon-emblem {
  background: rgba(140, 82, 255, 0.1);
  color: #7030F0;
}

.icon-emblem-holiday {
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(125, 211, 252, 0.36);
  color: #7dd3fc;
  box-shadow: 0 0 24px rgba(125, 211, 252, 0.18);
}

:root[data-theme='light'] .icon-emblem-holiday {
  background: rgba(2, 132, 199, 0.1);
  border-color: rgba(2, 132, 199, 0.28);
  color: #0284c7;
  box-shadow: none;
}

.eyebrow-pill {
  display: inline-block;
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  background: rgba(140, 82, 255, 0.14);
  color: #c4a7ff;
}

:root[data-theme='light'] .eyebrow-pill {
  background: rgba(140, 82, 255, 0.1);
  color: #6d28d9;
}

.eyebrow-pill-holiday {
  background: rgba(220, 38, 38, 0.16);
  color: #fca5a5;
}

:root[data-theme='light'] .eyebrow-pill-holiday {
  background: rgba(185, 28, 28, 0.1);
  color: #b91c1c;
}

.code-404 {
  font-size: clamp(4.5rem, 14vw, 6.8rem);
  font-weight: 900;
  line-height: 1;
  letter-spacing: -0.04em;
  background: linear-gradient(135deg, #ffffff 10%, #a78bfa 95%);
  background-clip: text;
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

:root[data-theme='light'] .code-404 {
  background: linear-gradient(135deg, #1f2937 10%, #7030F0 95%);
  background-clip: text;
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.code-404-holiday {
  background: linear-gradient(135deg, #e0f2fe 5%, #fca5a5 55%, #dc2626 100%);
  background-clip: text;
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

:root[data-theme='light'] .code-404-holiday {
  background: linear-gradient(135deg, #0369a1 5%, #b91c1c 80%);
  background-clip: text;
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.not-found-text {
  max-width: 430px;
  font-size: 0.96rem;
  line-height: 1.6;
  opacity: 0.72;
}

.action-btn {
  min-width: 196px;
}

.back-link-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  color: inherit;
  opacity: 0.65;
  font-size: 0.85rem;
  font-weight: 500;
  cursor: pointer;
  padding: 6px 12px;
  border-radius: 999px;
  transition: opacity 0.2s ease, background 0.2s ease;
}

.back-link-btn:hover {
  opacity: 1;
  background: rgba(255, 255, 255, 0.06);
}

:root[data-theme='light'] .back-link-btn:hover {
  background: rgba(0, 0, 0, 0.05);
}

@media (max-width: 599px) {
  .action-btn {
    width: 100%;
  }
}
</style>
