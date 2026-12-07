<script setup>
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '../stores/auth';
import apiClient from '../api/client';
import { getApiErrorMessage } from '../utils/apiError';
import router from '../router';
import i18n from '../i18n';
import SantaHat from '../components/SantaHat.vue';
import { isHolidayActive } from '../utils/holidayTheme';

const authStore = useAuthStore();
const { t } = useI18n();

// Detailed User Stats
const statsLoading = ref(true);
const userMovies = ref([]);
const userSeries = ref([]);

const fetchStats = async () => {
  statsLoading.value = true;
  try {
    const [mRes, sRes] = await Promise.all([
      apiClient.get('/user/movies'),
      apiClient.get('/user/series')
    ]);
    userMovies.value = mRes.data || [];
    userSeries.value = sRes.data || [];
  } catch (e) {
    console.error('Error loading stats:', e);
  } finally {
    statsLoading.value = false;
  }
};

const formatDuration = (totalMinutes) => {
  if (!totalMinutes || totalMinutes <= 0) return '0 h';
  const hours = Math.floor(totalMinutes / 60);
  if (hours >= 48) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return `${hours} h (${days} j ${remHours} h)`;
  }
  const mins = totalMinutes % 60;
  return hours > 0 ? `${hours} h ${String(mins).padStart(2, '0')}` : `${mins} min`;
};

const stats = computed(() => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  const isSameYear = (d) => d && d.getFullYear() === currentYear;
  const isSameMonth = (d) => d && d.getFullYear() === currentYear && d.getMonth() === currentMonth;

  const watchedMovies = userMovies.value.filter(i => i.status === 'WATCHED');
  const watchedSeries = userSeries.value.filter(i => i.status === 'WATCHED');
  const watchingCount = [...userMovies.value, ...userSeries.value].filter(i => i.status === 'WATCHING').length;
  const toWatchCount = [...userMovies.value, ...userSeries.value].filter(i => i.status === 'TO_WATCH').length;
  const droppedCount = [...userMovies.value, ...userSeries.value].filter(i => i.status === 'DROPPED').length;

  let totalMinutes = 0;
  let monthMinutes = 0;
  let yearMinutes = 0;
  let totalWatchings = 0;
  let monthWatchings = 0;
  let yearWatchings = 0;

  const recordWatch = (dateStr, durationMin) => {
    totalWatchings += 1;
    totalMinutes += durationMin;
    if (!dateStr) return;
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime()) || d.getFullYear() <= 1970) return;
    if (isSameYear(d)) {
      yearWatchings += 1;
      yearMinutes += durationMin;
    }
    if (isSameMonth(d)) {
      monthWatchings += 1;
      monthMinutes += durationMin;
    }
  };

  watchedMovies.forEach(item => {
    const dur = item.movie?.duration || 0;
    recordWatch(item.dateViewed, dur);
    (item.watchHistories || []).forEach(h => recordWatch(h.dateViewed, dur));
  });

  watchedSeries.forEach(item => {
    // Estimate per-series runtime if stored; fallback to 0 so movie hours remain exact
    const dur = item.serie?.duration || 0;
    recordWatch(item.dateViewed, dur);
    (item.watchHistories || []).forEach(h => recordWatch(h.dateViewed, dur));
  });

  const rated = [...userMovies.value, ...userSeries.value].filter(i => i.rating && i.rating > 0);
  const avgRating =
    rated.length > 0
      ? (rated.reduce((acc, i) => acc + i.rating, 0) / rated.length).toFixed(1).replace('.', ',')
      : '—';

  return {
    moviesWatched: watchedMovies.length,
    seriesWatched: watchedSeries.length,
    watchingCount,
    toWatchCount,
    droppedCount,
    totalWatchings,
    monthWatchings,
    yearWatchings,
    totalDuration: formatDuration(totalMinutes),
    monthDuration: formatDuration(monthMinutes),
    yearDuration: formatDuration(yearMinutes),
    avgRating,
    ratedCount: rated.length
  };
});

