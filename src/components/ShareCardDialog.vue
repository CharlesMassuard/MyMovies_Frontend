<script setup>
import { ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import apiClient from '../api/client';
import { useAuthStore } from '../stores/auth';
import { isHolidayActive, isInHolidaySeason, getAnnualRecapYear } from '../utils/holidayTheme';
import { renderStatsShareCard, renderMediaShareCard, renderTopTenShareCard } from '../utils/shareCardRenderer';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  mode: {
    type: String,
    default: 'stats',
    validator: v => ['stats', 'media', 'top10'].includes(v)
  },
  initialPeriod: {
    type: String,
    default: 'all',
    validator: v => ['all', 'year', 'month'].includes(v)
  },
  statsData: { type: Object, default: () => ({}) },
  mediaData: { type: Object, default: () => ({}) },
  topData: { type: Object, default: () => ({}) }
});

const emit = defineEmits(['update:modelValue']);
const { t, locale } = useI18n();
const authStore = useAuthStore();

const format = ref('story'); // 'story' | 'post'
const period = ref('all'); // 'all' | 'year' | 'month'
const topCategory = ref('GLOBAL'); // 'GLOBAL' | 'MOVIE' | 'SERIE'
const cardTheme = ref('mymovies');
const includeComment = ref(true);
const includeDate = ref(true);

const topArtistsByPeriod = ref({ all: null, year: null, month: null });
const topArtistsLoaded = ref(false);
const fetchedGlobalTop = ref(null);
const fetchedUsername = ref('');
const selectedWorkKeysByPeriod = ref({ year: null, month: null });

const previewUrl = ref('');
const currentBlob = ref(null);
const rendering = ref(false);
const copiedImage = ref(false);
const copiedLink = ref(false);
const sharingNative = ref(false);
let renderSeq = 0;

const currentYear = getAnnualRecapYear();

const canCopyImage = computed(
  () => typeof navigator !== 'undefined' && Boolean(navigator.clipboard?.write) && typeof window !== 'undefined' && Boolean(window.ClipboardItem)
);

const canNativeShareFile = computed(() => {
  if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function' || typeof File === 'undefined') {
    return false;
  }
  try {
    return navigator.canShare({ files: [new File([''], 'card.png', { type: 'image/png' })] });
  } catch {
    return false;
  }
});

// Christmas style is ONLY available during the automatic holiday period (Dec 1 - Jan 10)
const isAutoChristmasSeason = computed(() => isInHolidaySeason());

const themeOptions = computed(() => {
  const list = [];
  if (props.mode === 'media') {
    list.push({ id: 'backdrop', label: t('share.themeBackdrop'), swatch: 'linear-gradient(135deg, #475569, #0f172a)' });
  }
  list.push({ id: 'mymovies', label: 'MyMovies', swatch: 'linear-gradient(135deg, #8C52FF, #C2185B)' });
  if (isAutoChristmasSeason.value) {
    list.push({ id: 'holiday', label: t('settings.holidayChristmas'), swatch: 'linear-gradient(135deg, #dc2626, #7dd3fc)' });
  }
  return list;
});

const periodOptions = computed(() => [
  { id: 'all', label: t('share.periodAll') },
  { id: 'year', label: String(currentYear) },
  { id: 'month', label: t('profile.statsThisMonth') }
]);

const fetchTopArtists = async () => {
  if (props.mode !== 'stats' || topArtistsLoaded.value) return;
  try {
    const res = await apiClient.get('/user/stats/top-artists');
    topArtistsByPeriod.value = res.data || { all: null, year: null, month: null };
    topArtistsLoaded.value = true;
    if (props.modelValue) renderCard();
  } catch (err) {
    console.error('Error loading top watched artists:', err);
  }
};

const resolvedUsername = computed(() =>
  props.statsData?.username ||
  props.topData?.username ||
  props.mediaData?.userUsername ||
  fetchedUsername.value ||
  authStore.user?.username ||
  authStore.user?.profileCode ||
  ''
);

const ensureUsername = async () => {
  if (!authStore.isAuthenticated || resolvedUsername.value) return;
  try {
    const res = await apiClient.get('/user/profile-settings');
    const handle = res.data?.username || res.data?.profileCode || '';
    if (handle) {
      fetchedUsername.value = handle;
      if (authStore.user) {
        authStore.setUser({ ...authStore.user, username: handle, profileCode: handle });
      }
      if (props.modelValue) renderCard();
    }
  } catch {
    // Non-blocking
  }
};

