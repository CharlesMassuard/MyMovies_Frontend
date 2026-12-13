<script setup>
    import { ref, computed, watch, onMounted } from 'vue';
    import { useI18n } from 'vue-i18n';
    import { useRouter, useRoute } from 'vue-router';
    import apiClient from '../api/client';
    import noPoster from '../assets/noPosterAvailable.webp';
    import TopTenSection from '../components/TopTenSection.vue';
    import SagasSection from '../components/SagasSection.vue';

    const router = useRouter();
    const route = useRoute();
    const { t, locale } = useI18n();

    const userLibrary = ref([]);
    const rawUserMovies = ref([]);
    const rawUserSeries = ref([]);
    const favoritePeople = ref([]);
    const loading = ref(true);
    const removingPersonId = ref(null);

    const resolveInitialType = () => {
        const tab = String(route.query.tab || '').toLowerCase();
        if (['all', 'movie', 'serie', 'people', 'top10', 'sagas'].includes(tab)) return tab;
        return 'all';
    };

    const currentType = ref(resolveInitialType());
    const currentStatus = ref('WATCHED');
    const currentSort = ref('viewed_desc');
    const peopleSort = ref('added_desc');
    const peopleQuery = ref('');

    // Options de tri (œuvres)
    const sortOptions = computed(() => [
        { title: t('library.dateWatched'), value: 'viewed_desc' },
        { title: t('library.recentActivity'), value: 'recent_desc' },
        { title: t('library.dateAdded'), value: 'added_desc' },
        { title: t('library.ratingDesc'), value: 'rating_desc' },
        { title: t('library.ratingAsc'), value: 'rating_asc' },
        { title: t('library.alphabetical'), value: 'alpha_asc' }
    ]);

    // Options de tri (artistes)
    const peopleSortOptions = computed(() => [
        { title: t('library.dateAdded'), value: 'added_desc' },
        { title: t('library.alphabetical'), value: 'alpha_asc' }
    ]);

    const fetchUserLibrary = async () => {
      try {
          loading.value = true;
          const [moviesRes, seriesRes, peopleRes] = await Promise.all([
              apiClient.get('/user/movies'),
              apiClient.get('/user/series'),
              apiClient.get('/user/favorite-people').catch(() => ({ data: [] }))
          ]);

          rawUserMovies.value = moviesRes.data || [];
          rawUserSeries.value = seriesRes.data || [];
          const movies = rawUserMovies.value.map(item => ({ ...item, type: 'movie', data: item.movie }));
          const series = rawUserSeries.value.map(item => ({ ...item, type: 'serie', data: item.serie }));

          userLibrary.value = [...movies, ...series];
          favoritePeople.value = peopleRes.data || [];
      } catch (error) {
          console.error('Erreur lors de la récupération de la bibliothèque:', error);
      } finally {
          loading.value = false;
      }
    };

    const removeFavoritePerson = async (person) => {
        if (!person?.personId || removingPersonId.value === person.personId) return;
        removingPersonId.value = person.personId;
        try {
            await apiClient.delete(`/user/favorite-people/${person.personId}`);
            favoritePeople.value = favoritePeople.value.filter(p => p.personId !== person.personId);
        } catch (error) {
            console.error('Erreur lors du retrait de l’artiste favori:', error);
        } finally {
            removingPersonId.value = null;
        }
    };

    // Filtrage et tri des artistes favoris
    const filteredPeople = computed(() => {
        const q = peopleQuery.value.trim().toLowerCase();
        let list = [...favoritePeople.value];
        if (q) {
            list = list.filter(p => (p.personName || '').toLowerCase().includes(q));
        }
        list.sort((a, b) => {
            if (peopleSort.value === 'alpha_asc') {
                return (a.personName || '').localeCompare(b.personName || '');
            }
            const tA = a.dateAdded ? new Date(a.dateAdded).getTime() : 0;
            const tB = b.dateAdded ? new Date(b.dateAdded).getTime() : 0;
            return tB - tA;
        });
        return list;
    });

    // Fonction pour récupérer un timestamp propre
    const getTimestamp = (item, sortMode) => {
        let ts = null;

        if (sortMode === 'recent_desc') {
            const added = item.dateAdded ? new Date(item.dateAdded).getTime() : null;
            const viewed = item.dateViewed ? new Date(item.dateViewed).getTime() : null;
            if (added && viewed) ts = Math.max(added, viewed);
            else if (added) ts = added;
            else if (viewed) ts = viewed;
        } else if (sortMode === 'added_desc') {
            if (item.dateAdded) ts = new Date(item.dateAdded).getTime();
        } else if (sortMode === 'viewed_desc') {
            if (item.dateViewed) ts = new Date(item.dateViewed).getTime();
        }

        if (ts === null || isNaN(ts)) {
            return Infinity;
        }

        if (ts < 31536000000) {
            return 0;
        }

        return ts;
    };

    // Filtrage et tri des œuvres
    const filteredLibrary = computed(() => {
        if (currentType.value === 'people' || currentType.value === 'top10' || currentType.value === 'sagas') return [];
        let base = [...userLibrary.value];

        if (currentType.value !== 'all') {
            base = base.filter(item => item.type === currentType.value);
        }

        if (currentStatus.value !== 'all') {
            base = base.filter(item => item.status === currentStatus.value);
        }

        let result = [];
        const includeRewatches = currentSort.value === 'viewed_desc' || currentSort.value === 'recent_desc';
        base.forEach(item => {
            result.push({ ...item, entryKey: `${item.type}-${item.data.id}-main` });
            if (includeRewatches && Array.isArray(item.watchHistories) && item.watchHistories.length > 0) {
                item.watchHistories.forEach((h, idx) => {
                    if (!h.dateViewed) return;
                    result.push({
                        ...item,
                        dateViewed: h.dateViewed,
                        rating: h.rating > 0 ? h.rating : item.rating,
                        isRewatch: true,
                        entryKey: `${item.type}-${item.data.id}-h-${h.id || idx}`
                    });
                });
            }
        });

        result.sort((a, b) => {
            switch (currentSort.value) {
                case 'recent_desc':
                case 'added_desc':
                case 'viewed_desc': {
                    const tA = getTimestamp(a, currentSort.value);
                    const tB = getTimestamp(b, currentSort.value);
                    if (tA !== tB) return tB - tA;
                    const addedA = a.dateAdded ? new Date(a.dateAdded).getTime() : 0;
                    const addedB = b.dateAdded ? new Date(b.dateAdded).getTime() : 0;
                    return addedB - addedA;
                }
                case 'rating_desc':
                    return (b.rating || 0) - (a.rating || 0);
                case 'rating_asc':
                    return (a.rating || 0) - (b.rating || 0);
                case 'alpha_asc': {
                    const titleA = a.data.title || a.data.name || '';
                    const titleB = b.data.title || b.data.name || '';
                    return titleA.localeCompare(titleB);
                }
                default:
                    return 0;
            }
        });

        return result;
    });

    const displayedCount = computed(() => {
        if (currentType.value === 'top10' || currentType.value === 'sagas') return 0;
        return currentType.value === 'people' ? filteredPeople.value.length : filteredLibrary.value.length;
    });

    const isDateSort = computed(() => {
        return currentSort.value.includes('recent') ||
               currentSort.value.includes('added') ||
               currentSort.value.includes('viewed');
    });

    // Groupement
    const groupedLibrary = computed(() => {
        if (!isDateSort.value) {
            return [{ title: null, items: filteredLibrary.value }];
        }

        const groups = [];

        const formatMonthYear = (timestamp) => {
            if (timestamp === Infinity) return null;
            if (timestamp === 0) return t('library.longAgo');
            const date = new Date(timestamp);
            const month = date.toLocaleString(locale.value, { month: 'long' });
            const year = date.getFullYear();
            return month.charAt(0).toUpperCase() + month.slice(1) + ' ' + year;
        };

        filteredLibrary.value.forEach(item => {
            const timestamp = getTimestamp(item, currentSort.value);
            const groupTitle = formatMonthYear(timestamp);

            let group = groups.find(g => g.title === groupTitle);
            if (!group) {
                group = { title: groupTitle, items: [] };
                groups.push(group);
            }

            const existingInMonth = group.items.find(
                existing => existing.type === item.type && existing.data.id === item.data.id
            );
            if (existingInMonth) {
                existingInMonth.monthWatchCount = (existingInMonth.monthWatchCount || 1) + 1;
            } else {
                group.items.push({ ...item, monthWatchCount: 1 });
            }
        });

        return groups;
    });

    const navigateToItem = (item) => {
        if (item.type === 'serie') {
            router.push(`/serie/${item.data.id}`);
        } else {
            router.push(`/movie/${item.data.id}`);
        }
    };

    const navigateToPerson = (person) => {
        router.push(`/person/${person.personId}`);
    };

    const formatAddedDate = (isoDate) => {
        if (!isoDate) return '';
        const d = new Date(isoDate);
        if (isNaN(d.getTime())) return '';
        return d.toLocaleDateString(locale.value, { day: 'numeric', month: 'short', year: 'numeric' });
    };

    watch(
        () => route.query.tab,
        (newTab) => {
            const tab = String(newTab || '').toLowerCase();
            if (['all', 'movie', 'serie', 'people', 'top10', 'sagas'].includes(tab) && tab !== currentType.value) {
                currentType.value = tab;
            }
        }
    );

    watch(currentType, (val) => {
        const targetTab = val === 'all' ? undefined : val;
        if (route.query.tab !== targetTab) {
            router.replace({ query: { ...route.query, tab: targetTab } });
        }
    });

    onMounted(() => {
        fetchUserLibrary();
    });
