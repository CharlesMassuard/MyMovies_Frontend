<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import apiClient from '../api/client';

const props = defineProps({
  defer: { type: Boolean, default: false }
});

const router = useRouter();
const { t } = useI18n();

const loading = ref(true);
const friends = ref([]);
const incomingRequests = ref([]);
const outgoingRequests = ref([]);

const searchQuery = ref('');
const searchResults = ref([]);
const searching = ref(false);
const actionLoading = ref(false);
const feedback = ref({ type: '', message: '' });

const removeDialog = ref(false);
const friendToRemove = ref(null);

let searchTimer = null;

const fetchOverview = async () => {
  loading.value = true;
  try {
    const res = await apiClient.get('/user/friends');
    friends.value = res.data?.friends || [];
    incomingRequests.value = res.data?.incomingRequests || [];
    outgoingRequests.value = res.data?.outgoingRequests || [];
  } catch (err) {
    console.error('Error loading friends:', err);
  } finally {
    loading.value = false;
  }
};

watch(searchQuery, (val) => {
  clearTimeout(searchTimer);
  const trimmed = (val || '').trim().replace(/^@/, '');
  if (trimmed.length < 2) {
    searchResults.value = [];
    searching.value = false;
    return;
  }
  searching.value = true;
  searchTimer = setTimeout(async () => {
    try {
      const res = await apiClient.get('/user/friends/search', { params: { query: trimmed } });
      searchResults.value = Array.isArray(res.data) ? res.data : [];
    } catch {
      searchResults.value = [];
    } finally {
      searching.value = false;
    }
  }, 260);
});

const showFeedback = (type, message) => {
  feedback.value = { type, message };
  setTimeout(() => {
    if (feedback.value.message === message) {
      feedback.value = { type: '', message: '' };
    }
  }, 4000);
};

const sendRequestByUsername = async (rawHandle) => {
  const username = (rawHandle ?? searchQuery.value ?? '').trim().replace(/^@/, '');
  if (!username || actionLoading.value) return;
  actionLoading.value = true;
  try {
    const res = await apiClient.post('/user/friends/request', { username });
    const status = res.data?.status;
    showFeedback('success', status === 'ACCEPTED' ? t('friends.nowFriends') : t('friends.requestSent'));
    searchQuery.value = '';
    searchResults.value = [];
    await fetchOverview();
  } catch (err) {
    const msg = err.response?.data?.message || err.response?.data || t('friends.requestError');
    showFeedback('error', typeof msg === 'string' ? msg : t('friends.requestError'));
  } finally {
    actionLoading.value = false;
  }
};

const acceptRequest = async (friendshipId) => {
  if (!friendshipId || actionLoading.value) return;
  actionLoading.value = true;
  try {
    await apiClient.post(`/user/friends/${friendshipId}/accept`);
    showFeedback('success', t('friends.nowFriends'));
    await fetchOverview();
    if (searchQuery.value.trim().length >= 2) {
      const res = await apiClient.get('/user/friends/search', { params: { query: searchQuery.value.trim().replace(/^@/, '') } });
      searchResults.value = Array.isArray(res.data) ? res.data : [];
    }
  } catch {
    showFeedback('error', t('friends.actionError'));
  } finally {
    actionLoading.value = false;
  }
};

const cancelOrDecline = async (friendshipId) => {
  if (!friendshipId || actionLoading.value) return;
  actionLoading.value = true;
  try {
    await apiClient.delete(`/user/friends/${friendshipId}`);
    await fetchOverview();
  } catch {
    showFeedback('error', t('friends.actionError'));
  } finally {
    actionLoading.value = false;
  }
};

const askRemoveFriend = (friend) => {
  friendToRemove.value = friend;
  removeDialog.value = true;
};

const confirmRemoveFriend = async () => {
  if (!friendToRemove.value) return;
  const id = friendToRemove.value.friendshipId;
  removeDialog.value = false;
  friendToRemove.value = null;
  await cancelOrDecline(id);
};

const getInitials = (pseudo) => (pseudo ? pseudo.trim().slice(0, 2).toUpperCase() : '?');

const openFriendProfile = (username) => {
  if (!username) return;
  router.push(`/u/${username}`);
};

const totalPending = computed(() => incomingRequests.value.length);

let fetchedOnce = false;

