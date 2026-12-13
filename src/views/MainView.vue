<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick, defineAsyncComponent } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useNotificationStore } from '../stores/notifications';
import apiClient from '../api/client';
import noPoster from '../assets/noPosterAvailable.webp';
import AuthDialog from '../components/AuthDialog.vue';
import { isHolidayActive, isInHolidaySeason, getAnnualRecapYear } from '../utils/holidayTheme';

const ShareCardDialog = defineAsyncComponent(() => import('../components/ShareCardDialog.vue'));

const router = useRouter();
const authStore = useAuthStore();
const notifStore = useNotificationStore();
const { t, locale } = useI18n();

const mediaType = ref('all');

// Annual Recap Banner (auto-shown strictly Dec 1 – Jan 10 every year)
const annualRecapYear = getAnnualRecapYear();
const RECAP_DISMISS_KEY = `mymovies-recap-banner-dismissed-${annualRecapYear}`;
const readRecapDismissed = () => {
  try {
    return localStorage.getItem(RECAP_DISMISS_KEY) === '1';
  } catch {
    return false;
  }
};
const recapBannerDismissed = ref(readRecapDismissed());
const showAnnualRecapBanner = computed(() => isInHolidaySeason() && !recapBannerDismissed.value);

const dialogShareRecap = ref(false);
const shareRecapMounted = ref(false);
const loadingRecapStats = ref(false);
const rawUserMovies = ref([]);
const rawUserSeries = ref([]);
const userLibraryLoaded = ref(false);

const recapStatsData = computed(() => ({
  pseudo: authStore.user?.pseudo || '',
  username: authStore.user?.username || authStore.user?.profileCode || '',
  userMovies: rawUserMovies.value,
  userSeries: rawUserSeries.value
}));

const openAnnualRecap = async () => {
  if (!authStore.isAuthenticated) {
    router.push({ path: '/login', query: { redirect: '/profil?share=year' } });
    return;
  }
  if (!userLibraryLoaded.value) {
    loadingRecapStats.value = true;
    await fetchUserLibrary();
    loadingRecapStats.value = false;
  }
  shareRecapMounted.value = true;
  dialogShareRecap.value = true;
};

const dismissRecapBanner = () => {
  recapBannerDismissed.value = true;
  try {
    localStorage.setItem(RECAP_DISMISS_KEY, '1');
  } catch {
    // Ignore storage errors
  }
};
const loadingSpotlight = ref(true);
const loadingCarousels = ref(true);
const activeSpotlightIdx = ref(0);
const slideDirection = ref('next');
let spotlightTimer = null;
let touchStartX = 0;
let touchStartY = 0;
let justSwiped = false;

const onHeroTouchStart = (e) => {
  const t0 = e.changedTouches?.[0];
  if (!t0) return;
  touchStartX = t0.clientX;
  touchStartY = t0.clientY;
  justSwiped = false;
};

const onHeroTouchEnd = (e) => {
  const t0 = e.changedTouches?.[0];
  if (!t0) return;
  const dx = t0.clientX - touchStartX;
  const dy = t0.clientY - touchStartY;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
    justSwiped = true;
    stepSpotlight(dx < 0 ? 1 : -1);
    setTimeout(() => { justSwiped = false; }, 300);
  }
};

const openActiveSpotlight = (item) => {
  if (justSwiped) return;
  router.push(`/${item.media_type}/${item.id}`);
};

// Compact 150x225 cards use w185 (~12-18 KiB vs ~55 KiB for w342 on Mobile 4G)
const posterSrc = (path) => (path ? `https://image.tmdb.org/t/p/w185${path}` : noPoster);

const getLogoDimensions = (item) => {
  const logoObj = item.images?.logos?.[0];
  const rawW = item.logoWidth || logoObj?.width || 0;
  const rawH = item.logoHeight || logoObj?.height || 0;
  if (rawW > 0 && rawH > 0) {
    const ratio = rawW / rawH;
    const h = Math.min(110, Math.round(440 / ratio));
    const w = Math.min(440, Math.round(h * ratio));
    return { width: w, height: h };
  }
  return { width: 380, height: 76 };
};

const dayTrendingMovies = ref([]);
const popularMovies = ref([]);
const inTheaterMovies = ref([]);
const upcomingMovies = ref([]);
const dayTrendingSeries = ref([]);
const popularSeries = ref([]);
const upcomingSeries = ref([]);
const christmasMovies = ref([]);
const christmasSeries = ref([]);
const generalRecommendations = ref([]);
const loadingRecs = ref(false);

const backendSpotlight = ref([]);
const userLibrary = ref([]);
const newEpisodesMap = ref({});

const dialogAuth = ref(false);
const authMessage = ref('');

const sliderActions = ref(null);
const sliderChristmas = ref(null);
const sliderTrending = ref(null);
const sliderPopular = ref(null);
const sliderInTheater = ref(null);
const sliderUpcoming = ref(null);
const sliderRecommendations = ref(null);

const scroll = (sliderEl, direction) => {
  if (!sliderEl) return;
  const scrollAmount = 600;
  sliderEl.scrollBy({ left: direction === 'next' ? scrollAmount : -scrollAmount, behavior: 'smooth' });
};

const date = new Date();
const currentDateString = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
  date.getDate()
).padStart(2, '0')}`;

const spotlightItems = computed(() => {
  if (backendSpotlight.value.length > 0) {
    return backendSpotlight.value.map(item => ({
      ...item,
      logoPath: item.logoPath || pickLogoPath(item),
      releaseYear: (item.release_date || item.first_air_date || '').split('-')[0]
    }));
  }
  const combined = [...dayTrendingMovies.value, ...dayTrendingSeries.value];
  return combined.sort((a, b) => b.popularity - a.popularity).slice(0, 8);
});

const activeSpotlight = computed(() => {
  const list = spotlightItems.value;
  if (list.length === 0) return null;
  return list[activeSpotlightIdx.value % list.length];
});

const startSpotlightCycle = () => {
  clearInterval(spotlightTimer);
  spotlightTimer = setInterval(() => {
    if (spotlightItems.value.length > 1) {
      slideDirection.value = 'next';
      activeSpotlightIdx.value = (activeSpotlightIdx.value + 1) % spotlightItems.value.length;
    }
  }, 9000);
};

const stepSpotlight = (delta) => {
  const len = spotlightItems.value.length;
  if (len <= 1) return;
  slideDirection.value = delta >= 0 ? 'next' : 'prev';
  activeSpotlightIdx.value = (activeSpotlightIdx.value + delta + len) % len;
  startSpotlightCycle();
};

const goToSpotlight = (idx) => {
  slideDirection.value = idx >= activeSpotlightIdx.value ? 'next' : 'prev';
  activeSpotlightIdx.value = idx;
  startSpotlightCycle();
};

const currentTrending = computed(() => {
  if (mediaType.value === 'movie') return [...dayTrendingMovies.value].sort((a, b) => b.popularity - a.popularity);
  if (mediaType.value === 'serie') return [...dayTrendingSeries.value].sort((a, b) => b.popularity - a.popularity);
  return [...dayTrendingMovies.value, ...dayTrendingSeries.value].sort((a, b) => b.popularity - a.popularity);
});

const currentPopular = computed(() => {
  if (mediaType.value === 'movie') return [...popularMovies.value].sort((a, b) => b.popularity - a.popularity);
  if (mediaType.value === 'serie') return [...popularSeries.value].sort((a, b) => b.popularity - a.popularity);
  return [...popularMovies.value, ...popularSeries.value].sort((a, b) => b.popularity - a.popularity);
});

const filteredInTheaterMovies = computed(() => {
  return inTheaterMovies.value.filter(movie => movie.release_date && movie.release_date <= currentDateString);
});

const currentUpcoming = computed(() => {
  const movies = upcomingMovies.value
    .filter(m => m.release_date && m.release_date >= currentDateString)
    .map(m => ({ ...m, upcomingDate: m.release_date }));
  const series = upcomingSeries.value
    .filter(s => s.first_air_date && s.first_air_date >= currentDateString)
    .map(s => ({ ...s, upcomingDate: s.first_air_date }));

  if (mediaType.value === 'movie') return movies.sort((a, b) => a.upcomingDate.localeCompare(b.upcomingDate));
  if (mediaType.value === 'serie') return series.sort((a, b) => a.upcomingDate.localeCompare(b.upcomingDate));
  return [...movies, ...series].sort((a, b) => b.popularity - a.popularity);
});

const filteredRecommendations = computed(() => {
  if (mediaType.value === 'all') return generalRecommendations.value;
  return generalRecommendations.value.filter(item => item.type === mediaType.value);
});

const currentChristmas = computed(() => {
  if (mediaType.value === 'movie') return christmasMovies.value;
  if (mediaType.value === 'serie') return christmasSeries.value;
  return [...christmasMovies.value, ...christmasSeries.value]
    .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
    .slice(0, 24);
});

const actionItems = computed(() => {
  const seen = new Set();
  const result = [];

  notifStore.watchlistNotifications.forEach(n => {
    if (!n.mediaId || !n.mediaType) return;
    if (mediaType.value !== 'all' && n.mediaType !== mediaType.value) return;
    const key = `${n.mediaType}-${n.mediaId}`;
    if (seen.has(key)) return;
    seen.add(key);

    result.push({
      id: n.mediaId,
      type: n.mediaType,
      status: n.type,
      notifType: n.type,
      hasNewEpisodes: n.type === 'NEW_SEASON' || n.type === 'NEW_EPISODE',
      isNewSeason: n.type === 'NEW_SEASON',
      latestEpisodeCode: n.episodeCode || null,
      personName: n.personName || null,
      data: {
        title: n.title,
        posterUrl: n.posterPath
      }
    });
  });

  let libItems = userLibrary.value
    .map(i => {
      const epInfo = i.type === 'serie' ? newEpisodesMap.value[i.id] : null;
      return {
        ...i,
        hasNewEpisodes: Boolean(epInfo && i.status === 'WATCHED'),
        isNewSeason: Boolean(epInfo?.isNewSeason),
        latestEpisodeCode: epInfo?.latestEpisodeCode || null
      };
    })
    .filter(i => i.hasNewEpisodes || i.status === 'WATCHING' || (i.status === 'WATCHED' && !i.rating));

  if (mediaType.value !== 'all') {
    libItems = libItems.filter(i => i.type === mediaType.value);
  }

  libItems
    .sort((a, b) => {
      if (a.hasNewEpisodes && !b.hasNewEpisodes) return -1;
      if (b.hasNewEpisodes && !a.hasNewEpisodes) return 1;
      if (a.status === 'WATCHING' && b.status !== 'WATCHING') return -1;
      if (b.status === 'WATCHING' && a.status !== 'WATCHING') return 1;
      return 0;
    })
    .forEach(i => {
      const key = `${i.type}-${i.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        result.push(i);
      }
    });

  return result.slice(0, 15);
});