const fetchGlobalTop = async () => {
  if (props.mode !== 'stats') return;
  try {
    const res = await apiClient.get('/user/tops');
    fetchedGlobalTop.value = res.data?.global || [];
    if (props.modelValue && period.value === 'all') renderCard();
  } catch (err) {
    console.error('Error loading global Top 10:', err);
  }
};

const effectiveGlobalTop = computed(() => {
  if (fetchedGlobalTop.value !== null) return fetchedGlobalTop.value;
  return props.statsData?.topGlobal || [];
});

const formatDurationParts = (totalMinutes) => {
  if (!totalMinutes || totalMinutes <= 0) return { main: '0h', sub: '' };
  const hours = Math.floor(totalMinutes / 60);
  if (hours >= 48) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    const dayUnit = locale.value === 'en' ? 'd' : 'j';
    return {
      main: `${hours}h`,
      sub: `${days}${dayUnit}${remHours > 0 ? `${remHours}h` : ''}`
    };
  }
  const mins = totalMinutes % 60;
  return {
    main: hours > 0 ? `${hours}h${String(mins).padStart(2, '0')}` : `${mins}min`,
    sub: ''
  };
};

const computedStatsPayload = computed(() => {
  const userMovies = props.statsData?.userMovies || [];
  const userSeries = props.statsData?.userSeries || [];
  const pseudo = props.statsData?.pseudo || '';

  const now = new Date();
  const y = now.getFullYear();
  const recapY = currentYear;
  const m = now.getMonth();

  const matchesPeriod = (dateStr) => {
    if (period.value === 'all') return true;
    if (!dateStr) return false;
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime()) || d.getFullYear() <= 1970) return false;
    if (period.value === 'year') return d.getFullYear() === recapY;
    if (period.value === 'month') return d.getFullYear() === y && d.getMonth() === m;
    return true;
  };

  let totalMinutes = 0;
  let totalWatchings = 0;
  const periodMovieIds = new Set();
  const periodSerieIds = new Set();
  const periodWorks = [];
  const yearMonthCounts = Array(12).fill(0);

  const trackYearMonth = (dateStr) => {
    if (!dateStr) return;
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime()) || d.getFullYear() !== recapY) return;
    yearMonthCounts[d.getMonth()] += 1;
  };

  userMovies
    .filter(i => i.status === 'WATCHED')
    .forEach(item => {
      const dur = item.movie?.duration || 0;
      let matched = false;
      trackYearMonth(item.dateViewed);
      if (matchesPeriod(item.dateViewed)) {
        totalWatchings += 1;
        totalMinutes += dur;
        matched = true;
      }
      (item.watchHistories || []).forEach(h => {
        trackYearMonth(h.dateViewed);
        if (matchesPeriod(h.dateViewed)) {
          totalWatchings += 1;
          totalMinutes += dur;
          matched = true;
        }
      });
      if (matched && item.movie?.id) {
        periodMovieIds.add(item.movie.id);
        const ratedEntries = [item.rating, ...(item.watchHistories || []).map(h => h.rating)]
          .map(Number)
          .filter(r => !Number.isNaN(r) && r > 0);
        const workRating = ratedEntries.length > 1
          ? Number((ratedEntries.reduce((s, r) => s + r, 0) / ratedEntries.length).toFixed(1))
          : Number(item.rating) || 0;
        periodWorks.push({
          key: `movie:${item.movie.id}`,
          title: item.movie.title || '',
          posterPath: item.movie.posterUrl || '',
          rating: workRating,
          date: item.dateViewed || ''
        });
      }
    });

  userSeries
    .filter(i => i.status === 'WATCHED')
    .forEach(item => {
      const dur = item.effectiveDuration > 0 ? item.effectiveDuration : (item.serie?.duration || 0);
      let matched = false;
      trackYearMonth(item.dateViewed);
      if (matchesPeriod(item.dateViewed)) {
        totalWatchings += 1;
        totalMinutes += dur;
        matched = true;
      }
      (item.watchHistories || []).forEach(h => {
        trackYearMonth(h.dateViewed);
        if (matchesPeriod(h.dateViewed)) {
          totalWatchings += 1;
          totalMinutes += dur;
          matched = true;
        }
      });
      if (matched && item.serie?.id) {
        periodSerieIds.add(item.serie.id);
        const ratedEntries = [item.rating, ...(item.watchHistories || []).map(h => h.rating)]
          .map(Number)
          .filter(r => !Number.isNaN(r) && r > 0);
        const workRating = ratedEntries.length > 1
          ? Number((ratedEntries.reduce((s, r) => s + r, 0) / ratedEntries.length).toFixed(1))
          : Number(item.rating) || 0;
        periodWorks.push({
          key: `serie:${item.serie.id}`,
          title: item.serie.title || '',
          posterPath: item.serie.posterUrl || '',
          rating: workRating,
          date: item.dateViewed || ''
        });
      }
    });

  if (period.value === 'all') {
    userSeries
      .filter(i => i.status === 'WATCHING')
      .forEach(item => {
        const partial = Number(item.effectiveDuration) || 0;
        if (partial > 0) totalMinutes += partial;
      });
  }

  const allItems = [...userMovies, ...userSeries];
  const ratedSource = period.value === 'all' ? allItems.filter(i => i.rating > 0) : periodWorks.filter(w => w.rating > 0);
  const avgRating =
    ratedSource.length > 0
      ? (ratedSource.reduce((acc, i) => acc + i.rating, 0) / ratedSource.length).toFixed(1).replace('.', ',')
      : '—';

  const sortedWithPosters = [...periodWorks]
    .filter(w => w.posterPath)
    .sort((a, b) => (b.rating - a.rating) || String(b.date).localeCompare(String(a.date)));

  // For month & year: detect when > 3 works tie for the top 3 slots so user can pick their favorites
  let selectableCandidates = [];
  if ((period.value === 'year' || period.value === 'month') && sortedWithPosters.length > 3) {
    const cutoffRating = sortedWithPosters[2].rating;
    const tied = cutoffRating > 0
      ? sortedWithPosters.filter(w => w.rating >= cutoffRating)
      : sortedWithPosters.slice(0, 12);
    if (tied.length > 3) {
      selectableCandidates = tied;
    }
  }

  let topWorks;
  let usingGlobalTop = false;
  if (period.value === 'all' && effectiveGlobalTop.value.length > 0) {
    usingGlobalTop = true;
    topWorks = effectiveGlobalTop.value
      .filter(i => i.posterPath)
      .slice(0, 3)
      .map(i => ({
        title: i.title || '',
        posterPath: i.posterPath || '',
        rating: Number(i.rating) || 0
      }));
  } else if (selectableCandidates.length > 3) {
    const customKeys = selectedWorkKeysByPeriod.value[period.value];
    if (Array.isArray(customKeys) && customKeys.length > 0) {
      const byKey = new Map(selectableCandidates.map(w => [w.key, w]));
      const chosen = customKeys.map(k => byKey.get(k)).filter(Boolean).slice(0, 3);
      topWorks = chosen.length > 0 ? chosen : selectableCandidates.slice(0, 3);
    } else {
      topWorks = selectableCandidates.slice(0, 3);
    }
  } else {
    topWorks = sortedWithPosters.slice(0, 3);
  }

  // Annual monthly watch distribution (Jan -> Dec of current year)
  const maxYearMonth = Math.max(...yearMonthCounts, 0);
  const monthlyDistribution = yearMonthCounts.map((count, idx) => {
    const d = new Date(y, idx, 1);
    const shortRaw = d.toLocaleDateString(locale.value, { month: 'narrow' }).toUpperCase();
    return {
      label: shortRaw,
      count,
      heightPct: maxYearMonth > 0 ? Math.round((count / maxYearMonth) * 100) : 0,
      isPeak: maxYearMonth > 0 && count === maxYearMonth
    };
  });

  // Rating distribution (1..10)
  const ratingCounts = Array.from({ length: 10 }, (_, idx) => ({ label: String(idx + 1), score: idx + 1, count: 0 }));
  ratedSource.forEach(item => {
    const r = Math.round(Number(item.rating));
    if (r >= 1 && r <= 10) ratingCounts[r - 1].count += 1;
  });
  const maxRating = Math.max(...ratingCounts.map(r => r.count), 0);
  const ratingDistribution = ratingCounts.map(r => ({
    ...r,
    heightPct: maxRating > 0 ? Math.round((r.count / maxRating) * 100) : 0,
    isPeak: maxRating > 0 && r.count === maxRating
  }));

  // Most watched artist for selected period
  const rawArtist = topArtistsByPeriod.value?.[period.value] || null;
  const topArtist = rawArtist
    ? {
        ...rawArtist,
        countText: `${rawArtist.count} ${t('share.worksCount', rawArtist.count)}`
      }
    : null;

  const monthName = now.toLocaleDateString(locale.value, { month: 'long', year: 'numeric' });
  const periodLabel =
    period.value === 'year'
      ? `${t('share.recapLabel')} ${recapY}`
      : period.value === 'month'
      ? monthName.charAt(0).toUpperCase() + monthName.slice(1)
      : t('share.periodAllBadge');

  const headline = pseudo
    ? t('share.statsHeadlineUser', { pseudo })
    : t('share.statsHeadlineDefault');

  const dur = formatDurationParts(totalMinutes);

  return {
    period: period.value,
    pseudo,
    username: resolvedUsername.value,
    periodLabel,
    headline,
    durationMain: dur.main,
    durationSub: dur.sub,
    watchingsText: `${totalWatchings} ${t('media.watchings', totalWatchings)}`,
    moviesCount: periodMovieIds.size,
    moviesLabel: t('profile.statsMoviesWatched', periodMovieIds.size),
    seriesCount: periodSerieIds.size,
    seriesLabel: t('profile.statsSeriesWatched', periodSerieIds.size),
    avgRating,
    avgRatingLabel: t('profile.statsAvgRating'),
    topArtist,
    topArtistLabel: t('share.topArtistLabel'),
    topWorks,
    selectableCandidates,
    monthlyDistribution,
    ratingDistribution,
    labels: {
      watchTime: t('profile.statsWatchTime'),
      topWorks: usingGlobalTop ? t('share.myTopThree') : t('share.topWorksTitle'),
      monthlyChart: t('profile.chartMonthlyTitle'),
      ratingsChart: t('profile.chartRatingsTitle'),
      footerTagline: t('share.footerTagline')
    }
  };
});

