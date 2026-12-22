<script setup>
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  cast: { type: Array, default: () => [] },
  crew: { type: Array, default: () => [] }
});

const router = useRouter();
const { t } = useI18n();

const PREVIEW_CAST_LIMIT = 20;
const PREVIEW_CREW_LIMIT = 18;
const MODAL_PAGE_SIZE = 60;

const scrollContainer = ref(null);
const activeMode = ref('cast'); // 'cast' | 'crew'

// Full cast & crew dialog
const fullDialogOpen = ref(false);
const modalTab = ref('cast'); // 'cast' | 'crew'
const searchQuery = ref('');
const visibleCount = ref(MODAL_PAGE_SIZE);

const normalizedAllCast = computed(() => {
  if (!Array.isArray(props.cast)) return [];
  const seen = new Set();
  const list = [];
  for (const a of props.cast) {
    if (!a?.id || seen.has(a.id)) continue;
    seen.add(a.id);
    const rolesList = Array.isArray(a.roles)
      ? a.roles.map(r => r?.character).filter(Boolean)
      : [];
    const role = rolesList.length > 0
      ? rolesList.slice(0, 2).join(' / ')
      : (a.character || '');
    list.push({
      id: a.id,
      name: a.name || '',
      profile_path: a.profile_path || '',
      role,
      episodeCount: a.total_episode_count || a.roles?.[0]?.episode_count || 0,
      isDirector: false
    });
  }
  return list;
});

const priorityJobs = [
  'Director',
  'Screenplay',
  'Writer',
  'Story',
  'Producer',
  'Executive Producer',
  'Original Music Composer',
  'Director of Photography',
  'Editor',
  'Production Design',
  'Costume Design',
  'Casting'
];

const normalizedAllCrew = computed(() => {
  if (!Array.isArray(props.crew)) return [];
  const map = new Map();
  for (const member of props.crew) {
    if (!member?.id) continue;
    const job = member.job || member.jobs?.[0]?.job || member.department || '';
    if (!map.has(member.id)) {
      map.set(member.id, {
        id: member.id,
        name: member.name || '',
        profile_path: member.profile_path || '',
        jobs: job ? [job] : [],
        department: member.department || '',
        episodeCount: member.total_episode_count || member.episode_count || 0
      });
    } else if (job && !map.get(member.id).jobs.includes(job)) {
      map.get(member.id).jobs.push(job);
    }
  }
  const jobRank = (jobs) => {
    let best = 999;
    for (const j of jobs) {
      const idx = priorityJobs.indexOf(j);
      if (idx !== -1 && idx < best) best = idx;
    }
    return best;
  };
  return Array.from(map.values())
    .sort((a, b) => {
      const rankDiff = jobRank(a.jobs) - jobRank(b.jobs);
      if (rankDiff !== 0) return rankDiff;
      const photoDiff = (b.profile_path ? 1 : 0) - (a.profile_path ? 1 : 0);
      if (photoDiff !== 0) return photoDiff;
      return a.name.localeCompare(b.name);
    })
    .map(m => ({
      id: m.id,
      name: m.name,
      profile_path: m.profile_path,
      role: m.jobs.slice(0, 3).join(', ') || m.department,
      department: m.department,
      episodeCount: m.episodeCount,
      isDirector: m.jobs.includes('Director')
    }));
});

const keyCrew = computed(() => {
  const topJobs = new Set(priorityJobs.slice(0, 8));
  return normalizedAllCrew.value
    .filter(m => m.role.split(', ').some(j => topJobs.has(j)))
    .slice(0, PREVIEW_CREW_LIMIT);
});

const displayedPeople = computed(() => {
  if (activeMode.value === 'crew' && keyCrew.value.length > 0) {
    return keyCrew.value;
  }
  return normalizedAllCast.value.slice(0, PREVIEW_CAST_LIMIT);
});

const totalInActiveMode = computed(() =>
  activeMode.value === 'crew' ? normalizedAllCrew.value.length : normalizedAllCast.value.length
);

const remainingInActiveMode = computed(() =>
  Math.max(0, totalInActiveMode.value - displayedPeople.value.length)
);

const totalPeopleCount = computed(() => normalizedAllCast.value.length + normalizedAllCrew.value.length);

// Full modal filtering
const modalSourceList = computed(() =>
  modalTab.value === 'crew' ? normalizedAllCrew.value : normalizedAllCast.value
);