onMounted(() => {
  if (!props.defer) {
    fetchedOnce = true;
    fetchOverview();
  }
});

watch(
  () => props.defer,
  (isDeferred) => {
    if (!isDeferred && !fetchedOnce) {
      fetchedOnce = true;
      fetchOverview();
    }
  }
);

defineExpose({ fetchOverview });
</script>

<template>
  <v-card class="bento-card rounded-xl pa-6 mb-8" elevation="0">
    <!-- Header -->
    <div class="friends-header mb-4">
      <div class="d-flex align-center flex-wrap" style="gap: 8px;">
        <h2 class="friends-heading mb-0">{{ t('friends.title') }}</h2>
        <span v-if="!loading && friends.length > 0" class="friends-count-tag">
          {{ friends.length }}
        </span>
        <span v-if="totalPending > 0" class="friends-pending-tag">
          {{ totalPending }} {{ t('friends.pendingBadge') }}
        </span>
      </div>
      <p class="friends-sub mb-0">{{ t('friends.subtitle') }}</p>
    </div>

    <!-- Search / Add by @username -->
    <form class="friends-search-form" @submit.prevent="sendRequestByUsername()">
      <div class="friends-input-box">
        <span class="friends-at-prefix">@</span>
        <input
          v-model="searchQuery"
          type="text"
          class="friends-input"
          :placeholder="t('friends.searchPlaceholder')"
          autocomplete="off"
        />
        <v-progress-circular v-if="searching" indeterminate size="15" width="2" color="#8C52FF" />
      </div>
      <v-btn
        type="submit"
        color="#8C52FF"
        rounded="lg"
        size="small"
        height="40"
        class="text-none font-weight-semibold px-5"
        :loading="actionLoading"
        :disabled="!searchQuery.trim()"
      >
        {{ t('friends.addBtn') }}
      </v-btn>
    </form>

    <!-- Feedback -->
    <div v-if="feedback.message" class="friends-feedback mt-3" :class="`is-${feedback.type}`">
      <v-icon size="15">{{ feedback.type === 'success' ? 'mdi-check-circle-outline' : 'mdi-alert-circle-outline' }}</v-icon>
      <span>{{ feedback.message }}</span>
    </div>

    <!-- Search Results -->
    <div v-if="searchResults.length > 0" class="friends-list-box mt-3">
      <div v-for="u in searchResults" :key="u.profileCode" class="friend-row">
        <div
          class="friend-row-main"
          :class="{ 'is-clickable': u.publicProfile || u.relationStatus === 'ACCEPTED' }"
          @click="u.publicProfile || u.relationStatus === 'ACCEPTED' ? openFriendProfile(u.profileCode) : null"
        >
          <div class="friend-monogram">{{ getInitials(u.pseudo) }}</div>
          <div class="min-w-0">
            <div class="friend-name">{{ u.pseudo }}</div>
            <div class="friend-handle">@{{ u.profileCode }}</div>
          </div>
        </div>

        <div class="friend-row-right">
          <v-btn
            v-if="u.relationStatus === 'NONE'"
            size="small"
            color="#8C52FF"
            variant="tonal"
            rounded="pill"
            class="text-none font-weight-semibold"
            :loading="actionLoading"
            @click="sendRequestByUsername(u.profileCode)"
          >
            {{ t('friends.addBtn') }}
          </v-btn>
          <v-btn
            v-else-if="u.relationStatus === 'PENDING_RECEIVED'"
            size="small"
            color="success"
            variant="tonal"
            rounded="pill"
            class="text-none font-weight-semibold"
            @click="acceptRequest(u.friendshipId)"
          >
            {{ t('friends.accept') }}
          </v-btn>
          <span v-else-if="u.relationStatus === 'PENDING_SENT'" class="friend-status-muted">
            {{ t('friends.sent') }}
          </span>
          <v-btn
            v-else-if="u.relationStatus === 'ACCEPTED'"
            size="small"
            variant="text"
            rounded="pill"
            class="text-none"
            @click="openFriendProfile(u.profileCode)"
          >
            {{ t('friends.alreadyFriends') }}
          </v-btn>
        </div>
      </div>
    </div>

    <!-- Incoming Requests -->
    <div v-if="incomingRequests.length > 0" class="friends-incoming mt-4">
      <div class="friends-group-label">{{ t('friends.incomingTitle') }}</div>
      <div class="friends-list-box">
        <div v-for="req in incomingRequests" :key="req.friendshipId" class="friend-row">
          <div class="friend-row-main">
            <div class="friend-monogram">{{ getInitials(req.pseudo) }}</div>
            <div class="min-w-0">
              <div class="friend-name">{{ req.pseudo }}</div>
              <div class="friend-handle">@{{ req.profileCode }}</div>
            </div>
          </div>
          <div class="friend-row-right">
            <v-btn
              size="small"
              color="#8C52FF"
              rounded="pill"
              class="text-none font-weight-semibold px-4"
              :loading="actionLoading"
              @click="acceptRequest(req.friendshipId)"
            >
              {{ t('friends.accept') }}
            </v-btn>
            <v-btn
              size="small"
              variant="text"
              rounded="pill"
              class="text-none opacity-70"
              :loading="actionLoading"
              @click="cancelOrDecline(req.friendshipId)"
            >
              {{ t('friends.decline') }}
            </v-btn>
          </div>
        </div>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="mt-4 d-flex flex-column" style="gap: 10px;">
      <v-skeleton-loader v-for="n in 2" :key="n" type="list-item-avatar" />
    </div>

    <!-- Friends List -->
    <div v-else-if="friends.length > 0" class="friends-list-box mt-4">
      <div
        v-for="friend in friends"
        :key="friend.friendshipId"
        class="friend-row is-hoverable"
        @click="openFriendProfile(friend.profileCode)"
      >
        <div class="friend-row-main">
          <div class="friend-monogram">{{ getInitials(friend.pseudo) }}</div>
          <div class="min-w-0">
            <div class="friend-identity-line">
              <span class="friend-name">{{ friend.pseudo }}</span>
              <span class="friend-handle">@{{ friend.profileCode }}</span>
            </div>
            <div class="friend-stats-line">
              <span>{{ friend.moviesWatched }} {{ t('common.movies').toLowerCase() }}</span>
              <span class="dot-sep">·</span>
              <span>{{ friend.seriesWatched }} {{ t('common.seriesPlural').toLowerCase() }}</span>
              <template v-if="friend.compatibility && friend.compatibility.score !== null">
                <span class="dot-sep">·</span>
                <span class="friend-compat">{{ friend.compatibility.score }}% {{ t('friends.affinity') }} ({{ friend.compatibility.commonCount }})</span>
              </template>
            </div>
          </div>
        </div>

        <div class="friend-row-right">
          <v-btn
            icon="mdi-close"
            size="x-small"
            variant="text"
            class="friend-remove-btn"
            :title="t('friends.remove')"
            @click.stop="askRemoveFriend(friend)"
          />
          <v-icon size="16" class="opacity-35">mdi-chevron-right</v-icon>
        </div>
      </div>
    </div>

    <!-- Empty -->
    <p v-else class="friends-empty-text mt-4 mb-0">
      {{ t('friends.emptySubtitle') }}
    </p>

    <!-- Outgoing Requests -->
    <div v-if="outgoingRequests.length > 0" class="mt-4">
      <div class="friends-group-label">{{ t('friends.outgoingTitle') }}</div>
      <div class="outgoing-row">
        <span v-for="req in outgoingRequests" :key="req.friendshipId" class="outgoing-tag">
          <span>{{ req.pseudo }}</span>
          <span class="opacity-55">@{{ req.profileCode }}</span>
          <button type="button" class="outgoing-x" :title="t('common.cancel')" @click="cancelOrDecline(req.friendshipId)">
            <v-icon size="13">mdi-close</v-icon>
          </button>
        </span>
      </div>
    </div>

    <!-- Confirm Remove Dialog -->
    <v-dialog v-model="removeDialog" max-width="400">
      <v-card class="rounded-xl pa-5">
        <div class="text-subtitle-1 font-weight-bold mb-2">{{ t('friends.removeConfirmTitle') }}</div>
        <div class="text-body-2 opacity-75 mb-5">
          {{ t('friends.removeConfirmText', { name: friendToRemove?.pseudo || '' }) }}
        </div>
        <div class="d-flex justify-end ga-2">
          <v-btn variant="text" rounded="pill" class="text-none" @click="removeDialog = false">
            {{ t('common.cancel') }}
          </v-btn>
          <v-btn color="error" variant="flat" rounded="pill" class="text-none px-4" @click="confirmRemoveFriend">
            {{ t('friends.remove') }}
          </v-btn>
        </div>
      </v-card>
    </v-dialog>
  </v-card>