const tieCandidates = computed(() => computedStatsPayload.value.selectableCandidates || []);

const activeSelectedWorkKeys = computed(() => {
  if (period.value !== 'year' && period.value !== 'month') return [];
  const candidates = tieCandidates.value;
  if (candidates.length <= 3) return [];
  const custom = selectedWorkKeysByPeriod.value[period.value];
  const validSet = new Set(candidates.map(c => c.key));
  if (Array.isArray(custom)) {
    const filtered = custom.filter(k => validSet.has(k)).slice(0, 3);
    if (filtered.length > 0) return filtered;
  }
  return candidates.slice(0, 3).map(c => c.key);
});

const getSelectedRank = (key) => {
  const idx = activeSelectedWorkKeys.value.indexOf(key);
  return idx >= 0 ? idx + 1 : 0;
};

const toggleWorkSelection = (key) => {
  if (period.value !== 'year' && period.value !== 'month') return;
  const current = [...activeSelectedWorkKeys.value];
  const idx = current.indexOf(key);
  if (idx >= 0) {
    if (current.length <= 1) return;
    current.splice(idx, 1);
  } else if (current.length < 3) {
    current.push(key);
  } else {
    current[2] = key;
  }
  selectedWorkKeysByPeriod.value = {
    ...selectedWorkKeysByPeriod.value,
    [period.value]: current
  };
  if (props.modelValue) renderCard();
};

