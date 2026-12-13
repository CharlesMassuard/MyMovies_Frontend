<script setup>
import { ref, computed, onMounted, defineAsyncComponent } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '../stores/auth';
import apiClient from '../api/client';
import noPoster from '../assets/noPosterAvailable.webp';
import TopTenEditorDialog from './TopTenEditorDialog.vue';

const ShareCardDialog = defineAsyncComponent(() => import('./ShareCardDialog.vue'));

const props = defineProps({
  userMovies: { type: Array, default: () => [] },
  userSeries: { type: Array, default: () => [] },
  embedded: { type: Boolean, default: true }
});

const emit = defineEmits(['tops-updated']);
const router = useRouter();
const authStore = useAuthStore();
const { t } = useI18n();

const activeCategory = ref('GLOBAL'); // 'GLOBAL' | 'MOVIE' | 'SERIE'
const loading = ref(true);
const tops = ref({ global: [], movie: [], serie: [] });
const editorOpen = ref(false);
const shareOpen = ref(false);
const shareMounted = ref(false);

const shareTopData = computed(() => ({
  pseudo: authStore.user?.pseudo || '',
  username: authStore.user?.username || authStore.user?.profileCode || '',
  tops: tops.value,
  initialCategory: activeCategory.value
}));

const openShareTop = () => {
  shareMounted.value = true;
  shareOpen.value = true;
};

const categoryMap = {
  GLOBAL: 'global',
  MOVIE: 'movie',
  SERIE: 'serie'
};

const tabs = computed(() => [
  { id: 'GLOBAL', label: t('topTen.global'), count: tops.value.global.length },
  { id: 'MOVIE', label: t('topTen.movies'), count: tops.value.movie.length },
  { id: 'SERIE', label: t('topTen.series'), count: tops.value.serie.length }
]);

const activeItems = computed(() => tops.value[categoryMap[activeCategory.value]] || []);

const posterSrc = (path) => (path ? `https://image.tmdb.org/t/p/w342${path}` : noPoster);

const fetchTops = async () => {
  loading.value = true;
  try {
    const res = await apiClient.get('/user/tops');
    tops.value = {
      global: res.data?.global || [],
      movie: res.data?.movie || [],
      serie: res.data?.serie || []
    };
    emit('tops-updated', tops.value);
  } catch (err) {
    console.error('Error loading user Top 10:', err);
  } finally {
    loading.value = false;
  }
};

const handleSaved = ({ category, items }) => {
  const key = categoryMap[category];
  if (key) {
    tops.value = { ...tops.value, [key]: items };
    emit('tops-updated', tops.value);
  }
};

const openWork = (item) => {
  router.push(`/${item.mediaType}/${item.mediaId}`);
};

onMounted(fetchTops);

defineExpose({ fetchTops, tops });
</script>

<template>
  <component :is="embedded ? 'v-card' : 'div'" :class="embedded ? 'bento-card rounded-xl pa-6 mb-8' : ''" :elevation="embedded ? 0 : undefined">
    <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-4">
      <div class="d-flex align-center ga-3">
        <div class="top-section-icon">
          <v-icon size="20" color="#fbbf24">mdi-trophy-outline</v-icon>
        </div>
        <div>
          <h2 class="text-h6 font-weight-bold d-flex align-center ga-2 mb-0">
            <span>{{ $t('topTen.title') }}</span>
            <span v-if="!loading && activeItems.length > 0" class="top-count-pill">
              {{ activeItems.length }}/10
            </span>
          </h2>
        </div>
      </div>

      <div class="d-flex flex-wrap align-center ga-2">
        <v-btn
          v-if="!loading && activeItems.length > 0"
          color="#8C52FF"
          variant="tonal"
          rounded="pill"
          size="small"
          prepend-icon="mdi-share-variant-outline"
          class="text-none font-weight-semibold px-4"
          @click="openShareTop"
        >
          {{ $t('share.shareMyTop') }}
        </v-btn>
        <v-btn
          color="#8C52FF"
          variant="tonal"
          rounded="pill"
          size="small"
          prepend-icon="mdi-pencil-outline"
          class="text-none font-weight-semibold px-4"
          @click="editorOpen = true"
        >
          {{ activeItems.length > 0 ? $t('profile.editBtn') : $t('topTen.createBtn') }}
        </v-btn>
      </div>
    </div>

    <!-- Category Switcher -->
    <div class="top-tabs-row mb-5">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        class="top-tab-btn"
        :class="{ 'top-tab-active': activeCategory === tab.id }"
        @click="activeCategory = tab.id"
      >
        <span>{{ tab.label }}</span>
        <span v-if="tab.count > 0" class="top-tab-count">{{ tab.count }}</span>
      </button>
    </div>

    <!-- Loading Skeleton -->
    <div v-if="loading" class="top-grid">
      <v-skeleton-loader v-for="n in 5" :key="n" type="image" class="rounded-lg" height="190" />
    </div>

    <!-- Ranked Posters Grid -->
    <div v-else-if="activeItems.length > 0" class="top-grid">
      <div
        v-for="(item, idx) in activeItems"
        :key="`${item.mediaType}-${item.mediaId}`"
        class="top-card"
        role="button"
        tabindex="0"
        @click="openWork(item)"
        @keydown.enter.prevent="openWork(item)"
      >
        <div class="top-poster-box">
          <img
            :src="posterSrc(item.posterPath)"
            :alt="item.title"
            width="160"
            height="240"
            loading="lazy"
            class="top-poster-img"
          />

          <span
            class="top-rank-badge"
            :class="{
              'rank-gold': idx === 0,
              'rank-silver': idx === 1,
              'rank-bronze': idx === 2
            }"
          >
            #{{ item.rank || idx + 1 }}
          </span>

          <span v-if="activeCategory === 'GLOBAL'" class="top-type-pill">
            {{ item.mediaType === 'serie' ? $t('common.series') : $t('common.movie') }}
          </span>

          <span v-if="item.rating > 0" class="top-rating-pill">
            ★ {{ item.rating }}/10
          </span>
        </div>

        <div class="top-card-title">{{ item.title }}</div>
      </div>
    </div>

    <!-- Empty State -->
    <div v-else class="top-empty-state rounded-xl pa-6 text-center">
      <v-icon size="36" color="#fbbf24" class="mb-2 opacity-75">mdi-trophy-variant-outline</v-icon>
      <div class="text-body-2 font-weight-semibold mb-1">{{ $t('topTen.emptyTitle') }}</div>
      <p class="text-caption opacity-65 mb-4 mx-auto" style="max-width: 420px;">
        {{ $t('topTen.emptyDesc') }}
      </p>
      <v-btn
        color="#8C52FF"
        variant="flat"
        rounded="pill"
        size="small"
        prepend-icon="mdi-plus"
        class="text-none font-weight-bold text-white px-5"
        @click="editorOpen = true"
      >
        {{ $t('topTen.createBtn') }}
      </v-btn>
    </div>

    <TopTenEditorDialog
      v-model="editorOpen"
      :category="activeCategory"
      :initial-items="activeItems"
      :user-movies="userMovies"
      :user-series="userSeries"
      @saved="handleSaved"
    />

    <ShareCardDialog
      v-if="shareMounted"
      v-model="shareOpen"
      mode="top10"
      :top-data="shareTopData"
    />
  </component>
