<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import apiClient from '../api/client';
import noPoster from '../assets/noPosterAvailable.webp';

const router = useRouter();
const { t, locale } = useI18n();
const { mdAndUp } = useDisplay();

const events = ref([]);
const loading = ref(true);
const loadError = ref(false);

const now = new Date();
const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
const tomorrowIso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;

const minMonthDate = new Date(now.getFullYear(), now.getMonth() - 2, 1);
const maxMonthDate = new Date(now.getFullYear(), now.getMonth() + 6, 1);

const viewYear = ref(now.getFullYear());
const viewMonth = ref(now.getMonth()); // 0..11
const activeFilter = ref('all'); // 'all' | 'movie' | 'episode' | 'favorite'
const viewMode = ref('grid'); // 'grid' | 'list'
const selectedDayIso = ref(todayIso);
const showPastMonths = ref(false);

const isListActive = computed(() => viewMode.value === 'list' || !mdAndUp.value);
const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

const fetchCalendar = async () => {
  loading.value = true;
  loadError.value = false;
  try {
    const res = await apiClient.get('/user/calendar');
    events.value = Array.isArray(res.data) ? res.data : [];
  } catch (e) {
    console.error('Error loading calendar:', e);
    loadError.value = true;
  } finally {
    loading.value = false;
  }
};

const monthKey = computed(() => `${viewYear.value}-${String(viewMonth.value + 1).padStart(2, '0')}`);

const monthTitle = computed(() => {
  const d = new Date(viewYear.value, viewMonth.value, 1);
  const formatted = d.toLocaleDateString(locale.value, { month: 'long', year: 'numeric' });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
});

const canGoPrev = computed(() => {
  const cur = new Date(viewYear.value, viewMonth.value, 1);
  return cur > minMonthDate;
});

const canGoNext = computed(() => {
  const cur = new Date(viewYear.value, viewMonth.value, 1);
  return cur < maxMonthDate;
});

const isCurrentMonth = computed(() => viewYear.value === now.getFullYear() && viewMonth.value === now.getMonth());

const shiftMonth = (delta) => {
  const d = new Date(viewYear.value, viewMonth.value + delta, 1);
  if (d < minMonthDate || d > maxMonthDate) return;
  viewYear.value = d.getFullYear();
  viewMonth.value = d.getMonth();
  selectedDayIso.value = null;
};

const goToday = () => {
  viewYear.value = now.getFullYear();
  viewMonth.value = now.getMonth();
  selectedDayIso.value = todayIso;
};

const matchesFilter = (ev, filter) => {
  if (filter === 'all') return true;
  if (filter === 'movie') return ev.type === 'MOVIE_RELEASE' || (ev.type === 'FAVORITE_PERSON' && ev.mediaType === 'movie');
  if (filter === 'episode') {
    return (
      ev.type === 'EPISODE_AIR' ||
      ev.type === 'SERIE_RELEASE' ||
      ev.type === 'NEW_SEASON' ||
      (ev.type === 'FAVORITE_PERSON' && ev.mediaType === 'serie')
    );
  }
  if (filter === 'favorite') return ev.type === 'FAVORITE_PERSON' || Boolean(ev.personName);
  return true;
};

const monthEventsAll = computed(() =>
  events.value.filter(ev => typeof ev.date === 'string' && ev.date.startsWith(monthKey.value))
);

const monthEvents = computed(() =>
  monthEventsAll.value.filter(ev => matchesFilter(ev, activeFilter.value))
);

const allListEvents = computed(() =>
  events.value.filter(ev => {
    if (typeof ev.date !== 'string') return false;
    if (!showPastMonths.value && ev.date.slice(0, 7) < currentMonthKey) return false;
    return matchesFilter(ev, activeFilter.value);
  })
);

const pastMonthsEventsCount = computed(() =>
  events.value.filter(
    ev => typeof ev.date === 'string' && ev.date.slice(0, 7) < currentMonthKey && matchesFilter(ev, activeFilter.value)
  ).length
);