</script>

<template>
  <v-container class="py-8">

    <div class="d-flex flex-column flex-md-row align-start align-md-center justify-space-between mb-8 section-header ga-4">
      <div class="d-flex align-baseline">
        <h1 class="text-h5 font-weight-bold section-title">{{ $t('library.title') }}</h1>
        <span class="text-grey ml-2 text-subtitle-1 font-weight-medium" v-if="displayedCount > 0">
          ({{ displayedCount }})
        </span>
      </div>

      <nav class="library-nav-pills" :aria-label="$t('library.title')">
        <button
          type="button"
          class="library-nav-pill"
          :class="{ 'library-nav-pill-active': currentType === 'all' }"
          @click="currentType = 'all'"
        >
          <v-icon size="16">mdi-view-grid-outline</v-icon>
          <span>{{ $t('library.all') }}</span>
        </button>
        <button
          type="button"
          class="library-nav-pill"
          :class="{ 'library-nav-pill-active': currentType === 'movie' }"
          @click="currentType = 'movie'"
        >
          <v-icon size="16">mdi-movie-open-outline</v-icon>
          <span>{{ $t('library.movies') }}</span>
        </button>
        <button
          type="button"
          class="library-nav-pill"
          :class="{ 'library-nav-pill-active': currentType === 'serie' }"
          @click="currentType = 'serie'"
        >
          <v-icon size="16">mdi-television-classic</v-icon>
          <span>{{ $t('library.series') }}</span>
        </button>
        <button
          type="button"
          class="library-nav-pill"
          :class="{ 'library-nav-pill-active': currentType === 'people' }"
          @click="currentType = 'people'"
        >
          <v-icon size="16">mdi-heart-outline</v-icon>
          <span>{{ $t('library.artists') }}</span>
        </button>
        <button
          type="button"
          class="library-nav-pill"
          :class="{ 'library-nav-pill-active': currentType === 'sagas' }"
          @click="currentType = 'sagas'"
        >
          <v-icon size="16">mdi-filmstrip-box-multiple</v-icon>
          <span>{{ $t('library.sagas') }}</span>
        </button>
        <button
          type="button"
          class="library-nav-pill"
          :class="{ 'library-nav-pill-active': currentType === 'top10' }"
          @click="currentType = 'top10'"
        >
          <v-icon size="16">mdi-trophy-outline</v-icon>
          <span>Top 10</span>
        </button>
      </nav>
    </div>

    <!-- Onglet Mes Top 10 -->
    <template v-if="currentType === 'top10'">
      <TopTenSection
        :user-movies="rawUserMovies"
        :user-series="rawUserSeries"
        :embedded="false"
      />
    </template>

    <!-- Onglet Sagas -->
    <template v-else-if="currentType === 'sagas'">
      <SagasSection :embedded="false" />
    </template>

    <!-- Onglet Artistes favoris -->
    <template v-else-if="currentType === 'people'">
      <div
        v-if="favoritePeople.length > 0"
        class="d-flex flex-column flex-sm-row justify-space-between align-stretch align-sm-center mb-8 px-2 ga-4"
      >
        <v-text-field
          v-model="peopleQuery"
          :placeholder="$t('library.filterArtists')"
          prepend-inner-icon="mdi-magnify"
          variant="outlined"
          density="compact"
          hide-details
          clearable
          rounded="pill"
          class="people-search-input"
          style="max-width: 320px; width: 100%;"
        />

        <v-select
          v-model="peopleSort"
          :items="peopleSortOptions"
          item-title="title"
          item-value="value"
          variant="outlined"
          density="compact"
          hide-details
          prepend-inner-icon="mdi-sort"
          class="sort-select"
          style="max-width: 250px; width: 100%;"
        />
      </div>

      <v-row v-if="filteredPeople.length > 0">
        <v-col
          v-for="person in filteredPeople"
          :key="person.personId"
          cols="6" sm="4" md="3" lg="2" xl="2"
        >
          <div class="card-container card-tooltip" :data-tooltip="person.personName">
            <div class="artist-card" @click="navigateToPerson(person)">
              <div class="artist-photo-wrap">
                <v-img
                  v-if="person.profilePath"
                  :src="`https://image.tmdb.org/t/p/w342${person.profilePath}`"
                  :alt="person.personName"
                  cover
                  class="artist-img"
                />
                <div v-else class="artist-fallback">
                  <v-icon size="52" class="opacity-45">mdi-account-outline</v-icon>
                </div>

                <button
                  type="button"
                  class="artist-unfav-btn"
                  :disabled="removingPersonId === person.personId"
                  :aria-label="$t('library.removeArtistFavorite')"
                  :title="$t('library.removeArtistFavorite')"
                  @click.stop="removeFavoritePerson(person)"
                >
                  <v-icon size="16" color="#FF528C">mdi-heart</v-icon>
                </button>
              </div>

              <div class="artist-info pa-3">
                <div class="artist-name text-truncate">{{ person.personName }}</div>
                <div v-if="person.dateAdded" class="artist-date text-truncate">
                  {{ formatAddedDate(person.dateAdded) }}
                </div>
              </div>
            </div>
          </div>
        </v-col>
      </v-row>

      <v-sheet
        v-else-if="!loading"
        class="d-flex flex-column align-center justify-center py-12 bg-transparent text-center mt-8"
      >
        <v-icon icon="mdi-account-heart-outline" size="80" color="grey-lighten-1" class="mb-4"></v-icon>
        <h3 class="text-h6 font-weight-bold text-grey-darken-1 mb-2">
          {{ favoritePeople.length === 0 ? $t('library.emptyArtistsTitle') : $t('library.emptyTitle') }}
        </h3>
        <p class="text-grey mb-6" style="max-width: 440px;">
          {{ favoritePeople.length === 0 ? $t('library.emptyArtistsDescription') : $t('library.emptyDescription') }}
        </p>

        <v-btn color="#8C52FF" variant="flat" rounded="xl" class="font-weight-bold px-6" @click="router.push('/explore')">
          {{ $t('common.explore') }}
        </v-btn>
      </v-sheet>
    </template>

    <!-- Onglets Films / Séries / Général -->
    <template v-else>
      <!-- Filtres secondaires et menu de tri -->
      <div class="d-flex flex-column flex-sm-row justify-space-between align-start align-sm-center mb-10 px-4 ga-4" v-if="userLibrary.length > 0">
        <v-chip-group
          v-model="currentStatus"
          mandatory
          selected-class="selected-chip text-white"
          column
        >
          <v-chip value="all" variant="outlined" class="font-weight-bold px-4">{{ $t('library.allStatus') }}</v-chip>
          <v-chip value="TO_WATCH" variant="outlined" class="font-weight-bold px-4">
            <v-icon start icon="mdi-clock-outline" size="small"></v-icon>{{ $t('common.watch') }}
          </v-chip>
          <v-chip value="WATCHING" variant="outlined" class="font-weight-bold px-4">
            <v-icon start icon="mdi-play-circle-outline" size="small"></v-icon>{{ $t('common.watching') }}
          </v-chip>
          <v-chip value="WATCHED" variant="outlined" class="font-weight-bold px-4">
            <v-icon start icon="mdi-check-all" size="small"></v-icon>{{ $t('common.watched') }}
          </v-chip>
          <v-chip value="DROPPED" variant="outlined" class="font-weight-bold px-4">
            <v-icon start icon="mdi-thumb-down-outline" size="small"></v-icon>{{ $t('common.dropped') }}
          </v-chip>
        </v-chip-group>

        <v-select
          v-model="currentSort"
          :items="sortOptions"
          item-title="title"
          item-value="value"
          variant="outlined"
          density="compact"
          hide-details
          prepend-inner-icon="mdi-sort"
          class="sort-select"
          style="max-width: 250px; width: 100%;"
        ></v-select>
      </div>

      <!-- Affichage des cartes -->
      <div v-if="filteredLibrary.length > 0">
        <div v-for="(group, index) in groupedLibrary" :key="index" class="mb-10">

          <!-- Titre de la section affiché uniquement si il existe -->
          <h2 v-if="group.title" class="text-h6 font-weight-bold mb-4 text-grey-darken-2 d-flex align-center ga-2">
            <v-icon size="small" color="#8C52FF">mdi-bookmark-outline</v-icon>
            {{ group.title }}
            <span class="text-body-2 text-grey ml-2 font-weight-regular">({{ group.items.length }})</span>
          </h2>

          <v-row>
            <v-col
              v-for="item in group.items"
              :key="item.entryKey || `${item.type}-${item.data.id}`"
              cols="6" sm="4" md="3" lg="2" xl="2"
            >
              <div class="card-container card-tooltip" :data-tooltip="item.data.title || item.data.name">
                <div class="border-wrapper">
                  <v-card
                    class="movie-card"
                    rounded="l"
                    flat
                    @click="navigateToItem(item)"
                  >
                    <v-img
                      :src="item.data.posterUrl ? `https://image.tmdb.org/t/p/w342${item.data.posterUrl}` : noPoster"
                      :alt="item.data.title || item.data.name"
                      cover
                      class="movie-img"
                    ></v-img>

                    <!-- Badge Supérieur Gauche (visionnages multiples dans le mois) -->
                    <div v-if="item.monthWatchCount > 1" class="badge-container-top-left">
                      <v-chip size="x-small" variant="flat" color="#C2185B" class="text-white font-weight-bold shadow-badge">
                        x{{ item.monthWatchCount }}
                      </v-chip>
                    </div>

                    <!-- Badge Supérieur -->
                    <div v-if="currentType === 'all'" class="badge-container-top">
                      <v-chip size="x-small" variant="flat" :color="item.type === 'serie' ? '#7030F0' : 'grey-darken-3'" class="text-white font-weight-bold shadow-badge">
                        {{ item.type === 'serie' ? $t('common.series') : $t('common.movie') }}
                      </v-chip>
                    </div>

                    <!-- Badge Inférieur -->
                    <div class="badge-container-bottom">
                      <v-chip v-if="item.status === 'WATCHED'" size="x-small" color="amber-darken-4" variant="flat" class="text-white font-weight-bold shadow-badge">
                        <v-icon start icon="mdi-star" size="12"></v-icon>
                        {{ item.rating ? `${item.rating}/10` : $t('common.notRated') }}
                      </v-chip>
                      <v-chip v-else-if="item.status === 'WATCHING'" size="x-small" color="info" variant="flat" class="text-white font-weight-bold shadow-badge">
                        {{ $t('common.watching') }}
                      </v-chip>
                      <v-chip v-else-if="item.status === 'TO_WATCH'" size="x-small" color="grey-darken-3" variant="flat" class="text-white font-weight-bold shadow-badge">
                        {{ $t('common.watch') }}
                      </v-chip>
                      <v-chip v-else-if="item.status === 'DROPPED'" size="x-small" color="error" variant="flat" class="text-white font-weight-bold shadow-badge">
                        <v-icon start icon="mdi-thumb-down-outline" size="11"></v-icon>
                        {{ $t('common.dropped') }}
                      </v-chip>
                    </div>

                  </v-card>
                </div>
              </div>
            </v-col>
          </v-row>
        </div>
      </div>

      <!-- État vide -->
      <v-sheet
        v-else-if="!loading"
        class="d-flex flex-column align-center justify-center py-12 bg-transparent text-center mt-8"
      >
        <v-icon icon="mdi-movie-open-off-outline" size="80" color="grey-lighten-1" class="mb-4"></v-icon>
        <h3 class="text-h6 font-weight-bold text-grey-darken-1 mb-2">{{ $t('library.emptyTitle') }}</h3>
        <p class="text-grey mb-6">{{ $t('library.emptyDescription') }}</p>

        <v-btn color="#8C52FF" variant="flat" rounded="xl" class="font-weight-bold px-6" @click="router.push('/')">
          {{ $t('common.explore') }}
        </v-btn>
      </v-sheet>
    </template>
  </v-container>
