<script setup>
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import apiClient from '../api/client';
import { getApiErrorMessage } from '../utils/apiError';
import router from '../router';
import i18n from '../i18n';
import SantaHat from '../components/SantaHat.vue';
import ShareCardDialog from '../components/ShareCardDialog.vue';
import TopTenSection from '../components/TopTenSection.vue';
import { isHolidayActive } from '../utils/holidayTheme';

const route = useRoute();
const authStore = useAuthStore();
const { t, locale } = useI18n();
const dialogShareStats = ref(false);
const shareInitialPeriod = ref('all');

// Detailed User Stats
const statsLoading = ref(true);
const userMovies = ref([]);
const userSeries = ref([]);
const favoritePeople = ref([]);
const userTops = ref({ global: [], movie: [], serie: [] });

const fetchStats = async () => {
  statsLoading.value = true;
  try {
    const [mRes, sRes, pRes] = await Promise.all([
      apiClient.get('/user/movies'),
      apiClient.get('/user/series'),
      apiClient.get('/user/favorite-people').catch(() => ({ data: [] }))
    ]);
    userMovies.value = mRes.data || [];
    userSeries.value = sRes.data || [];
    favoritePeople.value = (pRes.data || []).sort((a, b) => {
      const tA = a.dateAdded ? new Date(a.dateAdded).getTime() : 0;
      const tB = b.dateAdded ? new Date(b.dateAdded).getTime() : 0;
      return tB - tA;
    });
  } catch (e) {
    console.error('Error loading stats:', e);
  } finally {
    statsLoading.value = false;
  }
};

const formatDuration = (totalMinutes) => {
  if (!totalMinutes || totalMinutes <= 0) return '0h';
  const hours = Math.floor(totalMinutes / 60);
  if (hours >= 48) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    const dayUnit = locale.value === 'en' ? 'd' : 'j';
    return `${hours}h (${days}${dayUnit}${remHours > 0 ? `${remHours}h` : ''})`;
  }
  const mins = totalMinutes % 60;
  return hours > 0 ? `${hours}h${String(mins).padStart(2, '0')}` : `${mins}min`;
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