onMounted(fetchStats);

const formatDate = (dateString) => {
  if (!dateString) return '—';
  const options = { year: 'numeric', month: 'long', day: 'numeric' };
  return new Date(dateString).toLocaleDateString(i18n.global.locale.value, options);
};

const userInitials = computed(() => {
  const pseudo = authStore.user?.pseudo || 'U';
  return pseudo.slice(0, 2).toUpperCase();
});

const dialogPseudo = ref(false);
const dialogEmail = ref(false);
const dialogPass = ref(false);

const tempPseudo = ref('');
const tempEmail = ref('');
const tempPass = ref('');
const tempPassConfirm = ref('');
const tempOldPass = ref('');

const newPassword = ref(null);
const newPasswordConfirm = ref(null);

const errorMessage = ref('');
const snackbar = ref(false);
const snackbarText = ref('');

const emailRules = [
  v => !!v || t('auth.emailRequired'),
  v => /.+@.+\..+/.test(v) || t('auth.emailInvalid')
];
const passwordRules = [
  v => !!v || t('auth.passwordRequired'),
  v => v.length >= 6 || t('auth.passwordLength')
];

const newPasswordFocus = () => newPassword.value?.focus();
const newPasswordConfirmFocus = () => newPasswordConfirm.value?.focus();

const savePseudo = async () => {
  try {
    errorMessage.value = '';
    const newPseudo = (tempPseudo.value || '').trim();
    if (!newPseudo) {
      errorMessage.value = t('profile.enterUsername');
      return;
    }

    await apiClient.put('/auth/update/pseudo', { newPseudo });
    const updatedUser = { ...authStore.user, pseudo: newPseudo };
    authStore.setUser(updatedUser);

    tempPseudo.value = '';
    dialogPseudo.value = false;
  } catch (error) {
    console.error(error);
    errorMessage.value = getApiErrorMessage(error, {
      network: t('auth.networkError'),
      generic: t('profile.updateError')
    });
  }
};

const saveEmail = async () => {
  try {
    errorMessage.value = '';
    const newMail = (tempEmail.value || '').trim();
    const currentPassword = (tempOldPass.value || '').trim();

    if (!newMail) {
      errorMessage.value = t('profile.enterEmail');
      return;
    }
    if (!/.+@.+\..+/.test(newMail)) {
      errorMessage.value = t('auth.invalidEmail');
      return;
    }

    const response = await apiClient.put('/auth/update/mail', { newMail, currentPassword });
    const newToken = response.data.token;
    authStore.setUser({ ...authStore.user, mail: newMail });

    if (newToken) {
      localStorage.setItem('user_token', newToken);
      authStore.token = newToken;
    }

    tempEmail.value = '';
    tempOldPass.value = '';
    dialogEmail.value = false;

    snackbarText.value = t('profile.emailUpdated');
    snackbar.value = true;
  } catch (error) {
    console.error(error);
    errorMessage.value = getApiErrorMessage(error, {
      network: t('auth.networkError'),
      generic: t('profile.updateError')
    });
  }
};

const savePass = async () => {
  try {
    errorMessage.value = '';
    if (!tempOldPass.value || !tempPass.value) {
      errorMessage.value = t('profile.fillAll');
      return;
    }
    if (tempPass.value !== tempPassConfirm.value) {
      errorMessage.value = t('profile.passwordsMismatch');
      return;
    }
    if (tempPass.value.length < 6) {
      errorMessage.value = t('profile.newPasswordLength');
      return;
    }

    await apiClient.put('/auth/update/password', {
      oldPassword: tempOldPass.value,
      newPassword: tempPass.value
    });

    tempPass.value = '';
    tempPassConfirm.value = '';
    tempOldPass.value = '';
    dialogPass.value = false;

    snackbarText.value = t('profile.passwordUpdated');
    snackbar.value = true;
  } catch (error) {
    console.error(error);
    errorMessage.value = getApiErrorMessage(error, {
      network: t('auth.networkError'),
      generic: t('profile.changePasswordError')
    });
  }
};