</template>

<style scoped>
    .section-header {
        padding-left: 10px;
        padding-right: 10px;
    }

    .section-title {
        position: relative;
        padding-bottom: 15px;
        display: inline-block;
    }

    .section-title::after {
        content: "";
        position: absolute;
        bottom: 0;
        left: 0;
        width: 100%;
        height: 2px;
        background-color: #ebebeb;
    }

    .selected-chip {
        background-color: #8C52FF !important;
        border-color: #8C52FF !important;
    }

    .card-container {
        position: relative;
        width: 100%;
        padding-bottom: 10px;
    }

    .border-wrapper {
        border: 4px solid var(--poster-border);
        border-radius: 20px;
        overflow: hidden;
        width: 100%;
        aspect-ratio: 2 / 3;
        z-index: 1;
        box-shadow: 0 4px 8px rgba(0, 0, 0, 0.4);
    }

    .movie-card {
        cursor: pointer;
        background: transparent;
        position: relative;
        width: 100%;
        height: 100%;
    }

    .movie-img {
        transition: transform 0.3s ease;
        width: 100%;
        height: 100%;
    }

    .movie-card:hover .movie-img {
        transform: scale(1.1);
    }

    .artist-card {
        cursor: pointer;
        border-radius: 18px;
        overflow: hidden;
        background: var(--app-surface);
        border: 1px solid rgba(255, 255, 255, 0.08);
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
        transition: transform 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;
    }

    :root[data-theme='light'] .artist-card {
        border-color: rgba(0, 0, 0, 0.08);
        box-shadow: 0 6px 18px rgba(15, 23, 42, 0.08);
    }

    .artist-card:hover {
        transform: translateY(-4px);
        border-color: rgba(140, 82, 255, 0.55);
    }

    .artist-photo-wrap {
        position: relative;
        width: 100%;
        aspect-ratio: 2 / 3;
        overflow: hidden;
        background: rgba(255, 255, 255, 0.04);
    }

    :root[data-theme='light'] .artist-photo-wrap {
        background: rgba(0, 0, 0, 0.04);
    }

    .artist-img {
        width: 100%;
        height: 100%;
        transition: transform 0.3s ease;
    }

    .artist-img :deep(img) {
        object-position: center 20%;
    }

    .artist-card:hover .artist-img {
        transform: scale(1.06);
    }

    .artist-fallback {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .artist-unfav-btn {
        position: absolute;
        top: 10px;
        right: 10px;
        z-index: 10;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: 1px solid rgba(255, 255, 255, 0.2);
        background: rgba(15, 17, 25, 0.72);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: transform 0.18s ease, background 0.18s ease, border-color 0.18s ease;
    }

    .artist-unfav-btn:hover {
        transform: scale(1.1);
        background: rgba(15, 17, 25, 0.92);
        border-color: rgba(255, 82, 140, 0.6);
    }

    .artist-info {
        background: var(--app-surface);
    }

    .artist-name {
        font-size: 0.92rem;
        font-weight: 700;
        line-height: 1.3;
    }

    .artist-date {
        font-size: 0.74rem;
        opacity: 0.6;
        margin-top: 2px;
    }

    .badge-container-top {
        position: absolute;
        top: 12px;
        right: 12px;
        z-index: 10;
        pointer-events: none;
    }

    .badge-container-top-left {
        position: absolute;
        top: 12px;
        left: 12px;
        z-index: 10;
        pointer-events: none;
    }

    .badge-container-bottom {
        position: absolute;
        bottom: 12px;
        right: 12px;
        z-index: 10;
        pointer-events: none;
    }

    .shadow-badge {
        box-shadow: 0 2px 8px rgba(0,0,0,0.4);
    }

    .sort-select {
        background-color: var(--app-surface);
        border-radius: 8px;
    }

    /* Modern Segmented Navigation Bar */
    .library-nav-pills {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.045);
        border: 1px solid rgba(255, 255, 255, 0.09);
        max-width: 100%;
        overflow-x: auto;
        scrollbar-width: none;
    }

    .library-nav-pills::-webkit-scrollbar {
        display: none;
    }

    :root[data-theme='light'] .library-nav-pills {
        background: rgba(15, 23, 42, 0.045);
        border-color: rgba(15, 23, 42, 0.09);
    }

    .library-nav-pill {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 7px 15px;
        border-radius: 999px;
        border: none;
        background: transparent;
        color: inherit;
        font-size: 0.84rem;
        font-weight: 600;
        opacity: 0.7;
        white-space: nowrap;
        cursor: pointer;
        flex-shrink: 0;
        transition: background-color 0.18s ease, color 0.18s ease, opacity 0.18s ease, box-shadow 0.18s ease;
    }

    .library-nav-pill:hover {
        opacity: 1;
        background: rgba(255, 255, 255, 0.06);
    }

    :root[data-theme='light'] .library-nav-pill:hover {
        background: rgba(15, 23, 42, 0.06);
    }

    .library-nav-pill-active,
    .library-nav-pill-active:hover {
        background: #8C52FF;
        color: #ffffff;
        opacity: 1;
        font-weight: 700;
        box-shadow: 0 4px 14px rgba(140, 82, 255, 0.32);
    }

    :root[data-theme='light'] .library-nav-pill-active,
    :root[data-theme='light'] .library-nav-pill-active:hover {
        background: #7030F0;
        color: #ffffff;
        box-shadow: 0 4px 12px rgba(112, 48, 240, 0.26);
    }
</style>