const topCategoryOptions = computed(() => {
  const tops = props.topData?.tops || {};
  return [
    { id: 'GLOBAL', label: t('topTen.global'), count: (tops.global || []).length },
    { id: 'MOVIE', label: t('topTen.movies'), count: (tops.movie || []).length },
    { id: 'SERIE', label: t('topTen.series'), count: (tops.serie || []).length }
  ];
});

const computedTopPayload = computed(() => {
  const pseudo = props.topData?.pseudo || '';
  const tops = props.topData?.tops || {};
  const key = topCategory.value === 'MOVIE' ? 'movie' : topCategory.value === 'SERIE' ? 'serie' : 'global';
  const items = tops[key] || [];

  const categoryBadge =
    topCategory.value === 'MOVIE'
      ? `TOP 10 ${t('topTen.movies').toUpperCase()}`
      : topCategory.value === 'SERIE'
      ? `TOP 10 ${t('topTen.series').toUpperCase()}`
      : `TOP 10 ${t('topTen.global').toUpperCase()}`;

  const headline =
    topCategory.value === 'MOVIE'
      ? t('share.topHeadlineMoviesUser')
      : topCategory.value === 'SERIE'
      ? t('share.topHeadlineSeriesUser')
      : t('share.topHeadlineGlobalUser');

  return {
    pseudo,
    username: resolvedUsername.value,
    categoryBadge,
    headline,
    items,
    showTypeLabels: topCategory.value === 'GLOBAL',
    labels: {
      movie: t('common.movie'),
      series: t('common.series'),
      footerTagline: t('share.footerTagline')
    }
  };
});

const modalTitle = computed(() => {
  if (props.mode === 'top10') return t('share.topModalTitle');
  if (props.mode === 'stats') return t('share.statsModalTitle');
  return t('share.mediaModalTitle');
});

const statusLabelMap = computed(() => ({
  WATCHED: t('common.watched'),
  WATCHING: t('common.watching'),
  TO_WATCH: t('common.watch'),
  DROPPED: t('common.dropped')
}));