const filterScopeEvents = computed(() => {
  if (!isListActive.value) return monthEventsAll.value;
  return events.value.filter(
    ev => typeof ev.date === 'string' && (showPastMonths.value || ev.date.slice(0, 7) >= currentMonthKey)
  );
});

const filterTabs = computed(() => [
  { id: 'all', label: t('library.allStatus'), icon: 'mdi-calendar-check-outline', count: filterScopeEvents.value.length },
  { id: 'movie', label: t('common.movies'), icon: 'mdi-movie-outline', count: filterScopeEvents.value.filter(e => matchesFilter(e, 'movie')).length },
  { id: 'episode', label: t('calendar.seriesAndEpisodes'), icon: 'mdi-television-classic', count: filterScopeEvents.value.filter(e => matchesFilter(e, 'episode')).length },
  { id: 'favorite', label: t('calendar.favoriteArtists'), icon: 'mdi-heart-outline', count: filterScopeEvents.value.filter(e => matchesFilter(e, 'favorite')).length }
]);

const weekdayHeaders = computed(() => {
  // Monday (2026-01-05 is a Monday) through Sunday
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(2026, 0, 5 + i);
    const lbl = d.toLocaleDateString(locale.value, { weekday: 'short' }).replace('.', '');
    return lbl.charAt(0).toUpperCase() + lbl.slice(1);
  });
});

const eventsByDate = computed(() => {
  const map = new Map();
  monthEvents.value.forEach(ev => {
    if (!map.has(ev.date)) map.set(ev.date, []);
    map.get(ev.date).push(ev);
  });
  return map;
});

