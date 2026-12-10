<script setup>
import { ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import apiClient from '../api/client';
import noPoster from '../assets/noPosterAvailable.webp';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  category: {
    type: String,
    default: 'GLOBAL',
    validator: v => ['GLOBAL', 'MOVIE', 'SERIE'].includes(v)
  },
  initialItems: { type: Array, default: () => [] },
  userMovies: { type: Array, default: () => [] },
  userSeries: { type: Array, default: () => [] }
});

const emit = defineEmits(['update:modelValue', 'saved']);
const { t } = useI18n();

const MAX_ITEMS = 10;
const draftList = ref([]);
const sourceTab = ref('library'); // 'library' | 'search'
const libraryQuery = ref('');
const tmdbQuery = ref('');
const tmdbResults = ref([]);
const searchingTmdb = ref(false);
const saving = ref(false);
const dragIndex = ref(-1);
const dragOverIndex = ref(-1);
let searchTimer = null;

const categoryTitle = computed(() => {
  if (props.category === 'MOVIE') return t('topTen.movies');
  if (props.category === 'SERIE') return t('topTen.series');
  return t('topTen.global');
});

const posterSrc = (path) => (path ? `https://image.tmdb.org/t/p/w185${path}` : noPoster);

const draftKeySet = computed(() => new Set(draftList.value.map(i => `${i.mediaType}:${i.mediaId}`)));

const libraryCandidates = computed(() => {
  const list = [];
  if (props.category === 'GLOBAL' || props.category === 'MOVIE') {
    (props.userMovies || []).forEach(um => {
      if (!um.movie?.id) return;
      const scores = [um.rating, ...(um.watchHistories || []).map(h => h.rating)]
        .map(Number)
        .filter(r => !Number.isNaN(r) && r > 0);
      const avg = scores.length > 0 ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : 0;
      list.push({
        mediaType: 'movie',
        mediaId: um.movie.id,
        title: um.movie.title || '',
        posterPath: um.movie.posterUrl || '',
        releaseYear: um.movie.releaseDate ? String(um.movie.releaseDate).slice(0, 4) : '',
        rating: avg
      });
    });
  }
  if (props.category === 'GLOBAL' || props.category === 'SERIE') {
    (props.userSeries || []).forEach(us => {
      if (!us.serie?.id) return;
      const scores = [us.rating, ...(us.watchHistories || []).map(h => h.rating)]
        .map(Number)
        .filter(r => !Number.isNaN(r) && r > 0);
      const avg = scores.length > 0 ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : 0;
      list.push({
        mediaType: 'serie',
        mediaId: us.serie.id,
        title: us.serie.title || '',
        posterPath: us.serie.posterUrl || '',
        releaseYear: us.serie.releaseDate ? String(us.serie.releaseDate).slice(0, 4) : '',
        rating: avg
      });
    });
  }

  const q = libraryQuery.value.trim().toLowerCase();
  const filtered = q ? list.filter(i => i.title.toLowerCase().includes(q)) : list;

  return filtered.sort((a, b) => (b.rating - a.rating) || a.title.localeCompare(b.title));
});

const isAdded = (item) => draftKeySet.value.has(`${item.mediaType}:${item.mediaId}`);

const addItem = (item) => {
  if (draftList.value.length >= MAX_ITEMS || isAdded(item)) return;
  draftList.value.push({
    mediaType: item.mediaType,
    mediaId: item.mediaId,
    title: item.title,
    posterPath: item.posterPath || '',
    releaseYear: item.releaseYear || '',
    rating: item.rating || 0
  });
};

const removeItem = (idx) => {
  draftList.value.splice(idx, 1);
};

const moveItem = (fromIdx, toIdx) => {
  if (toIdx < 0 || toIdx >= draftList.value.length || fromIdx === toIdx) return;
  const copy = [...draftList.value];
  const [moved] = copy.splice(fromIdx, 1);
  copy.splice(toIdx, 0, moved);
  draftList.value = copy;
};

const onDragStart = (idx, event) => {
  dragIndex.value = idx;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(idx));
  }
};

const onDragOver = (idx) => {
  if (dragIndex.value !== -1 && dragIndex.value !== idx) {
    dragOverIndex.value = idx;
  }
};

const onDrop = (idx) => {
  if (dragIndex.value !== -1 && dragIndex.value !== idx) {
    moveItem(dragIndex.value, idx);
  }
  dragIndex.value = -1;
  dragOverIndex.value = -1;
};

