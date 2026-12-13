<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useMediaDetails } from '../composables/useMediaDetails';
import { useAuthStore } from '../stores/auth';
import { updatePageMeta } from '../utils/seo';

// Modales
import ConfirmationDialog from '../components/ConfirmationDialog.vue';
import AuthDialog from '../components/AuthDialog.vue';
import DateDialog from '../components/DateDialog.vue';
import RatingDialog from '../components/RatingDialog.vue';
import TrailerDialog from '../components/TrailerDialog.vue';
import WatchHistoryDialog from '../components/WatchHistoryDialog.vue';
import ShareCardDialog from '../components/ShareCardDialog.vue';

// Composants Media partagés
import MediaSkeletonLoader from '../components/MediaSkeletonLoader.vue';
import MediaHero from '../components/media/MediaHero.vue';
import MediaOverviewTab from '../components/media/MediaOverviewTab.vue';
import MediaSagaTab from '../components/media/MediaSagaTab.vue';
import MediaGalleryTab from '../components/media/MediaGalleryTab.vue';
import MediaDetailsTab from '../components/media/MediaDetailsTab.vue';
import CastCarousel from '../components/CastCarousel.vue';
import SimilarMediaCarousel from '../components/SimilarMediaCarousel.vue';
import EpisodeNextLast from '../components/EpisodeNextLast.vue';
import SeasonCarousel from '../components/SeasonCarousel.vue';
import SeasonEpisodesList from '../components/SeasonEpisodesList.vue';
import FriendsMediaRatings from '../components/media/FriendsMediaRatings.vue';

const props = defineProps({
  mediaType: {
    type: String,
    required: true,
    validator: (v) => ['movie', 'serie'].includes(v)
  }
});

const route = useRoute();
const { t } = useI18n();
const authStore = useAuthStore();
const dialogShareMedia = ref(false);

const mediaTypeRef = computed(() => props.mediaType);
const mediaId = computed(() => route.params.id);

const {
  isMovie,
  isLoading,
  details,
  credits,
  similarMedia,
  watchProviders,
  videos,
  trailerKey,
  collectionDetails,
  libraryStatusMap,
  dialogTrailer,
  dialogConfirmation,
  dialogDate,
  dialogNote,
  dialogAuth,
  dialogHistory,
  authMessage,
  historyTab,
  userRating,
  userComment,
  watchCount,
  averageRating,
  statusUserMedia,
  selectedSeasonInfo,
  loadingSeason,
  activeSeasonNumber,
  episodeProgressVersion,
  title,
  isReleased,
  statusBadge,
  logoPath,
  logoDimensions,
  isChristmasWork,
  certification,
  directors,
  writers,
  creators,
  periodYears,
  releaseDateFormatted,
  runtimeFormatted,
  runtimeFullFormatted,
  allGenres,
  textButtonStatus,
  itemsStatus,
  displayRating,
  hasNewEpisodeToCatchUp,
  checkAuth,
  fetchStatusUserMedia,
  fetchRating,
  fetchSeasonDetails,
  handleMainButtonClick,
  updateStatus,
  confirmDelete,
  handleDateConfirm,
  saveRating,
  markLatestEpisodeWatched,
  resetAndLoad
} = useMediaDetails(mediaTypeRef, mediaId);

const activeSection = ref('overview');
const activeTrailerKey = ref(null);
let observer = null;

const sections = computed(() => {
  const list = [{ id: 'overview', label: t('media.tabs.overview') }];
  if (!isMovie.value && details.value.seasons?.length) {
    list.push({ id: 'seasons', label: t('episodes.seasons') });
  }
  if (credits.value.cast?.length) {
    list.push({ id: 'cast', label: t('media.tabs.cast') });
  }
  if (isMovie.value && collectionDetails.value?.parts?.length > 1) {
    list.push({ id: 'saga', label: t('media.saga') });
  }
  list.push({ id: 'gallery', label: t('media.tabs.gallery') });
  list.push({ id: 'details', label: t('common.details') });
  if (similarMedia.value?.length) {
    list.push({ id: 'similar', label: t('media.tabs.similar') });
  }
  return list;
});

