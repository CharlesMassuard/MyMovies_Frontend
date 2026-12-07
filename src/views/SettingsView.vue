<script setup>
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useNotificationStore } from '../stores/notifications';
import apiClient from '../api/client';
import { languagePreference, setLanguagePreference } from '../i18n';
import { themePreference, setThemePreference } from '../plugins/vuetify';
import { holidayPreference, setHolidayPreference } from '../utils/holidayTheme';

const router = useRouter();
const authStore = useAuthStore();
const notifStore = useNotificationStore();
const { t } = useI18n();

const languageSelection = ref(languagePreference());
const languageOptions = computed(() => [
  { title: t('language.auto'), value: 'auto' },
  { title: t('language.french'), value: 'fr' },
  { title: t('language.english'), value: 'en' }
]);

const updateLanguage = (value) => {
  languageSelection.value = value;
  setLanguagePreference(value);
};

const themeSelection = ref(themePreference());
const themeOptions = computed(() => [
  { title: t('theme.system'), value: 'system', icon: 'mdi-laptop' },
  { title: t('theme.light'), value: 'light', icon: 'mdi-white-balance-sunny' },
  { title: t('theme.dark'), value: 'dark', icon: 'mdi-weather-night' }
]);

const updateTheme = (value) => {
  themeSelection.value = value;
  setThemePreference(value);
};

const holidayOptions = computed(() => [
  { title: t('settings.holidayAuto'), value: 'auto', icon: 'mdi-calendar-star' },
  { title: t('settings.holidayChristmas'), value: 'on', icon: 'mdi-snowflake' },
  { title: t('settings.holidayOff'), value: 'off', icon: 'mdi-circle-off-outline' }
]);

const updateHolidayTheme = (value) => {
  setHolidayPreference(value);
};

const changeWatchlistVisibilityOnMainPage = (value) => {
  authStore.setShowWatchlistOnMainPage(value);
};

const supportsBrowserNotifs = typeof Notification !== 'undefined';

// Secure Account Deletion Dialog (requires typing username)
const deleteDialog = ref(false);
const deleteConfirmInput = ref('');
const deleteLoading = ref(false);
const deleteError = ref('');

const expectedConfirmText = computed(() => authStore.user?.pseudo || 'SUPPRIMER');
const canConfirmDelete = computed(
  () => deleteConfirmInput.value.trim() === expectedConfirmText.value
);

const openDeleteDialog = () => {
  deleteConfirmInput.value = '';
  deleteError.value = '';
  deleteDialog.value = true;
};

const confirmDeleteUser = async () => {
  if (!canConfirmDelete.value) return;
  deleteLoading.value = true;
  deleteError.value = '';
  try {
    await apiClient.delete('/auth/delete');
    authStore.logout();
    notifStore.clear();
    deleteDialog.value = false;
    router.push('/');
  } catch (error) {
    console.error('Erreur lors de la suppression du compte :', error);
    deleteError.value = t('errors.generic');
  } finally {
    deleteLoading.value = false;
  }
};
</script>

