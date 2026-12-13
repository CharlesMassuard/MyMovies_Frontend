<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import apiClient from '../api/client';
import noPoster from '../assets/noPosterAvailable.webp';

const props = defineProps({
  compact: { type: Boolean, default: false },
  embedded: { type: Boolean, default: true },
  defer: { type: Boolean, default: false }
});

const router = useRouter();
const { t } = useI18n();

const loading = ref(true);
const sagas = ref([]);
const filterMode = ref('all'); // 'all' | 'in_progress' | 'completed'
const expandedIds = ref({});

const fetchSagas = async () => {
  loading.value = true;
  try {
    const res = await apiClient.get('/user/stats/sagas');
    sagas.value = Array.isArray(res.data) ? res.data : [];
  } catch (err) {
    console.error('Error loading sagas:', err);
    sagas.value = [];
  } finally {
    loading.value = false;
  }
};

const inProgressCount = computed(() => sagas.value.filter(s => !s.completed).length);
const completedCount = computed(() => sagas.value.filter(s => s.completed).length);

const displayedSagas = computed(() => {
  if (props.compact) {
    return sagas.value.slice(0, 4);
  }
  if (filterMode.value === 'in_progress') {
    return sagas.value.filter(s => !s.completed);
  }
  if (filterMode.value === 'completed') {
    return sagas.value.filter(s => s.completed);
  }
  return sagas.value;
});

const toggleExpand = (id) => {
  expandedIds.value = {
    ...expandedIds.value,
    [id]: !expandedIds.value[id]
  };
};

const posterUrl = (path, size = 'w185') => (path ? `https://image.tmdb.org/t/p/${size}${path}` : noPoster);
const backdropUrl = (path) => (path ? `https://image.tmdb.org/t/p/w780${path}` : '');

const getYear = (dateStr) => {
  if (!dateStr || typeof dateStr !== 'string') return '';
  return dateStr.slice(0, 4);
};

const goToMovie = (id) => {
  if (!id) return;
  router.push(`/movie/${id}`);
};

const openLibrarySagas = () => {
  router.push({ path: '/library', query: { tab: 'sagas' } });
};

let fetchedOnce = false;

onMounted(() => {
  if (!props.defer) {
    fetchedOnce = true;
    fetchSagas();
  }
});

watch(
  () => props.defer,
  (isDeferred) => {
    if (!isDeferred && !fetchedOnce) {
      fetchedOnce = true;
      fetchSagas();
    }
  }
);

defineExpose({ fetchSagas, sagas });
</script>