const scrollToSection = (sectionId) => {
  activeSection.value = sectionId;
  const el = document.getElementById(`section-${sectionId}`);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

const setupScrollObserver = () => {
  if (observer) observer.disconnect();
  observer = new IntersectionObserver(
    (entries) => {
      const visible = entries.filter(e => e.isIntersecting);
      if (visible.length > 0) {
        const topMost = visible.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        activeSection.value = topMost.target.id.replace('section-', '');
      }
    },
    { rootMargin: '-140px 0px -55% 0px', threshold: 0.05 }
  );

  sections.value.forEach((sec) => {
    const el = document.getElementById(`section-${sec.id}`);
    if (el) observer.observe(el);
  });
};

const openTrailerModal = (key = null) => {
  activeTrailerKey.value = key || trailerKey.value;
  if (activeTrailerKey.value) {
    dialogTrailer.value = true;
  }
};

watch([isLoading, sections], async ([loading]) => {
  if (!loading) {
    await nextTick();
    setupScrollObserver();
  }
});

watch(
  () => [title.value, details.value.overview, details.value.backdrop_path, details.value.poster_path],
  ([newTitle, newOverview, backdrop, poster]) => {
    if (!newTitle) return;
    const img = backdrop
      ? `https://image.tmdb.org/t/p/w1280${backdrop}`
      : poster
      ? `https://image.tmdb.org/t/p/w500${poster}`
      : undefined;
    updatePageMeta({ title: newTitle, description: newOverview, image: img });
  }
);

const sharePromptOpen = ref(false);
const sharePromptRating = ref(0);
const sharePromptPaused = ref(false);
let sharePromptTimer = null;

const clearSharePromptTimer = () => {
  if (sharePromptTimer) {
    clearTimeout(sharePromptTimer);
    sharePromptTimer = null;
  }
};

const closeSharePrompt = () => {
  clearSharePromptTimer();
  sharePromptOpen.value = false;
  sharePromptPaused.value = false;
};

const startSharePromptTimer = (ms = 6500) => {
  clearSharePromptTimer();
  sharePromptTimer = setTimeout(() => {
    sharePromptOpen.value = false;
    sharePromptTimer = null;
  }, ms);
};

const pauseSharePrompt = () => {
  sharePromptPaused.value = true;
  clearSharePromptTimer();
};

const resumeSharePrompt = () => {
  sharePromptPaused.value = false;
  if (sharePromptOpen.value) startSharePromptTimer(3000);
};

watch([mediaId, mediaTypeRef], () => {
  activeSection.value = 'overview';
  closeSharePrompt();
});

const triggerHighRatingSharePrompt = (rating) => {
  if (Number(rating) >= 8) {
    sharePromptRating.value = Number(rating);
    sharePromptPaused.value = false;
    sharePromptOpen.value = false;
    requestAnimationFrame(() => {
      sharePromptOpen.value = true;
      startSharePromptTimer(6500);
    });
  }
};

const handleRatingSave = async (payload) => {
  await saveRating(payload);
  triggerHighRatingSharePrompt(payload?.rating);
};

const handleHistoryUpdated = async (payload) => {
  await Promise.all([fetchStatusUserMedia(), fetchRating()]);
  triggerHighRatingSharePrompt(payload?.rating);
};

const openShareFromPrompt = () => {
  closeSharePrompt();
  dialogShareMedia.value = true;
};

const shareMediaData = computed(() => {
  const parts = [];
  if (isMovie.value && runtimeFormatted.value) {
    parts.push(runtimeFormatted.value);
  } else if (!isMovie.value && details.value.number_of_seasons) {
    parts.push(`${details.value.number_of_seasons} ${t('media.seasons', details.value.number_of_seasons)}`);
  }
  if (allGenres.value) parts.push(allGenres.value);

  const watchedLabel =
    statusUserMedia.value === 'WATCHED'
      ? textButtonStatus.value?.WATCHED?.text || ''
      : '';

  return {
    title: title.value || '',
    mediaType: props.mediaType,
    year: periodYears.value || '',
    metaLine: parts.join(' · '),
    posterPath: details.value.poster_path || '',
    backdropPath: details.value.backdrop_path || '',
    tmdbRating: details.value.vote_average || 0,
    userPseudo: authStore.isAuthenticated ? authStore.user?.pseudo || '' : '',
    userUsername: authStore.isAuthenticated ? authStore.user?.username || authStore.user?.profileCode || '' : '',
    userStatus: statusUserMedia.value,
    userRating: averageRating.value > 0 ? averageRating.value : userRating.value || 0,
    isAverageRating: averageRating.value > 0,
    watchCount: watchCount.value,
    userComment: userComment.value || '',
    watchedLabel,
    shareUrl: typeof window !== 'undefined' ? window.location.href : ''
  };
});

onMounted(resetAndLoad);

onUnmounted(() => {
  if (observer) observer.disconnect();
  clearSharePromptTimer();
});
</script>

<template>
  <div class="media-page">
    <MediaSkeletonLoader v-if="isLoading" />

    <div v-else-if="title">
      <!-- Hero Banner -->
      <MediaHero
        :backdropPath="details.backdrop_path"
        :posterPath="details.poster_path"
        :logoPath="logoPath"
        :logoDimensions="logoDimensions"
        :isChristmas="isChristmasWork"
        :title="title"
        :isMovie="isMovie"
        :periodYears="periodYears"
        :certification="certification"
        :voteAverage="details.vote_average"
        :statusBadge="statusBadge"
        :runtimeFormatted="runtimeFormatted"
        :genres="allGenres"
        :creators="creators"
        :overview="details.overview"
        :seasonsCount="details.number_of_seasons"
        :episodesCount="details.number_of_episodes"
        :statusUserMedia="statusUserMedia"
        :textButtonStatus="textButtonStatus"
        :itemsStatus="itemsStatus"
        :displayRating="displayRating"
        :showRatingButton="isReleased"
        :trailerKey="trailerKey"
        :hasNewEpisodeToCatchUp="hasNewEpisodeToCatchUp"
        @main-click="handleMainButtonClick"
        @update-status="updateStatus"
        @open-rating="
          checkAuth(isMovie ? $t('media.authRateMovie') : $t('media.authRateSeries'))
            ? (dialogNote = true)
            : null
        "
        @open-trailer="openTrailerModal()"
        @watched-latest="markLatestEpisodeWatched"
        @open-share="dialogShareMedia = true"
      />

      <!-- Sticky Anchor Navigation Bar -->
      <div class="tabs-bar-wrapper">
        <v-container class="tabs-container py-0">
          <div class="tabs-list" role="navigation">
            <button
              v-for="sec in sections"
              :key="sec.id"
              type="button"
              class="tab-btn"
              :class="{ 'tab-btn-active': activeSection === sec.id }"
              @click="scrollToSection(sec.id)"
            >
              {{ sec.label }}
            </button>
          </div>
        </v-container>
      </div>

      <!-- Sequential Sections -->
      <v-container class="sections-container py-8">
        <!-- Aperçu -->
        <section id="section-overview" class="media-section">
          <MediaOverviewTab
            :isMovie="isMovie"
            :details="details"
            :directors="directors"
            :writers="writers"
            :creators="creators"
            :runtimeFullFormatted="runtimeFullFormatted"
            :releaseDateFormatted="releaseDateFormatted"
            :periodYears="periodYears"
            :certification="certification"
            :statusBadge="statusBadge"
            :watchProviders="watchProviders"
          />

          <!-- User Personal Rating / Review Card (if rated or commented) -->
          <div v-if="userRating > 0 || userComment" class="user-review-card rounded-xl pa-5 mt-8">
            <div class="d-flex align-center justify-space-between flex-wrap ga-3 mb-2">
              <div class="d-flex align-center ga-3">
                <span class="review-title">{{ $t('media.yourRating') }}</span>
                <span v-if="userRating > 0" class="review-score-pill">
                  <v-icon size="15" color="#fbbf24" class="mr-1">mdi-star</v-icon>
                  {{ userRating }} / 10
                </span>
              </div>
              <div class="d-flex align-center ga-1">
                <v-btn
                  variant="text"
                  size="small"
                  color="#8C52FF"
                  class="text-none font-weight-semibold"
                  prepend-icon="mdi-share-variant-outline"
                  @click="dialogShareMedia = true"
                >
                  {{ $t('common.share') }}
                </v-btn>
                <v-btn
                  variant="text"
                  size="small"
                  color="#8C52FF"
                  class="text-none font-weight-semibold"
                  prepend-icon="mdi-pencil-outline"
                  @click="dialogNote = true"
                >
                  {{ $t('profile.editBtn') }}
                </v-btn>
              </div>
            </div>
            <p v-if="userComment" class="text-body-2 opacity-85 mb-0 review-comment">
              « {{ userComment }} »
            </p>
          </div>

          <!-- Friends' Activity & Ratings -->
          <FriendsMediaRatings
            :media-type="mediaType"
            :media-id="mediaId"
          />

          <div v-if="!isMovie" class="mt-8">
            <EpisodeNextLast
              :lastEpisode="details.last_episode_to_air"
              :nextEpisode="details.next_episode_to_air"
            />
          </div>
        </section>

        <!-- Saisons (Séries) -->
        <section
          v-if="!isMovie && details.seasons?.length"
          id="section-seasons"
          class="media-section"
        >
          <v-divider class="section-divider mb-10" />
          <SeasonCarousel
            :seasons="details.seasons"
            :totalSeasons="details.number_of_seasons"
            :activeSeasonNumber="activeSeasonNumber"
            @select-season="fetchSeasonDetails"
          />
          <SeasonEpisodesList
            :seasonInfo="selectedSeasonInfo"
            :loading="loadingSeason"
            :serieId="mediaId"
            :lastEpisodeToAir="details.last_episode_to_air"
            :progressVersion="episodeProgressVersion"
            @close="selectedSeasonInfo = null; activeSeasonNumber = null"
            @watched-latest-episode="hasNewEpisodeToCatchUp ? markLatestEpisodeWatched() : null"
            @require-auth="authMessage = $t('auth.mustLogin'); dialogAuth = true"
          />
        </section>

        <!-- Distribution (Têtes d'affiche & Équipe) -->
        <section
          v-if="credits.cast?.length"
          id="section-cast"
          class="media-section"
        >
          <v-divider class="section-divider mb-10" />
          <CastCarousel :cast="credits.cast" :crew="credits.crew" />
        </section>

        <!-- Saga (après Têtes d'affiche) -->
        <section
          v-if="isMovie && collectionDetails?.parts?.length > 1"
          id="section-saga"
          class="media-section"
        >
          <v-divider class="section-divider mb-10" />
          <MediaSagaTab
            :collection="collectionDetails"
            :currentMovieId="mediaId"
            :libraryStatusMap="libraryStatusMap"
          />
        </section>

        <!-- Vidéos et images -->
        <section id="section-gallery" class="media-section">
          <v-divider class="section-divider mb-10" />
          <MediaGalleryTab
            :videos="videos"
            :images="details.images"
            @play-video="openTrailerModal"
          />
        </section>

        <!-- Détails -->
        <section id="section-details" class="media-section">
          <v-divider class="section-divider mb-10" />
          <MediaDetailsTab
            :isMovie="isMovie"
            :details="details"
            :statusBadge="statusBadge"
            :watchProviders="watchProviders"
          />
        </section>

        <!-- Similaires -->
        <section
          v-if="similarMedia?.length"
          id="section-similar"
          class="media-section"
        >
          <v-divider class="section-divider mb-10" />
          <SimilarMediaCarousel
            :mediaList="similarMedia"
            :mediaType="mediaType"
            :libraryStatusMap="libraryStatusMap"
          />
        </section>
      </v-container>
    </div>
  </div>

  <!-- Shared Dialogs -->
  <ConfirmationDialog
    v-model="dialogConfirmation"
    :title="isMovie ? $t('media.deleteMovie') : $t('media.deleteSeries')"
    :message="isMovie ? $t('media.deleteQuestionMovie') : $t('media.deleteQuestionSeries')"
    :confirm-text="$t('common.delete')"
    :cancel-text="$t('common.cancel')"
    @confirm="confirmDelete"
  />
  <DateDialog
    v-model="dialogDate"
    :title="(isMovie ? $t('media.watchedOn') : $t('media.finishedOn')) + ' ?'"
    @confirm="handleDateConfirm"
  />
  <RatingDialog
    v-model="dialogNote"
    :title="isMovie ? $t('media.rateMovie') : $t('media.rateSeries')"
    :placeholder="isMovie ? $t('media.reviewMovie') : $t('media.reviewSeries')"
    :initial-rating="userRating"
    :initial-comment="userComment"
    @save="handleRatingSave"
  />
  <AuthDialog v-model="dialogAuth" :message="authMessage" />
  <TrailerDialog v-model="dialogTrailer" :videoKey="activeTrailerKey" />
  <WatchHistoryDialog
    v-model="dialogHistory"
    :mediaId="mediaId"
    :mediaType="mediaType"
    :defaultTab="historyTab"
    @history-updated="handleHistoryUpdated"
  />
  <ShareCardDialog
    v-model="dialogShareMedia"
    mode="media"
    :media-data="shareMediaData"
  />

  <!-- Sleek floating share toast (rating >= 8) -->
  <transition name="share-toast-slide">
    <div
      v-if="sharePromptOpen"
      class="share-toast-anchor"
      role="status"
      aria-live="polite"
      @mouseenter="pauseSharePrompt"
      @mouseleave="resumeSharePrompt"
    >
      <div class="share-toast-card" :class="{ 'share-toast-paused': sharePromptPaused }">
        <img
          v-if="details.poster_path"
          :src="`https://image.tmdb.org/t/p/w92${details.poster_path}`"
          :alt="title"
          width="34"
          height="50"
          class="share-toast-poster"
        />
        <div v-else class="share-toast-fallback-icon" aria-hidden="true">
          <v-icon color="#fbbf24" size="20">mdi-star</v-icon>
        </div>

        <div class="share-toast-body">
          <div class="share-toast-top">
            <span class="share-toast-score">
              <v-icon size="12" color="#fbbf24">mdi-star</v-icon>
              <span>{{ sharePromptRating }}/10</span>
            </span>
            <span class="share-toast-title">{{ $t('share.highRatingTitle') }}</span>
          </div>
          <span class="share-toast-sub">{{ $t('share.highRatingSubtitle') }}</span>
        </div>

        <button
          type="button"
          class="share-toast-btn"
          @click="openShareFromPrompt"
        >
          <v-icon size="15">mdi-share-variant-outline</v-icon>
          <span>{{ $t('common.share') }}</span>
        </button>

        <button
          type="button"
          class="share-toast-close"
          :aria-label="$t('common.close')"
          @click="closeSharePrompt"
        >
          <v-icon size="16">mdi-close</v-icon>
        </button>

        <span class="share-toast-progress" aria-hidden="true"></span>
      </div>
    </div>
  </transition>
</template>

<style scoped>
.media-page {
  background: var(--app-background);
  min-height: 100vh;
}

.tabs-bar-wrapper {
  position: sticky;
  top: var(--header-total-height, 68px);
  z-index: 900;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(15, 16, 21, 0.84);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
}

:root[data-theme='light'] .tabs-bar-wrapper {
  border-bottom: 1px solid rgba(0, 0, 0, 0.08);
  background: rgba(255, 255, 255, 0.88);
}

.tabs-container,
.sections-container {
  max-width: 1360px;
}

.tabs-list {
  display: flex;
  align-items: center;
  gap: 28px;
  overflow-x: auto;
  scrollbar-width: none;
}

.tabs-list::-webkit-scrollbar {
  display: none;
}

.tab-btn {
  position: relative;
  background: transparent;
  border: none;
  padding: 15px 2px;
  font-size: 0.92rem;
  font-weight: 500;
  color: inherit;
  opacity: 0.62;
  cursor: pointer;
  white-space: nowrap;
  transition: opacity 0.2s ease, color 0.2s ease;
}

.tab-btn:hover {
  opacity: 0.92;
}

.tab-btn-active {
  opacity: 1;
  font-weight: 600;
}

.tab-btn-active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background: #8C52FF;
  border-radius: 2px 2px 0 0;
}

.media-section {
  scroll-margin-top: 138px;
  margin-bottom: 48px;
}

.section-divider {
  opacity: 0.08;
}

.user-review-card {
  background: rgba(140, 82, 255, 0.08);
  border: 1px solid rgba(140, 82, 255, 0.25);
}

/* Sleek Floating Share Toast */
.share-toast-anchor {
  position: fixed;
  left: 50%;
  bottom: calc(22px + var(--safe-bottom, 0px));
  transform: translateX(-50%);
  z-index: 1200;
  width: min(440px, calc(100vw - 24px));
  pointer-events: auto;
}

.share-toast-card {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 10px 12px 12px;
  border-radius: 16px;
  background: rgba(20, 22, 31, 0.92);
  backdrop-filter: blur(22px);
  -webkit-backdrop-filter: blur(22px);
  border: 1px solid rgba(255, 255, 255, 0.13);
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.48);
  color: #f5f5f7;
}

:root[data-theme='light'] .share-toast-card {
  background: rgba(255, 255, 255, 0.94);
  border-color: rgba(15, 23, 42, 0.1);
  box-shadow: 0 16px 38px rgba(15, 23, 42, 0.16);
  color: #1f2937;
}

.share-toast-poster {
  width: 34px;
  height: 50px;
  border-radius: 7px;
  object-fit: cover;
  flex-shrink: 0;
  border: 1px solid rgba(255, 255, 255, 0.14);
}

.share-toast-fallback-icon {
  width: 38px;
  height: 38px;
  border-radius: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: rgba(251, 191, 36, 0.14);
  border: 1px solid rgba(251, 191, 36, 0.3);
}

.share-toast-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.share-toast-top {
  display: flex;
  align-items: center;
  gap: 7px;
}

.share-toast-score {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 800;
  background: rgba(251, 191, 36, 0.16);
  color: #fde68a;
}

:root[data-theme='light'] .share-toast-score {
  background: rgba(245, 158, 11, 0.14);
  color: #b45309;
}

.share-toast-title {
  font-size: 0.86rem;
  font-weight: 700;
  line-height: 1.2;
}

.share-toast-sub {
  font-size: 0.76rem;
  opacity: 0.68;
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.share-toast-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 7px 13px;
  border-radius: 999px;
  border: 1px solid rgba(196, 167, 255, 0.38);
  background: rgba(140, 82, 255, 0.22);
  color: #ede9fe;
  font-size: 0.78rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.18s ease, border-color 0.18s ease;
}

.share-toast-btn:hover {
  background: rgba(140, 82, 255, 0.34);
  border-color: rgba(216, 194, 255, 0.6);
}

:root[data-theme='light'] .share-toast-btn {
  background: rgba(112, 48, 240, 0.1);
  border-color: rgba(112, 48, 240, 0.28);
  color: #6d28d9;
}

:root[data-theme='light'] .share-toast-btn:hover {
  background: rgba(112, 48, 240, 0.18);
}

:root[data-holiday='true'] .share-toast-btn {
  background: rgba(220, 38, 38, 0.2);
  border-color: rgba(251, 191, 36, 0.4);
  color: #fef3c7;
}

:root[data-holiday='true'] .share-toast-btn:hover {
  background: rgba(220, 38, 38, 0.32);
  border-color: rgba(251, 191, 36, 0.62);
}

:root[data-theme='light'][data-holiday='true'] .share-toast-btn {
  background: rgba(185, 28, 28, 0.1);
  border-color: rgba(185, 28, 28, 0.3);
  color: #991b1b;
}

.share-toast-close {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: inherit;
  opacity: 0.48;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  cursor: pointer;
  transition: opacity 0.15s ease, background-color 0.15s ease;
}

.share-toast-close:hover {
  opacity: 1;
  background: rgba(255, 255, 255, 0.1);
}

:root[data-theme='light'] .share-toast-close:hover {
  background: rgba(0, 0, 0, 0.06);
}

@keyframes share-toast-countdown {
  from { transform: scaleX(1); }
  to { transform: scaleX(0); }
}

.share-toast-progress {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  transform-origin: left center;
  background: linear-gradient(90deg, #8C52FF, #fbbf24);
  opacity: 0.72;
  animation: share-toast-countdown 6.5s linear forwards;
}

:root[data-holiday='true'] .share-toast-progress {
  background: linear-gradient(90deg, #dc2626, #fbbf24);
}

.share-toast-paused .share-toast-progress {
  animation-play-state: paused;
}

.share-toast-slide-enter-active,
.share-toast-slide-leave-active {
  transition: opacity 0.24s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.share-toast-slide-enter-from,
.share-toast-slide-leave-to {
  opacity: 0;
  transform: translate(-50%, 18px);
}

.review-title {
  font-size: 0.95rem;
  font-weight: 700;
}

.review-score-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 700;
  background: rgba(251, 191, 36, 0.16);
  color: #fbbf24;
}

.review-comment {
  font-style: italic;
  line-height: 1.6;
}
</style>