const filteredModalList = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return modalSourceList.value;
  return modalSourceList.value.filter(
    p =>
      p.name.toLowerCase().includes(q) ||
      (p.role && p.role.toLowerCase().includes(q)) ||
      (p.department && p.department.toLowerCase().includes(q))
  );
});

const visibleModalList = computed(() =>
  filteredModalList.value.slice(0, visibleCount.value)
);

const remainingModalCount = computed(() =>
  Math.max(0, filteredModalList.value.length - visibleModalList.value.length)
);

watch([modalTab, searchQuery], () => {
  visibleCount.value = MODAL_PAGE_SIZE;
});

const openFullDialog = (initialTab = activeMode.value) => {
  modalTab.value = initialTab === 'crew' && normalizedAllCrew.value.length > 0 ? 'crew' : 'cast';
  searchQuery.value = '';
  visibleCount.value = MODAL_PAGE_SIZE;
  fullDialogOpen.value = true;
};

const showMoreModal = () => {
  visibleCount.value += MODAL_PAGE_SIZE;
};

const goToPerson = (person) => {
  fullDialogOpen.value = false;
  router.push(person.isDirector ? `/director/${person.id}` : `/person/${person.id}`);
};

const scrollTrack = (dir) => {
  const el = scrollContainer.value;
  if (!el) return;
  el.scrollBy({ left: dir === 'next' ? 560 : -560, behavior: 'smooth' });
};
</script>

