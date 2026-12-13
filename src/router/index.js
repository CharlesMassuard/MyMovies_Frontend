import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { updatePageMeta, updateCanonical } from '../utils/seo';
import MainView from '../views/MainView.vue';

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('../views/LoginView.vue'),
    alias: ['/register'],
    meta: { public: true }
  },
  {
    path: '/',
    name: 'main',
    component: MainView,
    meta: { public: true, transparentHeader: true }
  },
  {
    path: '/explore',
    name: 'explore',
    component: () => import('../views/ExploreView.vue'),
    meta: { public: true }
  },
  {
    path: '/search',
    name: 'search',
    component: () => import('../views/SearchView.vue'),
    meta: { public: true }
  },
  {
    path: '/movie/:id',
    name: 'movieDetails',
    component: () => import('../views/MovieDetailsView.vue'),
    meta: { public: true, transparentHeader: true }
  },
  {
    path: '/serie/:id',
    name: 'serieDetails',
    component: () => import('../views/SerieDetailsView.vue'),
    meta: { public: true, transparentHeader: true }
  },
  {
    path: '/person/:id',
    name: 'personDetails',
    alias: ['/director/:id'],
    component: () => import('../views/PersonDetails.vue'),
    meta: { public: true, transparentHeader: true }
  },
  {
    path: '/library',
    name: 'library',
    component: () => import('../views/LibraryView.vue'),
    meta: { public: false }
  },
  {
    path: '/calendar',
    name: 'calendar',
    component: () => import('../views/CalendarView.vue'),
    meta: { public: false }
  },
  {
    path: '/profil',
    name: 'profil',
    component: () => import('../views/ProfilView.vue'),
    meta: { public: false }
  },
  {
    path: '/u/:code',
    name: 'publicProfile',
    component: () => import('../views/PublicProfileView.vue'),
    meta: { public: true }
  },
  {
    path: '/settings',
    name: 'settings',
    component: () => import('../views/SettingsView.vue'),
    meta: { public: false }
  },
  {
    path: '/legal-notice',
    name: 'legalNotice',
    component: () => import('../views/LegalNoticeView.vue'),
    meta: { public: true }
  },
  {
    path: '/privacy-policy',
    name: 'privacyPolicy',
    component: () => import('../views/PrivacyPolicyView.vue'),
    meta: { public: true }
  },
  {
    path: '/forgot-password',
    name: 'forgotPassword',
    component: () => import('../views/ForgotPasswordView.vue'),
    meta: { public: true, hideHeader: true, hideFooter: true }
  },
  {
    path: '/reset-password',
    name: 'resetPassword',
    component: () => import('../views/ResetPasswordView.vue'),
    meta: { public: true, hideHeader: true, hideFooter: true }
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'notFound',
    component: () => import('../views/NotFoundView.vue'),
    meta: { public: true, hideHeader: true, hideFooter: true }
  }
];

// --- Scroll position manager (exact per-history-entry restoration even with async content) ---
const SCROLL_STORAGE_KEY = 'mymovies-scroll-positions';
const MAX_SAVED_SCROLLS = 80;

const loadScrollMap = () => {
  try {
    const raw = sessionStorage.getItem(SCROLL_STORAGE_KEY);
    if (!raw) return new Map();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Map(parsed) : new Map();
  } catch {
    return new Map();
  }
};

const scrollPositions = typeof window !== 'undefined' ? loadScrollMap() : new Map();
let activeHistoryKey = null;
let isNavigating = false;
let isRestoringScroll = false;
let cancelActiveRestore = null;

const getCurrentHistoryKey = (fullPath) => {
  const pos = typeof window !== 'undefined' && window.history?.state?.position != null
    ? window.history.state.position
    : 0;
  return `${pos}:${fullPath}`;
};

const persistScrollMap = () => {
  try {
    while (scrollPositions.size > MAX_SAVED_SCROLLS) {
      const firstKey = scrollPositions.keys().next().value;
      scrollPositions.delete(firstKey);
    }
    sessionStorage.setItem(SCROLL_STORAGE_KEY, JSON.stringify(Array.from(scrollPositions.entries())));
  } catch {
    // Ignore storage quota errors
  }
};

const recordActiveScroll = () => {
  if (typeof window === 'undefined' || !activeHistoryKey || isRestoringScroll || isNavigating) return;
  scrollPositions.set(activeHistoryKey, {
    top: Math.round(window.scrollY || 0),
    left: Math.round(window.scrollX || 0)
  });
};

if (typeof window !== 'undefined') {
  if ('scrollRestoration' in window.history) {
    window.history.scrollRestoration = 'manual';
  }
  let scrollRaf = null;
  window.addEventListener(
    'scroll',
    () => {
      if (isRestoringScroll || scrollRaf !== null) return;
      scrollRaf = window.requestAnimationFrame(() => {
        scrollRaf = null;
        recordActiveScroll();
      });
    },
    { passive: true }
  );
  window.addEventListener('pagehide', persistScrollMap);
}

