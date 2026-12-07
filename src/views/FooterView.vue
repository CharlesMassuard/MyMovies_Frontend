<script setup>
import { computed } from 'vue';
import { useTheme } from 'vuetify';
import { useAuthStore } from '../stores/auth';
import logoDark from '../assets/logoMyMoviesTxt.webp';
import logoWhite from '../assets/logoMyMoviesTxtWhite.webp';
import { isHolidayActive } from '../utils/holidayTheme';

const theme = useTheme();
const authStore = useAuthStore();

const activeLogo = computed(() =>
  theme.global.current.value.dark ? logoWhite : logoDark
);
</script>

<template>
  <footer
    v-if="$route.path !== '/login' && $route.path !== '/register' && !$route.meta.hideFooter"
    class="modern-footer mt-12"
  >
    <v-container class="footer-container py-10">
      <v-row class="ga-y-8" align="start">
        <!-- Brand & Tagline -->
        <v-col cols="12" md="5">
          <router-link to="/" class="d-inline-block mb-3">
            <img
              :src="activeLogo"
              alt="MyMovies"
              width="155"
              height="54"
              class="footer-logo"
            />
          </router-link>
          <p class="footer-tagline mb-0">
            {{ $t('footer.tagline') }}
          </p>
        </v-col>

        <!-- Navigation Column -->
        <v-col cols="6" sm="4" md="3">
          <div class="footer-heading mb-3">{{ $t('footer.navigation') }}</div>
          <nav class="footer-nav">
            <router-link to="/" class="footer-link">{{ $t('footer.home') }}</router-link>
            <router-link to="/explore" class="footer-link">{{ $t('header.explore') }}</router-link>
            <router-link v-if="authStore.isAuthenticated" to="/library" class="footer-link">{{ $t('footer.library') }}</router-link>
            <router-link v-if="authStore.isAuthenticated" to="/profil" class="footer-link">{{ $t('footer.profile') }}</router-link>
            <router-link v-if="authStore.isAuthenticated" to="/settings" class="footer-link">{{ $t('profile.settings') }}</router-link>
          </nav>
        </v-col>

        <!-- Legal & TMDB Attribution -->
        <v-col cols="6" sm="8" md="4">
          <div class="footer-heading mb-3">{{ $t('footer.info') }}</div>
          <nav class="footer-nav mb-5">
            <router-link to="/legal-notice" class="footer-link">{{ $t('footer.legal') }}</router-link>
            <router-link to="/privacy-policy" class="footer-link">{{ $t('footer.privacy') }}</router-link>
          </nav>

          <div class="tmdb-box">
            <img
              src="../assets/tmdbLogo.svg"
              alt="TMDB"
              width="115"
              height="49"
              class="tmdb-logo mb-2"
            />
            <p class="tmdb-notice mb-0">
              {{ $t('footer.tmdbNotice') }}
            </p>
          </div>
        </v-col>
      </v-row>

      <v-divider class="my-7 opacity-10" />

      <div class="footer-bottom d-flex flex-column flex-sm-row align-center justify-space-between ga-2 text-caption opacity-60">
        <span>&copy; {{ new Date().getFullYear() }} <strong>MyMovies</strong> — {{ $t('footer.rights') }}</span>
        <span v-if="isHolidayActive" class="d-inline-flex align-center ga-1 holiday-footer-greeting">
          <v-icon size="15" class="holiday-snowflake-icon" aria-hidden="true">mdi-snowflake</v-icon>
          <span>{{ $t('footer.holidayGreeting') }}</span>
        </span>
        <span v-else>mymovies.charlesmassuard.com</span>
      </div>
    </v-container>
  </footer>
</template>

<style scoped>
.modern-footer {
  width: 100%;
  background: var(--app-surface);
  border-top: 1px solid rgba(255, 255, 255, 0.07);
  padding-bottom: env(safe-area-inset-bottom, 0px);
}

:root[data-theme='light'] .modern-footer {
  border-top-color: rgba(0, 0, 0, 0.07);
}

.footer-container {
  max-width: 1360px;
}

.footer-logo {
  width: 155px;
  height: 54px;
  object-fit: contain;
  display: block;
}

.footer-tagline {
  font-size: 0.86rem;
  line-height: 1.65;
  opacity: 0.68;
  max-width: 360px;
}

.footer-heading {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  opacity: 0.5;
}

.footer-nav {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.footer-link {
  font-size: 0.88rem;
  font-weight: 500;
  color: inherit;
  opacity: 0.78;
  text-decoration: none;
  width: fit-content;
  transition: opacity 0.18s ease, color 0.18s ease, transform 0.18s ease;
}

.footer-link:hover {
  opacity: 1;
  color: #8C52FF;
  transform: translateX(2px);
}

.tmdb-box {
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.06);
  max-width: 320px;
}

:root[data-theme='light'] .tmdb-box {
  background: rgba(0, 0, 0, 0.025);
  border-color: rgba(0, 0, 0, 0.06);
}

.tmdb-logo {
  width: 115px;
  height: 49px;
  display: block;
}

.tmdb-notice {
  font-size: 0.72rem;
  line-height: 1.45;
  opacity: 0.65;
}

.holiday-snowflake-icon {
  color: #7dd3fc !important;
}

:root[data-theme='light'] .holiday-snowflake-icon {
  color: #0284c7 !important;
}
</style>