const calendarCells = computed(() => {
  const firstOfMonth = new Date(viewYear.value, viewMonth.value, 1);
  const daysInMonth = new Date(viewYear.value, viewMonth.value + 1, 0).getDate();
  // Monday = 0, ..., Sunday = 6
  const startOffset = (firstOfMonth.getDay() + 6) % 7;

  const cells = [];
  const prevMonthDays = new Date(viewYear.value, viewMonth.value, 0).getDate();
  for (let i = startOffset - 1; i >= 0; i--) {
    cells.push({
      key: `prev-${i}`,
      day: prevMonthDays - i,
      iso: null,
      outside: true,
      events: []
    });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${viewYear.value}-${String(viewMonth.value + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({
      key: iso,
      day,
      iso,
      outside: false,
      isToday: iso === todayIso,
      isPast: iso < todayIso,
      events: eventsByDate.value.get(iso) || []
    });
  }

  const trailing = (7 - (cells.length % 7)) % 7;
  for (let i = 1; i <= trailing; i++) {
    cells.push({
      key: `next-${i}`,
      day: i,
      iso: null,
      outside: true,
      events: []
    });
  }

  return cells;
});

const selectedDayEvents = computed(() => {
  if (!selectedDayIso.value) return [];
  return eventsByDate.value.get(selectedDayIso.value) || [];
});

const formatMonthHeading = (ymKey) => {
  const [y, m] = ymKey.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  const str = d.toLocaleDateString(locale.value, { month: 'long', year: 'numeric' });
  return str.charAt(0).toUpperCase() + str.slice(1);
};

const groupedAllMonths = computed(() => {
  const monthMap = new Map();
  allListEvents.value.forEach(ev => {
    const mKey = ev.date.slice(0, 7);
    if (!monthMap.has(mKey)) monthMap.set(mKey, new Map());
    const dayMap = monthMap.get(mKey);
    if (!dayMap.has(ev.date)) dayMap.set(ev.date, []);
    dayMap.get(ev.date).push(ev);
  });

  const months = [];
  Array.from(monthMap.keys())
    .sort((a, b) => a.localeCompare(b))
    .forEach(mKey => {
      const dayMap = monthMap.get(mKey);
      const days = Array.from(dayMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([dateIso, dayEvents]) => ({ dateIso, events: dayEvents }));
      const total = days.reduce((acc, d) => acc + d.events.length, 0);
      months.push({
        monthKey: mKey,
        title: formatMonthHeading(mKey),
        isPast: mKey < currentMonthKey,
        isCurrent: mKey === currentMonthKey,
        total,
        days
      });
    });

  return months;
});

const nextUpcomingEventMonth = computed(() => {
  const upcoming = events.value.find(
    ev => ev.date && ev.date >= todayIso && !ev.date.startsWith(monthKey.value) && matchesFilter(ev, activeFilter.value)
  );
  if (!upcoming) return null;
  const [y, m] = upcoming.date.split('-').map(Number);
  return { year: y, month: m - 1, date: upcoming.date };
});

const jumpToNextEvent = () => {
  const target = nextUpcomingEventMonth.value;
  if (!target) return;
  viewYear.value = target.year;
  viewMonth.value = target.month;
  selectedDayIso.value = target.date;
};

const formatDateHeading = (iso) => {
  if (!iso) return '';
  if (iso === todayIso) return t('common.today');
  if (iso === tomorrowIso) return t('calendar.tomorrow');
  const [y, m, d] = iso.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  const str = dateObj.toLocaleDateString(locale.value, { weekday: 'long', day: 'numeric', month: 'long' });
  return str.charAt(0).toUpperCase() + str.slice(1);
};

const eventTypeClass = (ev) => {
  if (ev.type === 'FAVORITE_PERSON') return 'ev-favorite';
  if (ev.type === 'EPISODE_AIR' || ev.type === 'SERIE_RELEASE' || ev.type === 'NEW_SEASON') return 'ev-episode';
  return 'ev-movie';
};

const eventTypeLabel = (ev) => {
  if (ev.type === 'NEW_SEASON') return t('home.newSeason');
  if (ev.type === 'EPISODE_AIR') return ev.episodeCode || t('common.series');
  if (ev.type === 'SERIE_RELEASE') return t('common.series');
  if (ev.type === 'FAVORITE_PERSON') return ev.mediaType === 'serie' ? t('common.series') : t('common.movie');
  return t('common.movie');
};

const eventSubtitle = (ev) => {
  if (ev.type === 'NEW_SEASON') {
    const parts = [];
    if (ev.seasonNumber) {
      parts.push(`${t('media.seasons', 1).replace(/^./, c => c.toUpperCase())} ${ev.seasonNumber}`);
    } else if (ev.subtitle) {
      parts.push(ev.subtitle);
    }
    if (ev.episodeCount) {
      parts.push(`${ev.episodeCount} ${t('media.episodes', ev.episodeCount)}`);
    }
    return parts.join(' · ');
  }
  if (ev.type === 'EPISODE_AIR' && ev.subtitle) return ev.subtitle;
  return '';
};

const eventTooltip = (ev) => {
  if (ev.type === 'NEW_SEASON') {
    const sub = eventSubtitle(ev);
    return `${ev.title} · ${t('home.newSeason')}${sub ? ` (${sub})` : ''}${ev.personName ? ` — ${ev.personName}` : ''}`;
  }
  return `${ev.title}${ev.episodeCode ? ` · ${ev.episodeCode}` : ''}${ev.personName ? ` (${ev.personName})` : ''}`;
};

const openEvent = (ev) => {
  if (!ev?.mediaId) return;
  router.push(ev.mediaType === 'serie' ? `/serie/${ev.mediaId}` : `/movie/${ev.mediaId}`);
};

const openPerson = (ev) => {
  if (!ev?.personId) return;
  router.push(`/person/${ev.personId}`);
};

const selectDay = (cell) => {
  if (!cell.iso) return;
  selectedDayIso.value = cell.iso;
};

onMounted(fetchCalendar);
</script>

<template>
  <v-container class="calendar-container py-8 py-md-10">
    <!-- Header -->
    <div class="d-flex flex-column flex-md-row align-start align-md-center justify-space-between ga-4 mb-6">
      <div>
        <h1 class="text-h4 font-weight-bold d-flex align-center ga-3 mb-1">
          <v-icon color="#8C52FF" size="30">mdi-calendar-month-outline</v-icon>
          <span>{{ $t('calendar.title') }}</span>
        </h1>
        <p class="text-body-2 opacity-70 mb-0">{{ $t('calendar.subtitle') }}</p>
      </div>

      <!-- Month Navigator (Grid mode only) & View Toggle -->
      <div class="d-flex flex-wrap align-center ga-2">
        <template v-if="!isListActive">
          <div class="month-nav">
            <button
              type="button"
              class="month-nav-btn"
              :disabled="!canGoPrev"
              :aria-label="$t('common.previous')"
              @click="shiftMonth(-1)"
            >
              <v-icon size="20">mdi-chevron-left</v-icon>
            </button>
            <span class="month-label">{{ monthTitle }}</span>
            <button
              type="button"
              class="month-nav-btn"
              :disabled="!canGoNext"
              :aria-label="$t('common.next')"
              @click="shiftMonth(1)"
            >
              <v-icon size="20">mdi-chevron-right</v-icon>
            </button>
          </div>

          <v-btn
            v-if="!isCurrentMonth"
            variant="tonal"
            color="#8C52FF"
            rounded="pill"
            size="small"
            class="text-none font-weight-semibold px-4"
            @click="goToday"
          >
            {{ $t('common.today') }}
          </v-btn>
        </template>

        <v-btn
          v-else-if="pastMonthsEventsCount > 0"
          variant="tonal"
          color="#8C52FF"
          rounded="pill"
          size="small"
          :prepend-icon="showPastMonths ? 'mdi-eye-off-outline' : 'mdi-history'"
          class="text-none font-weight-semibold px-4"
          @click="showPastMonths = !showPastMonths"
        >
          {{ showPastMonths ? $t('calendar.hidePastMonths') : `${$t('calendar.showPastMonths')} (${pastMonthsEventsCount})` }}
        </v-btn>

        <div class="view-mode-group d-none d-md-inline-flex">
          <button
            type="button"
            class="mode-btn"
            :class="{ 'mode-btn-active': viewMode === 'grid' }"
            :aria-label="$t('calendar.gridView')"
            @click="viewMode = 'grid'"
          >
            <v-icon size="17">mdi-calendar-month</v-icon>
          </button>
          <button
            type="button"
            class="mode-btn"
            :class="{ 'mode-btn-active': viewMode === 'list' }"
            :aria-label="$t('calendar.listView')"
            @click="viewMode = 'list'"
          >
            <v-icon size="17">mdi-format-list-bulleted</v-icon>
          </button>
        </div>
      </div>
    </div>

    <!-- Filter Pills -->
    <div class="d-flex flex-wrap align-center justify-space-between ga-3 mb-6">
      <div class="d-flex flex-wrap ga-2">
        <button
          v-for="tab in filterTabs"
          :key="tab.id"
          type="button"
          class="tab-pill"
          :class="{ 'tab-pill-active': activeFilter === tab.id }"
          @click="activeFilter = tab.id"
        >
          <v-icon size="15">{{ tab.icon }}</v-icon>
          <span>{{ tab.label }}</span>
          <span class="tab-count">{{ tab.count }}</span>
        </button>
      </div>

      <!-- Legend -->
      <div class="d-none d-lg-flex align-center ga-4 text-caption opacity-75">
        <span class="legend-item"><span class="legend-dot ev-movie"></span>{{ $t('common.movie') }}</span>
        <span class="legend-item"><span class="legend-dot ev-episode"></span>{{ $t('calendar.seriesAndEpisodes') }}</span>
        <span class="legend-item"><span class="legend-dot ev-favorite"></span>{{ $t('calendar.favoriteArtists') }}</span>
      </div>
    </div>

    <!-- Loading Skeleton -->
    <div v-if="loading" class="calendar-skeleton">
      <v-row dense>
        <v-col v-for="n in 6" :key="n" cols="12" sm="6" md="4">
          <v-skeleton-loader type="list-item-avatar-two-line" class="rounded-xl mb-2" />
        </v-col>
      </v-row>
    </div>

    <!-- Error State -->
    <v-card v-else-if="loadError" class="calendar-empty-card rounded-xl pa-10 text-center" elevation="0">
      <v-icon size="48" color="error" class="mb-3">mdi-calendar-alert</v-icon>
      <p class="text-h6 font-weight-bold mb-2">{{ $t('errors.load') }}</p>
      <v-btn color="#8C52FF" variant="flat" rounded="pill" class="text-none font-weight-bold mt-2" @click="fetchCalendar">
        {{ $t('common.retry') }}
      </v-btn>
    </v-card>

    <template v-else>
      <!-- Desktop Monthly Grid -->
      <div v-if="viewMode === 'grid'" class="d-none d-md-block mb-8">
        <div class="calendar-grid-card rounded-xl overflow-hidden">
          <div class="calendar-weekdays">
            <div v-for="wd in weekdayHeaders" :key="wd" class="weekday-cell">{{ wd }}</div>
          </div>

          <div class="calendar-days-grid">
            <div
              v-for="cell in calendarCells"
              :key="cell.key"
              class="day-cell"
              :class="{
                'day-outside': cell.outside,
                'day-today': cell.isToday,
                'day-selected': cell.iso && cell.iso === selectedDayIso,
                'day-has-events': cell.events.length > 0
              }"
              @click="selectDay(cell)"
            >
              <div class="day-header">
                <span class="day-number" :class="{ 'day-number-today': cell.isToday }">
                  {{ cell.day }}
                </span>
                <span v-if="cell.events.length > 3" class="day-more-badge">
                  +{{ cell.events.length - 3 }}
                </span>
              </div>

              <div class="day-events">
                <button
                  v-for="ev in cell.events.slice(0, 3)"
                  :key="ev.id"
                  type="button"
                  class="event-pill card-tooltip"
                  :class="eventTypeClass(ev)"
                  :data-tooltip="eventTooltip(ev)"
                  @click.stop="openEvent(ev)"
                >
                  <span v-if="ev.type === 'NEW_SEASON'" class="ev-code">{{ ev.episodeCode || $t('home.newSeason') }}</span>
                  <span v-else-if="ev.episodeCode" class="ev-code">{{ ev.episodeCode }}</span>
                  <span class="ev-title">{{ ev.title }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Selected Day Details Panel -->
        <div v-if="selectedDayIso && selectedDayEvents.length > 0" class="mt-6">
          <h2 class="text-subtitle-1 font-weight-bold mb-3 d-flex align-center ga-2">
            <v-icon size="18" color="#8C52FF">mdi-calendar-today</v-icon>
            <span>{{ formatDateHeading(selectedDayIso) }}</span>
            <span class="text-caption opacity-60">({{ selectedDayEvents.length }})</span>
          </h2>
          <v-row dense>
            <v-col v-for="ev in selectedDayEvents" :key="`sel-${ev.id}`" cols="12" sm="6" lg="4">
              <div class="agenda-card rounded-xl pa-3" @click="openEvent(ev)">
                <img
                  :src="ev.posterPath ? `https://image.tmdb.org/t/p/w154${ev.posterPath}` : noPoster"
                  :alt="ev.title"
                  width="48"
                  height="72"
                  loading="lazy"
                  class="agenda-poster"
                />
                <div class="agenda-info">
                  <div class="d-flex align-center flex-wrap ga-2 mb-1">
                    <span class="agenda-badge" :class="eventTypeClass(ev)">
                      {{ eventTypeLabel(ev) }}
                    </span>
                    <button
                      v-if="ev.personName"
                      type="button"
                      class="agenda-person-pill"
                      @click.stop="openPerson(ev)"
                    >
                      <v-icon size="11" class="mr-1">mdi-heart</v-icon>
                      {{ ev.personName }}
                    </button>
                  </div>
                  <div class="agenda-title text-truncate">{{ ev.title }}</div>
                  <div v-if="eventSubtitle(ev)" class="agenda-sub text-truncate">
                    {{ eventSubtitle(ev) }}
                  </div>
                </div>
                <v-icon size="18" class="opacity-45 flex-shrink-0">mdi-chevron-right</v-icon>
              </div>
            </v-col>
          </v-row>
        </div>
      </div>

      <!-- Chronological All-Months List (mobile + desktop List mode) -->
      <div v-if="isListActive">
        <div v-if="groupedAllMonths.length > 0" class="agenda-list">
          <section
            v-for="monthGroup in groupedAllMonths"
            :key="monthGroup.monthKey"
            class="agenda-month-section mb-10"
            :class="{ 'agenda-month-past': monthGroup.isPast }"
          >
            <div class="d-flex align-center ga-3 mb-5">
              <h2 class="text-h6 font-weight-bold mb-0">{{ monthGroup.title }}</h2>
              <span class="month-count-pill">{{ monthGroup.total }}</span>
              <div class="agenda-date-line"></div>
            </div>

            <div v-for="group in monthGroup.days" :key="group.dateIso" class="agenda-day-group mb-6">
              <div class="d-flex align-center ga-3 mb-3">
                <span
                  class="agenda-date-pill"
                  :class="{ 'agenda-date-today': group.dateIso === todayIso }"
                >
                  {{ formatDateHeading(group.dateIso) }}
                </span>
                <div class="agenda-date-line"></div>
              </div>

              <v-row dense>
                <v-col v-for="ev in group.events" :key="`list-${ev.id}`" cols="12" sm="6" lg="4">
                  <div class="agenda-card rounded-xl pa-3" @click="openEvent(ev)">
                    <img
                      :src="ev.posterPath ? `https://image.tmdb.org/t/p/w154${ev.posterPath}` : noPoster"
                      :alt="ev.title"
                      width="48"
                      height="72"
                      loading="lazy"
                      class="agenda-poster"
                    />
                    <div class="agenda-info">
                      <div class="d-flex align-center flex-wrap ga-2 mb-1">
                        <span class="agenda-badge" :class="eventTypeClass(ev)">
                          {{ eventTypeLabel(ev) }}
                        </span>
                        <button
                          v-if="ev.personName"
                          type="button"
                          class="agenda-person-pill"
                          @click.stop="openPerson(ev)"
                        >
                          <v-icon size="11" class="mr-1">mdi-heart</v-icon>
                          {{ ev.personName }}
                        </button>
                      </div>
                      <div class="agenda-title text-truncate">{{ ev.title }}</div>
                      <div v-if="eventSubtitle(ev)" class="agenda-sub text-truncate">
                        {{ eventSubtitle(ev) }}
                      </div>
                    </div>
                    <v-icon size="18" class="opacity-45 flex-shrink-0">mdi-chevron-right</v-icon>
                  </div>
                </v-col>
              </v-row>
            </div>
          </section>
        </div>
      </div>

      <!-- Empty State -->
      <v-card
        v-if="(!isListActive && monthEvents.length === 0) || (isListActive && groupedAllMonths.length === 0)"
        class="calendar-empty-card rounded-xl pa-8 text-center mt-4"
        elevation="0"
      >
        <v-icon size="46" class="opacity-45 mb-3">mdi-calendar-blank-outline</v-icon>
        <h3 class="text-h6 font-weight-bold mb-2">
          {{ isListActive ? $t('calendar.emptyAllTitle') : $t('calendar.emptyMonthTitle') }}
        </h3>
        <p class="text-body-2 opacity-65 mx-auto mb-5" style="max-width: 460px;">
          {{ $t('calendar.emptyMonthDesc') }}
        </p>
        <div class="d-flex flex-wrap justify-center ga-3">
          <v-btn
            v-if="!isListActive && nextUpcomingEventMonth"
            color="#8C52FF"
            variant="flat"
            rounded="pill"
            prepend-icon="mdi-calendar-arrow-right"
            class="text-none font-weight-bold px-5"
            @click="jumpToNextEvent"
          >
            {{ $t('calendar.jumpNextEvent') }}
          </v-btn>
          <v-btn
            color="#8C52FF"
            :variant="!isListActive && nextUpcomingEventMonth ? 'tonal' : 'flat'"
            rounded="pill"
            prepend-icon="mdi-compass-outline"
            class="text-none font-weight-semibold px-5"
            @click="router.push('/explore')"
          >
            {{ $t('common.explore') }}
          </v-btn>
        </div>
      </v-card>
    </template>
  </v-container>
</template>

<style scoped>
.calendar-container {
  max-width: 1360px;
}

.month-nav {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 6px;
  border-radius: 999px;
  background: var(--app-surface);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

:root[data-theme='light'] .month-nav {
  border-color: rgba(0, 0, 0, 0.1);
}

.month-nav-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: inherit;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.15s ease, opacity 0.15s ease;
}

.month-nav-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.1);
}

