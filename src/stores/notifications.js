import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import apiClient from '../api/client';

const BROWSER_NOTIF_KEY = 'mymovies-browser-notifs-enabled';
const SHOWN_BROWSER_KEY = 'mymovies-shown-browser-notifs';

export const useNotificationStore = defineStore('notifications', () => {
  const notifications = ref([]);
  const loading = ref(false);
  const loaded = ref(false);

  const loadSet = (key) => {
    try {
      const arr = JSON.parse(localStorage.getItem(key) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch {
      return new Set();
    }
  };

  const browserNotifsEnabled = ref(localStorage.getItem(BROWSER_NOTIF_KEY) === 'true');

  const unreadCount = computed(() =>
    notifications.value.filter(n => !n.read).length
  );

  const watchlistNotifications = computed(() =>
    notifications.value.filter(n => n.showInWatchlist)
  );

  const isRead = (id) => {
    const found = notifications.value.find(n => n.id === id);
    return Boolean(found?.read);
  };

  const markAsRead = async (id) => {
    const target = notifications.value.find(n => n.id === id);
    if (!target || target.read) return;
    target.read = true;
    try {
      await apiClient.post('/user/notifications/read', { ids: [id] });
    } catch (e) {
      console.error('Error marking notification as read:', e);
    }
  };

  const markAllAsRead = async () => {
    const unreadIds = notifications.value.filter(n => !n.read).map(n => n.id);
    if (unreadIds.length === 0) return;
    notifications.value.forEach(n => {
      n.read = true;
    });
    try {
      await apiClient.post('/user/notifications/read', { ids: unreadIds });
    } catch (e) {
      console.error('Error marking all notifications as read:', e);
    }
  };

  const dismissNotification = async (id) => {
    notifications.value = notifications.value.filter(n => n.id !== id);
    try {
      await apiClient.post('/user/notifications/dismiss', { ids: [id] });
    } catch (e) {
      console.error('Error dismissing notification:', e);
    }
  };

  const dismissAll = async () => {
    const ids = notifications.value.map(n => n.id);
    if (ids.length === 0) return;
    notifications.value = [];
    try {
      await apiClient.post('/user/notifications/dismiss', { ids });
    } catch (e) {
      console.error('Error dismissing all notifications:', e);
    }
  };

  const triggerLocalBrowserNotifications = async (items) => {
    if (!browserNotifsEnabled.value || typeof Notification === 'undefined' || Notification.permission !== 'granted') {
      return;
    }
    const shown = loadSet(SHOWN_BROWSER_KEY);
    const freshUnread = items.filter(n => !n.read && !shown.has(n.id)).slice(0, 3);
    if (freshUnread.length === 0) return;

    const swReg = 'serviceWorker' in navigator
      ? await navigator.serviceWorker.ready.catch(() => null)
      : null;

    for (const n of freshUnread) {
      const targetUrl = n.type === 'FRIEND_REQUEST'
        ? '/profil#friends'
        : n.type === 'FRIEND_ACCEPTED' && n.profileCode
        ? `/u/${n.profileCode}`
        : n.mediaId && n.mediaType
        ? `/${n.mediaType}/${n.mediaId}`
        : n.personId
        ? `/person/${n.personId}`
        : '/';
      const options = {
        body: n.subtitle || '',
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        data: { url: targetUrl }
      };
      try {
        // iOS PWA requires ServiceWorkerRegistration.showNotification()
        if (swReg && typeof swReg.showNotification === 'function') {
          await swReg.showNotification(`MyMovies · ${n.title}`, options);
        } else {
          new Notification(`MyMovies · ${n.title}`, options);
        }
        shown.add(n.id);
      } catch {
        // Ignore browser notification errors
      }
    }
    localStorage.setItem(SHOWN_BROWSER_KEY, JSON.stringify(Array.from(shown)));
  };

  const toggleBrowserNotifications = async () => {
    if (typeof Notification === 'undefined') return false;
    if (browserNotifsEnabled.value) {
      browserNotifsEnabled.value = false;
      localStorage.setItem(BROWSER_NOTIF_KEY, 'false');
      return false;
    }
    const permission = Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission();
    if (permission === 'granted') {
      browserNotifsEnabled.value = true;
      localStorage.setItem(BROWSER_NOTIF_KEY, 'true');
      return true;
    }
    return false;
  };

  const fetchNotifications = async (force = false) => {
    if (!localStorage.getItem('user_token')) {
      notifications.value = [];
      return;
    }
    if (loaded.value && !force) return;
    loading.value = true;
    try {
      const res = await apiClient.get('/user/notifications');
      notifications.value = Array.isArray(res.data) ? res.data : [];
      loaded.value = true;
      triggerLocalBrowserNotifications(notifications.value);
    } catch (e) {
      console.error('Error fetching notifications:', e);
    } finally {
      loading.value = false;
    }
  };

  const clear = () => {
    notifications.value = [];
    loaded.value = false;
  };

  return {
    notifications,
    loading,
    loaded,
    unreadCount,
    watchlistNotifications,
    browserNotifsEnabled,
    isRead,
    markAsRead,
    markAllAsRead,
    dismissNotification,
    dismissAll,
    toggleBrowserNotifications,
    fetchNotifications,
    clear
  };
});