const renderCard = async () => {
  if (!props.modelValue) return;
  const seq = ++renderSeq;
  rendering.value = true;
  try {
    let result;
    if (props.mode === 'stats') {
      result = await renderStatsShareCard({
        ...computedStatsPayload.value,
        locale: locale.value,
        format: format.value,
        theme: cardTheme.value
      });
    } else if (props.mode === 'top10') {
      result = await renderTopTenShareCard({
        ...computedTopPayload.value,
        locale: locale.value,
        format: format.value,
        theme: cardTheme.value
      });
    } else {
      const m = props.mediaData || {};
      const badgeBase = m.mediaType === 'serie' ? t('common.series') : t('common.movie');
      const mediaBadge = m.year ? `${badgeBase} · ${m.year}` : badgeBase;
      const isAvg = Boolean(m.isAverageRating) && Number(m.watchCount) > 1;
      result = await renderMediaShareCard({
        format: format.value,
        theme: cardTheme.value,
        locale: locale.value,
        title: m.title || '',
        mediaBadge,
        metaLine: m.metaLine || '',
        posterPath: m.posterPath || '',
        backdropPath: m.backdropPath || '',
        tmdbRating: Number(m.tmdbRating) || 0,
        userPseudo: m.userPseudo || '',
        userUsername: m.userPseudo ? resolvedUsername.value : '',
        userRating: Number(m.userRating) || 0,
        averageSubtitle: isAvg ? t('share.averageAcrossWatches', { count: m.watchCount }) : '',
        userStatusLabel: statusLabelMap.value[m.userStatus] || '',
        userComment: m.userComment || '',
        watchedLabel: m.watchedLabel || '',
        includeComment: includeComment.value,
        includeDate: includeDate.value,
        labels: {
          ratedBy: m.userPseudo ? t('share.ratedBy', { pseudo: m.userPseudo }) : t('media.yourRating'),
          sharedBy: (m.userPseudo || resolvedUsername.value)
            ? t('share.sharedBy', { pseudo: resolvedUsername.value ? `@${resolvedUsername.value}` : m.userPseudo })
            : t('share.footerTagline'),
          myRating: t('media.yourRating'),
          myStatus: t('share.myStatus'),
          tmdbScore: t('media.tmdbRating'),
          footerTagline: t('share.footerTagline')
        }
      });
    }
    if (seq !== renderSeq) return;
    previewUrl.value = result.dataUrl;
    currentBlob.value = result.blob;
  } catch (err) {
    console.error('Error generating share card:', err);
  } finally {
    if (seq === renderSeq) rendering.value = false;
  }
};

const getFileName = () => {
  const slugify = s =>
    String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  if (props.mode === 'stats') {
    const pseudoSlug = slugify(resolvedUsername.value || props.statsData?.pseudo || 'stats');
    const periodSlug = period.value === 'year' ? String(currentYear) : period.value;
    return `mymovies-${pseudoSlug}-${periodSlug}-${format.value}.png`;
  }
  if (props.mode === 'top10') {
    const pseudoSlug = slugify(resolvedUsername.value || props.topData?.pseudo || 'top10');
    const catSlug = topCategory.value.toLowerCase();
    return `mymovies-top10-${catSlug}-${pseudoSlug}-${format.value}.png`;
  }
  const titleSlug = slugify(props.mediaData?.title || 'media');
  return `mymovies-${titleSlug}-${format.value}.png`;
};

const downloadImage = () => {
  if (!previewUrl.value) return;
  const link = document.createElement('a');
  link.href = previewUrl.value;
  link.download = getFileName();
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

const copyImage = async () => {
  if (!currentBlob.value || !canCopyImage.value) return;
  try {
    await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': currentBlob.value })]);
    copiedImage.value = true;
    setTimeout(() => {
      copiedImage.value = false;
    }, 2200);
  } catch (err) {
    console.error('Clipboard image copy failed:', err);
  }
};

const nativeShare = async () => {
  if (!currentBlob.value || !canNativeShareFile.value) return;
  sharingNative.value = true;
  try {
    const file = new File([currentBlob.value], getFileName(), { type: 'image/png' });
    const shareTitle =
      props.mode === 'stats'
        ? computedStatsPayload.value.headline
        : props.mode === 'top10'
        ? computedTopPayload.value.headline
        : `${props.mediaData?.title || 'MyMovies'} — MyMovies`;
    const payload = {
      files: [file],
      title: shareTitle
    };
    if (props.mode === 'media' && props.mediaData?.shareUrl) {
      payload.text = `${props.mediaData.title} — ${props.mediaData.shareUrl}`;
    }
    await navigator.share(payload);
  } catch (err) {
    if (err?.name !== 'AbortError') {
      console.error('Native share failed:', err);
    }
  } finally {
    sharingNative.value = false;
  }
};

const copyMediaLink = async () => {
  const url = props.mediaData?.shareUrl || window.location.href;
  try {
    await navigator.clipboard.writeText(url);
    copiedLink.value = true;
    setTimeout(() => {
      copiedLink.value = false;
    }, 2200);
  } catch {
    // Ignore clipboard error
  }
};

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      copiedImage.value = false;
      copiedLink.value = false;
      period.value = props.initialPeriod || 'all';
      topCategory.value = props.topData?.initialCategory || 'GLOBAL';
      cardTheme.value =
        props.mode === 'media'
          ? 'backdrop'
          : isAutoChristmasSeason.value && isHolidayActive.value
          ? 'holiday'
          : 'mymovies';
      includeComment.value = Boolean(props.mediaData?.userComment);
      includeDate.value = Boolean(props.mediaData?.watchedLabel);
      renderCard();
      ensureUsername();
      fetchTopArtists();
      fetchGlobalTop();
    }
  },
  { immediate: true }
);

