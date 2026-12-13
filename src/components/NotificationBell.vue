<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useNotificationStore } from '../stores/notifications';
import apiClient from '../api/client';
import noPoster from '../assets/noPosterAvailable.webp';

const router = useRouter();
const { t } = useI18n();
const notifStore = useNotificationStore();

const isOpen = ref(false);
const wrapperRef = ref(null);
const supportsBrowserNotifs = typeof Notification !== 'undefined';

const handleClickOutside = (e) => {
  if (wrapperRef.value && !wrapperRef.value.contains(e.target)) {
    isOpen.value = false;
  }
};

onMounted(() => {
  document.addEventListener('mousedown', handleClickOutside);
  notifStore.fetchNotifications();
});

onUnmounted(() => {
  document.removeEventListener('mousedown', handleClickOutside);
});

const togglePanel = () => {
  isOpen.value = !isOpen.value;
  if (isOpen.value) {
    notifStore.fetchNotifications(true);
  }
};

const getTypeMeta = (item) => {
  switch (item.type) {
    case 'FRIEND_REQUEST':
      return { label: t('notifications.friendRequest'), color: '#8C52FF', icon: 'mdi-account-plus' };
    case 'FRIEND_ACCEPTED':
      return { label: t('notifications.friendAccepted'), color: '#22c55e', icon: 'mdi-account-check' };
    case 'NEW_SEASON':
      return { label: t('home.newSeason'), color: '#FF528C', icon: 'mdi-star-four-points' };
    case 'NEW_EPISODE':
      return { label: t('home.newEpisode'), color: '#FF528C', icon: 'mdi-star-four-points' };
    case 'WORK_RELEASED':
      return { label: t('notifications.workReleased'), color: '#22c55e', icon: 'mdi-movie-open-check-outline' };
    case 'FAVORITE_PERSON_RELEASE':
      return { label: t('notifications.favRelease'), color: '#8C52FF', icon: 'mdi-heart' };
    case 'FAVORITE_PERSON_UPCOMING':
      return { label: t('notifications.favUpcoming'), color: '#3b82f6', icon: 'mdi-calendar-star' };
    case 'MEDIA_UPDATE':
    default:
      return { label: t('notifications.mediaUpdate'), color: '#f59e0b', icon: 'mdi-update' };
  }
};

const isFriendNotif = (item) => item.type === 'FRIEND_REQUEST' || item.type === 'FRIEND_ACCEPTED';

const getInitials = (name) => (name ? name.trim().slice(0, 2).toUpperCase() : '?');

const getNotifSubtitle = (item) => {
  if (item.type === 'FRIEND_REQUEST') {
    return t('notifications.friendRequestText', { handle: item.subtitle || '' });
  }
  if (item.type === 'FRIEND_ACCEPTED') {
    return t('notifications.friendAcceptedText', { handle: item.subtitle || '' });
  }
  return item.subtitle || '';
};

const busyFriendId = ref(null);

const acceptFriendFromNotif = async (item) => {
  if (!item.friendshipId || busyFriendId.value) return;
  busyFriendId.value = item.friendshipId;
  try {
    await apiClient.post(`/user/friends/${item.friendshipId}/accept`);
    await notifStore.fetchNotifications(true);
  } catch (err) {
    console.error('Error accepting friend request from notification:', err);
  } finally {
    busyFriendId.value = null;
  }
};

const openNotification = (item) => {
  notifStore.markAsRead(item.id);
  isOpen.value = false;
  if (item.type === 'FRIEND_REQUEST') {
    router.push('/profil#friends');
  } else if (item.type === 'FRIEND_ACCEPTED' && item.profileCode) {
    router.push(`/u/${item.profileCode}`);
  } else if (item.mediaId && item.mediaType) {
    router.push(`/${item.mediaType}/${item.mediaId}`);
  } else if (item.personId) {
    router.push(`/person/${item.personId}`);
  }
};
</script>