const visualStats = computed(() => {
  const now = new Date();
  const months = [];
  const monthIndexByKey = new Map();

  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const shortRaw = d.toLocaleDateString(locale.value, { month: 'short' }).replace('.', '');
    const fullRaw = d.toLocaleDateString(locale.value, { month: 'long', year: 'numeric' });
    const entry = {
      key,
      shortLabel: shortRaw.charAt(0).toUpperCase() + shortRaw.slice(1, 3),
      fullLabel: fullRaw.charAt(0).toUpperCase() + fullRaw.slice(1),
      count: 0,
      minutes: 0,
      isCurrent: i === 0
    };
    monthIndexByKey.set(key, months.length);
    months.push(entry);
  }

  const addDatedWatch = (dateStr, durMin) => {
    if (!dateStr) return;
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime()) || d.getFullYear() <= 1970) return;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const idx = monthIndexByKey.get(key);
    if (idx !== undefined) {
      months[idx].count += 1;
      months[idx].minutes += durMin || 0;
    }
  };

  userMovies.value
    .filter(i => i.status === 'WATCHED')
    .forEach(item => {
      const dur = item.movie?.duration || 0;
      addDatedWatch(item.dateViewed, dur);
      (item.watchHistories || []).forEach(h => addDatedWatch(h.dateViewed, dur));
    });

  userSeries.value
    .filter(i => i.status === 'WATCHED')
    .forEach(item => {
      const dur = item.serie?.duration || 0;
      addDatedWatch(item.dateViewed, dur);
      (item.watchHistories || []).forEach(h => addDatedWatch(h.dateViewed, dur));
    });

  const maxMonthCount = Math.max(...months.map(m => m.count), 0);
  const totalLast12Months = months.reduce((acc, m) => acc + m.count, 0);
  const monthlyActivity = months.map(m => ({
    ...m,
    durationText: formatDuration(m.minutes),
    heightPct: maxMonthCount > 0 ? Math.round((m.count / maxMonthCount) * 100) : 0,
    isPeak: maxMonthCount > 0 && m.count === maxMonthCount
  }));

  // Rating distribution (1 to 10)
  const allItems = [...userMovies.value, ...userSeries.value];
  const ratingCounts = Array.from({ length: 10 }, (_, idx) => ({
    score: idx + 1,
    count: 0
  }));
  let totalRated = 0;
  allItems.forEach(item => {
    const r = Math.round(Number(item.rating));
    if (r >= 1 && r <= 10) {
      ratingCounts[r - 1].count += 1;
      totalRated += 1;
    }
  });
  const maxRatingCount = Math.max(...ratingCounts.map(r => r.count), 0);
  const ratingDistribution = ratingCounts.map(r => ({
    ...r,
    pct: totalRated > 0 ? Math.round((r.count / totalRated) * 100) : 0,
    heightPct: maxRatingCount > 0 ? Math.round((r.count / maxRatingCount) * 100) : 0,
    isPeak: maxRatingCount > 0 && r.count === maxRatingCount
  }));

  // Library breakdown (movies vs series & statuses)
  const moviesCount = userMovies.value.length;
  const seriesCount = userSeries.value.length;
  const totalItems = moviesCount + seriesCount;
  const watchedTotal = allItems.filter(i => i.status === 'WATCHED').length;
  const watchingTotal = allItems.filter(i => i.status === 'WATCHING').length;
  const toWatchTotal = allItems.filter(i => i.status === 'TO_WATCH').length;
  const droppedTotal = allItems.filter(i => i.status === 'DROPPED').length;

  const pct = (n) => (totalItems > 0 ? Math.round((n / totalItems) * 100) : 0);

  return {
    monthlyActivity,
    totalLast12Months,
    ratingDistribution,
    totalRated,
    totalItems,
    moviesCount,
    seriesCount,
    moviesPct: pct(moviesCount),
    seriesPct: totalItems > 0 ? 100 - pct(moviesCount) : 0,
    statuses: [
      { key: 'WATCHED', label: t('common.watched'), count: watchedTotal, pct: pct(watchedTotal), color: '#22c55e' },
      { key: 'WATCHING', label: t('common.watching'), count: watchingTotal, pct: pct(watchingTotal), color: '#3b82f6' },
      { key: 'TO_WATCH', label: t('common.watch'), count: toWatchTotal, pct: pct(toWatchTotal), color: '#f59e0b' },
      { key: 'DROPPED', label: t('common.dropped'), count: droppedTotal, pct: pct(droppedTotal), color: '#ef4444' }
    ]
  };
});

const shareStatsData = computed(() => ({
  pseudo: authStore.user?.pseudo || '',
  userMovies: userMovies.value,
  userSeries: userSeries.value,
  favoriteArtistsCount: favoritePeople.value.length,
  topGlobal: userTops.value.global
}));

const openShareStats = (period = 'all') => {
  shareInitialPeriod.value = period;
  dialogShareStats.value = true;
};

