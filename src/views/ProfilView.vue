<script setup>
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import apiClient from '../api/client';
import router from '../router';
import i18n from '../i18n';
import SantaHat from '../components/SantaHat.vue';
import ShareCardDialog from '../components/ShareCardDialog.vue';
import TopTenSection from '../components/TopTenSection.vue';
import SagasSection from '../components/SagasSection.vue';
import FriendsSection from '../components/FriendsSection.vue';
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
const insightsLoading = ref(true);
const topGenres = ref([]);
const topDirectors = ref([]);
const myPublicProfile = ref({ publicProfile: false, username: '' });
const hoveredMonthIdx = ref(null);

const fetchPublicSettings = async () => {
  try {
    const pubRes = await apiClient.get('/user/profile-settings');
    if (pubRes.data) {
      myPublicProfile.value = {
        publicProfile: !!pubRes.data.publicProfile,
        username: pubRes.data.username || pubRes.data.profileCode || ''
      };
    }
  } catch {
    // Non-blocking
  }
};

const fetchInsights = async () => {
  insightsLoading.value = true;
  try {
    const insRes = await apiClient.get('/user/stats/insights');
    topGenres.value = insRes.data?.topGenres || [];
    topDirectors.value = insRes.data?.topDirectors || [];
  } catch {
    topGenres.value = [];
    topDirectors.value = [];
  } finally {
    insightsLoading.value = false;
  }
};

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

