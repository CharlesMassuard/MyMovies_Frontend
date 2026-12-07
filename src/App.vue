<template>
  <v-app>
    <MaintenanceView v-if="isMaintenance" />

    <template v-else>
      <HeaderView />
      <v-main :class="mainClasses">
        <router-view />
      </v-main>
      <BackToTop />
      <GlobalTooltip />
      <HolidayOverlay />
      <FooterView />
    </template>
  </v-app>
</template>

<script setup>
  import { computed, watch } from 'vue';
  import { useRoute } from 'vue-router';
  import HeaderView from './views/HeaderView.vue';
  import FooterView from './views/FooterView.vue';
  import MaintenanceView from './views/MaintenanceView.vue';
  import BackToTop from './components/BackToTop.vue';
  import GlobalTooltip from './components/GlobalTooltip.vue';
  import HolidayOverlay from './components/HolidayOverlay.vue';
  import { isHolidayActive } from './utils/holidayTheme';
  import { applyHolidayVuetifyColors } from './plugins/vuetify';

  watch(isHolidayActive, (active) => applyHolidayVuetifyColors(active), { immediate: true });

  const route = useRoute();
  const isMaintenance = import.meta.env.VITE_APP_MAINTENANCE === 'true';

  const hideHeader = computed(() => {
    return route.path === '/login' || route.path === '/register' || Boolean(route.meta.hideHeader);
  });

  const mainClasses = computed(() => ({
    'pa-0': true,
    'main-shell': true,
    'main-with-header-offset': !hideHeader.value && !route.meta.transparentHeader,
  }));
</script>

<style scoped>
.main-shell {
  min-height: 100vh;
  transition: none !important;
}

.main-with-header-offset {
  padding-top: var(--header-total-height, 68px) !important;
}
</style>