const onDragEnd = () => {
  dragIndex.value = -1;
  dragOverIndex.value = -1;
};

const runTmdbSearch = async (query) => {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    tmdbResults.value = [];
    searchingTmdb.value = false;
    return;
  }
  searchingTmdb.value = true;
  try {
    const requests = [];
    if (props.category === 'GLOBAL' || props.category === 'MOVIE') {
      requests.push(
        apiClient.get('/movies/search', { params: { query: trimmed } }).then(res => {
          const raw = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
          return (raw?.results || []).slice(0, 12).map(m => ({
            mediaType: 'movie',
            mediaId: m.id,
            title: m.title || m.original_title || '',
            posterPath: m.poster_path || '',
            releaseYear: m.release_date ? String(m.release_date).slice(0, 4) : '',
            popularity: m.popularity || 0,
            rating: 0
          }));
        })
      );
    }
    if (props.category === 'GLOBAL' || props.category === 'SERIE') {
      requests.push(
        apiClient.get('/series/search', { params: { query: trimmed } }).then(res => {
          const raw = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
          return (raw?.results || []).slice(0, 12).map(s => ({
            mediaType: 'serie',
            mediaId: s.id,
            title: s.name || s.original_name || '',
            posterPath: s.poster_path || '',
            releaseYear: s.first_air_date ? String(s.first_air_date).slice(0, 4) : '',
            popularity: s.popularity || 0,
            rating: 0
          }));
        })
      );
    }
    const lists = await Promise.all(requests);
    tmdbResults.value = lists
      .flat()
      .filter(i => i.title)
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
      .slice(0, 16);
  } catch (err) {
    console.error('Error searching TMDB for Top 10:', err);
  } finally {
    searchingTmdb.value = false;
  }
};

watch(tmdbQuery, (val) => {
  clearTimeout(searchTimer);
  if (!val.trim() || val.trim().length < 2) {
    tmdbResults.value = [];
    searchingTmdb.value = false;
    return;
  }
  searchingTmdb.value = true;
  searchTimer = setTimeout(() => runTmdbSearch(val), 320);
});

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      draftList.value = (props.initialItems || []).map(i => ({
        mediaType: i.mediaType,
        mediaId: i.mediaId,
        title: i.title,
        posterPath: i.posterPath || '',
        releaseYear: i.releaseYear || '',
        rating: i.rating || 0
      }));
      sourceTab.value = libraryCandidates.value.length > 0 ? 'library' : 'search';
      libraryQuery.value = '';
      tmdbQuery.value = '';
      tmdbResults.value = [];
    }
  }
);