<template>
  <component
    :is="embedded ? 'v-card' : 'div'"
    :class="embedded ? 'bento-card rounded-xl pa-6 mb-8' : ''"
    :elevation="embedded ? 0 : undefined"
  >
    <!-- Header -->
    <div class="sagas-header">
      <div class="sagas-header-left">
        <div class="sagas-icon-box">
          <v-icon size="20" color="#a78bfa">mdi-filmstrip-box-multiple</v-icon>
        </div>
        <div>
          <h2 class="text-h6 font-weight-bold d-flex align-center mb-0 sagas-title-row">
            <span>{{ t('sagas.title') }}</span>
            <span v-if="!loading && sagas.length > 0" class="sagas-count-pill">
              {{ sagas.length }}
            </span>
          </h2>
          <p v-if="!compact && !loading && sagas.length > 0" class="text-caption text-grey mt-1 mb-0">
            {{ t('sagas.summary', { inProgress: inProgressCount, completed: completedCount }) }}
          </p>
        </div>
      </div>

      <div class="sagas-header-right">
        <v-btn
          v-if="compact && sagas.length > 0"
          variant="tonal"
          color="#8C52FF"
          rounded="pill"
          size="small"
          append-icon="mdi-arrow-right"
          class="text-none font-weight-semibold px-4"
          @click="openLibrarySagas"
        >
          {{ t('sagas.viewAll') }}
        </v-btn>

        <div v-else-if="!compact && !loading && sagas.length > 0" class="sagas-filter-pills">
          <button
            type="button"
            class="sagas-pill"
            :class="{ active: filterMode === 'all' }"
            @click="filterMode = 'all'"
          >
            {{ t('sagas.filterAll') }}
            <span class="sagas-pill-count">{{ sagas.length }}</span>
          </button>
          <button
            type="button"
            class="sagas-pill"
            :class="{ active: filterMode === 'in_progress' }"
            @click="filterMode = 'in_progress'"
          >
            {{ t('sagas.filterInProgress') }}
            <span class="sagas-pill-count">{{ inProgressCount }}</span>
          </button>
          <button
            type="button"
            class="sagas-pill"
            :class="{ active: filterMode === 'completed' }"
            @click="filterMode = 'completed'"
          >
            {{ t('sagas.filterCompleted') }}
            <span class="sagas-pill-count">{{ completedCount }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="sagas-grid mt-5">
      <div v-for="n in (compact ? 2 : 4)" :key="n" class="saga-skeleton"></div>
    </div>

    <!-- Empty -->
    <div v-else-if="sagas.length === 0" class="sagas-empty mt-5">
      <v-icon size="36" color="grey-darken-1" class="mb-2">mdi-filmstrip-box-multiple</v-icon>
      <div class="text-body-2 font-weight-medium text-grey-lighten-1">{{ t('sagas.emptyTitle') }}</div>
      <div class="text-caption text-grey mt-1">{{ t('sagas.emptySubtitle') }}</div>
    </div>

    <!-- Filtered empty -->
    <div v-else-if="displayedSagas.length === 0" class="sagas-empty mt-5">
      <div class="text-body-2 text-grey">{{ t('sagas.emptyFilter') }}</div>
    </div>

    <!-- Sagas Grid -->
    <div v-else class="sagas-grid mt-5">
      <div
        v-for="saga in displayedSagas"
        :key="saga.id"
        class="saga-card"
        :class="{ 'is-completed': saga.completed }"
      >
        <!-- Backdrop Banner -->
        <div
          class="saga-card-banner"
          :style="saga.backdropPath ? { backgroundImage: `url(${backdropUrl(saga.backdropPath)})` } : {}"
        >
          <div class="saga-card-banner-overlay"></div>
          <div class="saga-card-top">
            <img
              :src="posterUrl(saga.posterPath || saga.parts?.[0]?.posterPath, 'w185')"
              :alt="saga.name"
              class="saga-poster"
              loading="lazy"
            />
            <div class="saga-info">
              <div class="saga-name">{{ saga.name }}</div>
              <div class="saga-badges">
                <span class="saga-progress-chip" :class="saga.completed ? 'chip-done' : 'chip-active'">
                  <v-icon size="13">{{ saga.completed ? 'mdi-check-circle' : 'mdi-progress-check' }}</v-icon>
                  {{ saga.watchedCount }}/{{ saga.totalCount }} {{ t('sagas.watchedUnit') }}
                </span>
                <span v-if="saga.completed" class="saga-done-label">
                  {{ t('sagas.completedBadge') }}
                </span>
                <span v-if="saga.upcomingCount > 0" class="saga-upcoming-chip">
                  +{{ saga.upcomingCount }} {{ t('sagas.upcoming') }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- Body -->
        <div class="saga-card-body">
          <div class="saga-bar-row">
            <div class="saga-bar-track">
              <div
                class="saga-bar-fill"
                :class="{ 'is-done': saga.completed }"
                :style="{ width: `${saga.pct}%` }"
              ></div>
            </div>
            <span class="saga-bar-pct">{{ saga.pct }}%</span>
          </div>

          <div class="saga-actions-row">
            <button
              v-if="saga.nextMovie"
              type="button"
              class="saga-next-btn"
              @click="goToMovie(saga.nextMovie.id)"
            >
              <v-icon size="15" class="saga-next-icon">mdi-play-circle-outline</v-icon>
              <span class="saga-next-text">
                <span class="saga-next-prefix">{{ t('sagas.upNext') }} :</span>
                {{ saga.nextMovie.title }}
              </span>
              <v-icon size="14">mdi-chevron-right</v-icon>
            </button>
            <div v-else class="saga-all-seen">
              <v-icon size="15" color="#34d399">mdi-trophy-outline</v-icon>
              <span>{{ t('sagas.allWatched') }}</span>
            </div>

            <button
              type="button"
              class="saga-expand-btn"
              @click="toggleExpand(saga.id)"
            >
              <span>{{ expandedIds[saga.id] ? t('sagas.hideParts') : t('sagas.showParts', { count: saga.parts.length }) }}</span>
              <v-icon size="16">{{ expandedIds[saga.id] ? 'mdi-chevron-up' : 'mdi-chevron-down' }}</v-icon>
            </button>
          </div>

          <!-- Expandable Parts Strip -->
          <div v-if="expandedIds[saga.id]" class="saga-parts-strip">
            <div
              v-for="part in saga.parts"
              :key="part.id"
              class="saga-part-card"
              :class="{ 'part-watched': part.watched, 'part-upcoming': !part.released }"
              @click="goToMovie(part.id)"
            >
              <div class="saga-part-poster-wrap">
                <img
                  :src="posterUrl(part.posterPath, 'w185')"
                  :alt="part.title"
                  class="saga-part-poster"
                  loading="lazy"
                />
                <span v-if="part.watched" class="saga-part-badge badge-watched">
                  <v-icon size="12">mdi-check</v-icon>
                </span>
                <span v-else-if="!part.released" class="saga-part-badge badge-soon">
                  {{ t('sagas.soon') }}
                </span>
                <span v-if="part.rating > 0" class="saga-part-rating">
                  ★ {{ part.rating }}
                </span>
              </div>
              <div class="saga-part-title">{{ part.title }}</div>
              <div v-if="getYear(part.releaseDate)" class="saga-part-year">
                {{ getYear(part.releaseDate) }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </component>
</template>

<style scoped>
.sagas-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.sagas-header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.sagas-icon-box {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: rgba(140, 82, 255, 0.14);
  border: 1px solid rgba(140, 82, 255, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.sagas-title-row {
  gap: 8px;
}

.sagas-count-pill {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(140, 82, 255, 0.16);
  color: #c4b5fd;
  border: 1px solid rgba(140, 82, 255, 0.28);
}

.sagas-filter-pills {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.sagas-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 13px;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 600;
  color: #a1a1aa;
  background: transparent;
  border: none;
  cursor: pointer;
  transition: all 0.2s ease;
}

.sagas-pill:hover {
  color: #fff;
}

.sagas-pill.active {
  background: rgba(140, 82, 255, 0.24);
  color: #fff;
  box-shadow: 0 2px 10px rgba(140, 82, 255, 0.22);
}

.sagas-pill-count {
  font-size: 0.72rem;
  opacity: 0.8;
}

.sagas-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 860px) {
  .sagas-grid {
    grid-template-columns: 1fr;
  }
}

.saga-skeleton {
  height: 180px;
  border-radius: 16px;
  background: linear-gradient(90deg, rgba(255, 255, 255, 0.04) 25%, rgba(255, 255, 255, 0.08) 50%, rgba(255, 255, 255, 0.04) 75%);
  background-size: 200% 100%;
  animation: sagaPulse 1.5s infinite;
}

@keyframes sagaPulse {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.sagas-empty {
  text-align: center;
  padding: 28px 16px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.02);
  border: 1px dashed rgba(255, 255, 255, 0.1);
}

.saga-card {
  border-radius: 16px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);
  transition: border-color 0.2s ease, transform 0.2s ease;
}

.saga-card:hover {
  border-color: rgba(140, 82, 255, 0.32);
}

.saga-card.is-completed {
  border-color: rgba(52, 211, 153, 0.24);
}

.saga-card-banner {
  position: relative;
  background-size: cover;
  background-position: center 25%;
  background-color: rgba(24, 24, 34, 0.9);
  padding: 14px 16px;
}

.saga-card-banner-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgba(14, 14, 22, 0.92) 0%, rgba(14, 14, 22, 0.78) 65%, rgba(14, 14, 22, 0.65) 100%);
}

.saga-card-top {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 14px;
}

.saga-poster {
  width: 52px;
  height: 76px;
  border-radius: 9px;
  object-fit: cover;
  flex-shrink: 0;
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.45);
}