</template>

<style scoped>
.friends-header {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.friends-heading {
  font-size: 1.15rem;
  font-weight: 700;
  letter-spacing: -0.015em;
}

.friends-sub {
  font-size: 0.8rem;
  opacity: 0.58;
}

.friends-count-tag {
  font-size: 0.74rem;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
}

:root[data-theme='light'] .friends-count-tag {
  background: rgba(15, 23, 42, 0.07);
}

.friends-pending-tag {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(140, 82, 255, 0.2);
  color: #d8b4fe;
}

.friends-search-form {
  display: flex;
  gap: 10px;
  align-items: center;
}

@media (max-width: 520px) {
  .friends-search-form {
    flex-direction: column;
    align-items: stretch;
  }
}

.friends-input-box {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  height: 40px;
  padding: 0 13px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.1);
  transition: border-color 0.18s ease;
}

:root[data-theme='light'] .friends-input-box {
  background: rgba(15, 23, 42, 0.035);
  border-color: rgba(15, 23, 42, 0.12);
}

.friends-input-box:focus-within {
  border-color: rgba(140, 82, 255, 0.55);
}

.friends-at-prefix {
  font-weight: 700;
  opacity: 0.5;
  font-size: 0.9rem;
}

.friends-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  color: inherit;
  font-size: 0.88rem;
}