const saveTop = async () => {
  if (saving.value) return;
  saving.value = true;
  try {
    const payload = draftList.value.slice(0, MAX_ITEMS).map(i => ({
      mediaType: i.mediaType,
      mediaId: i.mediaId,
      title: i.title,
      posterPath: i.posterPath || '',
      releaseYear: i.releaseYear || ''
    }));
    const res = await apiClient.put(`/user/tops/${props.category}`, payload);
    emit('saved', { category: props.category, items: res.data || [] });
    emit('update:modelValue', false);
  } catch (err) {
    console.error('Error saving Top 10:', err);
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    max-width="940"
    scrollable
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card class="top-editor-card rounded-xl overflow-hidden" elevation="16">
      <!-- Header -->
      <div class="d-flex align-center justify-space-between px-5 px-sm-6 py-4 flex-shrink-0">
        <div class="d-flex align-center ga-3">
          <div class="top-editor-badge">
            <v-icon size="20">mdi-trophy-outline</v-icon>
          </div>
          <div>
            <h2 class="text-subtitle-1 font-weight-bold mb-0">
              {{ $t('topTen.editTitle', { category: categoryTitle }) }}
            </h2>
            <p v-if="category === 'GLOBAL'" class="text-caption opacity-65 mb-0">
              {{ $t('topTen.globalShareHint') }}
            </p>
          </div>
        </div>
        <v-btn icon="mdi-close" variant="text" size="small" :aria-label="$t('common.close')" @click="emit('update:modelValue', false)" />
      </div>

      <v-divider class="opacity-10" />

      <!-- Body -->
      <div class="top-editor-body pa-4 pa-sm-6">
        <v-row>
          <!-- Left: Current Ranking (#1..#10) -->
          <v-col cols="12" md="6">
            <div class="d-flex align-center justify-space-between mb-3">
              <span class="panel-label">{{ $t('topTen.yourRanking') }}</span>
              <span class="rank-counter-pill" :class="{ 'rank-counter-full': draftList.length >= MAX_ITEMS }">
                {{ draftList.length }} / {{ MAX_ITEMS }}
              </span>
            </div>

            <div v-if="draftList.length === 0" class="empty-ranking-box rounded-xl pa-6 text-center">
              <v-icon size="32" class="opacity-40 mb-2">mdi-trophy-variant-outline</v-icon>
              <p class="text-body-2 opacity-65 mb-0">{{ $t('topTen.editorEmptyHint') }}</p>
            </div>

            <div v-else class="ranking-list">
              <div
                v-for="(item, idx) in draftList"
                :key="`${item.mediaType}-${item.mediaId}`"
                class="ranking-row"
                :class="{
                  'ranking-row-dragging': dragIndex === idx,
                  'ranking-row-over': dragOverIndex === idx
                }"
                draggable="true"
                @dragstart="onDragStart(idx, $event)"
                @dragover.prevent="onDragOver(idx)"
                @drop.prevent="onDrop(idx)"
                @dragend="onDragEnd"
              >
                <v-icon size="16" class="drag-handle opacity-45 d-none d-sm-inline-flex">mdi-drag-vertical</v-icon>

                <span
                  class="rank-num-badge"
                  :class="{
                    'rank-gold': idx === 0,
                    'rank-silver': idx === 1,
                    'rank-bronze': idx === 2
                  }"
                >
                  {{ idx + 1 }}
                </span>

                <img :src="posterSrc(item.posterPath)" :alt="item.title" width="32" height="48" class="row-poster" />

                <div class="row-meta">
                  <div class="row-title">{{ item.title }}</div>
                  <div class="row-sub">
                    <span>{{ item.mediaType === 'serie' ? $t('common.series') : $t('common.movie') }}</span>
                    <span v-if="item.releaseYear"> · {{ item.releaseYear }}</span>
                    <span v-if="item.rating > 0" class="row-rating"> · ★ {{ item.rating }}/10</span>
                  </div>
                </div>

                <div class="row-controls">
                  <button
                    type="button"
                    class="ctrl-btn"
                    :disabled="idx === 0"
                    :aria-label="$t('topTen.moveUp')"
                    @click="moveItem(idx, idx - 1)"
                  >
                    <v-icon size="16">mdi-chevron-up</v-icon>
                  </button>
                  <button
                    type="button"
                    class="ctrl-btn"
                    :disabled="idx === draftList.length - 1"
                    :aria-label="$t('topTen.moveDown')"
                    @click="moveItem(idx, idx + 1)"
                  >
                    <v-icon size="16">mdi-chevron-down</v-icon>
                  </button>
                  <button
                    type="button"
                    class="ctrl-btn ctrl-btn-danger"
                    :aria-label="$t('common.delete')"
                    @click="removeItem(idx)"
                  >
                    <v-icon size="15">mdi-close</v-icon>
                  </button>
                </div>
              </div>
            </div>
          </v-col>

          <!-- Right: Pick from Library or Search TMDB -->
          <v-col cols="12" md="6">
            <div class="d-flex align-center justify-space-between mb-3">
              <span class="panel-label">{{ $t('topTen.addTitle') }}</span>
              <div class="source-switch">
                <button
                  type="button"
                  class="source-btn"
                  :class="{ 'source-btn-active': sourceTab === 'library' }"
                  @click="sourceTab = 'library'"
                >
                  {{ $t('topTen.fromLibrary') }}
                </button>
                <button
                  type="button"
                  class="source-btn"
                  :class="{ 'source-btn-active': sourceTab === 'search' }"
                  @click="sourceTab = 'search'"
                >
                  {{ $t('topTen.searchCatalog') }}
                </button>
              </div>
            </div>

            <v-text-field
              v-if="sourceTab === 'library'"
              v-model="libraryQuery"
              :placeholder="$t('topTen.filterLibraryPlaceholder')"
              prepend-inner-icon="mdi-magnify"
              variant="outlined"
              density="compact"
              rounded="pill"
              clearable
              hide-details
              class="mb-3"
            />
            <v-text-field
              v-else
              v-model="tmdbQuery"
              :placeholder="$t('topTen.searchCatalogPlaceholder')"
              prepend-inner-icon="mdi-magnify"
              variant="outlined"
              density="compact"
              rounded="pill"
              clearable
              hide-details
              class="mb-3"
            />

            <div class="candidates-list">
              <!-- Library source -->
              <template v-if="sourceTab === 'library'">
                <div v-if="libraryCandidates.length === 0" class="text-center py-6 opacity-60 text-body-2">
                  {{ $t('common.noResults') }}
                </div>
                <div
                  v-for="item in libraryCandidates.slice(0, 60)"
                  :key="`lib-${item.mediaType}-${item.mediaId}`"
                  class="candidate-row"
                  :class="{ 'candidate-added': isAdded(item) }"
                >
                  <img :src="posterSrc(item.posterPath)" :alt="item.title" width="32" height="48" loading="lazy" class="row-poster" />
                  <div class="row-meta">
                    <div class="row-title">{{ item.title }}</div>
                    <div class="row-sub">
                      <span>{{ item.mediaType === 'serie' ? $t('common.series') : $t('common.movie') }}</span>
                      <span v-if="item.releaseYear"> · {{ item.releaseYear }}</span>
                      <span v-if="item.rating > 0" class="row-rating"> · ★ {{ item.rating }}/10</span>
                    </div>
                  </div>
                  <v-btn
                    v-if="isAdded(item)"
                    size="x-small"
                    variant="tonal"
                    color="success"
                    rounded="pill"
                    prepend-icon="mdi-check"
                    class="text-none font-weight-semibold"
                    disabled
                  >
                    {{ $t('topTen.added') }}
                  </v-btn>
                  <v-btn
                    v-else
                    size="small"
                    icon="mdi-plus"
                    variant="tonal"
                    color="#8C52FF"
                    density="comfortable"
                    :disabled="draftList.length >= MAX_ITEMS"
                    :aria-label="$t('topTen.addTitle')"
                    @click="addItem(item)"
                  />
                </div>
              </template>

              <!-- TMDB Search source -->
              <template v-else>
                <div v-if="searchingTmdb" class="d-flex justify-center py-6">
                  <v-progress-circular indeterminate size="26" width="2.5" color="#8C52FF" />
                </div>
                <div v-else-if="tmdbQuery.trim().length < 2" class="text-center py-6 opacity-60 text-body-2">
                  {{ $t('topTen.searchHint') }}
                </div>
                <div v-else-if="tmdbResults.length === 0" class="text-center py-6 opacity-60 text-body-2">
                  {{ $t('common.noResults') }}
                </div>
                <div
                  v-else
                  v-for="item in tmdbResults"
                  :key="`tmdb-${item.mediaType}-${item.mediaId}`"
                  class="candidate-row"
                  :class="{ 'candidate-added': isAdded(item) }"
                >
                  <img :src="posterSrc(item.posterPath)" :alt="item.title" width="32" height="48" loading="lazy" class="row-poster" />
                  <div class="row-meta">
                    <div class="row-title">{{ item.title }}</div>
                    <div class="row-sub">
                      <span>{{ item.mediaType === 'serie' ? $t('common.series') : $t('common.movie') }}</span>
                      <span v-if="item.releaseYear"> · {{ item.releaseYear }}</span>
                    </div>
                  </div>
                  <v-btn
                    v-if="isAdded(item)"
                    size="x-small"
                    variant="tonal"
                    color="success"
                    rounded="pill"
                    prepend-icon="mdi-check"
                    class="text-none font-weight-semibold"
                    disabled
                  >
                    {{ $t('topTen.added') }}
                  </v-btn>
                  <v-btn
                    v-else
                    size="small"
                    icon="mdi-plus"
                    variant="tonal"
                    color="#8C52FF"
                    density="comfortable"
                    :disabled="draftList.length >= MAX_ITEMS"
                    :aria-label="$t('topTen.addTitle')"
                    @click="addItem(item)"
                  />
                </div>
              </template>
            </div>
          </v-col>
        </v-row>
      </div>

      <v-divider class="opacity-10" />

      <!-- Footer -->
      <div class="d-flex align-center justify-end ga-3 px-5 px-sm-6 py-4 flex-shrink-0">
        <v-btn variant="text" rounded="pill" class="text-none font-weight-semibold" @click="emit('update:modelValue', false)">
          {{ $t('common.cancel') }}
        </v-btn>
        <v-btn
          color="#8C52FF"
          variant="flat"
          rounded="pill"
          class="text-none font-weight-bold text-white px-6"
          :loading="saving"
          @click="saveTop"
        >
          {{ $t('common.validate') }}
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.top-editor-card {
  background: var(--app-surface) !important;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

:root[data-theme='light'] .top-editor-card {
  border-color: rgba(0, 0, 0, 0.08);
}

.top-editor-badge {
  width: 38px;
  height: 38px;
  border-radius: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(251, 191, 36, 0.14);
  color: #fbbf24;
  flex-shrink: 0;
}

.top-editor-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.panel-label {
  font-size: 0.74rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  opacity: 0.65;
}

.rank-counter-pill {
  font-size: 0.75rem;
  font-weight: 800;
  padding: 2px 10px;
  border-radius: 999px;
  background: rgba(140, 82, 255, 0.16);
  color: #c4a7ff;
}

:root[data-theme='light'] .rank-counter-pill {
  background: rgba(112, 48, 240, 0.1);
  color: #7030F0;
}

.rank-counter-full {
  background: rgba(34, 197, 94, 0.18);
  color: #4ade80;
}

.empty-ranking-box {
  border: 1.5px dashed rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.02);
}

:root[data-theme='light'] .empty-ranking-box {
  border-color: rgba(0, 0, 0, 0.12);
  background: rgba(0, 0, 0, 0.02);
}

.ranking-list,
.candidates-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  max-height: 430px;
  overflow-y: auto;
  padding-right: 2px;
}