.saga-info {
  min-width: 0;
  flex: 1;
}

.saga-name {
  font-size: 1rem;
  font-weight: 700;
  color: #fff;
  line-height: 1.25;
  margin-bottom: 6px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.saga-badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.saga-progress-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.74rem;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 999px;
}

.saga-progress-chip.chip-active {
  background: rgba(140, 82, 255, 0.22);
  color: #d8b4fe;
  border: 1px solid rgba(140, 82, 255, 0.35);
}

.saga-progress-chip.chip-done {
  background: rgba(16, 185, 129, 0.18);
  color: #6ee7b7;
  border: 1px solid rgba(16, 185, 129, 0.34);
}

.saga-done-label {
  font-size: 0.72rem;
  font-weight: 700;
  color: #34d399;
}

.saga-upcoming-chip {
  font-size: 0.7rem;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  color: #a1a1aa;
}

.saga-card-body {
  padding: 14px 16px 16px;
}

.saga-bar-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.saga-bar-track {
  flex: 1;
  height: 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}

.saga-bar-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #8C52FF, #38bdf8);
  transition: width 0.5s ease;
}

.saga-bar-fill.is-done {
  background: linear-gradient(90deg, #10b981, #34d399);
}

.saga-bar-pct {
  font-size: 0.76rem;
  font-weight: 700;
  color: #d4d4d8;
  min-width: 34px;
  text-align: right;
}

.saga-actions-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.saga-next-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 6px 11px;
  border-radius: 10px;
  background: rgba(140, 82, 255, 0.14);
  border: 1px solid rgba(140, 82, 255, 0.28);
  color: #e9d5ff;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  min-width: 0;
}