const closeDialogs = () => {
  dialogPseudo.value = false;
  dialogEmail.value = false;
  dialogPass.value = false;
  errorMessage.value = '';
  tempPseudo.value = '';
  tempEmail.value = '';
  tempPass.value = '';
  tempPassConfirm.value = '';
  tempOldPass.value = '';
};
</script>

<template>
  <v-container class="profil-container py-8 py-md-12">
    <!-- Hero Identity Card -->
    <div class="profile-hero-card rounded-xl pa-6 pa-md-8 mb-8">
      <div class="profile-hero-glow"></div>
      <div class="profile-hero-content d-flex flex-column flex-md-row align-start align-md-center justify-space-between ga-6">
        <div class="d-flex align-center ga-5">
          <div class="avatar-circle">
            <span>{{ userInitials }}</span>
            <SantaHat v-if="isHolidayActive" class="profile-holiday-hat" />
          </div>
          <div>
            <div class="d-flex align-center flex-wrap ga-2 mb-1">
              <h1 class="text-h4 font-weight-bold mb-0">{{ authStore.user?.pseudo }}</h1>
              <span v-if="isHolidayActive" class="holiday-pseudo-badge">
                <v-icon size="14" class="mr-1 holiday-snowflake-icon" aria-hidden="true">mdi-snowflake</v-icon>
                {{ $t('profile.holidayBadge') }}
              </span>
            </div>
            <p class="text-body-2 opacity-75 mb-3">{{ authStore.user?.mail }}</p>
            <div class="d-flex flex-wrap ga-2">
              <span class="info-pill">
                <v-icon size="14" class="mr-1">mdi-calendar-account</v-icon>
                {{ $t('profile.memberSince') }} {{ formatDate(authStore.user?.registrationDate) }}
              </span>
              <span class="info-pill">
                <v-icon size="14" class="mr-1">mdi-clock-check-outline</v-icon>
                {{ $t('profile.lastLogin') }} {{ formatDate(authStore.user?.lastLoginDate) }}
              </span>
            </div>
          </div>
        </div>

        <div class="d-flex flex-wrap ga-3">
          <v-btn
            color="#8C52FF"
            variant="flat"
            rounded="pill"
            prepend-icon="mdi-bookmark-multiple-outline"
            class="text-none font-weight-semibold px-5"
            @click="router.push('/library')"
          >
            {{ $t('header.library') }}
          </v-btn>
          <v-btn
            color="#8C52FF"
            variant="tonal"
            rounded="pill"
            prepend-icon="mdi-cog-outline"
            class="text-none font-weight-semibold px-5"
            @click="router.push('/settings')"
          >
            {{ $t('profile.settings') }}
          </v-btn>
        </div>
      </div>
    </div>

    <!-- Watch Time Stats (Total, Month, Year) -->
    <h2 class="text-h6 font-weight-bold mb-4 d-flex align-center ga-2">
      <v-icon color="#8C52FF" size="22">mdi-chart-bar</v-icon>
      {{ $t('profile.statsTitle') }}
    </h2>

    <v-row class="mb-4" dense>
      <v-col cols="12" sm="4">
        <div class="stat-tile stat-highlight rounded-xl pa-5 h-100">
          <div class="d-flex align-center justify-space-between mb-2">
            <span class="stat-lbl">{{ $t('profile.statsWatchTime') }}</span>
            <v-icon color="#8C52FF" size="22">mdi-clock-outline</v-icon>
          </div>
          <div class="stat-num">{{ statsLoading ? '—' : stats.totalDuration }}</div>
          <div class="text-caption opacity-65 mt-1">
            {{ statsLoading ? '' : `${stats.totalWatchings} ${$t('media.watchings')}` }}
          </div>
        </div>
      </v-col>

      <v-col cols="6" sm="4">
        <div class="stat-tile rounded-xl pa-5 h-100">
          <div class="d-flex align-center justify-space-between mb-2">
            <span class="stat-lbl">{{ $t('profile.statsThisMonth') }}</span>
            <v-icon color="#FF528C" size="22">mdi-calendar-month-outline</v-icon>
          </div>
          <div class="stat-num">{{ statsLoading ? '—' : stats.monthDuration }}</div>
          <div class="text-caption opacity-65 mt-1">
            {{ statsLoading ? '' : `${stats.monthWatchings} ${$t('media.watchings')}` }}
          </div>
        </div>
      </v-col>

      <v-col cols="6" sm="4">
        <div class="stat-tile rounded-xl pa-5 h-100">
          <div class="d-flex align-center justify-space-between mb-2">
            <span class="stat-lbl">{{ $t('profile.statsThisYear') }}</span>
            <v-icon color="#3b82f6" size="22">mdi-calendar-blank-outline</v-icon>
          </div>
          <div class="stat-num">{{ statsLoading ? '—' : stats.yearDuration }}</div>
          <div class="text-caption opacity-65 mt-1">
            {{ statsLoading ? '' : `${stats.yearWatchings} ${$t('media.watchings')}` }}
          </div>
        </div>
      </v-col>
    </v-row>

    <v-row class="mb-8" dense>
      <v-col cols="6" sm="3">
        <div class="stat-tile rounded-xl pa-4">
          <v-icon color="#8C52FF" size="20" class="mb-2">mdi-movie-check-outline</v-icon>
          <div class="stat-num-sm">{{ statsLoading ? '—' : stats.moviesWatched }}</div>
          <div class="stat-lbl">{{ $t('profile.statsMoviesWatched') }}</div>
        </div>
      </v-col>
      <v-col cols="6" sm="3">
        <div class="stat-tile rounded-xl pa-4">
          <v-icon color="#8C52FF" size="20" class="mb-2">mdi-television-classic</v-icon>
          <div class="stat-num-sm">{{ statsLoading ? '—' : stats.seriesWatched }}</div>
          <div class="stat-lbl">{{ $t('profile.statsSeriesWatched') }}</div>
        </div>
      </v-col>
      <v-col cols="6" sm="3">
        <div class="stat-tile rounded-xl pa-4">
          <v-icon color="info" size="20" class="mb-2">mdi-play-circle-outline</v-icon>
          <div class="stat-num-sm">{{ statsLoading ? '—' : stats.watchingCount }}</div>
          <div class="stat-lbl">{{ $t('common.watching') }} · {{ stats.toWatchCount }} {{ $t('common.watch') }}</div>
        </div>
      </v-col>
      <v-col cols="6" sm="3">
        <div class="stat-tile rounded-xl pa-4">
          <v-icon color="#fbbf24" size="20" class="mb-2">mdi-star</v-icon>
          <div class="stat-num-sm">{{ statsLoading ? '—' : stats.avgRating }}</div>
          <div class="stat-lbl">{{ $t('profile.statsAvgRating') }} ({{ stats.ratedCount }})</div>
        </div>
      </v-col>
    </v-row>

    <!-- Account & Security -->
    <v-card class="bento-card rounded-xl pa-6" elevation="0">
      <div class="d-flex align-center ga-3 mb-5">
        <div class="section-icon">
          <v-icon size="20" color="#8C52FF">mdi-shield-account-outline</v-icon>
        </div>
        <h2 class="text-h6 font-weight-bold">{{ $t('profile.accountSecurity') }}</h2>
      </div>

      <div class="account-rows">
        <div class="account-row">
          <div>
            <div class="row-label">{{ $t('auth.username') }}</div>
            <div class="row-value">{{ authStore.user?.pseudo }}</div>
          </div>
          <v-btn
            variant="tonal"
            color="#8C52FF"
            rounded="pill"
            size="small"
            class="text-none font-weight-semibold"
            @click="dialogPseudo = true"
          >
            {{ $t('profile.editBtn') }}
          </v-btn>
        </div>

        <div class="account-row">
          <div>
            <div class="row-label">{{ $t('auth.email') }}</div>
            <div class="row-value">{{ authStore.user?.mail }}</div>
          </div>
          <v-btn
            variant="tonal"
            color="#8C52FF"
            rounded="pill"
            size="small"
            class="text-none font-weight-semibold"
            @click="dialogEmail = true"
          >
            {{ $t('profile.editBtn') }}
          </v-btn>
        </div>

        <div class="account-row">
          <div>
            <div class="row-label">{{ $t('auth.password') }}</div>
            <div class="row-value">••••••••••••</div>
          </div>
          <v-btn
            variant="tonal"
            color="#8C52FF"
            rounded="pill"
            size="small"
            class="text-none font-weight-semibold"
            @click="dialogPass = true"
          >
            {{ $t('profile.editBtn') }}
          </v-btn>
        </div>
      </div>
    </v-card>

    <!-- Edit Username Dialog -->
    <v-dialog v-model="dialogPseudo" max-width="420">
      <v-card class="pa-6 rounded-xl">
        <h3 class="text-h6 font-weight-bold mb-4">{{ $t('profile.editUsername') }}</h3>
        <v-alert v-if="errorMessage" type="error" variant="tonal" density="compact" class="mb-4">
          {{ errorMessage }}
        </v-alert>
        <v-text-field
          v-model="tempPseudo"
          :label="$t('profile.newUsername')"
          variant="outlined"
          rounded="lg"
          type="text"
        />
        <v-card-actions class="px-0 pt-2">
          <v-spacer />
          <v-btn variant="text" rounded="pill" @click="closeDialogs">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="#8C52FF" variant="flat" rounded="pill" class="px-5" @click="savePseudo">
            {{ $t('common.validate') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Edit Email Dialog -->
    <v-dialog v-model="dialogEmail" max-width="420">
      <v-card class="pa-6 rounded-xl">
        <h3 class="text-h6 font-weight-bold mb-4">{{ $t('profile.editEmail') }}</h3>
        <v-alert v-if="errorMessage" type="error" variant="tonal" density="compact" class="mb-4">
          {{ errorMessage }}
        </v-alert>
        <v-text-field
          v-model="tempEmail"
          :label="$t('profile.newEmail')"
          variant="outlined"
          rounded="lg"
          type="email"
          :rules="emailRules"
          class="mb-2"
        />
        <v-text-field
          v-model="tempOldPass"
          :label="$t('auth.password')"
          type="password"
          variant="outlined"
          rounded="lg"
          @keydown.enter.prevent="saveEmail"
        />
        <v-card-actions class="px-0 pt-2">
          <v-spacer />
          <v-btn variant="text" rounded="pill" @click="closeDialogs">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="#8C52FF" variant="flat" rounded="pill" class="px-5" @click="saveEmail">
            {{ $t('common.validate') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Edit Password Dialog -->
    <v-dialog v-model="dialogPass" max-width="420">
      <v-card class="pa-6 rounded-xl">
        <h3 class="text-h6 font-weight-bold mb-4">{{ $t('profile.editPassword') }}</h3>
        <v-alert v-if="errorMessage" type="error" variant="tonal" density="compact" class="mb-4">
          {{ errorMessage }}
        </v-alert>
        <v-text-field
          v-model="tempOldPass"
          :label="$t('profile.oldPassword')"
          type="password"
          variant="outlined"
          rounded="lg"
          class="mb-2"
          @keydown.enter.prevent="newPasswordFocus"
        />
        <v-text-field
          v-model="tempPass"
          :label="$t('profile.newPassword')"
          type="password"
          variant="outlined"
          rounded="lg"
          ref="newPassword"
          class="mb-2"
          @keydown.enter.prevent="newPasswordConfirmFocus"
          :rules="passwordRules"
        />
        <v-text-field
          v-model="tempPassConfirm"
          :label="$t('profile.confirmPassword')"
          type="password"
          variant="outlined"
          rounded="lg"
          ref="newPasswordConfirm"
          @keydown.enter.prevent="savePass"
        />
        <v-card-actions class="px-0 pt-2">
          <v-spacer />
          <v-btn variant="text" rounded="pill" @click="closeDialogs">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="#8C52FF" variant="flat" rounded="pill" class="px-5" @click="savePass">
            {{ $t('common.validate') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>

  <v-snackbar v-model="snackbar" timeout="3000" color="success" variant="flat" rounded="pill">
    {{ snackbarText }}
  </v-snackbar>
</template>

<style scoped>
.profil-container {
  max-width: 1120px;
}

.profile-hero-card {
  position: relative;
  overflow: hidden;
  background: var(--app-surface);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .profile-hero-card {
  border-color: rgba(0, 0, 0, 0.08);
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.05);
}

.profile-hero-glow {
  position: absolute;
  top: -80px;
  right: -60px;
  width: 320px;
  height: 320px;
  background: radial-gradient(circle, rgba(140, 82, 255, 0.25) 0%, transparent 70%);
  pointer-events: none;
}

.profile-hero-content {
  position: relative;
  z-index: 1;
}

.avatar-circle {
  position: relative;
  width: 76px;
  height: 76px;
  border-radius: 50%;
  background: linear-gradient(135deg, #8C52FF, #5e2ced);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
  font-weight: 800;
  color: #ffffff;
  flex-shrink: 0;
  box-shadow: 0 8px 24px rgba(140, 82, 255, 0.35);
}

.profile-holiday-hat {
  position: absolute;
  top: -27px;
  left: -1px;
  width: 76px;
  height: 50px;
  pointer-events: none;
  transform: rotate(-10deg);
  filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.42));
}

.holiday-pseudo-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(125, 211, 252, 0.36);
  color: #e0f2fe;
}

.holiday-snowflake-icon {
  color: #7dd3fc !important;
}

:root[data-theme='light'] .holiday-pseudo-badge {
  background: rgba(2, 132, 199, 0.1);
  border-color: rgba(2, 132, 199, 0.28);
  color: #0369a1;
}

:root[data-theme='light'] .holiday-snowflake-icon {
  color: #0284c7 !important;
}

.info-pill {
  display: inline-flex;
  align-items: center;
  padding: 4px 11px;
  border-radius: 999px;
  font-size: 0.76rem;
  font-weight: 500;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

:root[data-theme='light'] .info-pill {
  background: rgba(0, 0, 0, 0.04);
  border-color: rgba(0, 0, 0, 0.08);
}

.bento-card,
.stat-tile {
  background: var(--app-surface);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .bento-card,
:root[data-theme='light'] .stat-tile {
  border-color: rgba(0, 0, 0, 0.08);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.04) !important;
}

.stat-highlight {
  border-color: rgba(140, 82, 255, 0.35);
  background: linear-gradient(135deg, rgba(140, 82, 255, 0.12) 0%, var(--app-surface) 70%);
}

.stat-num {
  font-size: 1.75rem;
  font-weight: 800;
  line-height: 1.15;
}

.stat-num-sm {
  font-size: 1.45rem;
  font-weight: 800;
  line-height: 1.15;
}

.stat-lbl {
  font-size: 0.8rem;
  opacity: 0.68;
}

.section-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: rgba(140, 82, 255, 0.14);
  display: flex;
  align-items: center;
  justify-content: center;
}

.account-rows {
  display: flex;
  flex-direction: column;
}

.account-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
}

:root[data-theme='light'] .account-row {
  border-bottom-color: rgba(0, 0, 0, 0.07);
}

.account-row:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.row-label {
  font-size: 0.78rem;
  opacity: 0.6;
  margin-bottom: 2px;
}

.row-value {
  font-size: 0.95rem;
  font-weight: 600;
}
</style>