.ranking-row,
.candidate-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 10px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.07);
  transition: border-color 0.15s ease, background 0.15s ease, opacity 0.15s ease;
}

:root[data-theme='light'] .ranking-row,
:root[data-theme='light'] .candidate-row {
  background: rgba(0, 0, 0, 0.025);
  border-color: rgba(0, 0, 0, 0.07);
}

.ranking-row {
  cursor: grab;
}

.ranking-row-dragging {
  opacity: 0.45;
}

.ranking-row-over {
  border-color: #8C52FF;
  background: rgba(140, 82, 255, 0.12);
}

.candidate-added {
  opacity: 0.65;
}

.rank-num-badge {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.78rem;
  font-weight: 800;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.08);
  color: inherit;
}

:root[data-theme='light'] .rank-num-badge {
  background: rgba(0, 0, 0, 0.07);
}

.rank-gold {
  background: linear-gradient(135deg, #fbbf24, #d97706);
  color: #1c1917;
}

.rank-silver {
  background: linear-gradient(135deg, #e2e8f0, #94a3b8);
  color: #0f172a;
}

.rank-bronze {
  background: linear-gradient(135deg, #f59e0b, #92400e);
  color: #ffffff;
}

.row-poster {
  width: 32px;
  height: 48px;
  border-radius: 6px;
  object-fit: cover;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.06);
}

.row-meta {
  flex: 1;
  min-width: 0;
}

.row-title {
  font-size: 0.85rem;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.row-sub {
  font-size: 0.72rem;
  opacity: 0.65;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.row-rating {
  color: #fbbf24;
  font-weight: 700;
  opacity: 1;
}

:root[data-theme='light'] .row-rating {
  color: #b45309;
}

.row-controls {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.ctrl-btn {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: inherit;
  opacity: 0.65;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: opacity 0.15s ease, background 0.15s ease;
}

.ctrl-btn:hover:not(:disabled) {
  opacity: 1;
  background: rgba(255, 255, 255, 0.1);
}

:root[data-theme='light'] .ctrl-btn:hover:not(:disabled) {
  background: rgba(0, 0, 0, 0.07);
}

.ctrl-btn:disabled {
  opacity: 0.2;
  cursor: default;
}

.ctrl-btn-danger:hover {
  color: #f87171;
  background: rgba(239, 68, 68, 0.14);
}

.source-switch {
  display: inline-flex;
  padding: 3px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.09);
}

:root[data-theme='light'] .source-switch {
  background: rgba(0, 0, 0, 0.045);
  border-color: rgba(0, 0, 0, 0.08);
}

.source-btn {
  padding: 4px 11px;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: inherit;
  font-size: 0.74rem;
  font-weight: 700;
  opacity: 0.65;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, opacity 0.15s ease;
}

.source-btn-active {
  background: #8C52FF;
  color: #ffffff;
  opacity: 1;
}
</style>