:root[data-theme='light'] .month-nav-btn:hover:not(:disabled) {
  background: rgba(0, 0, 0, 0.06);
}

.month-nav-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.month-label {
  min-width: 155px;
  text-align: center;
  font-size: 0.92rem;
  font-weight: 700;
}

.view-mode-group {
  display: inline-flex;
  padding: 3px;
  border-radius: 999px;
  background: var(--app-surface);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

:root[data-theme='light'] .view-mode-group {
  border-color: rgba(0, 0, 0, 0.1);
}

.mode-btn {
  width: 34px;
  height: 30px;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: inherit;
  opacity: 0.65;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.18s ease, opacity 0.18s ease, color 0.18s ease;
}

.mode-btn:hover {
  opacity: 1;
}

.mode-btn-active {
  background: #8C52FF;
  color: #ffffff;
  opacity: 1;
}

.tab-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: var(--app-surface);
  color: inherit;
  font-size: 0.83rem;
  font-weight: 600;
  opacity: 0.76;
  cursor: pointer;
  transition: all 0.18s ease;
}

:root[data-theme='light'] .tab-pill {
  border-color: rgba(0, 0, 0, 0.1);
}

.tab-pill:hover {
  opacity: 1;
}

.tab-pill-active {
  background: #8C52FF;
  border-color: #8C52FF;
  color: #ffffff;
  opacity: 1;
}