const restoreScrollAsync = (targetTop, targetLeft = 0) => {
  if (cancelActiveRestore) {
    cancelActiveRestore();
    cancelActiveRestore = null;
  }
  if (typeof window === 'undefined') return;

  isRestoringScroll = true;
  let stopped = false;
  let reachedAt = 0;
  const startedAt = performance.now();
  const MAX_WAIT_MS = 2200;
  const SETTLE_MS = 350;

  let resizeObserver = null;
  let mutationObserver = null;
  let rafId = null;
  let timeoutId = null;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    isRestoringScroll = false;
    if (resizeObserver) resizeObserver.disconnect();
    if (mutationObserver) mutationObserver.disconnect();
    if (rafId !== null) window.cancelAnimationFrame(rafId);
    if (timeoutId !== null) window.clearTimeout(timeoutId);
    window.removeEventListener('wheel', stop);
    window.removeEventListener('touchstart', stop);
    window.removeEventListener('pointerdown', stop);
    window.removeEventListener('keydown', onKeyInterrupt);
    if (cancelActiveRestore === stop) cancelActiveRestore = null;
  };

  const onKeyInterrupt = (e) => {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) {
      stop();
    }
  };

  cancelActiveRestore = stop;
  window.addEventListener('wheel', stop, { passive: true });
  window.addEventListener('touchstart', stop, { passive: true });
  window.addEventListener('pointerdown', stop, { passive: true });
  window.addEventListener('keydown', onKeyInterrupt);

  const applyScroll = () => {
    if (stopped) return;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const clampedTop = Math.min(targetTop, maxScroll);
    window.scrollTo({ top: clampedTop, left: targetLeft, behavior: 'instant' });

    const now = performance.now();
    if (maxScroll >= targetTop - 4) {
      if (reachedAt === 0) reachedAt = now;
      if (now - reachedAt >= SETTLE_MS) {
        stop();
        return;
      }
    }
    if (now - startedAt >= MAX_WAIT_MS) {
      stop();
    }
  };

  const scheduleApply = () => {
    if (stopped || rafId !== null) return;
    rafId = window.requestAnimationFrame(() => {
      rafId = null;
      applyScroll();
    });
  };

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(scheduleApply);
    resizeObserver.observe(document.documentElement);
  }
  if (typeof MutationObserver !== 'undefined') {
    const appEl = document.getElementById('app') || document.body;
    mutationObserver = new MutationObserver(scheduleApply);
    mutationObserver.observe(appEl, { childList: true, subtree: true });
  }

  timeoutId = window.setTimeout(stop, MAX_WAIT_MS + 100);
  scheduleApply();
};

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    isNavigating = false;
    if (cancelActiveRestore) {
      cancelActiveRestore();
      cancelActiveRestore = null;
    }

    // Back / Forward navigation: restore exact saved scroll for that history entry
    if (savedPosition) {
      const key = getCurrentHistoryKey(to.fullPath);
      const exact = scrollPositions.get(key);
      const targetTop = exact ? exact.top : savedPosition.top || 0;
      const targetLeft = exact ? exact.left : savedPosition.left || 0;
      restoreScrollAsync(targetTop, targetLeft);
      return false;
    }

    // Anchor hash navigation
    if (to.hash) {
      return { el: to.hash, behavior: 'smooth', top: 80 };
    }

    // Forward navigation: always start cleanly at top (0%)
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
    return { top: 0, left: 0 };
  }
});

router.beforeEach((to, from, next) => {
  // Capture final scroll of the page we are leaving (activeHistoryKey still points to `from`)
  if (activeHistoryKey) {
    recordActiveScroll();
    persistScrollMap();
  }
  isNavigating = true;

  const authStore = useAuthStore();

  if (authStore.isAuthenticated && (to.path === '/login' || to.path === '/register')) {
    next('/');
  } else if (!to.meta.public && !authStore.isAuthenticated) {
    next('/login');
  } else {
    next();
  }
});

router.afterEach((to) => {
  activeHistoryKey = getCurrentHistoryKey(to.fullPath);

  const routeTitles = {
    main: null,
    explore: 'Explorer',
    search: 'Recherche',
    library: 'Ma Bibliothèque',
    calendar: 'Calendrier',
    profil: 'Mon Profil',
    settings: 'Paramètres',
    legalNotice: 'Mentions légales',
    privacyPolicy: 'Politique de confidentialité',
    login: 'Connexion',
    forgotPassword: 'Mot de passe oublié',
    resetPassword: 'Réinitialiser le mot de passe',
    notFound: 'Page introuvable'
  };
  if (to.name in routeTitles) {
    updatePageMeta({ title: routeTitles[to.name], url: `${window.location.origin}${to.path}` });
  } else {
    updateCanonical(`${window.location.origin}${to.path}`);
  }
});

export default router;