watch([format, period, topCategory, cardTheme, includeComment, includeDate], () => {
  if (props.modelValue) renderCard();
});
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    max-width="880"
    scrollable
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card class="share-dialog-card rounded-xl overflow-hidden" elevation="16">
      <!-- Top Header -->
      <div class="share-dialog-header d-flex align-center justify-space-between px-6 py-4">
        <div class="d-flex align-center ga-3">
          <div class="share-icon-badge">
            <v-icon size="20">mdi-image-filter-hdr</v-icon>
          </div>
          <h2 class="text-subtitle-1 font-weight-bold mb-0">
            {{ modalTitle }}
          </h2>
        </div>
        <v-btn icon="mdi-close" variant="text" size="small" :aria-label="$t('common.close')" @click="emit('update:modelValue', false)" />
      </div>

      <v-divider class="opacity-10" />

      <div class="share-dialog-body pa-5 pa-sm-6">
        <v-row align="center">
          <!-- Left: Live Preview -->
          <v-col cols="12" md="6" class="d-flex justify-center">
            <div
              class="preview-frame"
              :class="format === 'story' ? 'preview-story' : 'preview-post'"
            >
              <img
                v-if="previewUrl"
                :src="previewUrl"
                :alt="$t('share.previewAlt')"
                class="preview-img"
              />
              <div v-if="rendering" class="preview-loader">
                <v-progress-circular indeterminate color="#8C52FF" size="34" width="3" />
              </div>
            </div>
          </v-col>

          <!-- Right: Customization & Actions -->
          <v-col cols="12" md="6" class="d-flex flex-column ga-5">
            <!-- Format Picker -->
            <div>
              <div class="control-label mb-2">{{ $t('share.formatLabel') }}</div>
              <div class="segmented-options">
                <button
                  type="button"
                  class="seg-opt-btn"
                  :class="{ 'seg-opt-active': format === 'story' }"
                  @click="format = 'story'"
                >
                  <v-icon size="16" class="mr-1">mdi-cellphone</v-icon>
                  <span>Story (9:16)</span>
                </button>
                <button
                  type="button"
                  class="seg-opt-btn"
                  :class="{ 'seg-opt-active': format === 'post' }"
                  @click="format = 'post'"
                >
                  <v-icon size="16" class="mr-1">mdi-crop-portrait</v-icon>
                  <span>Post / DM (4:5)</span>
                </button>
              </div>
            </div>

            <!-- Top 10 Category Picker (Top10 Mode Only) -->
            <div v-if="mode === 'top10'">
              <div class="control-label mb-2">{{ $t('share.topCategoryLabel') }}</div>
              <div class="segmented-options segmented-3">
                <button
                  v-for="opt in topCategoryOptions"
                  :key="opt.id"
                  type="button"
                  class="seg-opt-btn"
                  :class="{ 'seg-opt-active': topCategory === opt.id, 'seg-opt-disabled': opt.count === 0 }"
                  :disabled="opt.count === 0"
                  @click="topCategory = opt.id"
                >
                  {{ opt.label }}
                </button>
              </div>
            </div>

            <!-- Period Picker (Stats Only) -->
            <div v-if="mode === 'stats'">
              <div class="control-label mb-2">{{ $t('share.periodLabel') }}</div>
              <div class="segmented-options segmented-3">
                <button
                  v-for="opt in periodOptions"
                  :key="opt.id"
                  type="button"
                  class="seg-opt-btn"
                  :class="{ 'seg-opt-active': period === opt.id }"
                  @click="period = opt.id"
                >
                  {{ opt.label }}
                </button>
              </div>
            </div>

            <!-- Tie-breaker Poster Picker (Month / Year when > 3 works share top ratings) -->
            <div v-if="mode === 'stats' && tieCandidates.length > 3">
              <div class="d-flex align-center justify-space-between mb-2">
                <div class="control-label">{{ $t('share.chooseTopWorks') }}</div>
                <span class="picker-count-pill">{{ activeSelectedWorkKeys.length }}/3</span>
              </div>
              <div class="work-picker-strip">
                <button
                  v-for="work in tieCandidates"
                  :key="work.key"
                  type="button"
                  class="work-pick-btn card-tooltip"
                  :class="{ 'work-pick-selected': getSelectedRank(work.key) > 0 }"
                  :data-tooltip="`${work.title}${work.rating > 0 ? ` (★ ${work.rating}/10)` : ''}`"
                  @click="toggleWorkSelection(work.key)"
                >
                  <img
                    :src="`https://image.tmdb.org/t/p/w185${work.posterPath}`"
                    :alt="work.title"
                    width="54"
                    height="81"
                    class="work-pick-img"
                  />
                  <span v-if="getSelectedRank(work.key) > 0" class="work-pick-rank">
                    {{ getSelectedRank(work.key) }}
                  </span>
                  <span v-if="work.rating > 0" class="work-pick-score">★{{ work.rating }}</span>
                </button>
              </div>
            </div>

            <!-- Style / Theme Picker (hidden if only 1 style available) -->
            <div v-if="themeOptions.length > 1">
              <div class="control-label mb-2">{{ $t('share.styleLabel') }}</div>
              <div class="theme-chips">
                <button
                  v-for="th in themeOptions"
                  :key="th.id"
                  type="button"
                  class="theme-chip"
                  :class="{ 'theme-chip-active': cardTheme === th.id }"
                  @click="cardTheme = th.id"
                >
                  <span class="theme-swatch" :style="{ background: th.swatch }"></span>
                  <span>{{ th.label }}</span>
                </button>
              </div>
            </div>

            <!-- Media Toggles -->
            <div
              v-if="mode === 'media' && (mediaData?.userComment || mediaData?.watchedLabel)"
              class="options-box rounded-lg px-4 py-2"
            >
              <v-switch
                v-if="mediaData?.userComment"
                v-model="includeComment"
                :label="$t('share.includeComment')"
                color="#8C52FF"
                density="compact"
                hide-details
              />
              <v-switch
                v-if="mediaData?.watchedLabel"
                v-model="includeDate"
                :label="$t('share.includeDate')"
                color="#8C52FF"
                density="compact"
                hide-details
              />
            </div>

            <!-- Export Actions -->
            <div class="d-flex flex-column ga-2 mt-1">
              <v-btn
                v-if="canNativeShareFile"
                color="#8C52FF"
                variant="flat"
                rounded="pill"
                size="large"
                height="46"
                block
                prepend-icon="mdi-share-variant"
                :loading="sharingNative"
                :disabled="!currentBlob || rendering"
                class="font-weight-bold text-none text-white"
                @click="nativeShare"
              >
                {{ $t('share.shareImage') }}
              </v-btn>

              <v-btn
                color="#8C52FF"
                :variant="canNativeShareFile ? 'tonal' : 'flat'"
                rounded="pill"
                size="large"
                height="46"
                block
                prepend-icon="mdi-download-outline"
                :disabled="!previewUrl || rendering"
                class="font-weight-bold text-none"
                :class="{ 'text-white': !canNativeShareFile }"
                @click="downloadImage"
              >
                {{ $t('share.downloadPng') }}
              </v-btn>

              <div class="d-flex ga-2">
                <v-btn
                  v-if="canCopyImage"
                  color="#8C52FF"
                  variant="tonal"
                  rounded="pill"
                  height="42"
                  class="flex-grow-1 font-weight-semibold text-none"
                  :prepend-icon="copiedImage ? 'mdi-check' : 'mdi-content-copy'"
                  :disabled="!currentBlob || rendering"
                  @click="copyImage"
                >
                  {{ copiedImage ? $t('share.imageCopied') : $t('share.copyImage') }}
                </v-btn>

                <v-btn
                  v-if="mode === 'media'"
                  variant="outlined"
                  rounded="pill"
                  height="42"
                  class="flex-grow-1 font-weight-semibold text-none"
                  :prepend-icon="copiedLink ? 'mdi-check' : 'mdi-link-variant'"
                  @click="copyMediaLink"
                >
                  {{ copiedLink ? $t('common.linkCopied') : $t('share.copyLink') }}
                </v-btn>
              </div>
            </div>
          </v-col>
        </v-row>
      </div>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.share-dialog-card {
  background: var(--app-surface) !important;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

:root[data-theme='light'] .share-dialog-card {
  border-color: rgba(0, 0, 0, 0.08);
}

.share-icon-badge {
  width: 38px;
  height: 38px;
  border-radius: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(140, 82, 255, 0.16);
  color: #c4a7ff;
  flex-shrink: 0;
}

:root[data-theme='light'] .share-icon-badge {
  background: rgba(140, 82, 255, 0.1);
  color: #7030F0;
}

.share-dialog-header {
  flex-shrink: 0;
}

.share-dialog-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.preview-frame {
  position: relative;
  border-radius: 20px;
  overflow: hidden;
  background: #0b0c14;
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 20px 48px rgba(0, 0, 0, 0.45);
  transition: width 0.25s ease, aspect-ratio 0.25s ease;
}

.preview-story {
  width: min(275px, 72vw);
  aspect-ratio: 9 / 16;
}

.preview-post {
  width: min(340px, 84vw);
  aspect-ratio: 4 / 5;
}

.preview-img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: contain;
}