.tab-count {
  font-size: 0.72rem;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
}

:root[data-theme='light'] .tab-pill:not(.tab-pill-active) .tab-count {
  background: rgba(0, 0, 0, 0.07);
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.legend-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  display: inline-block;
}

/* Monthly Grid */
.calendar-grid-card {
  background: var(--app-surface);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .calendar-grid-card {
  border-color: rgba(0, 0, 0, 0.08);
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.05);
}

.calendar-weekdays {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.025);
}

:root[data-theme='light'] .calendar-weekdays {
  border-bottom-color: rgba(0, 0, 0, 0.08);
  background: rgba(0, 0, 0, 0.02);
}

.weekday-cell {
  padding: 10px 8px;
  text-align: center;
  font-size: 0.74rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  opacity: 0.62;
}

.calendar-days-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
}

.day-cell {
  min-height: 118px;
  padding: 8px;
  border-right: 1px solid rgba(255, 255, 255, 0.06);
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  display: flex;
  flex-direction: column;
  gap: 6px;
  cursor: pointer;
  transition: background 0.15s ease;
}

.day-cell:nth-child(7n) {
  border-right: none;
}

:root[data-theme='light'] .day-cell {
  border-right-color: rgba(0, 0, 0, 0.06);
  border-bottom-color: rgba(0, 0, 0, 0.06);
}

