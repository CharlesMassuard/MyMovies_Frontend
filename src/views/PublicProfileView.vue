<script setup>
import { ref, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '../stores/auth';
import apiClient from '../api/client';
import noPoster from '../assets/noPosterAvailable.webp';
import SantaHat from '../components/SantaHat.vue';
import { isHolidayActive } from '../utils/holidayTheme';

const route = useRoute();
const router = useRouter();
const { t, locale } = useI18n();
const authStore = useAuthStore();

const loading = ref(true);
const notFound = ref(false);
const profile = ref(null);
const activeTopTab = ref('global');
const copied = ref(false);
const friendBusy = ref(false);

const fetchProfile = async (code) => {
  if (!code) {
    notFound.value = true;
    loading.value = false;
    return;
  }
  loading.value = true;
  notFound.value = false;
  try {
    const res = await apiClient.get(`/public/profile/${encodeURIComponent(code)}`);
    profile.value = res.data;
    document.title = `${res.data.pseudo} (@${res.data.username || res.data.profileCode}) — MyMovies`;

    const tops = res.data?.tops || {};
    if (tops.global?.length) activeTopTab.value = 'global';
    else if (tops.movie?.length) activeTopTab.value = 'movie';
    else if (tops.serie?.length) activeTopTab.value = 'serie';
  } catch {
    profile.value = null;
    notFound.value = true;
    document.title = 'MyMovies';
  } finally {
    loading.value = false;
  }
};

watch(() => route.params.code, (code) => fetchProfile(code), { immediate: true });

const formatHours = (minutes) => {
  const totalMins = Number(minutes) || 0;
  const hours = Math.round(totalMins / 60);
  return `${hours}h`;
};

const formatDaysHours = (minutes) => {
  const totalHours = Math.floor((Number(minutes) || 0) / 60);
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  if (days <= 0) return '';
  const unit = locale.value === 'en' ? 'd' : 'j';
  return `${days}${unit}${remHours > 0 ? `${remHours}h` : ''}`;
};

const formatCompactDuration = (minutes) => {
  const totalMins = Number(minutes) || 0;
  if (totalMins <= 0) return '0h';
  const hours = Math.floor(totalMins / 60);
  if (hours >= 48) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    const unit = locale.value === 'en' ? 'd' : 'j';
    return `${hours}h (${days}${unit}${remHours > 0 ? `${remHours}h` : ''})`;
  }
  const mins = totalMins % 60;
  return hours > 0 ? `${hours}h${String(mins).padStart(2, '0')}` : `${mins}min`;
};

const formatShortDate = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime()) || d.getFullYear() <= 1970) return '';
  return d.toLocaleDateString(locale.value === 'en' ? 'en-US' : 'fr-FR', {
    day: 'numeric',
    month: 'short',
    year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric'
  });
};