<template>
  <div ref="wrapperRef" class="notif-wrapper">
    <button type="button" class="bell-btn" @click="togglePanel" :aria-label="$t('notifications.title')">
      <v-icon size="20">mdi-bell-outline</v-icon>
      <span v-if="notifStore.unreadCount > 0" class="unread-badge">
        {{ notifStore.unreadCount > 9 ? '9+' : notifStore.unreadCount }}
      </span>
    </button>

    <transition name="notif-fade">
      <div v-if="isOpen" class="notif-panel">
        <div class="notif-header">
          <div class="d-flex align-center ga-2">
            <span class="font-weight-bold text-subtitle-2">{{ $t('notifications.title') }}</span>
            <span v-if="notifStore.unreadCount > 0" class="count-pill">{{ notifStore.unreadCount }}</span>
          </div>
          <div class="d-flex align-center ga-1">
            <v-btn
              v-if="notifStore.unreadCount > 0"
              variant="text"
              size="x-small"
              color="#8C52FF"
              class="text-none font-weight-semibold"
              @click="notifStore.markAllAsRead()"
            >
              {{ $t('notifications.markAllRead') }}
            </v-btn>
            <v-btn
              v-if="notifStore.notifications.length > 0"
              variant="text"
              size="x-small"
              color="error"
              class="text-none font-weight-semibold"
              @click="notifStore.dismissAll()"
            >
              {{ $t('notifications.clearAll') }}
            </v-btn>
          </div>
        </div>

        <!-- Optional Browser Notification Toggle -->
        <div v-if="supportsBrowserNotifs" class="browser-notif-bar">
          <span class="text-caption opacity-75 d-flex align-center ga-1">
            <v-icon size="14">mdi-bell-ring-outline</v-icon>
            {{ $t('notifications.browserAlerts') }}
          </span>
          <v-btn
            size="x-small"
            :color="notifStore.browserNotifsEnabled ? 'success' : '#8C52FF'"
            :variant="notifStore.browserNotifsEnabled ? 'flat' : 'tonal'"
            rounded="pill"
            class="text-none font-weight-semibold"
            @click="notifStore.toggleBrowserNotifications()"
          >
            {{ notifStore.browserNotifsEnabled ? $t('notifications.enabled') : $t('notifications.enable') }}
          </v-btn>
        </div>

        <div v-if="notifStore.loading && notifStore.notifications.length === 0" class="notif-empty">
          <v-progress-circular indeterminate size="22" width="2" color="#8C52FF" />
        </div>

        <div v-else-if="notifStore.notifications.length === 0" class="notif-empty">
          <v-icon size="32" class="opacity-45 mb-2">mdi-bell-sleep-outline</v-icon>
          <span class="text-caption opacity-65">{{ $t('notifications.empty') }}</span>
        </div>

        <div v-else class="notif-list">
          <div
            v-for="item in notifStore.notifications"
            :key="item.id"
            class="notif-row"
            :class="{ 'notif-unread': !item.read }"
            @click="openNotification(item)"
          >
            <div v-if="isFriendNotif(item)" class="notif-avatar">
              {{ getInitials(item.title) }}
            </div>
            <img
              v-else
              :src="item.posterPath ? `https://image.tmdb.org/t/p/w92${item.posterPath}` : noPoster"
              :alt="item.title"
              class="notif-poster"
            />
            <div class="notif-body">
              <div class="d-flex align-center ga-1 mb-1">
                <span class="notif-type-pill" :style="{ backgroundColor: getTypeMeta(item).color }">
                  <v-icon size="10" class="mr-1">{{ getTypeMeta(item).icon }}</v-icon>
                  {{ getTypeMeta(item).label }}
                </span>
                <span v-if="item.date" class="notif-date">{{ item.date }}</span>
              </div>
              <div class="notif-title">{{ item.title }}</div>
              <div v-if="getNotifSubtitle(item)" class="notif-sub">{{ getNotifSubtitle(item) }}</div>
              <div v-if="item.type === 'FRIEND_REQUEST' && item.friendshipId" class="mt-2">
                <v-btn
                  size="x-small"
                  color="#8C52FF"
                  variant="flat"
                  rounded="pill"
                  class="text-none font-weight-semibold px-3"
                  :loading="busyFriendId === item.friendshipId"
                  @click.stop="acceptFriendFromNotif(item)"
                >
                  {{ $t('friends.accept') }}
                </v-btn>
              </div>
            </div>
            <div class="d-flex align-center ga-1 flex-shrink-0">
              <span v-if="!item.read" class="unread-dot"></span>
              <button
                type="button"
                class="dismiss-btn"
                :aria-label="$t('notifications.deleteOne')"
                @click.stop="notifStore.dismissNotification(item.id)"
              >
                <v-icon size="15">mdi-close</v-icon>
              </button>
            </div>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