onMounted(async () => {
  await fetchStats();
  if (route.query.share === 'year') {
    openShareStats('year');
    router.replace({ path: '/profil' });
  }
});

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
            prepend-icon="mdi-calendar-month-outline"
            class="text-none font-weight-semibold px-5"
            @click="router.push('/calendar')"
          >
            {{ $t('header.calendar') }}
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
    <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-4">
      <h2 class="text-h6 font-weight-bold d-flex align-center ga-2 mb-0">
        <v-icon color="#8C52FF" size="22">mdi-chart-bar</v-icon>
        {{ $t('profile.statsTitle') }}
      </h2>

      <v-btn
        v-if="!statsLoading"
        color="#8C52FF"
        variant="tonal"
        rounded="pill"
        size="small"
        prepend-icon="mdi-share-variant-outline"
        class="text-none font-weight-semibold px-4"
        @click="openShareStats('all')"
      >
        {{ $t('share.shareMyStats') }}
      </v-btn>
    </div>

    <v-row class="mb-4" dense>
      <v-col cols="12" sm="4">
        <div class="stat-tile stat-highlight rounded-xl pa-5 h-100">
          <div class="d-flex align-center justify-space-between mb-2">
            <span class="stat-lbl">{{ $t('profile.statsWatchTime') }}</span>
            <v-icon color="#8C52FF" size="22">mdi-clock-outline</v-icon>
          </div>
          <div class="stat-num">{{ statsLoading ? '—' : stats.totalDuration }}</div>
          <div class="text-caption opacity-65 mt-1">
            {{ statsLoading ? '' : `${stats.totalWatchings} ${$t('media.watchings', stats.totalWatchings)}` }}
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
            {{ statsLoading ? '' : `${stats.monthWatchings} ${$t('media.watchings', stats.monthWatchings)}` }}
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
            {{ statsLoading ? '' : `${stats.yearWatchings} ${$t('media.watchings', stats.yearWatchings)}` }}
          </div>
        </div>
      </v-col>
    </v-row>

    <v-row class="mb-8" dense>
      <v-col cols="6" sm="3">
        <div class="stat-tile rounded-xl pa-4">
          <v-icon color="#8C52FF" size="20" class="mb-2">mdi-movie-check-outline</v-icon>
          <div class="stat-num-sm">{{ statsLoading ? '—' : stats.moviesWatched }}</div>
          <div class="stat-lbl">{{ $t('profile.statsMoviesWatched', stats.moviesWatched) }}</div>
        </div>
      </v-col>
      <v-col cols="6" sm="3">
        <div class="stat-tile rounded-xl pa-4">
          <v-icon color="#8C52FF" size="20" class="mb-2">mdi-television-classic</v-icon>
          <div class="stat-num-sm">{{ statsLoading ? '—' : stats.seriesWatched }}</div>
          <div class="stat-lbl">{{ $t('profile.statsSeriesWatched', stats.seriesWatched) }}</div>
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

    <!-- Visual Statistics Charts -->
    <template v-if="!statsLoading && visualStats.totalItems > 0">
      <v-row class="mb-4" dense>
        <!-- Monthly Watch Activity (Last 12 Months) -->
        <v-col cols="12" md="7">
          <v-card class="bento-card rounded-xl pa-5 h-100" elevation="0">
            <div class="d-flex align-center justify-space-between ga-2 mb-5">
              <div>
                <h3 class="text-subtitle-1 font-weight-bold d-flex align-center ga-2 mb-0">
                  <v-icon size="18" color="#8C52FF">mdi-chart-timeline-variant</v-icon>
                  {{ $t('profile.chartMonthlyTitle') }}
                </h3>
                <span class="text-caption opacity-60">
                  {{ visualStats.totalLast12Months }} {{ $t('media.watchings', visualStats.totalLast12Months) }}
                </span>
              </div>
              <span class="chart-range-pill">{{ $t('profile.chartLast12Months') }}</span>
            </div>

            <div v-if="visualStats.totalLast12Months > 0" class="bar-chart">
              <div
                v-for="m in visualStats.monthlyActivity"
                :key="m.key"
                class="bar-col card-tooltip"
                :data-tooltip="`${m.fullLabel} · ${m.count} ${$t('media.watchings', m.count)}${m.minutes > 0 ? ` (${m.durationText})` : ''}`"
              >
                <span class="bar-value" :class="{ 'bar-value-zero': m.count === 0 }">
                  {{ m.count > 0 ? m.count : '' }}
                </span>
                <div class="bar-track">
                  <div
                    v-if="m.count > 0"
                    class="bar-fill bar-fill-activity"
                    :class="{
                      'bar-fill-peak': m.isPeak,
                      'bar-fill-current': m.isCurrent && !m.isPeak
                    }"
                    :style="{ height: `${Math.max(10, m.heightPct)}%` }"
                  ></div>
                </div>
                <span class="bar-label" :class="{ 'bar-label-current': m.isCurrent }">
                  {{ m.shortLabel }}
                </span>
              </div>
            </div>
            <p v-else class="text-body-2 opacity-60 text-center py-8 mb-0">
              {{ $t('profile.chartNoMonthlyData') }}
            </p>
          </v-card>
        </v-col>

        <!-- Rating Distribution (1 - 10) -->
        <v-col cols="12" md="5">
          <v-card class="bento-card rounded-xl pa-5 h-100" elevation="0">
            <div class="d-flex align-center justify-space-between ga-2 mb-5">
              <div>
                <h3 class="text-subtitle-1 font-weight-bold d-flex align-center ga-2 mb-0">
                  <v-icon size="18" class="rating-chart-icon">mdi-star-half-full</v-icon>
                  {{ $t('profile.chartRatingsTitle') }}
                </h3>
                <span class="text-caption opacity-60">
                  {{ $t('profile.statsAvgRating') }} : {{ stats.avgRating }}/10
                </span>
              </div>
              <span class="chart-range-pill">{{ visualStats.totalRated }}</span>
            </div>

            <div v-if="visualStats.totalRated > 0" class="bar-chart bar-chart-ratings">
              <div
                v-for="r in visualStats.ratingDistribution"
                :key="r.score"
                class="bar-col card-tooltip"
                :data-tooltip="`${r.score}/10 · ${r.count} (${r.pct}%)`"
              >
                <span class="bar-value" :class="{ 'bar-value-zero': r.count === 0 }">
                  {{ r.count > 0 ? r.count : '' }}
                </span>
                <div class="bar-track">
                  <div
                    v-if="r.count > 0"
                    class="bar-fill bar-fill-rating"
                    :class="{ 'bar-fill-rating-peak': r.isPeak }"
                    :style="{ height: `${Math.max(10, r.heightPct)}%` }"
                  ></div>
                </div>
                <span class="bar-label">{{ r.score }}</span>
              </div>
            </div>
            <p v-else class="text-body-2 opacity-60 text-center py-8 mb-0">
              {{ $t('profile.chartNoRatingsData') }}
            </p>
          </v-card>
        </v-col>
      </v-row>

      <!-- Library Breakdown (Movies vs Series & Statuses) -->
      <v-card class="bento-card rounded-xl pa-5 mb-8" elevation="0">
        <v-row align="center" dense>
          <v-col cols="12" md="5" class="pr-md-6 mb-4 mb-md-0">
            <div class="d-flex align-center justify-space-between mb-2">
              <span class="text-subtitle-2 font-weight-bold">{{ $t('profile.chartMediaSplit') }}</span>
              <span class="text-caption opacity-65">{{ visualStats.totalItems }}</span>
            </div>
            <div class="segmented-bar mb-3">
              <div
                v-if="visualStats.moviesCount > 0"
                class="seg-part seg-movies card-tooltip"
                :style="{ width: `${visualStats.moviesPct}%` }"
                :data-tooltip="`${$t('common.movies')} · ${visualStats.moviesCount} (${visualStats.moviesPct}%)`"
              ></div>
              <div
                v-if="visualStats.seriesCount > 0"
                class="seg-part seg-series card-tooltip"
                :style="{ width: `${visualStats.seriesPct}%` }"
                :data-tooltip="`${$t('common.seriesPlural')} · ${visualStats.seriesCount} (${visualStats.seriesPct}%)`"
              ></div>
            </div>
            <div class="legend-row text-caption">
              <span class="legend-item">
                <span class="legend-dot seg-movies"></span>
                {{ $t('common.movies') }} <strong>{{ visualStats.moviesCount }}</strong>
                <span class="opacity-60">({{ visualStats.moviesPct }}%)</span>
              </span>
              <span class="legend-item">
                <span class="legend-dot seg-series"></span>
                {{ $t('common.seriesPlural') }} <strong>{{ visualStats.seriesCount }}</strong>
                <span class="opacity-60">({{ visualStats.seriesPct }}%)</span>
              </span>
            </div>
          </v-col>

          <v-col cols="12" md="7" class="pl-md-6 breakdown-divider">
            <div class="d-flex align-center justify-space-between mb-2">
              <span class="text-subtitle-2 font-weight-bold">{{ $t('profile.chartStatusSplit') }}</span>
            </div>
            <div class="segmented-bar mb-3">
              <div
                v-for="st in visualStats.statuses"
                :key="st.key"
                v-show="st.count > 0"
                class="seg-part card-tooltip"
                :style="{ width: `${st.pct}%`, backgroundColor: st.color }"
                :data-tooltip="`${st.label} · ${st.count} (${st.pct}%)`"
              ></div>
            </div>
            <div class="legend-row text-caption">
              <span v-for="st in visualStats.statuses" :key="`leg-${st.key}`" class="legend-item">
                <span class="legend-dot" :style="{ backgroundColor: st.color }"></span>
                {{ st.label }} <strong>{{ st.count }}</strong>
              </span>
            </div>
          </v-col>
        </v-row>
      </v-card>
    </template>

    <!-- Mes Top 10 (Global / Films / Séries) -->
    <TopTenSection
      :user-movies="userMovies"
      :user-series="userSeries"
      @tops-updated="userTops = $event"
    />

    <!-- Favorite Artists -->
    <v-card class="bento-card rounded-xl pa-6 mb-8" elevation="0">
      <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-5">
        <div class="d-flex align-center ga-3">
          <div class="section-icon section-icon-heart">
            <v-icon size="20" color="#FF528C">mdi-heart-outline</v-icon>
          </div>
          <div>
            <h2 class="text-h6 font-weight-bold d-flex align-center ga-2 mb-0">
              <span>{{ $t('profile.favoriteArtists') }}</span>
              <span v-if="!statsLoading && favoritePeople.length > 0" class="count-pill">
                {{ favoritePeople.length }}
              </span>
            </h2>
          </div>
        </div>

        <v-btn
          v-if="favoritePeople.length > 0"
          variant="tonal"
          color="#8C52FF"
          rounded="pill"
          size="small"
          append-icon="mdi-arrow-right"
          class="text-none font-weight-semibold"
          @click="router.push('/library?tab=people')"
        >
          {{ $t('profile.viewAllArtists') }}
        </v-btn>
      </div>

      <div v-if="statsLoading" class="d-flex flex-wrap ga-3">
        <v-skeleton-loader v-for="n in 4" :key="n" type="chip" width="150" />
      </div>

      <div v-else-if="favoritePeople.length > 0" class="fav-artists-grid">
        <button
          v-for="person in favoritePeople.slice(0, 12)"
          :key="person.personId"
          type="button"
          class="fav-artist-chip"
          @click="router.push(`/person/${person.personId}`)"
        >
          <img
            v-if="person.profilePath"
            :src="`https://image.tmdb.org/t/p/w185${person.profilePath}`"
            :alt="person.personName"
            width="42"
            height="42"
            loading="lazy"
            class="fav-artist-avatar"
          />
          <span v-else class="fav-artist-avatar fav-artist-avatar-fallback">
            <v-icon size="20" class="opacity-65">mdi-account-outline</v-icon>
          </span>
          <span class="fav-artist-name text-truncate">{{ person.personName }}</span>
          <v-icon size="15" class="fav-artist-chevron opacity-45">mdi-chevron-right</v-icon>
        </button>
      </div>

      <p v-else class="text-body-2 opacity-65 mb-0">
        {{ $t('profile.noFavoriteArtists') }}
      </p>
    </v-card>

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

  <ShareCardDialog
    v-model="dialogShareStats"
    mode="stats"
    :initial-period="shareInitialPeriod"
    :stats-data="shareStatsData"
  />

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