.friends-feedback {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 10px;
  font-size: 0.8rem;
  font-weight: 500;
}

.friends-feedback.is-success {
  background: rgba(16, 185, 129, 0.12);
  color: #34d399;
}

.friends-feedback.is-error {
  background: rgba(239, 68, 68, 0.12);
  color: #f87171;
}

.friends-group-label {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  opacity: 0.5;
  margin-bottom: 8px;
}

.friends-list-box {
  border: 1px solid rgba(255, 255, 255, 0.07);
  border-radius: 12px;
  overflow: hidden;
}

:root[data-theme='light'] .friends-list-box {
  border-color: rgba(15, 23, 42, 0.08);
}

.friend-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 14px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  transition: background 0.16s ease;
}

:root[data-theme='light'] .friend-row {
  border-bottom-color: rgba(15, 23, 42, 0.06);
}

.friend-row:last-child {
  border-bottom: none;
}

.friend-row.is-hoverable {
  cursor: pointer;
}

.friend-row.is-hoverable:hover {
  background: rgba(255, 255, 255, 0.035);
}

:root[data-theme='light'] .friend-row.is-hoverable:hover {
  background: rgba(15, 23, 42, 0.03);
}

.friend-row-main {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  flex: 1;
}

.friend-row-main.is-clickable {
  cursor: pointer;
}

.friend-monogram {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.78rem;
  font-weight: 700;
  flex-shrink: 0;
}

:root[data-theme='light'] .friend-monogram {
  background: rgba(15, 23, 42, 0.06);
  border-color: rgba(15, 23, 42, 0.1);
}

.friend-identity-line {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px;
}

.friend-name {
  font-size: 0.9rem;
  font-weight: 700;
}

.friend-handle {
  font-size: 0.76rem;
  opacity: 0.52;
}

.friend-stats-line {
  font-size: 0.75rem;
  opacity: 0.6;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  margin-top: 1px;
  font-variant-numeric: tabular-nums;
}

.dot-sep {
  opacity: 0.45;
}

.friend-compat {
  font-weight: 600;
  opacity: 1;
}

.friend-row-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.friend-status-muted {
  font-size: 0.76rem;
  opacity: 0.55;
}

.friend-remove-btn {
  opacity: 0.4;
}

.friend-row:hover .friend-remove-btn {
  opacity: 0.85;
}

.friends-empty-text {
  font-size: 0.84rem;
  opacity: 0.58;
}

.outgoing-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.outgoing-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 0.76rem;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .outgoing-tag {
  background: rgba(15, 23, 42, 0.04);
  border-color: rgba(15, 23, 42, 0.08);
}

.outgoing-x {
  background: transparent;
  border: none;
  color: inherit;
  opacity: 0.55;
  cursor: pointer;
  display: inline-flex;
  padding: 1px;
}

.outgoing-x:hover {
  opacity: 1;
}
</style>