.preview-loader {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(11, 12, 20, 0.55);
  backdrop-filter: blur(4px);
}

.control-label {
  font-size: 0.74rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  opacity: 0.62;
}

.segmented-options {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px;
  padding: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.09);
}

.segmented-3 {
  grid-template-columns: repeat(3, 1fr);
}

:root[data-theme='light'] .segmented-options {
  background: rgba(0, 0, 0, 0.045);
  border-color: rgba(0, 0, 0, 0.08);
}

.seg-opt-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 8px 10px;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  opacity: 0.72;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.18s ease, color 0.18s ease, opacity 0.18s ease;
}

.seg-opt-btn:hover {
  opacity: 1;
}

.seg-opt-active {
  background: #8C52FF;
  color: #ffffff;
  opacity: 1;
}

.seg-opt-disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.theme-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.theme-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.04);
  color: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.18s ease, background 0.18s ease, transform 0.15s ease;
}

:root[data-theme='light'] .theme-chip {
  border-color: rgba(0, 0, 0, 0.1);
  background: rgba(0, 0, 0, 0.03);
}

.theme-chip:hover {
  transform: translateY(-1px);
}

.theme-chip-active {
  border-color: #8C52FF;
  background: rgba(140, 82, 255, 0.16);
}

.theme-swatch {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.3);
  flex-shrink: 0;
}