const formatShortDate = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short' }).format(d);
};

const pickLogoPath = (detailsData) => {
  const logos = detailsData?.images?.logos;
  if (!Array.isArray(logos) || logos.length === 0) return null;
  const currentLang = locale.value === 'en' ? 'en' : 'fr';
  const match =
    logos.find(l => l.iso_639_1 === currentLang) ||
    logos.find(l => l.iso_639_1 === 'en') ||
    logos.find(l => !l.iso_639_1) ||
    logos[0];
  return match?.file_path || null;
};

const formatSpotlightMeta = (item) => {
  const parts = [];
  if (item.media_type === 'movie' && item.runtime > 0) {
    const h = Math.floor(item.runtime / 60);
    const m = item.runtime % 60;
    parts.push(h > 0 ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`);
  } else if (item.media_type === 'serie' && item.number_of_seasons) {
    parts.push(`${item.number_of_seasons} ${t('media.seasons', item.number_of_seasons)}`);
  }
  if (Array.isArray(item.genres) && item.genres.length > 0) {
    parts.push(item.genres.slice(0, 3).map(g => g.name).join(', '));
  }
  return parts.join(' • ');
};

const fetchSpotlight = async () => {
  try {
    const res = await apiClient.get('/movies/spotlight');
    backendSpotlight.value = Array.isArray(res.data) ? res.data : [];
    startSpotlightCycle();
  } catch (e) {
    console.error('Error fetching spotlight:', e);
  } finally {
    loadingSpotlight.value = false;
  }
};

const fetchMovies = async () => {
  const [trendingRes, popularRes, inTheaterRes, upcomingRes] = await Promise.all([
    apiClient.get('/movies/trending/day'),
    apiClient.get('/movies/trending'),
    apiClient.get('/movies/in-theater'),
    apiClient.get('/movies/upcoming')
  ]);
  dayTrendingMovies.value = (trendingRes.data.results || []).map(m => ({ ...m, media_type: 'movie' }));
  popularMovies.value = (popularRes.data.results || []).map(m => ({ ...m, media_type: 'movie' }));
  inTheaterMovies.value = (inTheaterRes.data.results || []).map(m => ({ ...m, media_type: 'movie' }));
  upcomingMovies.value = (upcomingRes.data.results || []).map(m => ({ ...m, media_type: 'movie' }));
};

const fetchSeries = async () => {
  const [trendingRes, popularRes, upcomingRes] = await Promise.all([
    apiClient.get('/series/trending/day'),
    apiClient.get('/series/trending'),
    apiClient.get('/series/upcoming')
  ]);
  dayTrendingSeries.value = (trendingRes.data.results || []).map(s => ({ ...s, media_type: 'serie' }));
  popularSeries.value = (popularRes.data.results || []).map(s => ({ ...s, media_type: 'serie' }));
  upcomingSeries.value = (upcomingRes.data.results || []).map(s => ({ ...s, media_type: 'serie' }));
};

const fetchChristmas = async () => {
  if (!isHolidayActive.value) return;
  if (christmasMovies.value.length > 0 || christmasSeries.value.length > 0) return;
  try {
    const [mRes, sRes] = await Promise.all([
      apiClient.get('/movies/christmas'),
      apiClient.get('/series/christmas')
    ]);
    christmasMovies.value = (mRes.data.results || []).map(m => ({ ...m, media_type: 'movie' }));
    christmasSeries.value = (sRes.data.results || []).map(s => ({ ...s, media_type: 'serie' }));
  } catch (e) {
    console.error('Error fetching Christmas selection:', e);
  }
};

const fetchGeneralRecommendations = async (forceRefresh = false) => {
  const token = localStorage.getItem('user_token');
  if (!token) return;
  if (forceRefresh) loadingRecs.value = true;
  try {
    const response = await apiClient.get('/recommendations/general', {
      params: { forceRefresh }
    });
    generalRecommendations.value = response.data;
    if (forceRefresh && sliderRecommendations.value) {
      sliderRecommendations.value.scrollTo({ left: 0, behavior: 'smooth' });
    }
  } catch (e) {
    console.error(e);
  } finally {
    loadingRecs.value = false;
  }
};

const fetchUserLibrary = async () => {
  const token = localStorage.getItem('user_token');
  if (!token) return;
  try {
    const [moviesRes, seriesRes, newEpRes] = await Promise.all([
      apiClient.get('/user/movies'),
      apiClient.get('/user/series'),
      apiClient.get('/user/series/new-episodes').catch(() => ({ data: [] }))
    ]);
    rawUserMovies.value = moviesRes.data || [];
    rawUserSeries.value = seriesRes.data || [];
    userLibraryLoaded.value = true;
    const m = rawUserMovies.value.map(i => ({ id: i.movie.id, type: 'movie', status: i.status, data: i.movie, rating: i.rating }));
    const s = rawUserSeries.value.map(i => ({ id: i.serie.id, type: 'serie', status: i.status, data: i.serie, rating: i.rating }));
    userLibrary.value = [...m, ...s];

    const epMap = {};
    (newEpRes.data || []).forEach(entry => {
      epMap[entry.serieId] = entry;
    });
    newEpisodesMap.value = epMap;
  } catch (error) {
    console.error('Erreur récupération bibliothèque:', error);
  }
};

const markSerieAsWatching = async (item, event) => {
  if (event) event.stopPropagation();
  try {
    await apiClient.put(`/user/series/status/${item.id}`, { status: 'WATCHING' });
    const target = userLibrary.value.find(i => i.id === item.id && i.type === 'serie');
    if (target) target.status = 'WATCHING';
    delete newEpisodesMap.value[item.id];
  } catch (error) {
    console.error('Erreur mise à jour statut série:', error);
  }
};

const loadAllData = () => {
  loadingSpotlight.value = true;
  loadingCarousels.value = true;

  fetchSpotlight();

  Promise.all([fetchMovies(), fetchSeries()])
    .catch(error => console.error('Erreur de chargement:', error))
    .finally(() => {
      loadingCarousels.value = false;
      loadingSpotlight.value = false;
    });

  if (localStorage.getItem('user_token')) {
    fetchGeneralRecommendations();
    fetchUserLibrary();
    notifStore.fetchNotifications();
  }

  if (isHolidayActive.value) {
    fetchChristmas();
  }
};

const refreshRecommendations = () => fetchGeneralRecommendations(true);

const getStatusInfo = (item) => {
  const type = item.media_type || item.type;
  const libItem = userLibrary.value.find(i => i.id === item.id && i.type === type);

  if (!libItem) {
    return { icon: 'mdi-plus', text: t('home.added'), btnClass: 'qa-btn-outlined', hasStatus: false };
  }

  switch (libItem.status) {
    case 'TO_WATCH':
      return { icon: 'mdi-clock-outline', text: t('home.toWatch'), btnClass: 'qa-btn-white', hasStatus: true };
    case 'WATCHING':
      return { icon: 'mdi-play-circle-outline', text: t('home.watching'), btnClass: 'qa-btn-info', hasStatus: true };
    case 'WATCHED':
      return { icon: 'mdi-check-all', text: t('home.watched'), btnClass: 'qa-btn-success', hasStatus: true };
    case 'DROPPED':
      return { icon: 'mdi-thumb-down-outline', text: t('common.dropped'), btnClass: 'qa-btn-error', hasStatus: true };
    default:
      return { icon: 'mdi-plus', text: t('home.added'), btnClass: 'qa-btn-outlined', hasStatus: false };
  }
};

const checkAuth = (message) => {
  if (!localStorage.getItem('user_token')) {
    authMessage.value = message;
    dialogAuth.value = true;
    return false;
  }
  return true;
};

const addToWatchlist = async (item, event) => {
  if (event) event.stopPropagation();
  const type = item.media_type || item.type;
  if (userLibrary.value.find(i => i.id === item.id && i.type === type)) return;
  if (!checkAuth(t('auth.mustLogin'))) return;

  const routePath = type === 'serie' ? `/user/series/to-watch/${item.id}` : `/user/movies/to-watch/${item.id}`;
  try {
    await apiClient.post(routePath, {});
    userLibrary.value.push({ id: item.id, type, status: 'TO_WATCH', rating: null });
  } catch (error) {
    console.error("Erreur lors de l'ajout :", error);
  }
};

watch(isHolidayActive, (active) => {
  if (active) fetchChristmas();
});

watch(mediaType, async () => {
  await nextTick();
  [
    sliderActions.value,
    sliderChristmas.value,
    sliderTrending.value,
    sliderPopular.value,
    sliderInTheater.value,
    sliderUpcoming.value,
    sliderRecommendations.value
  ].forEach(el => {
    if (el) el.scrollTo({ left: 0, behavior: 'smooth' });
  });
});

onMounted(loadAllData);
onUnmounted(() => clearInterval(spotlightTimer));
</script>

<template>
  <div class="main-page">
    <!-- Spotlight Hero (lightweight single-active-slide fade for instant LCP & zero CLS) -->
    <div v-if="loadingSpotlight && !activeSpotlight" class="hero-skeleton mb-6">
      <div class="spotlight-content-container">
        <div class="spotlight-inner">
          <div class="d-flex ga-2 mb-4">
            <span class="skel-pill" style="width: 90px;"></span>
            <span class="skel-pill" style="width: 68px;"></span>
            <span class="skel-pill" style="width: 82px;"></span>
          </div>
          <div class="skel-line mb-4" style="width: 320px; height: 42px;"></div>
          <div class="skel-line mb-3" style="width: 240px; height: 18px;"></div>
          <div class="skel-line mb-6" style="width: min(500px, 85vw); height: 54px;"></div>
          <div class="d-flex ga-3">
            <span class="skel-btn" style="width: 140px;"></span>
            <span class="skel-btn" style="width: 170px;"></span>
          </div>
        </div>
      </div>
    </div>

    <section
      v-else-if="activeSpotlight"
      class="hero-spotlight-wrapper mb-6"
      @touchstart.passive="onHeroTouchStart"
      @touchend.passive="onHeroTouchEnd"
    >
      <transition :name="slideDirection === 'next' ? 'spotlight-next' : 'spotlight-prev'">
        <div
          :key="`slide-${activeSpotlight.media_type}-${activeSpotlight.id}`"
          class="spotlight-slide"
          @click="openActiveSpotlight(activeSpotlight)"
        >
          <img
            class="spotlight-backdrop"
            :src="
              activeSpotlight.backdrop_path
                ? `https://image.tmdb.org/t/p/w1280${activeSpotlight.backdrop_path}`
                : activeSpotlight.poster_path
                ? `https://image.tmdb.org/t/p/w500${activeSpotlight.poster_path}`
                : noPoster
            "
            :srcset="
              activeSpotlight.backdrop_path
                ? `https://image.tmdb.org/t/p/w780${activeSpotlight.backdrop_path} 780w, https://image.tmdb.org/t/p/w1280${activeSpotlight.backdrop_path} 1280w`
                : undefined
            "
            sizes="100vw"
            :alt="activeSpotlight.title || activeSpotlight.name"
            fetchpriority="high"
            loading="eager"
            decoding="sync"
          />
          <div class="spotlight-grad-left"></div>
          <div class="spotlight-grad-bottom"></div>
          <div class="spotlight-bottom-blur"></div>

          <div class="spotlight-content-container">
            <div class="spotlight-inner">
              <div class="d-flex align-center flex-wrap ga-2 mb-4">
                <span class="featured-pill">{{ $t('home.featured') }}</span>
                <span class="meta-pill">
                  {{ activeSpotlight.media_type === 'serie' ? $t('common.series').toUpperCase() : $t('common.movie').toUpperCase() }}
                </span>
                <span v-if="activeSpotlight.releaseYear || activeSpotlight.release_date || activeSpotlight.first_air_date" class="meta-pill">
                  {{ activeSpotlight.releaseYear || (activeSpotlight.release_date || activeSpotlight.first_air_date).split('-')[0] }}
                </span>
                <span v-if="activeSpotlight.vote_average > 0" class="meta-pill meta-pill-score">
                  <i class="mdi mdi-star mr-1" style="color: #fbbf24; font-size: 14px;" aria-hidden="true"></i>
                  {{ (Math.round(activeSpotlight.vote_average * 10) / 10).toFixed(1).replace('.', ',') }} {{ $t('common.tmdb') }}
                </span>
              </div>

              <div class="spotlight-title-wrap mb-3">
                <img
                  v-if="activeSpotlight.logoPath"
                  :src="`https://image.tmdb.org/t/p/w500${activeSpotlight.logoPath}`"
                  :width="getLogoDimensions(activeSpotlight).width"
                  :height="getLogoDimensions(activeSpotlight).height"
                  :alt="activeSpotlight.title || activeSpotlight.name"
                  class="spotlight-logo"
                  loading="eager"
                  decoding="async"
                />
                <h1 v-else class="spotlight-title">
                  {{ activeSpotlight.title || activeSpotlight.name }}
                </h1>
              </div>

              <p v-if="formatSpotlightMeta(activeSpotlight)" class="spotlight-meta mb-3">
                {{ formatSpotlightMeta(activeSpotlight) }}
              </p>

              <p class="spotlight-overview mb-6">
                {{ activeSpotlight.overview || $t('common.noDescription') }}
              </p>

              <div class="d-flex align-center flex-wrap ga-3">
                <button
                  type="button"
                  class="spotlight-btn spotlight-primary-btn"
                  @click.stop="router.push(`/${activeSpotlight.media_type}/${activeSpotlight.id}`)"
                >
                  <i class="mdi mdi-information-outline" aria-hidden="true"></i>
                  <span>{{ $t('common.details') }}</span>
                </button>

                <button
                  type="button"
                  class="spotlight-btn spotlight-glass-btn"
                  @click.stop="addToWatchlist(activeSpotlight, $event)"
                >
                  <i class="mdi" :class="getStatusInfo(activeSpotlight).icon" aria-hidden="true"></i>
                  <span>{{ getStatusInfo(activeSpotlight).text }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </transition>

      <!-- Subtle Carousel Controls (outside transition so they stay rock-steady) -->
      <button
        v-if="spotlightItems.length > 1"
        type="button"
        class="hero-arrow hero-arrow-prev"
        :aria-label="$t('common.previous')"
        @click.stop="stepSpotlight(-1)"
      >
        <i class="mdi mdi-chevron-left" aria-hidden="true"></i>
      </button>
      <button
        v-if="spotlightItems.length > 1"
        type="button"
        class="hero-arrow hero-arrow-next"
        :aria-label="$t('common.next')"
        @click.stop="stepSpotlight(1)"
      >
        <i class="mdi mdi-chevron-right" aria-hidden="true"></i>
      </button>

      <div v-if="spotlightItems.length > 1" class="hero-dots" @click.stop>
        <button
          v-for="(s, i) in spotlightItems"
          :key="`dot-${s.media_type}-${s.id}`"
          type="button"
          class="hero-dot"
          :class="{ 'hero-dot-active': i === activeSpotlightIdx }"
          :aria-label="s.title || s.name"
          @click="goToSpotlight(i)"
        ></button>
      </div>
    </section>

    <!-- Annual Recap Promo Banner (Auto: Dec 1 – Jan 10 every year) -->
    <div v-if="showAnnualRecapBanner" class="px-4 px-md-8 mt-5 mb-5">
      <div
        class="annual-recap-banner"
        :class="{ 'annual-recap-banner-holiday': isHolidayActive }"
        role="button"
        tabindex="0"
        @click="openAnnualRecap"
        @keydown.enter.prevent="openAnnualRecap"
      >
        <span class="recap-border-runner recap-runner-warm" aria-hidden="true"></span>
        <span class="recap-border-runner recap-runner-festive" aria-hidden="true"></span>

        <div class="recap-banner-inner">
          <div class="recap-banner-left">
            <div class="recap-banner-icon" aria-hidden="true">
              <i class="mdi mdi-star-four-points"></i>
            </div>
            <div class="recap-banner-copy">
              <div class="recap-banner-title-row">
                <span class="recap-year-pill">{{ $t('share.recapLabel') }} {{ annualRecapYear }}</span>
                <span class="recap-banner-text">
                  {{ $t('home.annualRecapBanner', { year: annualRecapYear }) }}
                </span>
              </div>
              <p class="recap-banner-subtitle mb-0">
                {{ $t('home.annualRecapSubtitle') }}
              </p>
            </div>
          </div>

          <div class="recap-banner-actions">
            <span class="recap-banner-cta">
              <i v-if="loadingRecapStats" class="mdi mdi-loading mdi-spin" aria-hidden="true"></i>
              <template v-else>
                <span>{{ $t('home.annualRecapAction') }}</span>
                <i class="mdi mdi-arrow-right" aria-hidden="true"></i>
              </template>
            </span>
            <button
              type="button"
              class="recap-banner-close"
              :aria-label="$t('common.close')"
              @click.stop="dismissRecapBanner"
            >
              <i class="mdi mdi-close" aria-hidden="true"></i>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Filter Toggle (always rendered at fixed slot to avoid CLS when carousels load) -->
    <div class="d-flex justify-end px-4 px-md-8 mb-6 toggle-container">
      <div class="filter-toggle" role="group">
        <button
          type="button"
          class="filter-toggle-btn"
          :class="{ 'filter-toggle-active': mediaType === 'all' }"
          @click="mediaType = 'all'"
        >
          {{ $t('home.general') }}
        </button>
        <button
          type="button"
          class="filter-toggle-btn"
          :class="{ 'filter-toggle-active': mediaType === 'movie' }"
          @click="mediaType = 'movie'"
        >
          {{ $t('common.movies') }}
        </button>
        <button
          type="button"
          class="filter-toggle-btn"
          :class="{ 'filter-toggle-active': mediaType === 'serie' }"
          @click="mediaType = 'serie'"
        >
          {{ $t('common.seriesPlural') }}
        </button>
      </div>
    </div>

    <!-- Carousels Skeleton Loading -->
    <div v-if="loadingCarousels" class="px-4 px-md-8 pt-2">
      <div v-for="i in 3" :key="`skel-section-${i}`" class="mb-10">
        <div class="skel-line mb-5" style="width: 220px; height: 26px;"></div>
        <div class="d-flex overflow-hidden ga-5">
          <div v-for="n in 8" :key="`skel-card-${n}`" class="skel-card"></div>
        </div>
      </div>
    </div>

    <div v-else>
      <!-- Section Votre suivi -->
      <section v-if="authStore.showWatchlistOnMainPage && actionItems.length > 0" class="carousel-section pb-8">
        <div class="d-flex align-center justify-space-between section-header">
          <h2 class="text-h5 font-weight-bold mb-2 section-title">{{ $t('home.followUp') }}</h2>
          <div class="navigation-arrows">
            <button type="button" class="nav-arrow-btn" :aria-label="$t('common.previous')" @click="scroll(sliderActions, 'prev')">
              <i class="mdi mdi-chevron-left" aria-hidden="true"></i>
            </button>
            <button type="button" class="nav-arrow-btn" :aria-label="$t('common.next')" @click="scroll(sliderActions, 'next')">
              <i class="mdi mdi-chevron-right" aria-hidden="true"></i>
            </button>
          </div>
        </div>

        <div ref="sliderActions" class="poster-track">
          <div v-for="item in actionItems" :key="`action-item-${item.type}-${item.id}`" class="card-container card-tooltip" :data-tooltip="item.data.title || item.data.name">
            <div class="border-wrapper">
              <div class="movie-card" @click="$router.push(`/${item.type}/${item.id}`)">
                <img
                  :src="posterSrc(item.data.posterUrl)"
                  :alt="item.data.title || item.data.name"
                  width="150"
                  height="225"
                  loading="lazy"
                  decoding="async"
                  class="movie-img"
                />

                <div v-if="mediaType === 'all'" class="badge-container">
                  <span class="poster-badge" :class="item.type === 'serie' ? 'badge-purple' : 'badge-dark'">
                    {{ item.type === 'serie' ? $t('common.series') : $t('common.movie') }}
                  </span>
                </div>

                <div class="badge-container-bottom">
                  <span
                    v-if="item.hasNewEpisodes"
                    class="poster-badge badge-pink"
                    :title="item.latestEpisodeCode ? `${item.isNewSeason ? $t('home.newSeason') : $t('home.newEpisode')} (${item.latestEpisodeCode})` : ''"
                  >
                    <i class="mdi mdi-star-four-points" aria-hidden="true"></i>
                    {{ item.isNewSeason ? $t('home.newSeason') : $t('home.newEpisode') }}
                  </span>
                  <span v-else-if="item.notifType === 'WORK_RELEASED'" class="poster-badge badge-green">
                    <i class="mdi mdi-movie-open-check-outline" aria-hidden="true"></i>
                    {{ $t('notifications.workReleased') }}
                  </span>
                  <span v-else-if="item.notifType === 'FAVORITE_PERSON_RELEASE'" class="poster-badge badge-purple" :title="item.personName">
                    <i class="mdi mdi-heart" aria-hidden="true"></i>
                    {{ item.personName || $t('notifications.favRelease') }}
                  </span>
                  <span v-else class="poster-badge" :class="item.status === 'WATCHING' ? 'badge-blue' : 'badge-green'">
                    <i class="mdi" :class="item.status === 'WATCHING' ? 'mdi-play-circle-outline' : 'mdi-star-outline'" aria-hidden="true"></i>
                    {{ item.status === 'WATCHING' ? $t('home.watching') : $t('common.rating') }}
                  </span>
                </div>

                <div class="quick-actions-overlay">
                  <button type="button" class="qa-btn qa-btn-white hover-scale" :data-tooltip="$t('common.details')" :aria-label="`${$t('common.details')} — ${item.data.title || item.data.name}`" @click.stop="$router.push(`/${item.type}/${item.id}`)">
                    <i class="mdi mdi-arrow-right" aria-hidden="true"></i>
                  </button>
                  <button
                    v-if="item.hasNewEpisodes"
                    type="button"
                    class="qa-btn qa-btn-purple hover-scale"
                    :data-tooltip="$t('home.resumeWatching')"
                    :aria-label="`${$t('home.resumeWatching')} — ${item.data.title || item.data.name}`"
                    @click.stop="markSerieAsWatching(item, $event)"
                  >
                    <i class="mdi mdi-play-circle-outline" aria-hidden="true"></i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Section Recommandations -->
      <section v-if="filteredRecommendations.length > 0" class="carousel-section pb-8">
        <div class="d-flex align-center justify-space-between section-header">
          <h2 class="text-h5 font-weight-bold mb-2 section-title d-flex align-center">
            <i class="mdi mdi-star-shooting mr-2" style="color: #8C52FF; font-size: 26px;" aria-hidden="true"></i>
            {{ $t('home.recommended') }}
            <button
              type="button"
              class="nav-arrow-btn ml-2"
              :class="{ 'is-spinning': loadingRecs }"
              style="color: #8C52FF;"
              :aria-label="$t('common.refresh')"
              :title="$t('common.refresh')"
              @click="refreshRecommendations"
            >
              <i class="mdi mdi-refresh" aria-hidden="true"></i>
            </button>
          </h2>
          <div class="navigation-arrows">
            <button type="button" class="nav-arrow-btn" :aria-label="$t('common.previous')" @click="scroll(sliderRecommendations, 'prev')">
              <i class="mdi mdi-chevron-left" aria-hidden="true"></i>
            </button>
            <button type="button" class="nav-arrow-btn" :aria-label="$t('common.next')" @click="scroll(sliderRecommendations, 'next')">
              <i class="mdi mdi-chevron-right" aria-hidden="true"></i>
            </button>
          </div>
        </div>

        <div ref="sliderRecommendations" class="poster-track">
          <div v-for="item in filteredRecommendations" :key="`rec-item-${item.type}-${item.id}`" class="card-container card-tooltip" :data-tooltip="item.title || item.name">
            <div class="border-wrapper">
              <div class="movie-card" @click="$router.push(`/${item.type}/${item.id}`)">
                <img
                  :src="posterSrc(item.posterPath)"
                  :alt="item.title || item.name"
                  width="150"
                  height="225"
                  loading="lazy"
                  decoding="async"
                  class="movie-img"
                />

                <div v-if="mediaType === 'all'" class="badge-container">
                  <span class="poster-badge" :class="item.type === 'serie' ? 'badge-purple' : 'badge-dark'">
                    {{ item.type === 'serie' ? $t('common.series') : $t('common.movie') }}
                  </span>
                </div>

                <div v-if="item.voteAverage" class="badge-container-bottom">
                  <span class="poster-badge badge-black">
                    <i class="mdi mdi-star" style="color: #fbbf24;" aria-hidden="true"></i>
                    {{ Math.round(item.voteAverage * 10) / 10 }}
                  </span>
                </div>

                <div class="quick-actions-overlay">
                  <button type="button" class="qa-btn qa-btn-white hover-scale" :data-tooltip="$t('common.details')" :aria-label="`${$t('common.details')} — ${item.title || item.name}`" @click.stop="$router.push(`/${item.type}/${item.id}`)">
                    <i class="mdi mdi-play" aria-hidden="true"></i>
                  </button>
                  <button
                    type="button"
                    class="qa-btn"
                    :class="[getStatusInfo(item).btnClass, { 'hover-scale': !getStatusInfo(item).hasStatus }]"
                    :data-tooltip="getStatusInfo(item).text"
                    :aria-label="`${getStatusInfo(item).text} — ${item.title || item.name}`"
                    :style="{ cursor: getStatusInfo(item).hasStatus ? 'default' : 'pointer' }"
                    @click.stop="addToWatchlist(item, $event)"
                  >
                    <i class="mdi" :class="getStatusInfo(item).icon" aria-hidden="true"></i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Section Spécial Noël (visible uniquement quand le thème Noël est actif) -->
      <section v-if="isHolidayActive && currentChristmas.length > 0" class="carousel-section pb-8">
        <div class="d-flex align-center justify-space-between section-header">
          <h2 class="text-h5 font-weight-bold mb-2 section-title d-flex align-center">
            <i class="mdi mdi-snowflake mr-2 holiday-snowflake-title-icon" aria-hidden="true"></i>
            {{ $t('home.christmasSpecial') }}
          </h2>
          <div class="navigation-arrows">
            <button type="button" class="nav-arrow-btn" :aria-label="$t('common.previous')" @click="scroll(sliderChristmas, 'prev')">
              <i class="mdi mdi-chevron-left" aria-hidden="true"></i>
            </button>
            <button type="button" class="nav-arrow-btn" :aria-label="$t('common.next')" @click="scroll(sliderChristmas, 'next')">
              <i class="mdi mdi-chevron-right" aria-hidden="true"></i>
            </button>
          </div>
        </div>

        <div ref="sliderChristmas" class="poster-track">
          <div v-for="item in currentChristmas" :key="`xmas-${item.media_type}-${item.id}`" class="card-container card-tooltip" :data-tooltip="item.title || item.name">
            <div class="border-wrapper">
              <div class="movie-card" @click="$router.push(`/${item.media_type}/${item.id}`)">
                <img
                  :src="posterSrc(item.poster_path)"
                  :alt="item.title || item.name"
                  width="150"
                  height="225"
                  loading="lazy"
                  decoding="async"
                  class="movie-img"
                />

                <div v-if="mediaType === 'all'" class="badge-container">
                  <span class="poster-badge" :class="item.media_type === 'serie' ? 'badge-purple' : 'badge-dark'">
                    {{ item.media_type === 'serie' ? $t('common.series') : $t('common.movie') }}
                  </span>
                </div>

                <div v-if="item.vote_average > 0" class="badge-container-bottom">
                  <span class="poster-badge badge-black">
                    <i class="mdi mdi-star" style="color: #fbbf24;" aria-hidden="true"></i>
                    {{ (Math.round(item.vote_average * 10) / 10).toFixed(1) }}
                  </span>
                </div>

                <div class="quick-actions-overlay">
                  <button type="button" class="qa-btn qa-btn-white hover-scale" :data-tooltip="$t('common.details')" :aria-label="`${$t('common.details')} — ${item.title || item.name}`" @click.stop="$router.push(`/${item.media_type}/${item.id}`)">
                    <i class="mdi mdi-play" aria-hidden="true"></i>
                  </button>
                  <button
                    type="button"
                    class="qa-btn"
                    :class="[getStatusInfo(item).btnClass, { 'hover-scale': !getStatusInfo(item).hasStatus }]"
                    :data-tooltip="getStatusInfo(item).text"
                    :aria-label="`${getStatusInfo(item).text} — ${item.title || item.name}`"
                    :style="{ cursor: getStatusInfo(item).hasStatus ? 'default' : 'pointer' }"
                    @click.stop="addToWatchlist(item, $event)"
                  >
                    <i class="mdi" :class="getStatusInfo(item).icon" aria-hidden="true"></i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Section Tendances -->
      <section class="carousel-section pb-8">
        <div class="d-flex align-center justify-space-between section-header">
          <h2 class="text-h5 font-weight-bold mb-2 section-title">{{ $t('home.trending') }}</h2>
          <div class="navigation-arrows">
            <button type="button" class="nav-arrow-btn" :aria-label="$t('common.previous')" @click="scroll(sliderTrending, 'prev')">
              <i class="mdi mdi-chevron-left" aria-hidden="true"></i>
            </button>
            <button type="button" class="nav-arrow-btn" :aria-label="$t('common.next')" @click="scroll(sliderTrending, 'next')">
              <i class="mdi mdi-chevron-right" aria-hidden="true"></i>
            </button>
          </div>
        </div>

        <div ref="sliderTrending" class="poster-track poster-track-ranked">
          <div v-for="(item, index) in currentTrending" :key="`trend-${item.media_type}-${item.id}`" class="card-container card-tooltip" :data-tooltip="item.title || item.name">
            <div class="border-wrapper">
              <div class="movie-card" @click="$router.push(`/${item.media_type}/${item.id}`)">
                <img
                  :src="posterSrc(item.poster_path)"
                  :alt="item.title || item.name"
                  width="150"
                  height="225"
                  loading="lazy"
                  decoding="async"
                  class="movie-img"
                />

                <div v-if="mediaType === 'all'" class="badge-container">
                  <span class="poster-badge" :class="item.media_type === 'serie' ? 'badge-purple' : 'badge-dark'">
                    {{ item.media_type === 'serie' ? $t('common.series') : $t('common.movie') }}
                  </span>
                </div>

                <div class="quick-actions-overlay">
                  <button type="button" class="qa-btn qa-btn-white hover-scale" :data-tooltip="$t('common.details')" :aria-label="`${$t('common.details')} — ${item.title || item.name}`" @click.stop="$router.push(`/${item.media_type}/${item.id}`)">
                    <i class="mdi mdi-play" aria-hidden="true"></i>
                  </button>
                  <button
                    type="button"
                    class="qa-btn"
                    :class="[getStatusInfo(item).btnClass, { 'hover-scale': !getStatusInfo(item).hasStatus }]"
                    :data-tooltip="getStatusInfo(item).text"
                    :aria-label="`${getStatusInfo(item).text} — ${item.title || item.name}`"
                    :style="{ cursor: getStatusInfo(item).hasStatus ? 'default' : 'pointer' }"
                    @click.stop="addToWatchlist(item, $event)"
                  >
                    <i class="mdi" :class="getStatusInfo(item).icon" aria-hidden="true"></i>
                  </button>
                </div>
              </div>
            </div>
            <svg class="ranking-number" viewBox="0 0 160 120" overflow="visible" aria-hidden="true">
              <text x="0" y="105" class="svg-text">{{ index + 1 }}</text>
            </svg>
          </div>
        </div>
      </section>

      <!-- Section Populaires -->
      <section class="carousel-section pb-8">
        <div class="d-flex align-center justify-space-between section-header">
          <h2 class="text-h5 font-weight-bold mb-2 section-title">{{ $t('home.popular') }}</h2>
          <div class="navigation-arrows">
            <button type="button" class="nav-arrow-btn" :aria-label="$t('common.previous')" @click="scroll(sliderPopular, 'prev')">
              <i class="mdi mdi-chevron-left" aria-hidden="true"></i>
            </button>
            <button type="button" class="nav-arrow-btn" :aria-label="$t('common.next')" @click="scroll(sliderPopular, 'next')">
              <i class="mdi mdi-chevron-right" aria-hidden="true"></i>
            </button>
          </div>
        </div>

        <div ref="sliderPopular" class="poster-track poster-track-ranked">
          <div v-for="(item, index) in currentPopular" :key="`pop-${item.media_type}-${item.id}`" class="card-container card-tooltip" :data-tooltip="item.title || item.name">
            <div class="border-wrapper">
              <div class="movie-card" @click="$router.push(`/${item.media_type}/${item.id}`)">
                <img
                  :src="posterSrc(item.poster_path)"
                  :alt="item.title || item.name"
                  width="150"
                  height="225"
                  loading="lazy"
                  decoding="async"
                  class="movie-img"
                />

                <div v-if="mediaType === 'all'" class="badge-container">
                  <span class="poster-badge" :class="item.media_type === 'serie' ? 'badge-purple' : 'badge-dark'">
                    {{ item.media_type === 'serie' ? $t('common.series') : $t('common.movie') }}
                  </span>
                </div>

                <div class="quick-actions-overlay">
                  <button type="button" class="qa-btn qa-btn-white hover-scale" :data-tooltip="$t('common.details')" :aria-label="`${$t('common.details')} — ${item.title || item.name}`" @click.stop="$router.push(`/${item.media_type}/${item.id}`)">
                    <i class="mdi mdi-play" aria-hidden="true"></i>
                  </button>
                  <button
                    type="button"
                    class="qa-btn"
                    :class="[getStatusInfo(item).btnClass, { 'hover-scale': !getStatusInfo(item).hasStatus }]"
                    :data-tooltip="getStatusInfo(item).text"
                    :aria-label="`${getStatusInfo(item).text} — ${item.title || item.name}`"
                    :style="{ cursor: getStatusInfo(item).hasStatus ? 'default' : 'pointer' }"
                    @click.stop="addToWatchlist(item, $event)"
                  >
                    <i class="mdi" :class="getStatusInfo(item).icon" aria-hidden="true"></i>
                  </button>
                </div>
              </div>
            </div>
            <svg class="ranking-number" viewBox="0 0 160 120" overflow="visible" aria-hidden="true">
              <text x="0" y="105" class="svg-text">{{ index + 1 }}</text>
            </svg>
          </div>
        </div>
      </section>

      <!-- Section En Salles -->
      <section v-if="mediaType === 'movie' || mediaType === 'all'" class="carousel-section pb-8">
        <div class="d-flex align-center justify-space-between section-header">
          <h2 class="text-h5 font-weight-bold mb-2 section-title" :title="$t('home.releasedRecently')">{{ $t('home.theaters') }}</h2>
          <div class="navigation-arrows">
            <button type="button" class="nav-arrow-btn" :aria-label="$t('common.previous')" @click="scroll(sliderInTheater, 'prev')">
              <i class="mdi mdi-chevron-left" aria-hidden="true"></i>
            </button>
            <button type="button" class="nav-arrow-btn" :aria-label="$t('common.next')" @click="scroll(sliderInTheater, 'next')">
              <i class="mdi mdi-chevron-right" aria-hidden="true"></i>
            </button>
          </div>
        </div>

        <div ref="sliderInTheater" class="poster-track poster-track-ranked">
          <div v-for="(movie, index) in filteredInTheaterMovies" :key="`in-theater-${movie.id}`" class="card-container card-tooltip" :data-tooltip="movie.title || movie.name">
            <div class="border-wrapper">
              <div class="movie-card" @click="$router.push(`/movie/${movie.id}`)">
                <img
                  :src="posterSrc(movie.poster_path)"
                  :alt="movie.title || movie.name"
                  width="150"
                  height="225"
                  loading="lazy"
                  decoding="async"
                  class="movie-img"
                />

                <div v-if="mediaType === 'all'" class="badge-container">
                  <span class="poster-badge badge-dark">{{ $t('common.movie') }}</span>
                </div>

                <div class="quick-actions-overlay">
                  <button type="button" class="qa-btn qa-btn-white hover-scale" :data-tooltip="$t('common.details')" :aria-label="`${$t('common.details')} — ${movie.title || movie.name}`" @click.stop="$router.push(`/movie/${movie.id}`)">
                    <i class="mdi mdi-play" aria-hidden="true"></i>
                  </button>
                  <button
                    type="button"
                    class="qa-btn"
                    :class="[getStatusInfo(movie).btnClass, { 'hover-scale': !getStatusInfo(movie).hasStatus }]"
                    :data-tooltip="getStatusInfo(movie).text"
                    :aria-label="`${getStatusInfo(movie).text} — ${movie.title || movie.name}`"
                    :style="{ cursor: getStatusInfo(movie).hasStatus ? 'default' : 'pointer' }"
                    @click.stop="addToWatchlist(movie, $event)"
                  >
                    <i class="mdi" :class="getStatusInfo(movie).icon" aria-hidden="true"></i>
                  </button>
                </div>
              </div>
            </div>
            <svg class="ranking-number" viewBox="0 0 160 120" overflow="visible" aria-hidden="true">
              <text x="0" y="105" class="svg-text">{{ index + 1 }}</text>
            </svg>
          </div>
        </div>
      </section>

      <!-- Section Bientôt -->
      <section v-if="currentUpcoming.length > 0" class="carousel-section pb-8">
        <div class="d-flex align-center justify-space-between section-header">
          <h2 class="text-h5 font-weight-bold mb-2 section-title">{{ $t('home.upcoming') }}</h2>
          <div class="navigation-arrows">
            <button type="button" class="nav-arrow-btn" :aria-label="$t('common.previous')" @click="scroll(sliderUpcoming, 'prev')">
              <i class="mdi mdi-chevron-left" aria-hidden="true"></i>
            </button>
            <button type="button" class="nav-arrow-btn" :aria-label="$t('common.next')" @click="scroll(sliderUpcoming, 'next')">
              <i class="mdi mdi-chevron-right" aria-hidden="true"></i>
            </button>
          </div>
        </div>

        <div ref="sliderUpcoming" class="poster-track">
          <div v-for="item in currentUpcoming" :key="`upcoming-${item.media_type}-${item.id}`" class="card-container card-tooltip" :data-tooltip="item.title || item.name">
            <div class="border-wrapper">
              <div class="movie-card" @click="$router.push(`/${item.media_type}/${item.id}`)">
                <img
                  :src="posterSrc(item.poster_path)"
                  :alt="item.title || item.name"
                  width="150"
                  height="225"
                  loading="lazy"
                  decoding="async"
                  class="movie-img"
                />

                <div v-if="mediaType === 'all'" class="badge-container">
                  <span class="poster-badge" :class="item.media_type === 'serie' ? 'badge-purple' : 'badge-dark'">
                    {{ item.media_type === 'serie' ? $t('common.series') : $t('common.movie') }}
                  </span>
                </div>

                <div class="badge-container-bottom">
                  <span class="poster-badge badge-purple">
                    {{ formatShortDate(item.upcomingDate) }}
                  </span>
                </div>

                <div class="quick-actions-overlay">
                  <button type="button" class="qa-btn qa-btn-white hover-scale" :data-tooltip="$t('common.details')" :aria-label="`${$t('common.details')} — ${item.title || item.name}`" @click.stop="$router.push(`/${item.media_type}/${item.id}`)">
                    <i class="mdi mdi-play" aria-hidden="true"></i>
                  </button>
                  <button
                    type="button"
                    class="qa-btn"
                    :class="[getStatusInfo(item).btnClass, { 'hover-scale': !getStatusInfo(item).hasStatus }]"
                    :data-tooltip="getStatusInfo(item).text"
                    :aria-label="`${getStatusInfo(item).text} — ${item.title || item.name}`"
                    :style="{ cursor: getStatusInfo(item).hasStatus ? 'default' : 'pointer' }"
                    @click.stop="addToWatchlist(item, $event)"
                  >
                    <i class="mdi" :class="getStatusInfo(item).icon" aria-hidden="true"></i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>

  <AuthDialog v-model="dialogAuth" :message="authMessage" />

  <ShareCardDialog
    v-if="shareRecapMounted"
    v-model="dialogShareRecap"
    mode="stats"
    initial-period="year"
    :stats-data="recapStatsData"
  />
</template>

<style scoped>
.main-page {
  width: 100%;
  overflow-x: hidden;
}

/* Lightweight CSS Skeletons */
@keyframes pulse-bg {
  0%, 100% { opacity: 0.45; }
  50% { opacity: 0.75; }
}

.skel-pill,
.skel-line,
.skel-btn,
.skel-card {
  background: rgba(255, 255, 255, 0.1);
  animation: pulse-bg 1.6s ease-in-out infinite;
}

:root[data-theme='light'] .skel-pill,
:root[data-theme='light'] .skel-line,
:root[data-theme='light'] .skel-btn,
:root[data-theme='light'] .skel-card {
  background: rgba(0, 0, 0, 0.08);
}

.skel-pill {
  height: 26px;
  border-radius: 999px;
  display: inline-block;
}

.skel-line {
  border-radius: 10px;
}

.skel-btn {
  height: 46px;
  border-radius: 10px;
  display: inline-block;
}

.skel-card {
  width: 158px;
  height: 233px;
  border-radius: 20px;
  flex-shrink: 0;
}

/* Hero Spotlight & Skeleton */
.hero-spotlight-wrapper,
.hero-skeleton {
  position: relative;
  width: 100%;
  height: 76vh;
  min-height: 540px;
  max-height: 780px;
  overflow: hidden;
  background: #0b0c10;
}

.hero-skeleton {
  display: flex;
  align-items: flex-end;
  padding-top: var(--header-total-height, 68px);
  padding-bottom: 56px;
  background: linear-gradient(135deg, rgba(140, 82, 255, 0.12) 0%, rgba(23, 25, 34, 0.9) 60%, var(--app-background) 100%);
}

.spotlight-slide {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: flex-end;
  padding-top: var(--header-total-height, 68px);
  padding-bottom: 56px;
  cursor: pointer;
}

/* Smooth GPU-composited horizontal slide (next / prev) */
.spotlight-next-enter-active,
.spotlight-next-leave-active,
.spotlight-prev-enter-active,
.spotlight-prev-leave-active {
  transition: transform 0.55s cubic-bezier(0.25, 0.8, 0.25, 1), opacity 0.45s ease;
  will-change: transform, opacity;
}

.spotlight-next-enter-from {
  transform: translateX(100%);
  opacity: 0.4;
}
.spotlight-next-leave-to {
  transform: translateX(-100%);
  opacity: 0.4;
}

.spotlight-prev-enter-from {
  transform: translateX(-100%);
  opacity: 0.4;
}
.spotlight-prev-leave-to {
  transform: translateX(100%);
  opacity: 0.4;
}

.spotlight-backdrop {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 20%;
  transition: transform 6s ease;
  z-index: 0;
}

.spotlight-slide:hover .spotlight-backdrop {
  transform: scale(1.02);
}

.spotlight-grad-left {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    90deg,
    rgba(15, 16, 21, 0.96) 0%,
    rgba(15, 16, 21, 0.78) 40%,
    rgba(15, 16, 21, 0.25) 75%,
    rgba(15, 16, 21, 0.1) 100%
  );
  z-index: 1;
}

.spotlight-grad-bottom {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, var(--app-background) 0%, rgba(15, 16, 21, 0.65) 26%, transparent 58%);
  z-index: 2;
}

.spotlight-bottom-blur {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 100px;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  mask-image: linear-gradient(to top, black 0%, transparent 100%);
  -webkit-mask-image: linear-gradient(to top, black 0%, transparent 100%);
  z-index: 2;
  pointer-events: none;
}

.spotlight-content-container {
  position: relative;
  z-index: 3;
  width: 100%;
  padding: 0 16px;
}

@media (min-width: 768px) {
  .spotlight-content-container {
    padding: 0 32px;
  }
}

.spotlight-inner {
  max-width: 660px;
  color: #ffffff;
}

.featured-pill {
  display: inline-flex;
  align-items: center;
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  background: linear-gradient(135deg, #7030F0 0%, #C2185B 100%);
  color: #ffffff;
  box-shadow: 0 4px 16px rgba(112, 48, 240, 0.45);
}

.meta-pill {
  display: inline-flex;
  align-items: center;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 0.76rem;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(10px);
  color: #f3f4f6;
}

.meta-pill-score {
  background: rgba(251, 191, 36, 0.16);
  border-color: rgba(251, 191, 36, 0.3);
  color: #fde68a;
}

.spotlight-title-wrap {
  min-height: 76px;
  display: flex;
  align-items: flex-end;
}

.spotlight-logo {
  max-height: 110px;
  max-width: min(440px, 82vw);
  width: auto;
  height: auto;
  object-fit: contain;
  display: block;
  filter: drop-shadow(0 6px 24px rgba(0, 0, 0, 0.6));
}

.spotlight-title {
  font-size: clamp(2rem, 4vw, 3.2rem);
  font-weight: 800;
  line-height: 1.1;
  margin: 0;
  text-shadow: 0 4px 20px rgba(0, 0, 0, 0.6);
}

.spotlight-meta {
  font-size: 0.92rem;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.84);
}

.spotlight-overview {
  font-size: 0.96rem;
  line-height: 1.55;
  color: rgba(255, 255, 255, 0.88);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.spotlight-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 46px;
  padding: 0 22px;
  border-radius: 10px;
  font-size: 0.92rem;
  font-weight: 700;
  border: none;
  cursor: pointer;
  color: #ffffff;
  transition: transform 0.18s ease, opacity 0.18s ease;
}

.spotlight-btn:hover {
  transform: translateY(-1px);
  opacity: 0.95;
}

.spotlight-btn i {
  font-size: 20px;
}

.spotlight-primary-btn {
  background: #7030F0;
  box-shadow: 0 8px 24px rgba(112, 48, 240, 0.4);
}

.spotlight-glass-btn {
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(12px);
}

.hero-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 4;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(15, 16, 21, 0.5);
  color: #ffffff;
  font-size: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.2s ease, background-color 0.2s ease;
}

.hero-spotlight-wrapper:hover .hero-arrow {
  opacity: 1;
}

.hero-arrow:hover {
  background: rgba(112, 48, 240, 0.8);
}

.hero-arrow-prev { left: 16px; }
.hero-arrow-next { right: 16px; }

.hero-dots {
  position: absolute;
  bottom: 18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 4;
  display: flex;
  align-items: center;
  gap: 8px;
}

.hero-dot {
  width: 8px;
  height: 8px;
  padding: 0;
  border-radius: 999px;
  border: none;
  background: rgba(255, 255, 255, 0.35);
  cursor: pointer;
  transition: width 0.2s ease, background-color 0.2s ease;
}

.hero-dot-active {
  width: 24px;
  background: #8C52FF;
}

/* Annual Recap Banner (Dec 1 – Jan 10) */
@keyframes recap-border-trace {
  from {
    offset-distance: 0%;
  }
  to {
    offset-distance: 100%;
  }
}

.annual-recap-banner {
  position: relative;
  padding: 1.5px;
  border-radius: 18px;
  overflow: hidden;
  background: rgba(251, 191, 36, 0.18);
  cursor: pointer;
  transition: background-color 0.22s ease;
}

.annual-recap-banner:hover {
  background: rgba(251, 191, 36, 0.34);
}

:root[data-theme='light'] .annual-recap-banner {
  background: rgba(185, 28, 28, 0.16);
}

:root[data-theme='light'] .annual-recap-banner:hover {
  background: rgba(185, 28, 28, 0.32);
}

.recap-border-runner {
  display: none;
  position: absolute;
  top: 0;
  left: 0;
  width: 130px;
  height: 16px;
  border-radius: 999px;
  filter: blur(5px);
  pointer-events: none;
  z-index: 0;
  opacity: 0.58;
  transition: opacity 0.25s ease;
}

@supports (offset-path: inset(0 round 18px)) {
  .recap-border-runner {
    display: block;
    offset-path: inset(0 round 18px);
    offset-rotate: auto;
    animation: recap-border-trace 11s linear infinite;
    will-change: offset-distance;
  }
}

.recap-runner-warm {
  background: linear-gradient(
    90deg,
    transparent 0%,
    rgba(217, 119, 6, 0.45) 25%,
    rgba(251, 191, 36, 0.8) 58%,
    rgba(254, 243, 199, 0.85) 82%,
    transparent 100%
  );
}

.recap-runner-festive {
  animation-delay: -5.5s;
  background: linear-gradient(
    90deg,
    transparent 0%,
    rgba(217, 119, 6, 0.4) 25%,
    rgba(245, 158, 11, 0.72) 58%,
    rgba(253, 230, 138, 0.8) 82%,
    transparent 100%
  );
}

.annual-recap-banner:hover .recap-border-runner {
  animation-play-state: paused;
  opacity: 0.25;
}

@media (prefers-reduced-motion: reduce) {
  .recap-border-runner {
    display: none;
  }
}

.recap-banner-inner {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px 20px;
  padding: 15px 21px;
  border-radius: 16.5px;
  background: linear-gradient(135deg, #1d172e 0%, #1f1626 52%, #151722 100%);
  transition: background 0.2s ease;
}

:root[data-theme='light'] .recap-banner-inner {
  background: linear-gradient(135deg, #f5f0ff 0%, #fdf2f8 58%, #ffffff 100%);
}

.annual-recap-banner-holiday .recap-banner-inner {
  background: linear-gradient(135deg, #281319 0%, #201218 48%, #121a26 100%);
}

:root[data-theme='light'] .annual-recap-banner-holiday .recap-banner-inner {
  background: linear-gradient(135deg, #fef2f2 0%, #f0f9ff 60%, #ffffff 100%);
}

.recap-banner-left {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
  flex: 1 1 320px;
}

.recap-banner-icon {
  width: 44px;
  height: 44px;
  border-radius: 13px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: linear-gradient(135deg, #8C52FF, #C2185B);
  color: #ffffff;
  font-size: 22px;
}

.annual-recap-banner-holiday .recap-banner-icon {
  background: linear-gradient(135deg, #dc2626, #991b1b);
  color: #e0f2fe;
}

.recap-banner-copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.recap-banner-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.recap-year-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  background: rgba(140, 82, 255, 0.24);
  border: 1px solid rgba(196, 167, 255, 0.36);
  color: #ede9fe;
}

:root[data-theme='light'] .recap-year-pill {
  background: rgba(112, 48, 240, 0.12);
  border-color: rgba(112, 48, 240, 0.26);
  color: #6d28d9;
}

.annual-recap-banner-holiday .recap-year-pill {
  background: rgba(56, 189, 248, 0.18);
  border-color: rgba(125, 211, 252, 0.38);
  color: #e0f2fe;
}

:root[data-theme='light'] .annual-recap-banner-holiday .recap-year-pill {
  background: rgba(185, 28, 28, 0.12);
  border-color: rgba(185, 28, 28, 0.26);
  color: #991b1b;
}

.recap-banner-text {
  font-size: 1.02rem;
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: -0.01em;
}

.recap-banner-subtitle {
  font-size: 0.82rem;
  opacity: 0.76;
  line-height: 1.35;
}

.recap-banner-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.recap-banner-cta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 13px;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.01em;
  background: rgba(140, 82, 255, 0.14);
  border: 1px solid rgba(196, 167, 255, 0.38);
  color: #ede9fe;
  white-space: nowrap;
  transition: background-color 0.18s ease, border-color 0.18s ease;
}

.recap-banner-cta .mdi-arrow-right {
  font-size: 14px;
  transition: transform 0.18s ease;
}

.annual-recap-banner:hover .recap-banner-cta {
  background: rgba(140, 82, 255, 0.24);
  border-color: rgba(216, 194, 255, 0.6);
}

.annual-recap-banner:hover .recap-banner-cta .mdi-arrow-right {
  transform: translateX(2px);
}

:root[data-theme='light'] .recap-banner-cta {
  background: rgba(112, 48, 240, 0.08);
  border-color: rgba(112, 48, 240, 0.26);
  color: #6d28d9;
}

:root[data-theme='light'] .annual-recap-banner:hover .recap-banner-cta {
  background: rgba(112, 48, 240, 0.15);
  border-color: rgba(112, 48, 240, 0.44);
}

.annual-recap-banner-holiday .recap-banner-cta {
  background: rgba(220, 38, 38, 0.15);
  border-color: rgba(251, 191, 36, 0.36);
  color: #fef3c7;
}

.annual-recap-banner-holiday:hover .recap-banner-cta {
  background: rgba(220, 38, 38, 0.25);
  border-color: rgba(251, 191, 36, 0.58);
}

:root[data-theme='light'] .annual-recap-banner-holiday .recap-banner-cta {
  background: rgba(185, 28, 28, 0.08);
  border-color: rgba(185, 28, 28, 0.28);
  color: #991b1b;
}

:root[data-theme='light'] .annual-recap-banner-holiday:hover .recap-banner-cta {
  background: rgba(185, 28, 28, 0.14);
  border-color: rgba(185, 28, 28, 0.46);
}

.recap-banner-close {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: inherit;
  opacity: 0.5;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  cursor: pointer;
  transition: opacity 0.15s ease, background 0.15s ease;
}

.recap-banner-close:hover {
  opacity: 1;
  background: rgba(255, 255, 255, 0.12);
}

:root[data-theme='light'] .recap-banner-close:hover {
  background: rgba(0, 0, 0, 0.07);
}

@media (max-width: 600px) {
  .recap-border-runner {
    width: 120px;
  }
  .recap-banner-inner {
    padding: 13px 15px;
  }
  .recap-banner-text {
    font-size: 0.94rem;
  }
  .recap-banner-actions {
    width: 100%;
    justify-content: space-between;
  }
}

/* Filter Toggle */
.filter-toggle {
  display: inline-flex;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  overflow: hidden;
  background: var(--app-surface);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
}

:root[data-theme='light'] .filter-toggle {
  border-color: rgba(0, 0, 0, 0.12);
}

.filter-toggle-btn {
  padding: 7px 20px;
  font-size: 0.84rem;
  font-weight: 700;
  background: transparent;
  color: inherit;
  border: none;
  cursor: pointer;
  transition: background-color 0.18s ease, color 0.18s ease;
}

.filter-toggle-btn:hover {
  background: rgba(140, 82, 255, 0.12);
}

.filter-toggle-active {
  background: rgba(140, 82, 255, 0.22);
  color: #c4a7ff;
}

:root[data-theme='light'] .filter-toggle-active {
  background: #7030F0;
  color: #ffffff;
}

/* Carousels */
.carousel-section {
  content-visibility: auto;
  contain-intrinsic-size: 320px;
}

.section-header {
  width: 100%;
  padding: 0 16px 10px;
  position: relative;
  border-bottom: 2px solid rgba(255, 255, 255, 0.12);
  margin-bottom: 12px;
}

:root[data-theme='light'] .section-header {
  border-bottom-color: rgba(0, 0, 0, 0.1);
}

@media (min-width: 768px) {
  .section-header {
    padding: 0 32px 10px;
  }
}

.navigation-arrows {
  display: flex;
  gap: 4px;
}

.nav-arrow-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: inherit;
  font-size: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.18s ease;
}

.nav-arrow-btn:hover {
  background: rgba(140, 82, 255, 0.15);
}

@keyframes spin-refresh {
  to { transform: rotate(360deg); }
}

.is-spinning i {
  display: inline-block;
  animation: spin-refresh 0.8s linear infinite;
}

.section-title {
  margin-left: 0 !important;
  margin-bottom: 0 !important;
}

.holiday-snowflake-title-icon {
  color: #7dd3fc;
  font-size: 24px;
}

:root[data-theme='light'] .holiday-snowflake-title-icon {
  color: #0284c7;
}

.poster-track {
  display: flex;
  gap: 24px;
  overflow-x: auto;
  padding: 16px;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}

.poster-track::-webkit-scrollbar {
  display: none;
}

.poster-track-ranked {
  padding-bottom: 26px;
}

@media (min-width: 768px) {
  .poster-track {
    padding: 16px 32px;
  }
  .poster-track-ranked {
    padding: 16px 32px 26px;
  }
}

.card-container {
  position: relative;
  flex-shrink: 0;
}

.border-wrapper {
  border: 4px solid var(--poster-border);
  border-radius: 20px;
  overflow: hidden;
  width: fit-content;
  z-index: 1;
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.4);
  position: relative;
}

.movie-card {
  cursor: pointer;
  background: #000;
  position: relative;
  width: 150px;
  height: 225px;
  overflow: hidden;
}

.movie-img {
  display: block;
  object-fit: cover;
  transition: transform 0.3s ease, filter 0.3s ease;
  width: 150px;
  height: 225px;
}

.movie-card:hover .movie-img {
  transform: scale(1.08);
  filter: blur(2px);
}

/* Lightweight Badges */
.badge-container {
  position: absolute;
  top: 6px;
  right: 6px;
  z-index: 10;
  pointer-events: none;
}

.badge-container-bottom {
  position: absolute;
  bottom: 6px;
  right: 6px;
  z-index: 10;
  pointer-events: none;
}

.poster-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.2;
  color: #ffffff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
  white-space: nowrap;
  max-width: 136px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.poster-badge i {
  font-size: 12px;
}

.badge-purple { background: #7030F0; }
.badge-dark { background: #374151; }
.badge-black { background: rgba(0, 0, 0, 0.85); }
.badge-pink { background: #C2185B; }
.badge-green { background: #15803D; }
.badge-blue { background: #0369A1; }

/* Quick Actions Hover Overlay (Desktop) */
.quick-actions-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: rgba(0, 0, 0, 0.6);
  opacity: 0;
  transition: opacity 0.25s ease;
  z-index: 15;
}

.movie-card:hover .quick-actions-overlay {
  opacity: 1;
}

.qa-btn {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
  transition: transform 0.2s ease;
}

.hover-scale:hover {
  transform: scale(1.08);
}

.qa-btn-white {
  background: #ffffff;
  color: #111827;
}

.qa-btn-outlined {
  background: rgba(0, 0, 0, 0.35);
  color: #ffffff;
  border: 2px solid #ffffff;
}

.qa-btn-purple {
  background: #7030F0;
  color: #ffffff;
}

.qa-btn-info {
  background: #0369A1;
  color: #ffffff;
}

.qa-btn-success {
  background: #15803D;
  color: #ffffff;
}

.qa-btn-error {
  background: #DC2626;
  color: #ffffff;
}

@media (max-width: 767px) {
  .hero-spotlight-wrapper,
  .hero-skeleton {
    height: 68vh;
    min-height: 480px;
  }
  .hero-arrow {
    opacity: 0.78;
    width: 34px;
    height: 34px;
    font-size: 22px;
    top: 38%;
  }
  .hero-arrow-prev { left: 10px; }
  .hero-arrow-next { right: 10px; }
  .quick-actions-overlay {
    display: none !important;
  }
  .movie-card:hover .movie-img {
    transform: none !important;
    filter: none !important;
  }
}

.ranking-number {
  position: absolute;
  bottom: -18px;
  left: -24px;
  width: 160px;
  height: 120px;
  z-index: 2;
  pointer-events: none;
  user-select: none;
  filter: drop-shadow(2px 2px 6px rgba(0, 0, 0, 0.4));
}

.svg-text {
  font-size: 6rem;
  font-weight: 900;
  fill: #e1e1e1;
  stroke: #ffffff;
  stroke-width: 4px;
  stroke-linejoin: round;
  paint-order: stroke fill;
}

:root[data-theme='light'] .svg-text {
  fill: #1f2937;
  stroke: #ffffff;
}
</style>
