<script setup>
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '../../stores/auth';
import apiClient from '../../api/client';

const props = defineProps({
  mediaType: { type: String, required: true }, // 'movie' | 'serie'
  mediaId: { type: [Number, String], required: true }
});

const router = useRouter();
const { t } = useI18n();
const authStore = useAuthStore();

const items = ref([]);
const loading = ref(false);

const fetchFriendsActivity = async () => {
  if (!authStore.isAuthenticated || !props.mediaId) {
    items.value = [];
    return;
  }
  loading.value = true;
  try {
    const res = await apiClient.get(`/user/friends/media-activity/${props.mediaType}/${props.mediaId}`);
    items.value = Array.isArray(res.data) ? res.data : [];
  } catch {
    items.value = [];
  } finally {
    loading.value = false;
  }
};

watch(
  () => [props.mediaType, props.mediaId, authStore.isAuthenticated],
  fetchFriendsActivity,
  { immediate: true }
);

const ratedItems = computed(() => items.value.filter(i => Number(i.rating) > 0));
const friendsAvg = computed(() => {
  if (ratedItems.value.length === 0) return null;
  const sum = ratedItems.value.reduce((acc, i) => acc + Number(i.rating), 0);
  return Math.round((sum / ratedItems.value.length) * 10) / 10;
});

const statusLabel = (status) => {
  switch (status) {
    case 'WATCHED': return t('common.watched');
    case 'WATCHING': return t('common.watching');
    case 'TO_WATCH': return t('common.watch');
    case 'DROPPED':
    case 'ABANDONED': return t('common.dropped');
    default: return '';
  }
};

const statusClass = (status) => {
  switch (status) {
    case 'WATCHED': return 'st-watched';
    case 'WATCHING': return 'st-watching';
    case 'TO_WATCH': return 'st-towatch';
    case 'DROPPED':
    case 'ABANDONED': return 'st-abandoned';
    default: return '';
  }
};

const getInitials = (pseudo) => (pseudo ? pseudo.trim().slice(0, 2).toUpperCase() : '?');

const getAvatarGradient = (pseudo) => {
  const palettes = [
    'linear-gradient(135deg, #8C52FF, #5b21b6)',
    'linear-gradient(135deg, #0ea5e9, #2563eb)',
    'linear-gradient(135deg, #10b981, #059669)',
    'linear-gradient(135deg, #f59e0b, #d97706)',
    'linear-gradient(135deg, #ec4899, #be185d)'
  ];
  let hash = 0;
  const str = String(pseudo || '');
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return palettes[Math.abs(hash) % palettes.length];
};

const formatRating = (r) => {
  const num = Number(r);
  if (!num) return '';
  return Number.isInteger(num) ? `${num}` : num.toFixed(1).replace('.', ',');
};
</script>

<template>
  <div v-if="!loading && items.length > 0" class="friends-media-box mt-6">
    <div class="friends-media-header">
      <div class="d-flex align-center" style="gap: 10px;">
        <div class="friends-media-icon">
          <v-icon size="18" color="#a78bfa">mdi-account-group-outline</v-icon>
        </div>
        <h3 class="text-subtitle-1 font-weight-bold text-white mb-0">
          {{ t('friends.mediaRatingsTitle') }}
        </h3>
        <span class="friends-media-count">{{ items.length }}</span>
      </div>

      <div v-if="friendsAvg !== null" class="friends-media-avg">
        <v-icon size="15" color="#fbbf24">mdi-star</v-icon>
        <span class="font-weight-bold">{{ formatRating(friendsAvg) }}</span>
        <span class="avg-denom">/10</span>
      </div>
    </div>

    <div class="friends-media-list">
      <div
        v-for="friend in items"
        :key="friend.profileCode"
        class="friend-review-row"
      >
        <div class="friend-review-top">
          <button
            type="button"
            class="friend-review-user"
            @click="router.push(`/u/${friend.profileCode}`)"
          >
            <div class="friend-review-avatar" :style="{ background: getAvatarGradient(friend.pseudo) }">
              {{ getInitials(friend.pseudo) }}
            </div>
            <div class="text-left min-w-0">
              <div class="friend-review-name">{{ friend.pseudo }}</div>
              <div class="friend-review-handle">@{{ friend.profileCode }}</div>
            </div>
          </button>

          <div class="friend-review-badges">
            <span v-if="friend.status" class="friend-status-chip" :class="statusClass(friend.status)">
              {{ statusLabel(friend.status) }}
            </span>
            <span v-if="friend.watchCount > 1" class="friend-rewatch-chip">
              ×{{ friend.watchCount }}
            </span>
            <span v-if="friend.rating > 0" class="friend-rating-chip">
              <v-icon size="13" color="#fbbf24">mdi-star</v-icon>
              {{ formatRating(friend.rating) }}/10
            </span>
          </div>
        </div>

        <p v-if="friend.comment" class="friend-review-comment">
          « {{ friend.comment }} »
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.friends-media-box {
  padding: 18px 20px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(12px);
}

.friends-media-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 14px;
}

.friends-media-icon {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: rgba(140, 82, 255, 0.16);
  border: 1px solid rgba(140, 82, 255, 0.28);
  display: flex;
  align-items: center;
  justify-content: center;
}

.friends-media-count {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  color: #d4d4d8;
}

.friends-media-avg {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 11px;
  border-radius: 999px;
  background: rgba(251, 191, 36, 0.12);
  border: 1px solid rgba(251, 191, 36, 0.28);
  color: #fde68a;
  font-size: 0.82rem;
}

.avg-denom {
  font-size: 0.72rem;
  opacity: 0.7;
}

.friends-media-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.friend-review-row {
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.06);
}

.friend-review-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.friend-review-user {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  background: transparent;
  border: none;
  padding: 0;
  cursor: pointer;
  color: inherit;
}

.friend-review-user:hover .friend-review-name {
  color: #c4b5fd;
}

.friend-review-avatar {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.76rem;
  font-weight: 800;
  color: #fff;
  flex-shrink: 0;
}

.friend-review-name {
  font-size: 0.88rem;
  font-weight: 700;
  color: #fff;
  transition: color 0.2s ease;
}

.friend-review-handle {
  font-size: 0.72rem;
  color: #71717a;
}

.friend-review-badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.friend-status-chip {
  font-size: 0.72rem;
  font-weight: 600;
  padding: 3px 9px;
  border-radius: 999px;
}

.friend-status-chip.st-watched {
  background: rgba(16, 185, 129, 0.16);
  color: #6ee7b7;
}

.friend-status-chip.st-watching {
  background: rgba(56, 189, 248, 0.16);
  color: #7dd3fc;
}

.friend-status-chip.st-towatch {
  background: rgba(140, 82, 255, 0.16);
  color: #d8b4fe;
}

.friend-status-chip.st-abandoned {
  background: rgba(239, 68, 68, 0.16);
  color: #fca5a5;
}

.friend-rewatch-chip {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  color: #d4d4d8;
}

.friend-rating-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 0.78rem;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(251, 191, 36, 0.15);
  color: #fde68a;
  border: 1px solid rgba(251, 191, 36, 0.28);
}

.friend-review-comment {
  margin: 10px 0 0;
  padding-top: 9px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  font-size: 0.84rem;
  font-style: italic;
  color: #d4d4d8;
  line-height: 1.45;
  white-space: pre-line;
}
</style>
