<script setup>
import { computed } from 'vue';
import { useTheme } from 'vuetify';
import bgImage from '../assets/cinema.webp';
import logoDark from '../assets/logoMyMoviesTxt.webp';
import logoWhite from '../assets/logoMyMoviesTxtWhite.webp';
import SantaHat from './SantaHat.vue';
import { isHolidayActive } from '../utils/holidayTheme';

const theme = useTheme();

const activeLogo = computed(() => (theme.global.current.value.dark ? logoWhite : logoDark));

const highlights = [
  { icon: 'mdi-bookmark-check-outline', titleKey: 'auth.highlightTrackTitle', descKey: 'auth.highlightTrackDesc' },
  { icon: 'mdi-calendar-month-outline', titleKey: 'auth.highlightCalendarTitle', descKey: 'auth.highlightCalendarDesc' },
  { icon: 'mdi-chart-bar', titleKey: 'auth.highlightStatsTitle', descKey: 'auth.highlightStatsDesc' }
];
</script>

<template>
  <div class="auth-shell">
    <!-- Left Cinema Showcase Panel (Desktop) -->
    <aside class="auth-showcase d-none d-lg-flex">
      <div class="showcase-bg" :style="{ backgroundImage: `url(${bgImage})` }" aria-hidden="true"></div>
      <div class="showcase-overlay" :class="{ 'showcase-overlay-holiday': isHolidayActive }" aria-hidden="true"></div>

      <div class="showcase-content">
        <!-- Brand Logo -->
        <router-link to="/" class="brand-link" :aria-label="$t('notFound.home')">
          <img :src="logoWhite" alt="MyMovies" width="136" height="47" class="brand-logo" />
          <SantaHat v-if="isHolidayActive" class="auth-holiday-hat" />
        </router-link>

        <!-- Hero Copy + Features -->
        <div class="showcase-body">
          <span class="showcase-eyebrow mb-4" :class="{ 'showcase-eyebrow-holiday': isHolidayActive }">
            <v-icon size="14" :color="isHolidayActive ? '#7dd3fc' : '#c4a7ff'" class="mr-2" aria-hidden="true">
              {{ isHolidayActive ? 'mdi-snowflake' : 'mdi-movie-open-star-outline' }}
            </v-icon>
            {{ isHolidayActive ? $t('footer.holidayGreeting') : $t('auth.showcaseEyebrow') }}
          </span>

          <h2 class="showcase-headline mb-4">
            {{ $t('auth.showcaseTitle') }}
          </h2>
          <p class="showcase-subtitle mb-8">
            {{ $t('auth.showcaseSubtitle') }}
          </p>

          <div class="showcase-features">
            <div v-for="item in highlights" :key="item.titleKey" class="feature-row">
              <div class="feature-icon-box" :class="{ 'feature-icon-holiday': isHolidayActive }">
                <v-icon size="20">{{ item.icon }}</v-icon>
              </div>
              <div>
                <div class="feature-title">{{ $t(item.titleKey) }}</div>
                <div class="feature-desc">{{ $t(item.descKey) }}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Subtle Footer -->
        <div class="showcase-footer">
          <span>&copy; {{ new Date().getFullYear() }} MyMovies</span>
          <span>·</span>
          <a
            href="https://charlesmassuard.com"
            target="_blank"
            rel="noopener noreferrer"
            class="showcase-credit-link"
          >
            charlesmassuard.com
          </a>
        </div>
      </div>
    </aside>

    <!-- Right Form Panel -->
    <main class="auth-form-pane">
      <div class="form-pane-glow" :class="{ 'form-pane-glow-holiday': isHolidayActive }" aria-hidden="true"></div>

      <!-- Top Bar: Back Home + Mobile Logo -->
      <header class="auth-topbar">
        <router-link to="/" class="back-home-pill">
          <v-icon size="16" class="mr-1">mdi-arrow-left</v-icon>
          <span>{{ $t('notFound.home') }}</span>
        </router-link>
      </header>

      <!-- Centered Form Slot -->
      <div class="auth-form-center">
        <div class="auth-form-box">
          <!-- Brand Logo on Mobile / Tablet -->
          <div class="d-flex d-lg-none justify-center mb-6">
            <router-link to="/" class="brand-link" :aria-label="$t('notFound.home')">
              <img :src="activeLogo" alt="MyMovies" width="136" height="47" class="brand-logo" />
              <SantaHat v-if="isHolidayActive" class="auth-holiday-hat" />
            </router-link>
          </div>

          <slot />
        </div>
      </div>

      <!-- Subtle Legal Footer -->
      <footer class="auth-bottom-links">
        <router-link to="/legal-notice" class="legal-mini-link">{{ $t('footer.legal') }}</router-link>
        <span class="opacity-40">·</span>
        <router-link to="/privacy-policy" class="legal-mini-link">{{ $t('footer.privacy') }}</router-link>
      </footer>
    </main>
  </div>
</template>

<style scoped>
.auth-shell {
  display: flex;
  min-height: 100vh;
  width: 100%;
  background: var(--app-background);
}

/* Left Showcase Panel */
.auth-showcase {
  position: relative;
  flex: 0 0 48%;
  max-width: 680px;
  min-height: 100vh;
  overflow: hidden;
  background: #0a0b10;
  color: #ffffff;
}

.showcase-bg {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  transform: scale(1.04);
  filter: brightness(0.45) saturate(1.1);
}