<template>
  <v-container class="settings-container py-8 py-md-12">
    <!-- Header -->
    <div class="d-flex flex-column flex-sm-row align-start align-sm-center justify-space-between ga-4 mb-8">
      <div>
        <h1 class="text-h4 font-weight-bold d-flex align-center ga-3 mb-1">
          <div class="header-icon">
            <v-icon color="#8C52FF" size="24">mdi-cog-outline</v-icon>
          </div>
          {{ $t('profile.settings') }}
        </h1>
        <p class="text-body-2 opacity-70 mb-0">{{ $t('settings.subtitle') }}</p>
      </div>

      <v-btn
        variant="tonal"
        color="#8C52FF"
        rounded="pill"
        prepend-icon="mdi-account-outline"
        class="text-none font-weight-semibold px-5"
        @click="router.push('/profil')"
      >
        {{ $t('header.profile') }}
      </v-btn>
    </div>

    <v-row>
      <!-- Appearance & Language -->
      <v-col cols="12" md="6">
        <v-card class="settings-card rounded-xl pa-6 h-100" elevation="0">
          <div class="d-flex align-center ga-3 mb-6">
            <div class="section-icon">
              <v-icon size="20" color="#8C52FF">mdi-palette-outline</v-icon>
            </div>
            <h2 class="text-h6 font-weight-bold">{{ $t('settings.appearanceLanguage') }}</h2>
          </div>

          <div class="mb-6">
            <v-select
              v-model="languageSelection"
              :items="languageOptions"
              item-title="title"
              item-value="value"
              :label="$t('language.label')"
              :hint="$t('profile.languageHelp')"
              persistent-hint
              variant="outlined"
              density="comfortable"
              rounded="lg"
              @update:model-value="updateLanguage"
            />
          </div>

          <div>
            <div class="text-caption font-weight-medium opacity-75 mb-2">{{ $t('theme.label') }}</div>
            <div class="theme-grid">
              <button
                v-for="opt in themeOptions"
                :key="opt.value"
                type="button"
                class="theme-option"
                :class="{ 'theme-option-active': themeSelection === opt.value }"
                @click="updateTheme(opt.value)"
              >
                <v-icon size="18" class="mb-1">{{ opt.icon }}</v-icon>
                <span class="text-caption font-weight-semibold">{{ opt.title }}</span>
              </button>
            </div>
            <div class="text-caption opacity-60 mt-2">{{ $t('profile.themeHelp') }}</div>
          </div>

          <v-divider class="my-5 opacity-10" />

          <div>
            <div class="text-caption font-weight-medium opacity-75 mb-2">{{ $t('settings.holidayLabel') }}</div>
            <div class="theme-grid">
              <button
                v-for="opt in holidayOptions"
                :key="opt.value"
                type="button"
                class="theme-option"
                :class="{ 'theme-option-active': holidayPreference === opt.value }"
                @click="updateHolidayTheme(opt.value)"
              >
                <v-icon size="18" class="mb-1">{{ opt.icon }}</v-icon>
                <span class="text-caption font-weight-semibold">{{ opt.title }}</span>
              </button>
            </div>
            <div class="text-caption opacity-60 mt-2">{{ $t('settings.holidayHelp') }}</div>
          </div>
        </v-card>
      </v-col>

      <!-- Display & Notifications -->
      <v-col cols="12" md="6" class="d-flex flex-column ga-6">
        <v-card class="settings-card rounded-xl pa-6" elevation="0">
          <div class="d-flex align-center ga-3 mb-5">
            <div class="section-icon">
              <v-icon size="20" color="#8C52FF">mdi-tune-variant</v-icon>
            </div>
            <h2 class="text-h6 font-weight-bold">{{ $t('settings.experience') }}</h2>
          </div>

          <div class="d-flex align-center justify-space-between ga-4 py-2">
            <span class="text-body-2 font-weight-medium">{{ $t('profile.showMyWatchlist') }}</span>
            <v-switch
              v-model="authStore.showWatchlistOnMainPage"
              color="#8C52FF"
              hide-details
              inset
              @update:model-value="changeWatchlistVisibilityOnMainPage"
            />
          </div>

          <v-divider v-if="supportsBrowserNotifs" class="my-3 opacity-10" />

          <div v-if="supportsBrowserNotifs" class="d-flex align-center justify-space-between ga-4 py-2">
            <div>
              <div class="text-body-2 font-weight-medium">{{ $t('notifications.browserAlerts') }}</div>
              <div class="text-caption opacity-65">{{ $t('settings.browserAlertsDesc') }}</div>
            </div>
            <v-btn
              size="small"
              :color="notifStore.browserNotifsEnabled ? 'success' : '#8C52FF'"
              :variant="notifStore.browserNotifsEnabled ? 'flat' : 'tonal'"
              rounded="pill"
              class="text-none font-weight-semibold flex-shrink-0"
              @click="notifStore.toggleBrowserNotifications()"
            >
              {{ notifStore.browserNotifsEnabled ? $t('notifications.enabled') : $t('notifications.enable') }}
            </v-btn>
          </div>
        </v-card>

        <!-- Danger Zone -->
        <v-card class="settings-card danger-card rounded-xl pa-6" elevation="0">
          <div class="d-flex flex-column flex-sm-row align-start align-sm-center justify-space-between ga-4">
            <div>
              <h3 class="text-subtitle-1 font-weight-bold text-error mb-1">
                {{ $t('profile.dangerZone') }}
              </h3>
              <p class="text-caption opacity-75 mb-0">
                {{ $t('media.deleteAccountQuestion') }}
              </p>
            </div>
            <v-btn
              color="error"
              variant="tonal"
              rounded="pill"
              prepend-icon="mdi-delete-outline"
              class="text-none font-weight-semibold flex-shrink-0"
              @click="openDeleteDialog"
            >
              {{ $t('profile.deleteAccount') }}
            </v-btn>
          </div>
        </v-card>
      </v-col>
    </v-row>

    <!-- Secure Account Deletion Dialog -->
    <v-dialog v-model="deleteDialog" max-width="460">
      <v-card class="pa-6 rounded-xl">
        <div class="d-flex align-center ga-3 mb-3">
          <v-icon color="error" size="26">mdi-alert-circle-outline</v-icon>
          <h3 class="text-h6 font-weight-bold text-error">{{ $t('media.deleteAccount') }}</h3>
        </div>

        <p class="text-body-2 opacity-85 mb-4">
          {{ $t('media.deleteAccountQuestion') }}
        </p>

        <p class="text-body-2 mb-3">
          {{ $t('settings.deleteTypeConfirm') }}
          <strong class="text-error">{{ expectedConfirmText }}</strong>
        </p>

        <v-alert v-if="deleteError" type="error" variant="tonal" density="compact" class="mb-4">
          {{ deleteError }}
        </v-alert>

        <v-text-field
          v-model="deleteConfirmInput"
          :placeholder="expectedConfirmText"
          variant="outlined"
          rounded="lg"
          density="comfortable"
          autocomplete="off"
          @keydown.enter.prevent="confirmDeleteUser"
        />

        <v-card-actions class="px-0 pt-2">
          <v-spacer />
          <v-btn variant="text" rounded="pill" @click="deleteDialog = false">
            {{ $t('common.cancel') }}
          </v-btn>
          <v-btn
            color="error"
            variant="flat"
            rounded="pill"
            class="px-5 font-weight-bold"
            :disabled="!canConfirmDelete"
            :loading="deleteLoading"
            @click="confirmDeleteUser"
          >
            {{ $t('common.delete') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>

<style scoped>
.settings-container {
  max-width: 1120px;
}

.header-icon,
.section-icon {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: rgba(140, 82, 255, 0.14);
  display: flex;
  align-items: center;
  justify-content: center;
}

.settings-card {
  background: var(--app-surface);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .settings-card {
  border-color: rgba(0, 0, 0, 0.08);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.04) !important;
}

.danger-card {
  border-color: rgba(239, 68, 68, 0.28);
}

.theme-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.theme-option {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 12px 8px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: inherit;
  cursor: pointer;
  transition: all 0.2s ease;
}

:root[data-theme='light'] .theme-option {
  background: rgba(0, 0, 0, 0.03);
  border-color: rgba(0, 0, 0, 0.1);
}

.theme-option:hover {
  border-color: rgba(140, 82, 255, 0.5);
}

.theme-option-active {
  background: rgba(140, 82, 255, 0.15) !important;
  border-color: #8C52FF !important;
  color: #b794ff;
}

:root[data-theme='light'] .theme-option-active {
  color: #6b21a8;
}
</style>