.saga-next-btn:hover {
  background: rgba(140, 82, 255, 0.26);
  color: #fff;
}

.saga-next-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.saga-next-prefix {
  opacity: 0.75;
  font-weight: 500;
}

.saga-all-seen {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.78rem;
  font-weight: 600;
  color: #6ee7b7;
}

.saga-expand-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 10px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: #a1a1aa;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  margin-left: auto;
}

.saga-expand-btn:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.1);
}

.saga-parts-strip {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding-top: 14px;
  margin-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.07);
  scrollbar-width: thin;
}

.saga-part-card {
  width: 84px;
  flex-shrink: 0;
  cursor: pointer;
  transition: transform 0.2s ease;
}

.saga-part-card:hover {
  transform: translateY(-2px);
}

.saga-part-card:not(.part-watched) .saga-part-poster {
  opacity: 0.62;
  filter: saturate(0.7);
}

.saga-part-card:hover .saga-part-poster {
  opacity: 1;
  filter: none;
}

.saga-part-poster-wrap {
  position: relative;
  width: 84px;
  height: 124px;
  border-radius: 9px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
}

.saga-part-card.part-watched .saga-part-poster-wrap {
  border-color: rgba(52, 211, 153, 0.45);
}

.saga-part-poster {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: opacity 0.2s ease, filter 0.2s ease;
}

.saga-part-badge {
  position: absolute;
  top: 5px;
  right: 5px;
  border-radius: 999px;
  font-size: 0.62rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.saga-part-badge.badge-watched {
  width: 20px;
  height: 20px;
  background: #10b981;
  color: #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
}

.saga-part-badge.badge-soon {
  padding: 2px 6px;
  background: rgba(15, 23, 42, 0.88);
  color: #cbd5e1;
  border: 1px solid rgba(255, 255, 255, 0.18);
}

.saga-part-rating {
  position: absolute;
  bottom: 5px;
  left: 5px;
  padding: 1px 6px;
  border-radius: 6px;
  background: rgba(10, 10, 18, 0.86);
  color: #fbbf24;
  font-size: 0.66rem;
  font-weight: 700;
}

.saga-part-title {
  font-size: 0.72rem;
  font-weight: 600;
  color: #e4e4e7;
  margin-top: 6px;
  line-height: 1.25;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.saga-part-year {
  font-size: 0.66rem;
  color: #71717a;
  margin-top: 2px;
}
</style>