.day-cell:hover:not(.day-outside) {
  background: rgba(140, 82, 255, 0.06);
}

.day-outside {
  opacity: 0.28;
  cursor: default;
}

.day-selected {
  background: rgba(140, 82, 255, 0.11);
  box-shadow: inset 0 0 0 1.5px rgba(140, 82, 255, 0.55);
}

.day-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.day-number {
  font-size: 0.82rem;
  font-weight: 700;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.day-number-today {
  background: #8C52FF;
  color: #ffffff;
}

.day-more-badge {
  font-size: 0.68rem;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  opacity: 0.8;
}

:root[data-theme='light'] .day-more-badge {
  background: rgba(0, 0, 0, 0.07);
}

.day-events {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.event-pill {
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;
  padding: 3px 6px;
  border-radius: 6px;
  border: none;
  color: #ffffff;
  font-size: 0.71rem;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  overflow: hidden;
  transition: filter 0.15s ease, transform 0.15s ease;
}

.event-pill:hover {
  filter: brightness(1.12);
  transform: translateX(1px);
}

.ev-code {
  font-weight: 800;
  font-size: 0.66rem;
  opacity: 0.92;
  flex-shrink: 0;
}

.ev-title {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ev-movie {
  background: #2563eb;
}

.ev-episode {
  background: #7c3aed;
}

.ev-favorite {
  background: #db2777;
}

/* Agenda Cards */
.agenda-month-past {
  opacity: 0.78;
}

.month-count-pill {
  font-size: 0.74rem;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  opacity: 0.8;
}

:root[data-theme='light'] .month-count-pill {
  background: rgba(0, 0, 0, 0.06);
}

.agenda-date-pill {
  font-size: 0.82rem;
  font-weight: 700;
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(140, 82, 255, 0.14);
  color: #c4a7ff;
  white-space: nowrap;
}

:root[data-theme='light'] .agenda-date-pill {
  color: #6d28d9;
}

.agenda-date-today {
  background: #8C52FF;
  color: #ffffff !important;
}

.agenda-date-line {
  flex: 1;
  height: 1px;
  background: rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .agenda-date-line {
  background: rgba(0, 0, 0, 0.08);
}

.agenda-card {
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--app-surface);
  border: 1px solid rgba(255, 255, 255, 0.08);
  cursor: pointer;
  transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
}

:root[data-theme='light'] .agenda-card {
  border-color: rgba(0, 0, 0, 0.08);
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);
}

.agenda-card:hover {
  transform: translateY(-2px);
  border-color: rgba(140, 82, 255, 0.55);
}

.agenda-poster {
  width: 48px;
  height: 72px;
  border-radius: 8px;
  object-fit: cover;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.06);
}

.agenda-info {
  flex: 1;
  min-width: 0;
}

.agenda-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 700;
  color: #ffffff;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.agenda-person-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid rgba(255, 82, 140, 0.35);
  background: rgba(255, 82, 140, 0.14);
  color: #f9a8d4;
  font-size: 0.7rem;
  font-weight: 600;
  cursor: pointer;
}

:root[data-theme='light'] .agenda-person-pill {
  color: #be185d;
  background: rgba(219, 39, 119, 0.1);
}

.agenda-title {
  font-size: 0.94rem;
  font-weight: 700;
}

.agenda-sub {
  font-size: 0.78rem;
  opacity: 0.68;
  margin-top: 2px;
}

.calendar-empty-card {
  background: var(--app-surface);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .calendar-empty-card {
  border-color: rgba(0, 0, 0, 0.08);
}
</style>