const memberSinceLabel = computed(() => {
  if (!profile.value?.memberSince) return '';
  const d = new Date(profile.value.memberSince);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(locale.value === 'en' ? 'en-US' : 'fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
});

const hasAnyTop = computed(() => {
  const tops = profile.value?.tops;
  if (!tops) return false;
  return (tops.global?.length || 0) + (tops.movie?.length || 0) + (tops.serie?.length || 0) > 0;
});

const activeTopItems = computed(() => profile.value?.tops?.[activeTopTab.value] || []);
const ratingDist = computed(() => profile.value?.stats?.ratingDistribution || []);
const hasRatings = computed(() => ratingDist.value.some(b => b.count > 0));
const displayHandle = computed(() => profile.value?.username || profile.value?.profileCode || '');

const initials = computed(() => {
  const p = profile.value?.pseudo || '?';
  return p.trim().slice(0, 2).toUpperCase();
});

const copyLink = async () => {
  if (!displayHandle.value) return;
  try {
    const url = `${window.location.origin}/u/${displayHandle.value}`;
    await navigator.clipboard.writeText(url);
    copied.value = true;
    setTimeout(() => { copied.value = false; }, 2200);
  } catch {
    // ignore
  }
};

const sendFriendRequest = async () => {
  if (!displayHandle.value || friendBusy.value) return;
  friendBusy.value = true;
  try {
    const res = await apiClient.post('/user/friends/request', { username: displayHandle.value });
    profile.value = {
      ...profile.value,
      relationStatus: res.data?.status || 'PENDING_SENT',
      friendshipId: res.data?.friendshipId || profile.value.friendshipId
    };
  } catch (err) {
    console.error(err);
  } finally {
    friendBusy.value = false;
  }
};

const acceptFriendRequest = async () => {
  if (!profile.value?.friendshipId || friendBusy.value) return;
  friendBusy.value = true;
  try {
    await apiClient.post(`/user/friends/${profile.value.friendshipId}/accept`);
    profile.value = { ...profile.value, relationStatus: 'ACCEPTED' };
  } catch (err) {
    console.error(err);
  } finally {
    friendBusy.value = false;
  }
};

const posterUrl = (path) => (path ? `https://image.tmdb.org/t/p/w342${path}` : noPoster);
const openWork = (mediaType, mediaId) => router.push(`/${mediaType}/${mediaId}`);
</script>

<template>
  <v-container class="public-profile-page py-8 py-md-10">
    <!-- Loading -->
    <div v-if="loading" class="d-flex flex-column" style="gap: 16px;">
      <v-skeleton-loader type="card" height="140" />
      <v-skeleton-loader type="card" height="90" />
    </div>

    <!-- Not Found / Private -->
    <div v-else-if="notFound || !profile" class="pub-not-found">
      <div class="pub-lock-circle">
        <v-icon size="32" color="#8C52FF">mdi-lock-outline</v-icon>
      </div>
      <h1 class="text-h5 font-weight-bold mt-4 mb-2">{{ t('publicProfile.notFoundTitle') }}</h1>
      <p class="text-body-2 opacity-65 mb-6" style="max-width: 420px;">
        {{ t('publicProfile.notFoundSubtitle') }}
      </p>
      <v-btn color="#8C52FF" rounded="pill" class="text-none px-6" @click="router.push('/')">
        {{ t('publicProfile.backHome') }}
      </v-btn>
    </div>

    <!-- Profile Content -->
    <template v-else>
      <!-- Owner Private Notice -->
      <div v-if="profile.isOwner && !profile.publicProfile" class="owner-private-banner mb-5">
        <div class="d-flex align-center" style="gap: 10px;">
          <v-icon size="18">mdi-eye-off-outline</v-icon>
          <span>{{ t('publicProfile.ownerPrivateNotice') }}</span>
        </div>
        <v-btn
          size="small"
          variant="tonal"
          color="#8C52FF"
          rounded="pill"
          class="text-none font-weight-semibold"
          @click="router.push('/settings')"
        >
          {{ t('publicProfile.openSettings') }}
        </v-btn>
      </div>

      <!-- Hero Card -->
      <div class="pub-hero-card mb-6">
        <div class="pub-hero-glow"></div>
        <div class="pub-hero-inner">
          <div class="pub-hero-left">
            <div class="pub-avatar">
              <span>{{ initials }}</span>
              <SantaHat v-if="isHolidayActive" class="pub-holiday-hat" />
            </div>
            <div class="min-w-0">
              <div class="pub-name-row">
                <h1 class="text-h4 font-weight-bold mb-0">{{ profile.pseudo }}</h1>
                <span class="pub-handle-pill">@{{ displayHandle }}</span>
                <span v-if="profile.isOwner" class="pub-owner-pill">{{ t('publicProfile.youBadge') }}</span>
                <span v-if="isHolidayActive" class="pub-holiday-badge">
                  <v-icon size="13" class="mr-1 holiday-snowflake-icon" aria-hidden="true">mdi-snowflake</v-icon>
                  {{ t('profile.holidayBadge') }}
                </span>
              </div>
              <div class="pub-meta-line mt-2">
                <span v-if="memberSinceLabel">{{ t('publicProfile.memberSince', { date: memberSinceLabel }) }}</span>
                <template v-if="profile.compatibility && profile.compatibility.score !== null">
                  <span class="opacity-45">·</span>
                  <span class="pub-compat-text">
                    {{ t('publicProfile.compatibility', { score: profile.compatibility.score, count: profile.compatibility.commonCount }) }}
                  </span>
                </template>
              </div>
            </div>
          </div>

          <div class="pub-hero-actions">
            <v-btn
              variant="tonal"
              color="#8C52FF"
              rounded="pill"
              size="small"
              :prepend-icon="copied ? 'mdi-check' : 'mdi-link-variant'"
              class="text-none font-weight-semibold px-4"
              @click="copyLink"
            >
              {{ copied ? t('publicProfile.linkCopied') : t('publicProfile.copyLink') }}
            </v-btn>

            <template v-if="authStore.isAuthenticated && !profile.isOwner">
              <v-btn
                v-if="profile.relationStatus === 'NONE'"
                color="#8C52FF"
                rounded="pill"
                size="small"
                prepend-icon="mdi-account-plus-outline"
                class="text-none font-weight-semibold px-4"
                :loading="friendBusy"
                @click="sendFriendRequest"
              >
                {{ t('friends.addFriend') }}
              </v-btn>
              <v-btn
                v-else-if="profile.relationStatus === 'PENDING_RECEIVED'"
                color="success"
                rounded="pill"
                size="small"
                prepend-icon="mdi-account-check-outline"
                class="text-none font-weight-semibold px-4"
                :loading="friendBusy"
                @click="acceptFriendRequest"
              >
                {{ t('friends.accept') }}
              </v-btn>
              <span v-else-if="profile.relationStatus === 'PENDING_SENT'" class="pub-rel-pill">
                <v-icon size="14">mdi-clock-outline</v-icon>
                {{ t('friends.sent') }}
              </span>
              <span v-else-if="profile.relationStatus === 'ACCEPTED'" class="pub-rel-pill is-friend">
                <v-icon size="14">mdi-account-check</v-icon>
                {{ t('friends.alreadyFriends') }}
              </span>
            </template>
          </div>
        </div>
      </div>

      <!-- Main KPI Tiles (same style as ProfilView) -->
      <v-row class="mb-6" dense>
        <v-col cols="6" sm="3">
          <div class="pub-stat-tile pub-stat-highlight rounded-xl pa-4 h-100">
            <v-icon color="#8C52FF" size="20" class="mb-2">mdi-clock-outline</v-icon>
            <div class="pub-stat-num">
              {{ formatHours(profile.stats.totalMinutes) }}
              <span v-if="formatDaysHours(profile.stats.totalMinutes)" class="pub-stat-sub">
                ({{ formatDaysHours(profile.stats.totalMinutes) }})
              </span>
            </div>
            <div class="pub-stat-lbl">{{ t('profile.statsWatchTime') }}</div>
            <div
              v-if="(profile.stats.moviesMinutes || 0) > 0 || (profile.stats.seriesMinutes || 0) > 0"
              class="pub-duration-split mt-2"
            >
              <span class="pub-duration-split-item">
                <v-icon size="13" class="pub-duration-icon-movie">mdi-movie-outline</v-icon>
                <span>{{ formatCompactDuration(profile.stats.moviesMinutes) }}</span>
              </span>
              <span class="pub-duration-split-item">
                <v-icon size="13" class="pub-duration-icon-serie">mdi-television-classic</v-icon>
                <span>{{ formatCompactDuration(profile.stats.seriesMinutes) }}</span>
              </span>
            </div>
          </div>
        </v-col>
        <v-col cols="6" sm="3">
          <div class="pub-stat-tile rounded-xl pa-4 h-100">
            <v-icon color="#8C52FF" size="20" class="mb-2">mdi-movie-check-outline</v-icon>
            <div class="pub-stat-num">{{ profile.stats.moviesWatched }}</div>
            <div class="pub-stat-lbl">{{ t('profile.statsMoviesWatched', profile.stats.moviesWatched) }}</div>
          </div>
        </v-col>
        <v-col cols="6" sm="3">
          <div class="pub-stat-tile rounded-xl pa-4 h-100">
            <v-icon color="#8C52FF" size="20" class="mb-2">mdi-television-classic</v-icon>
            <div class="pub-stat-num">{{ profile.stats.seriesWatched }}</div>
            <div class="pub-stat-lbl">{{ t('profile.statsSeriesWatched', profile.stats.seriesWatched) }}</div>
          </div>
        </v-col>
        <v-col cols="6" sm="3">
          <div class="pub-stat-tile rounded-xl pa-4 h-100">
            <v-icon color="#fbbf24" size="20" class="mb-2">mdi-star</v-icon>
            <div class="pub-stat-num">
              <template v-if="profile.stats.ratedCount > 0">
                {{ String(profile.stats.avgRating).replace('.', ',') }}<span class="pub-stat-sub">/10</span>
              </template>
              <template v-else>—</template>
            </div>
            <div class="pub-stat-lbl">{{ t('profile.statsAvgRating') }} ({{ profile.stats.ratedCount }})</div>
          </div>
        </v-col>
      </v-row>

      <!-- Top 10 Section -->
      <div v-if="hasAnyTop" class="pub-panel pa-6 mb-6">
        <div class="pub-section-header mb-4">
          <h2 class="pub-section-title">{{ t('publicProfile.topTenTitle') }}</h2>
          <div class="pub-top-tabs">
            <button
              v-for="tab in ['global', 'movie', 'serie']"
              :key="tab"
              type="button"
              class="pub-tab-btn"
              :class="{ active: activeTopTab === tab }"
              @click="activeTopTab = tab"
            >
              {{ tab === 'global' ? t('topTen.global') : tab === 'movie' ? t('topTen.movies') : t('topTen.series') }}
            </button>
          </div>
        </div>

        <div v-if="activeTopItems.length === 0" class="text-body-2 opacity-55 py-4 text-center">
          {{ t('publicProfile.emptyTopCategory') }}
        </div>
        <div v-else class="pub-top-grid">
          <div
            v-for="item in activeTopItems"
            :key="`${item.mediaType}-${item.mediaId}`"
            class="pub-top-card"
            @click="openWork(item.mediaType, item.mediaId)"
          >
            <div class="pub-top-poster-wrap">
              <img :src="posterUrl(item.posterPath)" :alt="item.title" class="pub-top-poster" loading="lazy" />
              <span class="pub-rank-badge" :class="`rank-${item.rank || item.position}`">#{{ item.rank || item.position }}</span>
              <span v-if="item.rating > 0" class="pub-rating-badge">★ {{ item.rating }}</span>
            </div>
            <div class="pub-top-title">{{ item.title }}</div>
          </div>
        </div>
      </div>

      <!-- Recent Ratings (placed BEFORE Rating Distribution) -->
      <div v-if="profile.recentRatings?.length > 0" class="pub-panel pa-6 mb-6">
        <div class="pub-section-header mb-4">
          <h2 class="pub-section-title">{{ t('publicProfile.recentRatings') }}</h2>
        </div>
        <div class="pub-recent-grid">
          <div
            v-for="item in profile.recentRatings"
            :key="`${item.mediaType}-${item.mediaId}`"
            class="pub-recent-card"
            @click="openWork(item.mediaType, item.mediaId)"
          >
            <img :src="posterUrl(item.posterPath)" :alt="item.title" class="pub-recent-poster" loading="lazy" />
            <div class="pub-recent-body">
              <div class="pub-recent-title">{{ item.title }}</div>
              <div class="pub-recent-meta">
                <span class="pub-recent-score">★ {{ item.rating }}/10</span>
                <span v-if="formatShortDate(item.date)" class="pub-recent-date">{{ formatShortDate(item.date) }}</span>
              </div>
              <p v-if="item.comment" class="pub-recent-comment">« {{ item.comment }} »</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Rating Distribution (Horizontal Breakdown 10 -> 1, placed AFTER Recent Ratings) -->
      <div v-if="hasRatings" class="pub-panel pa-6">
        <div class="pub-section-header mb-4">
          <div>
            <h2 class="pub-section-title">{{ t('profile.chartRatingsTitle') }}</h2>
            <span class="pub-section-sub">{{ profile.stats.ratedCount }} {{ t('publicProfile.ratedWorks') }}</span>
          </div>
          <span class="pub-avg-pill">
            ★ {{ String(profile.stats.avgRating).replace('.', ',') }}/10
          </span>
        </div>

        <div class="pub-rating-h-list">
          <div
            v-for="bucket in [...ratingDist].reverse()"
            :key="bucket.score"
            class="pub-rating-h-row"
            :class="{ 'is-empty': bucket.count === 0, 'is-peak': bucket.isPeak }"
          >
            <span class="pub-rating-h-score">{{ bucket.score }}</span>
            <div class="pub-rating-h-track">
              <div
                v-if="bucket.count > 0"
                class="pub-rating-h-fill"
                :class="{ 'is-peak': bucket.isPeak }"
                :style="{ width: `${Math.max(4, bucket.heightPct)}%` }"
              ></div>
            </div>
            <span class="pub-rating-h-count">{{ bucket.count > 0 ? bucket.count : '—' }}</span>
          </div>
        </div>
      </div>
    </template>
  </v-container>
</template>

<style scoped>
.public-profile-page {
  max-width: 1120px;
}

.pub-not-found {
  min-height: 55vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.pub-lock-circle {
  width: 68px;
  height: 68px;
  border-radius: 50%;
  background: rgba(140, 82, 255, 0.12);
  border: 1px solid rgba(140, 82, 255, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
}

.owner-private-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 12px;
  background: var(--app-surface);
  border: 1px solid rgba(255, 255, 255, 0.12);
  font-size: 0.84rem;
}

:root[data-theme='light'] .owner-private-banner {
  border-color: rgba(15, 23, 42, 0.12);
}

.pub-hero-card {
  position: relative;
  overflow: visible;
  padding: 26px 28px;
  border-radius: 18px;
  background: var(--app-surface);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .pub-hero-card {
  border-color: rgba(15, 23, 42, 0.08);
  box-shadow: 0 6px 24px rgba(15, 23, 42, 0.04);
}

.pub-hero-glow {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  overflow: hidden;
  pointer-events: none;
}

.pub-hero-glow::after {
  content: '';
  position: absolute;
  top: -80px;
  right: -60px;
  width: 280px;
  height: 280px;
  background: radial-gradient(circle, rgba(140, 82, 255, 0.16) 0%, transparent 70%);
}

.pub-hero-inner {
  position: relative;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
}

.pub-hero-left {
  display: flex;
  align-items: center;
  gap: 18px;
  min-width: 0;
}

.pub-avatar {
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
  color: #fff;
  flex-shrink: 0;
  box-shadow: 0 8px 24px rgba(140, 82, 255, 0.35);
}

.pub-holiday-hat {
  position: absolute;
  top: -27px;
  left: -1px;
  width: 76px;
  height: 50px;
  pointer-events: none;
  transform: rotate(-10deg);
  filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.42));
}

.pub-name-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.pub-handle-pill {
  font-size: 0.8rem;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  opacity: 0.85;
}

:root[data-theme='light'] .pub-handle-pill {
  background: rgba(15, 23, 42, 0.06);
}

.pub-owner-pill {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(140, 82, 255, 0.16);
  color: #c4b5fd;
}

:root[data-theme='light'] .pub-owner-pill {
  color: #6d28d9;
}

.pub-holiday-badge {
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

:root[data-theme='light'] .pub-holiday-badge {
  background: rgba(2, 132, 199, 0.1);
  border-color: rgba(2, 132, 199, 0.28);
  color: #0369a1;
}

.pub-meta-line {
  font-size: 0.8rem;
  opacity: 0.65;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.pub-compat-text {
  font-weight: 600;
  opacity: 1;
}

.pub-hero-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.pub-rel-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.07);
}

.pub-rel-pill.is-friend {
  background: rgba(16, 185, 129, 0.14);
  color: #34d399;
}

/* Stat Tiles (matching ProfilView) */
.pub-stat-tile {
  background: var(--app-surface);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .pub-stat-tile {
  border-color: rgba(0, 0, 0, 0.08);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.04) !important;
}

.pub-stat-highlight {
  border-color: rgba(140, 82, 255, 0.35);
  background: linear-gradient(135deg, rgba(140, 82, 255, 0.12) 0%, var(--app-surface) 70%);
}

.pub-stat-num {
  font-size: 1.45rem;
  font-weight: 800;
  line-height: 1.15;
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 5px;
}

.pub-stat-sub {
  font-size: 0.84rem;
  font-weight: 600;
  opacity: 0.6;
}

.pub-stat-lbl {
  font-size: 0.8rem;
  opacity: 0.68;
  margin-top: 2px;
}

/* Panels */
.pub-panel {
  background: var(--app-surface);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 16px;
}

:root[data-theme='light'] .pub-panel {
  border-color: rgba(15, 23, 42, 0.08);
}

.pub-section-header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.pub-section-title {
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: -0.015em;
  margin: 0;
}

.pub-section-sub {
  font-size: 0.76rem;
  opacity: 0.55;
}

.pub-kicker {
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  opacity: 0.45;
}

.pub-top-tabs {
  display: inline-flex;
  gap: 4px;
  padding: 3px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .pub-top-tabs {
  background: rgba(15, 23, 42, 0.04);
  border-color: rgba(15, 23, 42, 0.08);
}

.pub-tab-btn {
  padding: 5px 13px;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 600;
  color: inherit;
  opacity: 0.65;
  background: transparent;
  border: none;
  cursor: pointer;
  transition: all 0.18s ease;
}

.pub-tab-btn.active {
  background: #8C52FF;
  color: #fff;
  opacity: 1;
}

.pub-top-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 14px;
}

@media (max-width: 900px) {
  .pub-top-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}

@media (max-width: 540px) {
  .pub-top-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

.pub-top-card {
  cursor: pointer;
  transition: transform 0.18s ease;
}

.pub-top-card:hover {
  transform: translateY(-3px);
}

.pub-top-poster-wrap {
  position: relative;
  aspect-ratio: 2 / 3;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.pub-top-poster {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.pub-rank-badge {
  position: absolute;
  top: 7px;
  left: 7px;
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 0.7rem;
  font-weight: 800;
  background: rgba(12, 12, 18, 0.85);
  color: #fff;
}

.pub-rank-badge.rank-1 { background: #f59e0b; color: #111; }
.pub-rank-badge.rank-2 { background: #cbd5e1; color: #111; }
.pub-rank-badge.rank-3 { background: #d97706; color: #fff; }

.pub-rating-badge {
  position: absolute;
  bottom: 7px;
  right: 7px;
  padding: 2px 6px;
  border-radius: 6px;
  background: rgba(12, 12, 18, 0.85);
  color: #fbbf24;
  font-size: 0.68rem;
  font-weight: 700;
}

.pub-top-title {
  margin-top: 7px;
  font-size: 0.8rem;
  font-weight: 600;
  line-height: 1.25;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* Recent Ratings */
.pub-recent-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

@media (max-width: 960px) {
  .pub-recent-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 580px) {
  .pub-recent-grid { grid-template-columns: 1fr; }
}

.pub-recent-card {
  display: flex;
  gap: 12px;
  padding: 10px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(255, 255, 255, 0.07);
  cursor: pointer;
  transition: border-color 0.18s ease, background 0.18s ease;
}

:root[data-theme='light'] .pub-recent-card {
  background: rgba(15, 23, 42, 0.02);
  border-color: rgba(15, 23, 42, 0.08);
}

.pub-recent-card:hover {
  border-color: rgba(140, 82, 255, 0.4);
}

.pub-recent-poster {
  width: 54px;
  height: 80px;
  border-radius: 8px;
  object-fit: cover;
  flex-shrink: 0;
}

.pub-recent-body {
  min-width: 0;
  flex: 1;
}

.pub-recent-title {
  font-size: 0.86rem;
  font-weight: 700;
  line-height: 1.25;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.pub-recent-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 5px;
  font-size: 0.76rem;
}

.pub-recent-score {
  font-weight: 700;
  color: #f59e0b;
  font-variant-numeric: tabular-nums;
}

.pub-recent-date {
  opacity: 0.5;
  font-size: 0.72rem;
}

.pub-recent-comment {
  margin: 5px 0 0;
  font-size: 0.74rem;
  font-style: italic;
  opacity: 0.65;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* Horizontal Rating Breakdown (10 -> 1) */
.pub-avg-pill {
  font-size: 0.76rem;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(140, 82, 255, 0.16);
  color: #c4b5fd;
  font-variant-numeric: tabular-nums;
}

:root[data-theme='light'] .pub-avg-pill {
  color: #6d28d9;
}

.pub-rating-h-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.pub-rating-h-row {
  display: grid;
  grid-template-columns: 24px 1fr 30px;
  align-items: center;
  gap: 10px;
  font-size: 0.78rem;
  font-variant-numeric: tabular-nums;
}

.pub-rating-h-row.is-empty {
  opacity: 0.36;
}

.pub-rating-h-score {
  font-weight: 700;
  text-align: right;
  opacity: 0.8;
}

.pub-rating-h-row.is-peak .pub-rating-h-score {
  opacity: 1;
  color: #c4b5fd;
}

:root[data-theme='light'] .pub-rating-h-row.is-peak .pub-rating-h-score {
  color: #6d28d9;
}

.pub-rating-h-track {
  height: 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.055);
  overflow: hidden;
}

:root[data-theme='light'] .pub-rating-h-track {
  background: rgba(15, 23, 42, 0.065);
}

.pub-rating-h-fill {
  height: 100%;
  border-radius: 999px;
  background: rgba(140, 82, 255, 0.55);
  transition: width 0.4s ease;
}

.pub-rating-h-fill.is-peak {
  background: #8C52FF;
}

.pub-rating-h-count {
  font-weight: 700;
  text-align: right;
  opacity: 0.85;
}

.pub-duration-split {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  font-size: 0.72rem;
  font-weight: 600;
  opacity: 0.82;
  font-variant-numeric: tabular-nums;
}

.pub-duration-split-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.pub-duration-icon-movie {
  color: #8C52FF;
}

.pub-duration-icon-serie {
  color: #FF528C;
}

:root[data-holiday='christmas'] .pub-duration-icon-movie {
  color: #dc2626;
}

:root[data-holiday='christmas'] .pub-duration-icon-serie {
  color: #16a34a;
}
</style>