<template>
  <div v-if="normalizedAllCast.length || normalizedAllCrew.length" class="cast-section">
    <div class="d-flex flex-wrap align-center justify-space-between ga-4 mb-5">
      <div class="d-flex align-center flex-wrap ga-4">
        <h2 class="text-h5 font-weight-bold d-flex align-center ga-2">
          <v-icon color="#8C52FF" size="24">mdi-account-group-outline</v-icon>
          {{ $t('media.cast') }}
        </h2>

        <div v-if="normalizedAllCrew.length > 0" class="mode-toggle">
          <button
            type="button"
            class="mode-btn"
            :class="{ 'mode-btn-active': activeMode === 'cast' }"
            @click="activeMode = 'cast'"
          >
            {{ $t('person.acting') }}
          </button>
          <button
            type="button"
            class="mode-btn"
            :class="{ 'mode-btn-active': activeMode === 'crew' }"
            @click="activeMode = 'crew'"
          >
            {{ $t('person.crew') }}
          </button>
        </div>
      </div>

      <div class="d-flex align-center ga-2">
        <v-btn
          v-if="totalPeopleCount > 0"
          variant="tonal"
          color="#8C52FF"
          rounded="pill"
          size="small"
          prepend-icon="mdi-view-grid-outline"
          class="text-none font-weight-semibold px-4"
          @click="openFullDialog(activeMode)"
        >
          {{ $t('media.viewFullCast') }} ({{ totalInActiveMode }})
        </v-btn>
        <v-btn icon="mdi-chevron-left" variant="tonal" size="small" rounded="circle" :aria-label="$t('common.previous')" @click="scrollTrack('prev')" />
        <v-btn icon="mdi-chevron-right" variant="tonal" size="small" rounded="circle" :aria-label="$t('common.next')" @click="scrollTrack('next')" />
      </div>
    </div>

    <div ref="scrollContainer" class="cast-track">
      <div
        v-for="person in displayedPeople"
        :key="`${activeMode}-${person.id}`"
        class="person-card rounded-xl overflow-hidden"
        @click="goToPerson(person)"
      >
        <div class="portrait-wrap">
          <img
            v-if="person.profile_path"
            :src="`https://image.tmdb.org/t/p/w300${person.profile_path}`"
            :alt="person.name"
            loading="lazy"
            class="portrait-img"
          />
          <div v-else class="portrait-fallback">
            <v-icon size="46" class="opacity-35">mdi-account-outline</v-icon>
          </div>
        </div>
        <div class="pa-3">
          <p class="font-weight-bold text-body-2 mb-1 text-truncate" :title="person.name">
            {{ person.name }}
          </p>
          <p v-if="person.role" class="text-caption opacity-65 mb-0 text-truncate" :title="person.role">
            {{ person.role }}
          </p>
        </div>
      </div>

      <!-- End-of-carousel "View all" card (Google style) -->
      <button
        v-if="remainingInActiveMode > 0"
        type="button"
        class="person-card view-all-card rounded-xl"
        @click="openFullDialog(activeMode)"
      >
        <div class="view-all-circle">
          <v-icon size="26">mdi-arrow-right</v-icon>
        </div>
        <span class="view-all-title">{{ $t('media.viewFullCast') }}</span>
        <span class="view-all-count">+{{ remainingInActiveMode }}</span>
      </button>
    </div>

    <!-- Full Cast & Crew Modal (Google-style grid + search) -->
    <v-dialog v-model="fullDialogOpen" max-width="980" scrollable>
      <v-card class="full-cast-dialog rounded-xl overflow-hidden" elevation="16">
        <!-- Sticky Top Header -->
        <div class="full-cast-header px-5 px-sm-6 py-4">
          <div class="d-flex align-center justify-space-between ga-3 mb-3">
            <div class="d-flex align-center ga-2">
              <h3 class="text-h6 font-weight-bold mb-0">{{ $t('media.fullCastTitle') }}</h3>
              <span class="cast-total-pill">{{ filteredModalList.length }}</span>
            </div>
            <v-btn
              icon="mdi-close"
              variant="text"
              size="small"
              :aria-label="$t('common.close')"
              @click="fullDialogOpen = false"
            />
          </div>

          <div class="full-cast-controls">
            <div v-if="normalizedAllCrew.length > 0" class="mode-toggle">
              <button
                type="button"
                class="mode-btn"
                :class="{ 'mode-btn-active': modalTab === 'cast' }"
                @click="modalTab = 'cast'"
              >
                {{ $t('person.acting') }} ({{ normalizedAllCast.length }})
              </button>
              <button
                type="button"
                class="mode-btn"
                :class="{ 'mode-btn-active': modalTab === 'crew' }"
                @click="modalTab = 'crew'"
              >
                {{ $t('person.crew') }} ({{ normalizedAllCrew.length }})
              </button>
            </div>

            <div class="cast-search-wrap">
              <v-icon size="18" class="opacity-55">mdi-magnify</v-icon>
              <input
                v-model="searchQuery"
                type="text"
                class="cast-search-input"
                :placeholder="$t('media.searchCastPlaceholder')"
                autocomplete="off"
              />
              <button
                v-if="searchQuery"
                type="button"
                class="cast-search-clear"
                :aria-label="$t('common.close')"
                @click="searchQuery = ''"
              >
                <v-icon size="15">mdi-close</v-icon>
              </button>
            </div>
          </div>
        </div>

        <v-divider class="opacity-10" />

        <!-- Scrollable Portrait Grid -->
        <v-card-text class="full-cast-body pa-5 pa-sm-6">
          <div v-if="visibleModalList.length > 0" class="full-cast-grid">
            <button
              v-for="person in visibleModalList"
              :key="`modal-${modalTab}-${person.id}`"
              type="button"
              class="cast-grid-card"
              @click="goToPerson(person)"
            >
              <div class="cast-grid-photo-wrap">
                <img
                  v-if="person.profile_path"
                  :src="`https://image.tmdb.org/t/p/w300${person.profile_path}`"
                  :alt="person.name"
                  loading="lazy"
                  class="cast-grid-photo"
                />
                <div v-else class="cast-grid-fallback">
                  <v-icon size="42" class="opacity-35">mdi-account-outline</v-icon>
                </div>
                <span v-if="person.episodeCount > 0" class="cast-ep-badge">
                  {{ person.episodeCount }} {{ $t('media.episodeShort') }}
                </span>
              </div>
              <div class="cast-grid-info">
                <div class="cast-grid-name">{{ person.name }}</div>
                <div v-if="person.role" class="cast-grid-role">{{ person.role }}</div>
              </div>
            </button>
          </div>

          <div v-else class="text-center py-10 opacity-65 text-body-2">
            {{ $t('common.noResults') }}
          </div>

          <div v-if="remainingModalCount > 0" class="text-center mt-6">
            <v-btn
              variant="tonal"
              color="#8C52FF"
              rounded="pill"
              class="text-none font-weight-semibold px-6"
              @click="showMoreModal"
            >
              {{ $t('media.showMoreCast', { count: remainingModalCount }) }}
            </v-btn>
          </div>
        </v-card-text>
      </v-card>
    </v-dialog>
  </div>
</template>