</template>

<style scoped>
.top-section-icon {
  width: 38px;
  height: 38px;
  border-radius: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(251, 191, 36, 0.14);
  flex-shrink: 0;
}

.top-count-pill {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(140, 82, 255, 0.18);
  color: #c4a7ff;
}

:root[data-theme='light'] .top-count-pill {
  background: rgba(112, 48, 240, 0.1);
  color: #7030F0;
}

.top-tabs-row {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.045);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .top-tabs-row {
  background: rgba(0, 0, 0, 0.04);
  border-color: rgba(0, 0, 0, 0.07);
}

.top-tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  opacity: 0.72;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease, opacity 0.16s ease;
}

.top-tab-btn:hover {
  opacity: 1;
}

.top-tab-active {
  background: #8C52FF;
  color: #ffffff;
  opacity: 1;
}

.top-tab-count {
  font-size: 0.7rem;
  font-weight: 800;
  padding: 0 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
}

.top-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 960px) {
  .top-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
  }
}

@media (max-width: 600px) {
  .top-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
}

.top-card {
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 7px;
  transition: transform 0.2s ease;
}

.top-card:hover {
  transform: translateY(-3px);
}

.top-poster-box {
  position: relative;
  width: 100%;
  aspect-ratio: 2 / 3;
  border-radius: 14px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.05);
  border: 1.5px solid rgba(255, 255, 255, 0.1);
}

:root[data-theme='light'] .top-poster-box {
  border-color: rgba(0, 0, 0, 0.08);
}

.top-poster-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.top-rank-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  padding: 2px 8px;
  border-radius: 8px;
  font-size: 0.75rem;
  font-weight: 900;
  background: rgba(10, 11, 18, 0.84);
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(6px);
}

.rank-gold {
  background: linear-gradient(135deg, #fbbf24, #d97706);
  color: #1c1917;
  border-color: rgba(254, 243, 199, 0.65);
}

.rank-silver {
  background: linear-gradient(135deg, #f1f5f9, #94a3b8);
  color: #0f172a;
  border-color: rgba(255, 255, 255, 0.7);
}

.rank-bronze {
  background: linear-gradient(135deg, #f59e0b, #92400e);
  color: #ffffff;
  border-color: rgba(253, 186, 116, 0.55);
}

.top-type-pill {
  position: absolute;
  top: 8px;
  right: 8px;
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 0.64rem;
  font-weight: 700;
  text-transform: uppercase;
  background: rgba(10, 11, 18, 0.78);
  color: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(6px);
}

.top-rating-pill {
  position: absolute;
  bottom: 8px;
  left: 8px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 800;
  background: rgba(10, 11, 18, 0.85);
  border: 1px solid rgba(251, 191, 36, 0.45);
  color: #fde68a;
}

.top-card-title {
  font-size: 0.82rem;
  font-weight: 700;
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.top-empty-state {
  border: 1.5px dashed rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.02);
}

:root[data-theme='light'] .top-empty-state {
  border-color: rgba(0, 0, 0, 0.1);
  background: rgba(0, 0, 0, 0.015);
}
</style>