.notif-wrapper {
  position: relative;
}

.bell-btn {
  position: relative;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.1);
  color: inherit;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.2s ease;
}

.bell-btn:hover {
  background: rgba(255, 255, 255, 0.18);
}

:root[data-theme='light'] .bell-btn {
  background: rgba(0, 0, 0, 0.05);
  border-color: rgba(0, 0, 0, 0.1);
}

.unread-badge {
  position: absolute;
  top: -3px;
  right: -3px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: #FF528C;
  color: #ffffff;
  font-size: 0.65rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(255, 82, 140, 0.5);
}

.notif-panel {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  width: 360px;
  max-width: calc(100vw - 24px);
  background: rgba(20, 22, 30, 0.96);
  backdrop-filter: blur(22px);
  -webkit-backdrop-filter: blur(22px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 18px;
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.55);
  overflow: hidden;
  z-index: 1150;
  color: #f5f5f7;
}

:root[data-theme='light'] .notif-panel {
  background: rgba(255, 255, 255, 0.97);
  border-color: rgba(0, 0, 0, 0.1);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.14);
  color: #1f2937;
}

.notif-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .notif-header {
  border-bottom-color: rgba(0, 0, 0, 0.08);
}

.count-pill {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(140, 82, 255, 0.22);
  color: #c4a7ff;
}

.browser-notif-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 14px;
  background: rgba(140, 82, 255, 0.08);
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.notif-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32px 16px;
}

.notif-list {
  max-height: min(400px, calc(100vh - var(--header-total-height, 68px) - var(--safe-bottom, 0px) - 140px));
  overflow-y: auto;
  padding: 6px;
}

.notif-row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 9px 10px;
  border: none;
  background: transparent;
  border-radius: 12px;
  cursor: pointer;
  text-align: left;
  color: inherit;
  transition: background 0.15s ease;
}

.notif-row:hover {
  background: rgba(140, 82, 255, 0.14);
}

.notif-unread {
  background: rgba(140, 82, 255, 0.07);
}

.notif-poster {
  width: 38px;
  height: 56px;
  object-fit: cover;
  border-radius: 6px;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.06);
}

.notif-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: linear-gradient(135deg, #8C52FF, #5b21b6);
  color: #ffffff;
  font-size: 0.85rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.notif-body {
  flex: 1;
  min-width: 0;
}

.notif-type-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 0.64rem;
  font-weight: 700;
  color: #ffffff;
}

.notif-date {
  font-size: 0.68rem;
  opacity: 0.55;
  margin-left: auto;
}

.notif-title {
  font-size: 0.88rem;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.notif-sub {
  font-size: 0.76rem;
  opacity: 0.7;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.unread-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #8C52FF;
  flex-shrink: 0;
}

.dismiss-btn {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: inherit;
  opacity: 0.45;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: opacity 0.15s ease, background 0.15s ease;
}

.dismiss-btn:hover {
  opacity: 1;
  background: rgba(239, 68, 68, 0.18);
  color: #f87171;
}

.notif-fade-enter-active,
.notif-fade-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}

.notif-fade-enter-from,
.notif-fade-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