.picker-count-pill {
  font-size: 0.72rem;
  font-weight: 800;
  padding: 1px 8px;
  border-radius: 999px;
  background: rgba(140, 82, 255, 0.18);
  color: #c4a7ff;
}

:root[data-theme='light'] .picker-count-pill {
  background: rgba(112, 48, 240, 0.1);
  color: #7030F0;
}

.work-picker-strip {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 4px 2px 6px;
  scrollbar-width: thin;
}

.work-pick-btn {
  position: relative;
  width: 54px;
  height: 81px;
  padding: 0;
  border-radius: 9px;
  overflow: hidden;
  border: 2px solid transparent;
  background: rgba(255, 255, 255, 0.05);
  flex-shrink: 0;
  cursor: pointer;
  opacity: 0.52;
  transition: opacity 0.16s ease, border-color 0.16s ease, transform 0.16s ease;
}

.work-pick-btn:hover {
  opacity: 0.92;
  transform: translateY(-2px);
}

.work-pick-selected {
  opacity: 1;
  border-color: #8C52FF;
  box-shadow: 0 4px 12px rgba(140, 82, 255, 0.35);
}

:root[data-holiday='true'] .work-pick-selected {
  border-color: #dc2626;
  box-shadow: 0 4px 12px rgba(220, 38, 38, 0.35);
}

.work-pick-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.work-pick-rank {
  position: absolute;
  top: 4px;
  left: 4px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #8C52FF;
  color: #ffffff;
  font-size: 0.7rem;
  font-weight: 900;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
}

:root[data-holiday='true'] .work-pick-rank {
  background: #dc2626;
}

.work-pick-score {
  position: absolute;
  left: 3px;
  right: 3px;
  bottom: 3px;
  padding: 1px 3px;
  border-radius: 4px;
  background: rgba(10, 11, 18, 0.82);
  color: #fde68a;
  font-size: 0.62rem;
  font-weight: 800;
  text-align: center;
  line-height: 1.2;
}

.options-box {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .options-box {
  background: rgba(0, 0, 0, 0.03);
  border-color: rgba(0, 0, 0, 0.08);
}
</style>