<style scoped>
.mode-toggle {
  display: inline-flex;
  padding: 3px;
  border-radius: 999px;
  background: var(--app-surface);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .mode-toggle {
  border-color: rgba(0, 0, 0, 0.08);
}

.mode-btn {
  padding: 4px 13px;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  opacity: 0.65;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.18s ease;
}

.mode-btn-active {
  background: #7030F0;
  color: #ffffff;
  opacity: 1;
}

.cast-track {
  display: flex;
  gap: 14px;
  overflow-x: auto;
  padding-bottom: 10px;
  scrollbar-width: none;
}

.cast-track::-webkit-scrollbar {
  display: none;
}

.person-card {
  width: 158px;
  flex-shrink: 0;
  background: var(--app-surface);
  border: 1px solid rgba(255, 255, 255, 0.08);
  cursor: pointer;
  transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
}

:root[data-theme='light'] .person-card {
  border-color: rgba(0, 0, 0, 0.08);
}

.person-card:hover {
  transform: translateY(-4px);
  border-color: rgba(140, 82, 255, 0.45);
  box-shadow: 0 12px 26px rgba(0, 0, 0, 0.32);
}

.portrait-wrap {
  width: 100%;
  height: 215px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.04);
}

:root[data-theme='light'] .portrait-wrap {
  background: rgba(15, 23, 42, 0.05);
}

.portrait-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 20%;
  display: block;
  transition: transform 0.3s ease;
}

.portrait-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.person-card:hover .portrait-img {
  transform: scale(1.04);
}

/* End-of-carousel "View all" card */
.view-all-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 20px 14px;
  text-align: center;
  color: inherit;
  border-style: dashed;
  border-color: rgba(140, 82, 255, 0.35);
  background: rgba(140, 82, 255, 0.06);
}

.view-all-card:hover {
  background: rgba(140, 82, 255, 0.14);
}

.view-all-circle {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: rgba(140, 82, 255, 0.18);
  color: #c4b5fd;
  display: flex;
  align-items: center;
  justify-content: center;
}

:root[data-theme='light'] .view-all-circle {
  color: #6d28d9;
}

.view-all-title {
  font-size: 0.86rem;
  font-weight: 700;
}

.view-all-count {
  font-size: 0.78rem;
  font-weight: 600;
  opacity: 0.65;
}

/* Full Cast Dialog */
.full-cast-dialog {
  background: var(--app-surface);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

:root[data-theme='light'] .full-cast-dialog {
  border-color: rgba(15, 23, 42, 0.1);
}

.cast-total-pill {
  font-size: 0.74rem;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .cast-total-pill {
  background: rgba(15, 23, 42, 0.08);
}

.full-cast-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.cast-search-wrap {
  flex: 1;
  min-width: 220px;
  max-width: 340px;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  transition: border-color 0.18s ease;
}

:root[data-theme='light'] .cast-search-wrap {
  background: rgba(15, 23, 42, 0.04);
  border-color: rgba(15, 23, 42, 0.12);
}

.cast-search-wrap:focus-within {
  border-color: rgba(140, 82, 255, 0.55);
}

.cast-search-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  color: inherit;
  font-size: 0.85rem;
}

.cast-search-clear {
  background: transparent;
  border: none;
  color: inherit;
  opacity: 0.55;
  cursor: pointer;
  display: inline-flex;
  padding: 2px;
}

.cast-search-clear:hover {
  opacity: 1;
}

.full-cast-body {
  max-height: 70vh;
}

.full-cast-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(144px, 1fr));
  gap: 14px;
}

@media (max-width: 540px) {
  .full-cast-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
}

.cast-grid-card {
  display: flex;
  flex-direction: column;
  text-align: left;
  padding: 0;
  border-radius: 12px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.07);
  color: inherit;
  cursor: pointer;
  transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
}

:root[data-theme='light'] .cast-grid-card {
  background: rgba(15, 23, 42, 0.025);
  border-color: rgba(15, 23, 42, 0.08);
}

.cast-grid-card:hover {
  transform: translateY(-3px);
  border-color: rgba(140, 82, 255, 0.48);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.24);
}

.cast-grid-photo-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.04);
}

:root[data-theme='light'] .cast-grid-photo-wrap {
  background: rgba(15, 23, 42, 0.05);
}

.cast-grid-photo {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 20%;
  display: block;
  transition: transform 0.28s ease;
}

.cast-grid-card:hover .cast-grid-photo {
  transform: scale(1.04);
}

.cast-grid-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cast-ep-badge {
  position: absolute;
  bottom: 6px;
  right: 6px;
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 0.66rem;
  font-weight: 700;
  background: rgba(12, 12, 18, 0.82);
  color: #f4f4f5;
}

.cast-grid-info {
  padding: 9px 10px 10px;
}

.cast-grid-name {
  font-size: 0.84rem;
  font-weight: 700;
  line-height: 1.25;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.cast-grid-role {
  font-size: 0.72rem;
  opacity: 0.62;
  margin-top: 3px;
  line-height: 1.25;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