.showcase-overlay {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 18% 18%, rgba(140, 82, 255, 0.34) 0%, transparent 52%),
    radial-gradient(circle at 85% 82%, rgba(194, 24, 91, 0.22) 0%, transparent 50%),
    linear-gradient(160deg, rgba(10, 11, 18, 0.58) 0%, rgba(12, 13, 22, 0.88) 72%, rgba(10, 11, 16, 0.96) 100%);
}

.showcase-overlay-holiday {
  background:
    radial-gradient(circle at 18% 18%, rgba(220, 38, 38, 0.36) 0%, transparent 52%),
    radial-gradient(circle at 85% 82%, rgba(125, 211, 252, 0.16) 0%, transparent 50%),
    linear-gradient(160deg, rgba(16, 10, 14, 0.6) 0%, rgba(18, 12, 16, 0.9) 72%, rgba(12, 10, 14, 0.96) 100%);
}

.showcase-content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  width: 100%;
  padding: 40px 48px;
}

.brand-link {
  position: relative;
  display: inline-flex;
  align-items: center;
  width: fit-content;
  text-decoration: none;
}

.brand-logo {
  height: 44px;
  width: auto;
  display: block;
  object-fit: contain;
}

.auth-holiday-hat {
  position: absolute;
  top: -13px;
  left: -2px;
  width: 42px;
  height: 27px;
  pointer-events: none;
  transform: rotate(-15deg);
  filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.45));
}

.showcase-body {
  max-width: 480px;
  margin: auto 0;
  padding: 32px 0;
}

.showcase-eyebrow {
  display: inline-flex;
  align-items: center;
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 0.76rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  background: rgba(140, 82, 255, 0.18);
  border: 1px solid rgba(196, 167, 255, 0.3);
  color: #e9ddff;
  backdrop-filter: blur(10px);
}

.showcase-eyebrow-holiday {
  background: rgba(220, 38, 38, 0.22);
  border-color: rgba(125, 211, 252, 0.36);
  color: #e0f2fe;
}

.showcase-headline {
  font-size: clamp(1.85rem, 2.5vw, 2.5rem);
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.025em;
  color: #ffffff;
}

.showcase-subtitle {
  font-size: 0.98rem;
  line-height: 1.65;
  color: rgba(255, 255, 255, 0.74);
}

.showcase-features {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.feature-row {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 14px 16px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(12px);
}

.feature-icon-box {
  width: 38px;
  height: 38px;
  border-radius: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: rgba(140, 82, 255, 0.24);
  color: #d8c2ff;
}

.feature-icon-holiday {
  background: rgba(220, 38, 38, 0.28);
  color: #fecaca;
}

.feature-title {
  font-size: 0.9rem;
  font-weight: 700;
  color: #ffffff;
  margin-bottom: 2px;
}

.feature-desc {
  font-size: 0.8rem;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.68);
}

.showcase-footer {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.78rem;
  color: rgba(255, 255, 255, 0.55);
}

.showcase-credit-link {
  color: rgba(255, 255, 255, 0.78);
  text-decoration: none;
  transition: color 0.18s ease;
}

.showcase-credit-link:hover {
  color: #ffffff;
}

/* Right Form Panel */
.auth-form-pane {
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: calc(24px + var(--safe-top, 0px)) max(20px, var(--safe-right, 0px)) calc(24px + var(--safe-bottom, 0px)) max(20px, var(--safe-left, 0px));
  overflow: hidden;
}

@media (min-width: 600px) {
  .auth-form-pane {
    padding: calc(28px + var(--safe-top, 0px)) max(40px, var(--safe-right, 0px)) calc(28px + var(--safe-bottom, 0px)) max(40px, var(--safe-left, 0px));
  }
}

.form-pane-glow {
  position: absolute;
  top: -120px;
  right: -120px;
  width: 440px;
  height: 440px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(140, 82, 255, 0.14) 0%, transparent 70%);
  pointer-events: none;
}

.form-pane-glow-holiday {
  background: radial-gradient(circle, rgba(220, 38, 38, 0.16) 0%, rgba(125, 211, 252, 0.08) 45%, transparent 72%);
}

.auth-topbar {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: flex-start;
}

.back-home-pill {
  display: inline-flex;
  align-items: center;
  padding: 7px 14px;
  border-radius: 999px;
  font-size: 0.83rem;
  font-weight: 600;
  color: inherit;
  opacity: 0.74;
  text-decoration: none;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  transition: opacity 0.18s ease, background 0.18s ease, transform 0.18s ease;
}

:root[data-theme='light'] .back-home-pill {
  background: rgba(0, 0, 0, 0.04);
  border-color: rgba(0, 0, 0, 0.1);
}

.back-home-pill:hover {
  opacity: 1;
  background: rgba(255, 255, 255, 0.1);
  transform: translateX(-2px);
}

:root[data-theme='light'] .back-home-pill:hover {
  background: rgba(0, 0, 0, 0.07);
}

.auth-form-center {
  position: relative;
  z-index: 1;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 28px 0;
}

.auth-form-box {
  width: 100%;
  max-width: 440px;
}

.auth-bottom-links {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  font-size: 0.78rem;
}

.legal-mini-link {
  color: inherit;
  opacity: 0.58;
  text-decoration: none;
  transition: opacity 0.18s ease;
}

.legal-mini-link:hover {
  opacity: 1;
}
</style>