const formatRating = (val) => {
  const num = Number(val);
  if (!num) return '';
  return Number.isInteger(num) ? `${num}` : num.toFixed(1).replace('.', ',');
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
  let moviesMinutes = 0;
  let seriesMinutes = 0;
  let monthMinutes = 0;
  let monthMoviesMinutes = 0;
  let monthSeriesMinutes = 0;
  let yearMinutes = 0;
  let yearMoviesMinutes = 0;
  let yearSeriesMinutes = 0;
  let totalWatchings = 0;
  let monthWatchings = 0;
  let yearWatchings = 0;

  const recordWatch = (dateStr, durationMin, type) => {
    totalWatchings += 1;
    totalMinutes += durationMin;
    if (type === 'movie') moviesMinutes += durationMin;
    else if (type === 'serie') seriesMinutes += durationMin;
    if (!dateStr) return;
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime()) || d.getFullYear() <= 1970) return;
    if (isSameYear(d)) {
      yearWatchings += 1;
      yearMinutes += durationMin;
      if (type === 'movie') yearMoviesMinutes += durationMin;
      else if (type === 'serie') yearSeriesMinutes += durationMin;
    }
    if (isSameMonth(d)) {
      monthWatchings += 1;
      monthMinutes += durationMin;
      if (type === 'movie') monthMoviesMinutes += durationMin;
      else if (type === 'serie') monthSeriesMinutes += durationMin;
    }
  };

  watchedMovies.forEach(item => {
    const dur = item.movie?.duration || 0;
    recordWatch(item.dateViewed, dur, 'movie');
    (item.watchHistories || []).forEach(h => recordWatch(h.dateViewed, dur, 'movie'));
  });

  watchedSeries.forEach(item => {
    const dur = item.effectiveDuration > 0 ? item.effectiveDuration : (item.serie?.duration || 0);
    recordWatch(item.dateViewed, dur, 'serie');
    (item.watchHistories || []).forEach(h => recordWatch(h.dateViewed, dur, 'serie'));
  });

  // Ongoing (WATCHING) series: only checked episodes count
  userSeries.value
    .filter(i => i.status === 'WATCHING')
    .forEach(item => {
      const partial = Number(item.effectiveDuration) || 0;
      if (partial > 0) {
        totalMinutes += partial;
        seriesMinutes += partial;
      }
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
    moviesMinutes,
    seriesMinutes,
    monthMoviesMinutes,
    monthSeriesMinutes,
    yearMoviesMinutes,
    yearSeriesMinutes,
    totalDuration: formatDuration(totalMinutes),
    moviesDuration: formatDuration(moviesMinutes),
    seriesDuration: formatDuration(seriesMinutes),
    monthDuration: formatDuration(monthMinutes),
    monthMoviesDuration: formatDuration(monthMoviesMinutes),
    monthSeriesDuration: formatDuration(monthSeriesMinutes),
    yearDuration: formatDuration(yearMinutes),
    yearMoviesDuration: formatDuration(yearMoviesMinutes),
    yearSeriesDuration: formatDuration(yearSeriesMinutes),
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
      const dur = item.effectiveDuration > 0 ? item.effectiveDuration : (item.serie?.duration || 0);
      addDatedWatch(item.dateViewed, dur);
      (item.watchHistories || []).forEach(h => addDatedWatch(h.dateViewed, dur));
    });

  const maxMonthCount = Math.max(...months.map(m => m.count), 0);
  const totalLast12Months = months.reduce((acc, m) => acc + m.count, 0);
  const monthlyActivity = months.map(m => ({
    ...m,
    durationText: formatDuration(m.minutes),
    isPeak: maxMonthCount > 0 && m.count === maxMonthCount
  }));
  const peakMonth = monthlyActivity.find(m => m.isPeak) || null;

  // Build smooth SVG area spline geometry (viewBox 0 0 480 140)
  const svgW = 480;
  const padX = 18;
  const topY = 18;
  const baseY = 122;
  const usableW = svgW - padX * 2;
  const usableH = baseY - topY;
  const denom = Math.max(maxMonthCount, 1);

  const splinePoints = monthlyActivity.map((m, idx) => ({
    ...m,
    idx,
    x: Math.round((padX + (idx / 11) * usableW) * 10) / 10,
    y: Math.round((baseY - (m.count / denom) * usableH) * 10) / 10
  }));

  let linePath = '';
  let areaPath = '';
  if (splinePoints.length > 0) {
    linePath = `M ${splinePoints[0].x} ${splinePoints[0].y}`;
    for (let i = 0; i < splinePoints.length - 1; i++) {
      const p0 = splinePoints[i];
      const p1 = splinePoints[i + 1];
      const midX = ((p0.x + p1.x) / 2).toFixed(1);
      linePath += ` C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    const last = splinePoints[splinePoints.length - 1];
    areaPath = `${linePath} L ${last.x} ${baseY} L ${splinePoints[0].x} ${baseY} Z`;
  }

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
  const peakRating = ratingDistribution.find(r => r.isPeak) || null;

  // Library breakdown + SVG donut metrics
  const moviesCount = userMovies.value.length;
  const seriesCount = userSeries.value.length;
  const totalItems = moviesCount + seriesCount;
  const watchedTotal = allItems.filter(i => i.status === 'WATCHED').length;
  const watchingTotal = allItems.filter(i => i.status === 'WATCHING').length;
  const toWatchTotal = allItems.filter(i => i.status === 'TO_WATCH').length;
  const droppedTotal = allItems.filter(i => i.status === 'DROPPED').length;

  const pct = (n) => (totalItems > 0 ? Math.round((n / totalItems) * 100) : 0);
  const moviesPct = pct(moviesCount);
  const seriesPct = totalItems > 0 ? 100 - moviesPct : 0;

  const donutRadius = 32;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const moviesDash = (moviesPct / 100) * donutCircumference;

  return {
    monthlyActivity,
    splinePoints,
    linePath,
    areaPath,
    peakMonth,
    totalLast12Months,
    ratingDistribution,
    peakRating,
    totalRated,
    totalItems,
    moviesCount,
    seriesCount,
    moviesPct,
    seriesPct,
    donutCircumference,
    moviesDash,
    statuses: [
      { key: 'WATCHED', label: t('common.watched'), count: watchedTotal, pct: pct(watchedTotal), color: '#22c55e' },
      { key: 'WATCHING', label: t('common.watching'), count: watchingTotal, pct: pct(watchingTotal), color: '#3b82f6' },
      { key: 'TO_WATCH', label: t('common.watch'), count: toWatchTotal, pct: pct(toWatchTotal), color: '#f59e0b' },
      { key: 'DROPPED', label: t('common.dropped'), count: droppedTotal, pct: pct(droppedTotal), color: '#ef4444' }
    ]
  };
});

const activeHoveredMonth = computed(() => {
  if (hoveredMonthIdx.value === null) return null;
  return visualStats.value.splinePoints[hoveredMonthIdx.value] || null;
});

const shareStatsData = computed(() => ({
  pseudo: authStore.user?.pseudo || '',
  username: myPublicProfile.value.username || authStore.user?.username || authStore.user?.profileCode || '',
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
  await Promise.all([fetchStats(), fetchPublicSettings()]);
  if (route.query.share === 'year') {
    openShareStats('year');
    router.replace({ path: '/profil' });
  }
  fetchInsights();
  if (route.hash === '#friends') {
    setTimeout(() => {
      document.getElementById('friends')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 150);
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
</script>

<template>
  <v-container class="profil-container py-8 py-md-10">
    <!-- Hero Identity Card -->
    <div class="profile-hero-card rounded-xl pa-6 pa-md-7 mb-8">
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
              <button
                v-if="myPublicProfile.username"
                type="button"
                class="handle-link-pill"
                @click="router.push(`/u/${myPublicProfile.username}`)"
              >
                <span>@{{ myPublicProfile.username }}</span>
                <v-icon size="13" class="ml-1 opacity-75">{{ myPublicProfile.publicProfile ? 'mdi-earth' : 'mdi-lock-outline' }}</v-icon>
              </button>
              <span v-if="isHolidayActive" class="holiday-pseudo-badge">
                <v-icon size="14" class="mr-1 holiday-snowflake-icon" aria-hidden="true">mdi-snowflake</v-icon>
                {{ $t('profile.holidayBadge') }}
              </span>
            </div>
            <div class="profile-meta-text mt-2">
              <span>{{ $t('profile.memberSince') }} {{ formatDate(authStore.user?.registrationDate) }}</span>
              <span class="meta-sep">·</span>
              <span>{{ $t('profile.lastLogin') }} {{ formatDate(authStore.user?.lastLoginDate) }}</span>
            </div>
          </div>
        </div>

        <div class="d-flex flex-wrap ga-2">
          <v-btn
            color="#8C52FF"
            variant="flat"
            rounded="pill"
            size="small"
            prepend-icon="mdi-bookmark-multiple-outline"
            class="text-none font-weight-semibold px-4"
            @click="router.push('/library')"
          >
            {{ $t('header.library') }}
          </v-btn>
          <v-btn
            color="#8C52FF"
            variant="tonal"
            rounded="pill"
            size="small"
            prepend-icon="mdi-calendar-month-outline"
            class="text-none font-weight-semibold px-4"
            @click="router.push('/calendar')"
          >
            {{ $t('header.calendar') }}
          </v-btn>
          <v-btn
            color="#8C52FF"
            variant="tonal"
            rounded="pill"
            size="small"
            prepend-icon="mdi-cog-outline"
            class="text-none font-weight-semibold px-4"
            @click="router.push('/settings')"
          >
            {{ $t('profile.settings') }}
          </v-btn>
        </div>
      </div>
    </div>

    <!-- Main Stats (Original Tile Layout) -->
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
          <div v-if="!statsLoading && (stats.moviesMinutes > 0 || stats.seriesMinutes > 0)" class="duration-split mt-2">
            <span class="duration-split-item">
              <v-icon size="13" class="duration-split-icon-movie">mdi-movie-outline</v-icon>
              <span>{{ stats.moviesDuration }}</span>
            </span>
            <span class="duration-split-sep">·</span>
            <span class="duration-split-item">
              <v-icon size="13" class="duration-split-icon-serie">mdi-television-classic</v-icon>
              <span>{{ stats.seriesDuration }}</span>
            </span>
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
          <div v-if="!statsLoading && (stats.monthMoviesMinutes > 0 || stats.monthSeriesMinutes > 0)" class="duration-split mt-2">
            <span class="duration-split-item">
              <v-icon size="13" class="duration-split-icon-movie">mdi-movie-outline</v-icon>
              <span>{{ stats.monthMoviesDuration }}</span>
            </span>
            <span class="duration-split-sep">·</span>
            <span class="duration-split-item">
              <v-icon size="13" class="duration-split-icon-serie">mdi-television-classic</v-icon>
              <span>{{ stats.monthSeriesDuration }}</span>
            </span>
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
          <div v-if="!statsLoading && (stats.yearMoviesMinutes > 0 || stats.yearSeriesMinutes > 0)" class="duration-split mt-2">
            <span class="duration-split-item">
              <v-icon size="13" class="duration-split-icon-movie">mdi-movie-outline</v-icon>
              <span>{{ stats.yearMoviesDuration }}</span>
            </span>
            <span class="duration-split-sep">·</span>
            <span class="duration-split-item">
              <v-icon size="13" class="duration-split-icon-serie">mdi-television-classic</v-icon>
              <span>{{ stats.yearSeriesDuration }}</span>
            </span>
          </div>
        </div>
      </v-col>
    </v-row>

    <v-row class="mb-6" dense>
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

    <!-- Visual Charts & Enriched Stats -->
    <template v-if="!statsLoading && visualStats.totalItems > 0">
      <v-row class="mb-4" dense>
        <!-- Monthly Activity: Smooth Area Spline Chart -->
        <v-col cols="12" md="7">
          <v-card class="bento-card rounded-xl pa-5 h-100" elevation="0">
            <div class="chart-card-head mb-3">
              <div>
                <h3 class="chart-card-title">{{ $t('profile.chartMonthlyTitle') }}</h3>
                <div class="chart-card-sub">
                  <template v-if="activeHoveredMonth">
                    <strong>{{ activeHoveredMonth.fullLabel }}</strong> · {{ activeHoveredMonth.count }} {{ $t('media.watchings', activeHoveredMonth.count) }}<template v-if="activeHoveredMonth.minutes > 0"> ({{ activeHoveredMonth.durationText }})</template>
                  </template>
                  <template v-else>
                    {{ visualStats.totalLast12Months }} {{ $t('media.watchings', visualStats.totalLast12Months) }} · {{ $t('profile.chartLast12Months') }}
                  </template>
                </div>
              </div>
              <span v-if="visualStats.peakMonth && visualStats.peakMonth.count > 0" class="peak-badge">
                {{ visualStats.peakMonth.shortLabel }} · {{ visualStats.peakMonth.count }}
              </span>
            </div>

            <div v-if="visualStats.totalLast12Months > 0" class="spline-wrap">
              <svg viewBox="0 0 480 132" class="spline-svg" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="activityAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" class="spline-grad-start" />
                    <stop offset="100%" class="spline-grad-end" />
                  </linearGradient>
                </defs>
                <!-- Subtle horizontal reference lines -->
                <line x1="18" y1="22" x2="462" y2="22" class="spline-grid" />
                <line x1="18" y1="72" x2="462" y2="72" class="spline-grid" />
                <line x1="18" y1="122" x2="462" y2="122" class="spline-base" />

                <path :d="visualStats.areaPath" fill="url(#activityAreaGrad)" />
                <path :d="visualStats.linePath" fill="none" class="spline-stroke" stroke-width="2.6" stroke-linecap="round" />

                <g v-for="pt in visualStats.splinePoints" :key="pt.key">
                  <circle
                    v-if="pt.count > 0 || hoveredMonthIdx === pt.idx"
                    :cx="pt.x"
                    :cy="pt.y"
                    :r="hoveredMonthIdx === pt.idx ? 5.5 : (pt.isPeak || pt.isCurrent ? 4.2 : 3)"
                    class="spline-dot"
                    :class="{ 'is-peak': pt.isPeak, 'is-hovered': hoveredMonthIdx === pt.idx }"
                  />
                  <rect
                    :x="pt.x - 18"
                    y="0"
                    width="36"
                    height="132"
                    fill="transparent"
                    class="spline-hit"
                    @mouseenter="hoveredMonthIdx = pt.idx"
                    @mouseleave="hoveredMonthIdx = null"
                  />
                </g>
              </svg>

              <div class="spline-labels">
                <span
                  v-for="pt in visualStats.splinePoints"
                  :key="`lbl-${pt.key}`"
                  class="spline-lbl"
                  :class="{ 'is-current': pt.isCurrent, 'is-hovered': hoveredMonthIdx === pt.idx }"
                >
                  {{ pt.shortLabel }}
                </span>
              </div>
            </div>
            <p v-else class="chart-empty">{{ $t('profile.chartNoMonthlyData') }}</p>
          </v-card>
        </v-col>

        <!-- Rating Distribution: Horizontal Breakdown (10 -> 1) -->
        <v-col cols="12" md="5">
          <v-card class="bento-card rounded-xl pa-5 h-100" elevation="0">
            <div class="chart-card-head mb-3">
              <div>
                <h3 class="chart-card-title">{{ $t('profile.chartRatingsTitle') }}</h3>
                <div class="chart-card-sub">
                  {{ visualStats.totalRated }} {{ $t('publicProfile.ratedWorks') }}
                </div>
              </div>
              <span v-if="visualStats.peakRating && visualStats.peakRating.count > 0" class="peak-badge">
                ★ {{ visualStats.peakRating.score }}/10
              </span>
            </div>

            <div v-if="visualStats.totalRated > 0" class="rating-h-list">
              <div
                v-for="r in [...visualStats.ratingDistribution].reverse()"
                :key="r.score"
                class="rating-h-row"
                :class="{ 'is-empty': r.count === 0, 'is-peak': r.isPeak }"
              >
                <span class="rating-h-score">{{ r.score }}</span>
                <div class="rating-h-track">
                  <div
                    v-if="r.count > 0"
                    class="rating-h-fill"
                    :class="{ 'is-peak': r.isPeak }"
                    :style="{ width: `${Math.max(4, r.heightPct)}%` }"
                  ></div>
                </div>
                <span class="rating-h-count">{{ r.count > 0 ? r.count : '—' }}</span>
                <span class="rating-h-pct">{{ r.count > 0 ? `${r.pct}%` : '' }}</span>
              </div>
            </div>
            <p v-else class="chart-empty">{{ $t('profile.chartNoRatingsData') }}</p>
          </v-card>
        </v-col>
      </v-row>

      <!-- Library Breakdown: SVG Donut + Status Chips -->
      <v-card class="bento-card rounded-xl pa-5 mb-4" elevation="0">
        <div class="library-split-wrap">
          <div class="donut-group">
            <div class="donut-box">
              <svg viewBox="0 0 80 80" class="donut-svg">
                <circle cx="40" cy="40" r="32" fill="none" class="donut-track" stroke-width="8" />
                <circle
                  v-if="visualStats.moviesCount > 0"
                  cx="40"
                  cy="40"
                  r="32"
                  fill="none"
                  class="donut-movies"
                  stroke-width="8"
                  stroke-linecap="round"
                  :stroke-dasharray="`${visualStats.moviesDash} ${visualStats.donutCircumference}`"
                  transform="rotate(-90 40 40)"
                />
              </svg>
              <div class="donut-center">
                <span class="donut-total">{{ visualStats.totalItems }}</span>
              </div>
            </div>
            <div class="donut-legend">
              <div class="donut-legend-title">{{ $t('profile.chartMediaSplit') }}</div>
              <div class="donut-legend-row">
                <span class="donut-dot is-movies"></span>
                <span>{{ $t('common.movies') }}</span>
                <strong>{{ visualStats.moviesCount }}</strong>
                <span class="opacity-55">({{ visualStats.moviesPct }}%)</span>
              </div>
              <div class="donut-legend-row">
                <span class="donut-dot is-series"></span>
                <span>{{ $t('common.seriesPlural') }}</span>
                <strong>{{ visualStats.seriesCount }}</strong>
                <span class="opacity-55">({{ visualStats.seriesPct }}%)</span>
              </div>
            </div>
          </div>

          <div class="status-split-box">
            <div class="donut-legend-title mb-3">{{ $t('profile.chartStatusSplit') }}</div>
            <div class="status-grid">
              <div v-for="st in visualStats.statuses" :key="st.key" class="status-mini-card">
                <div class="status-mini-top">
                  <span class="status-mini-dot" :style="{ backgroundColor: st.color }"></span>
                  <span class="status-mini-lbl">{{ st.label }}</span>
                  <strong class="status-mini-num">{{ st.count }}</strong>
                </div>
                <div class="status-mini-bar">
                  <div
                    v-if="st.count > 0"
                    class="status-mini-fill"
                    :style="{ width: `${Math.max(st.pct, 4)}%`, backgroundColor: st.color }"
                  ></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </v-card>

      <!-- Enriched Insights: Genres & Directors -->
      <v-row v-if="insightsLoading || topGenres.length > 0 || topDirectors.length > 0" class="mb-8" dense>
        <!-- Favorite Genres: Tinted-Fill Pill Bars -->
        <v-col cols="12" md="6">
          <v-card class="bento-card rounded-xl pa-5 h-100" elevation="0">
            <div class="chart-card-head mb-4">
              <h3 class="chart-card-title">{{ $t('profile.chartGenresTitle') }}</h3>
              <span v-if="!insightsLoading && topGenres.length > 0" class="chart-subtle-tag">
                {{ topGenres[0].name }}
              </span>
            </div>

            <div v-if="insightsLoading" class="d-flex flex-column" style="gap: 10px;">
              <v-skeleton-loader v-for="n in 4" :key="n" type="text" />
            </div>
            <div v-else-if="topGenres.length > 0" class="genre-pill-list">
              <div
                v-for="(g, idx) in topGenres"
                :key="g.id"
                class="genre-pill-row"
                :class="{ 'is-leader': idx === 0 }"
              >
                <div class="genre-pill-bg" :style="{ width: `${Math.max(g.barPct, 10)}%` }"></div>
                <div class="genre-pill-content">
                  <span class="genre-pill-name">{{ g.name }}</span>
                  <span class="genre-pill-values">
                    <strong>{{ g.count }}</strong>
                    <span class="genre-pill-pct">{{ g.pct }}%</span>
                  </span>
                </div>
              </div>
            </div>
            <p v-else class="chart-empty">{{ $t('profile.insightsEmpty') }}</p>
          </v-card>
        </v-col>

        <!-- Favorite Directors / Creators: Cinema Portrait Cards -->
        <v-col cols="12" md="6">
          <v-card class="bento-card rounded-xl pa-5 h-100" elevation="0">
            <div class="chart-card-head mb-4">
              <h3 class="chart-card-title">{{ $t('profile.chartDirectorsTitle') }}</h3>
            </div>

            <div v-if="insightsLoading" class="directors-card-grid">
              <v-skeleton-loader v-for="n in 4" :key="n" type="list-item-avatar" />
            </div>
            <div v-else-if="topDirectors.length > 0" class="directors-card-grid">
              <button
                v-for="dir in topDirectors"
                :key="dir.id"
                type="button"
                class="director-cinema-card"
                @click="router.push(`/person/${dir.id}`)"
              >
                <img
                  v-if="dir.profilePath"
                  :src="`https://image.tmdb.org/t/p/w185${dir.profilePath}`"
                  :alt="dir.name"
                  class="director-cinema-photo"
                  loading="lazy"
                />
                <span v-else class="director-cinema-photo director-cinema-fallback">
                  <v-icon size="20" class="opacity-55">mdi-account-outline</v-icon>
                </span>
                <div class="director-cinema-body">
                  <div class="director-cinema-name">{{ dir.name }}</div>
                  <div class="director-cinema-meta">
                    <span>{{ dir.count }} {{ $t('profile.worksWatched', dir.count) }}</span>
                    <span v-if="dir.avgRating > 0" class="director-cinema-star">
                      ★ {{ formatRating(dir.avgRating) }}
                    </span>
                  </div>
                </div>
              </button>
            </div>
            <p v-else class="chart-empty">{{ $t('profile.insightsEmpty') }}</p>
          </v-card>
        </v-col>
      </v-row>
    </template>

    <!-- Mes Top 10 (Global / Films / Séries) -->
    <TopTenSection
      :user-movies="userMovies"
      :user-series="userSeries"
      @tops-updated="userTops = $event"
    />

    <!-- Sagas entamées (aperçu compact) -->
    <SagasSection :compact="true" :defer="statsLoading || insightsLoading" />

    <!-- Amis -->
    <div id="friends">
      <FriendsSection :defer="statsLoading" />
    </div>

    <!-- Favorite Artists -->
    <v-card class="bento-card rounded-xl pa-6" elevation="0">
      <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-5">
        <div class="d-flex align-center ga-2">
          <h2 class="text-h6 font-weight-bold mb-0">{{ $t('profile.favoriteArtists') }}</h2>
          <span v-if="!statsLoading && favoritePeople.length > 0" class="count-tag">
            {{ favoritePeople.length }}
          </span>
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
            width="40"
            height="40"
            loading="lazy"
            class="fav-artist-avatar"
          />
          <span v-else class="fav-artist-avatar fav-artist-avatar-fallback">
            <v-icon size="18" class="opacity-60">mdi-account-outline</v-icon>
          </span>
          <span class="fav-artist-name text-truncate">{{ person.personName }}</span>
          <v-icon size="15" class="fav-artist-chevron opacity-40">mdi-chevron-right</v-icon>
        </button>
      </div>

      <p v-else class="text-body-2 opacity-65 mb-0">
        {{ $t('profile.noFavoriteArtists') }}
      </p>
    </v-card>
  </v-container>

  <ShareCardDialog
    v-model="dialogShareStats"
    mode="stats"
    :initial-period="shareInitialPeriod"
    :stats-data="shareStatsData"
  />
</template>

<style scoped>
.profil-container {
  max-width: 1120px;
}

.profile-hero-card {
  position: relative;
  overflow: visible;
  background: var(--app-surface);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .profile-hero-card {
  border-color: rgba(0, 0, 0, 0.08);
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.04);
}

.profile-hero-glow {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  overflow: hidden;
  pointer-events: none;
}

.profile-hero-glow::after {
  content: '';
  position: absolute;
  top: -80px;
  right: -60px;
  width: 280px;
  height: 280px;
  background: radial-gradient(circle, rgba(140, 82, 255, 0.16) 0%, transparent 70%);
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

.handle-link-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: inherit;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease;
}

:root[data-theme='light'] .handle-link-pill {
  background: rgba(15, 23, 42, 0.05);
  border-color: rgba(15, 23, 42, 0.1);
}

.handle-link-pill:hover {
  background: rgba(140, 82, 255, 0.16);
  border-color: rgba(140, 82, 255, 0.4);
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

.profile-meta-text {
  font-size: 0.8rem;
  opacity: 0.62;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.meta-sep {
  opacity: 0.5;
}

/* Original Main Stat Tiles */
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

.duration-split {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  font-size: 0.75rem;
  font-weight: 600;
  opacity: 0.85;
  font-variant-numeric: tabular-nums;
}

.duration-split-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.duration-split-sep {
  opacity: 0.45;
}

.duration-split-icon-movie {
  color: #8C52FF;
}

.duration-split-icon-serie {
  color: #FF528C;
}

:root[data-holiday='christmas'] .duration-split-icon-movie {
  color: #dc2626;
}

:root[data-holiday='christmas'] .duration-split-icon-serie {
  color: #16a34a;
}

/* Charts Shared Header */
.chart-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.chart-card-title {
  font-size: 0.98rem;
  font-weight: 700;
  margin: 0;
}

.chart-card-sub {
  font-size: 0.76rem;
  opacity: 0.6;
  margin-top: 2px;
}

.peak-badge {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(140, 82, 255, 0.16);
  color: #c4b5fd;
  white-space: nowrap;
}

:root[data-theme='light'] .peak-badge {
  color: #6d28d9;
}

.gold-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.74rem;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(251, 191, 36, 0.14);
  color: #fbbf24;
  white-space: nowrap;
}

:root[data-theme='light'] .gold-badge {
  color: #b45309;
}

.chart-subtle-tag {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  opacity: 0.85;
}

:root[data-theme='light'] .chart-subtle-tag {
  background: rgba(15, 23, 42, 0.06);
}

.chart-empty {
  font-size: 0.84rem;
  opacity: 0.55;
  text-align: center;
  padding: 32px 0;
  margin: 0;
}

/* Smooth Area Spline Chart */
.spline-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.spline-svg {
  width: 100%;
  height: 148px;
  overflow: visible;
}

.spline-grid {
  stroke: rgba(255, 255, 255, 0.07);
  stroke-dasharray: 3 4;
}

.spline-base {
  stroke: rgba(255, 255, 255, 0.12);
}

:root[data-theme='light'] .spline-grid {
  stroke: rgba(15, 23, 42, 0.08);
}

:root[data-theme='light'] .spline-base {
  stroke: rgba(15, 23, 42, 0.14);
}

.spline-grad-start {
  stop-color: #8C52FF;
  stop-opacity: 0.34;
}

.spline-grad-end {
  stop-color: #8C52FF;
  stop-opacity: 0.01;
}

.spline-stroke {
  stroke: #8C52FF;
}

.spline-dot {
  fill: #a78bfa;
  stroke: var(--app-surface);
  stroke-width: 2;
  transition: r 0.16s ease;
}

.spline-dot.is-peak,
.spline-dot.is-hovered {
  fill: #ffffff;
  stroke: #8C52FF;
  stroke-width: 2.5;
}

.spline-hit {
  cursor: pointer;
}

.spline-labels {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  text-align: center;
}

.spline-lbl {
  font-size: 0.68rem;
  font-weight: 600;
  opacity: 0.52;
  transition: opacity 0.15s ease, color 0.15s ease;
}

.spline-lbl.is-current,
.spline-lbl.is-hovered {
  opacity: 1;
  color: #c4b5fd;
}

:root[data-theme='light'] .spline-lbl.is-current,
:root[data-theme='light'] .spline-lbl.is-hovered {
  color: #6d28d9;
}

/* Horizontal Rating Breakdown (10 -> 1) */
.rating-h-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.rating-h-row {
  display: grid;
  grid-template-columns: 22px 1fr 26px 32px;
  align-items: center;
  gap: 8px;
  font-size: 0.74rem;
  font-variant-numeric: tabular-nums;
}

.rating-h-row.is-empty {
  opacity: 0.38;
}

.rating-h-score {
  font-weight: 700;
  text-align: right;
  opacity: 0.78;
}

.rating-h-row.is-peak .rating-h-score {
  opacity: 1;
  color: #c4b5fd;
}

:root[data-theme='light'] .rating-h-row.is-peak .rating-h-score {
  color: #6d28d9;
}

.rating-h-track {
  height: 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.055);
  overflow: hidden;
}

:root[data-theme='light'] .rating-h-track {
  background: rgba(15, 23, 42, 0.065);
}

.rating-h-fill {
  height: 100%;
  border-radius: 999px;
  background: rgba(140, 82, 255, 0.55);
  transition: width 0.4s ease;
}

.rating-h-fill.is-peak {
  background: #8C52FF;
}

.rating-h-count {
  font-weight: 700;
  text-align: right;
  opacity: 0.85;
}

.rating-h-pct {
  font-size: 0.68rem;
  opacity: 0.5;
  text-align: right;
}

/* Library Split: SVG Donut + Status Cards */
.library-split-wrap {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 28px;
  align-items: center;
}

@media (max-width: 780px) {
  .library-split-wrap {
    grid-template-columns: 1fr;
    gap: 20px;
  }
}

.donut-group {
  display: flex;
  align-items: center;
  gap: 18px;
  padding-right: 28px;
  border-right: 1px solid rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .donut-group {
  border-right-color: rgba(15, 23, 42, 0.08);
}

@media (max-width: 780px) {
  .donut-group {
    padding-right: 0;
    padding-bottom: 18px;
    border-right: none;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  }
}

.donut-box {
  position: relative;
  width: 78px;
  height: 78px;
  flex-shrink: 0;
}

.donut-svg {
  width: 100%;
  height: 100%;
}

.donut-track {
  stroke: #FF528C;
  transition: stroke 0.3s ease;
}

.donut-movies {
  stroke: #8C52FF;
  transition: stroke-dasharray 0.5s ease, stroke 0.3s ease;
}

.donut-center {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.donut-total {
  font-size: 1.05rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.donut-legend-title {
  font-size: 0.86rem;
  font-weight: 700;
  margin-bottom: 6px;
}

.donut-legend-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
  margin-top: 3px;
}

.donut-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.donut-dot.is-movies {
  background: #8C52FF;
}

.donut-dot.is-series {
  background: #FF528C;
}

.status-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

@media (max-width: 600px) {
  .status-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.status-mini-card {
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.06);
}

:root[data-theme='light'] .status-mini-card {
  background: rgba(15, 23, 42, 0.025);
  border-color: rgba(15, 23, 42, 0.07);
}

.status-mini-top {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.76rem;
  margin-bottom: 7px;
}

.status-mini-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.status-mini-lbl {
  opacity: 0.72;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.status-mini-num {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}

.status-mini-bar {
  height: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  overflow: hidden;
}

:root[data-theme='light'] .status-mini-bar {
  background: rgba(15, 23, 42, 0.08);
}

.status-mini-fill {
  height: 100%;
  border-radius: 999px;
}

/* Genres: Tinted-Fill Pill Bars */
.genre-pill-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.genre-pill-row {
  position: relative;
  border-radius: 10px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.06);
}

:root[data-theme='light'] .genre-pill-row {
  background: rgba(15, 23, 42, 0.025);
  border-color: rgba(15, 23, 42, 0.07);
}

.genre-pill-bg {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  background: rgba(140, 82, 255, 0.14);
  border-radius: 9px;
  transition: width 0.45s ease;
}

.genre-pill-row.is-leader .genre-pill-bg {
  background: rgba(140, 82, 255, 0.28);
}

.genre-pill-content {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 13px;
  font-size: 0.86rem;
}

.genre-pill-name {
  font-weight: 600;
}

.genre-pill-values {
  display: inline-flex;
  align-items: baseline;
  gap: 7px;
  font-size: 0.82rem;
  font-variant-numeric: tabular-nums;
}

.genre-pill-pct {
  font-size: 0.72rem;
  opacity: 0.55;
  min-width: 28px;
  text-align: right;
}

/* Directors: Cinema Portrait Cards */
.directors-card-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

@media (max-width: 540px) {
  .directors-card-grid {
    grid-template-columns: 1fr;
  }
}

.director-cinema-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.07);
  color: inherit;
  text-align: left;
  cursor: pointer;
  min-width: 0;
  transition: border-color 0.18s ease, transform 0.18s ease, background 0.18s ease;
}

:root[data-theme='light'] .director-cinema-card {
  background: rgba(15, 23, 42, 0.025);
  border-color: rgba(15, 23, 42, 0.08);
}

.director-cinema-card:hover {
  border-color: rgba(140, 82, 255, 0.45);
  transform: translateY(-2px);
}

.director-cinema-photo {
  width: 44px;
  height: 56px;
  border-radius: 8px;
  object-fit: cover;
  object-position: center 20%;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.07);
}

.director-cinema-fallback {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.director-cinema-body {
  min-width: 0;
  flex: 1;
}

.director-cinema-name {
  font-size: 0.86rem;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.director-cinema-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.74rem;
  opacity: 0.65;
  margin-top: 3px;
}

.director-cinema-star {
  color: #fbbf24;
  font-weight: 700;
  opacity: 1;
}

:root[data-theme='light'] .director-cinema-star {
  color: #b45309;
}

/* Favorite Artists */
.count-tag {
  font-size: 0.75rem;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
}

:root[data-theme='light'] .count-tag {
  background: rgba(15, 23, 42, 0.07);
}

.fav-artists-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 10px;
}

.fav-artist-chip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 12px 6px 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid rgba(255, 255, 255, 0.07);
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
  border-color: rgba(140, 82, 255, 0.4);
}

.fav-artist-avatar {
  width: 38px;
  height: 38px;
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
  font-size: 0.86rem;
  font-weight: 600;
}

.fav-artist-chevron {
  flex-shrink: 0;
}
</style>