.chart-range-pill {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  opacity: 0.8;
}

:root[data-theme='light'] .chart-range-pill {
  background: rgba(0, 0, 0, 0.04);
  border-color: rgba(0, 0, 0, 0.08);
}

.bar-chart {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 6px;
  align-items: end;
  height: 175px;
  padding-top: 6px;
}

.bar-chart-ratings {
  grid-template-columns: repeat(10, minmax(0, 1fr));
  gap: 6px;
}

.bar-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 100%;
  cursor: default;
}

.bar-value {
  font-size: 0.68rem;
  font-weight: 700;
  opacity: 0.75;
  height: 16px;
  line-height: 16px;
  margin-bottom: 4px;
}

.bar-value-zero {
  opacity: 0;
}

.bar-track {
  flex: 1;
  width: 100%;
  max-width: 28px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(255, 255, 255, 0.04);
  border-radius: 8px;
  overflow: hidden;
}

:root[data-theme='light'] .bar-track {
  background: rgba(0, 0, 0, 0.045);
}

.bar-fill {
  width: 100%;
  border-radius: 7px 7px 3px 3px;
  transition: height 0.45s cubic-bezier(0.22, 1, 0.36, 1), filter 0.18s ease;
}

.bar-col:hover .bar-fill {
  filter: brightness(1.18);
}

.bar-fill-activity {
  background: linear-gradient(180deg, #a78bfa 0%, #7030F0 100%);
}

.bar-fill-current {
  background: linear-gradient(180deg, #c4b5fd 0%, #8C52FF 100%);
}

.bar-fill-peak {
  background: linear-gradient(180deg, #f472b6 0%, #8C52FF 100%);
}

.rating-chart-icon {
  color: #60a5fa;
}

.bar-fill-rating {
  background: linear-gradient(180deg, #60a5fa 0%, #4f46e5 100%);
}

.bar-fill-rating-peak {
  background: linear-gradient(180deg, #38bdf8 0%, #4338ca 100%);
  box-shadow: 0 0 12px rgba(56, 189, 248, 0.28);
}

.bar-label {
  font-size: 0.68rem;
  font-weight: 600;
  opacity: 0.62;
  margin-top: 7px;
  white-space: nowrap;
}

.bar-label-current {
  opacity: 1;
  color: #c4a7ff;
  font-weight: 700;
}

:root[data-theme='light'] .bar-label-current {
  color: #6d28d9;
}

.segmented-bar {
  display: flex;
  width: 100%;
  height: 11px;
  border-radius: 999px;
  overflow: hidden;
  gap: 2px;
  background: rgba(255, 255, 255, 0.06);
}

:root[data-theme='light'] .segmented-bar {
  background: rgba(0, 0, 0, 0.06);
}

.seg-part {
  height: 100%;
  min-width: 6px;
  transition: width 0.4s ease, filter 0.15s ease;
}

.seg-part:hover {
  filter: brightness(1.15);
}

.seg-movies {
  background: #3b82f6;
}

.seg-series {
  background: #8C52FF;
}

.legend-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 18px;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}

.legend-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  display: inline-block;
  flex-shrink: 0;
}

@media (min-width: 960px) {
  .breakdown-divider {
    border-left: 1px solid rgba(255, 255, 255, 0.08);
  }
  :root[data-theme='light'] .breakdown-divider {
    border-left-color: rgba(0, 0, 0, 0.08);
  }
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

.section-icon-heart {
  background: rgba(255, 82, 140, 0.14);
}

.count-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 0.74rem;
  font-weight: 700;
  background: rgba(140, 82, 255, 0.16);
  border: 1px solid rgba(140, 82, 255, 0.3);
  color: #c4a7ff;
}

:root[data-theme='light'] .count-pill {
  color: #6d28d9;
}

.fav-artists-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 10px;
}

.fav-artist-chip {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 7px 12px 7px 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: inherit;
  cursor: pointer;
  text-align: left;
  min-width: 0;
  transition: transform 0.18s ease, background 0.18s ease, border-color 0.18s ease;
}

:root[data-theme='light'] .fav-artist-chip {
  background: rgba(0, 0, 0, 0.03);
  border-color: rgba(0, 0, 0, 0.08);
}

.fav-artist-chip:hover {
  transform: translateY(-2px);
  background: rgba(140, 82, 255, 0.1);
  border-color: rgba(140, 82, 255, 0.45);
}

.fav-artist-avatar {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  object-fit: cover;
  object-position: center 20%;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.07);
}

.fav-artist-avatar-fallback {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.fav-artist-name {
  flex: 1;
  font-size: 0.88rem;
  font-weight: 600;
}

.fav-artist-chevron {
  flex-shrink: 0;
  transition: transform 0.18s ease, opacity 0.18s ease;
}

.fav-artist-chip:hover .fav-artist-chevron {
  transform: translateX(2px);
  opacity: 0.9 !important;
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
