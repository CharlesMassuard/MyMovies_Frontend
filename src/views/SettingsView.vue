<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useNotificationStore } from '../stores/notifications';
import apiClient from '../api/client';
import { getApiErrorMessage } from '../utils/apiError';
import { languagePreference, setLanguagePreference } from '../i18n';
import { themePreference, setThemePreference } from '../plugins/vuetify';
import { holidayPreference, setHolidayPreference } from '../utils/holidayTheme';

const router = useRouter();
const authStore = useAuthStore();
const notifStore = useNotificationStore();
const { t, locale } = useI18n();

// Feedback snackbar
const snackbar = ref(false);
const snackbarText = ref('');
const notify = (msg) => {
  snackbarText.value = msg;
  snackbar.value = true;
};

// Appearance & Language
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
const updateHolidayTheme = (value) => setHolidayPreference(value);
const changeWatchlistVisibilityOnMainPage = (value) => authStore.setShowWatchlistOnMainPage(value);
const supportsBrowserNotifs = typeof Notification !== 'undefined';

// Public Profile & Unique Username settings
const publicProfileEnabled = ref(false);
const savedUsername = ref('');
const canChangeUsername = ref(true);
const nextUsernameChangeAt = ref(null);
const profileSettingsLoading = ref(true);
const profileLinkCopied = ref(false);

const publicProfileUrl = computed(() => {
  const handle = (savedUsername.value || '').trim();
  return handle ? `${window.location.origin}/u/${handle}` : '';
});

const nextChangeFormatted = computed(() => {
  if (!nextUsernameChangeAt.value) return '';
  const d = new Date(nextUsernameChangeAt.value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(locale.value === 'en' ? 'en-US' : 'fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
});

const fetchProfileSettings = async () => {
  profileSettingsLoading.value = true;
  try {
    const res = await apiClient.get('/user/profile-settings');
    publicProfileEnabled.value = !!res.data?.publicProfile;
    savedUsername.value = res.data?.username || res.data?.profileCode || '';
    canChangeUsername.value = res.data?.canChangeUsername !== false;
    nextUsernameChangeAt.value = res.data?.nextUsernameChangeAt || null;
  } catch (err) {
    console.error('Error loading profile settings:', err);
  } finally {
    profileSettingsLoading.value = false;
  }
};

const togglePublicProfile = async () => {
  try {
    const res = await apiClient.put('/user/profile-settings', {
      publicProfile: publicProfileEnabled.value
    });
    publicProfileEnabled.value = !!res.data?.publicProfile;
    if (authStore.user) {
      authStore.setUser({ ...authStore.user, publicProfile: publicProfileEnabled.value });
    }
    notify(t('settings.publicProfileSaved'));
  } catch (err) {
    publicProfileEnabled.value = !publicProfileEnabled.value;
    console.error(err);
  }
};

const copyPublicProfileUrl = async () => {
  if (!publicProfileUrl.value) return;
  try {
    await navigator.clipboard.writeText(publicProfileUrl.value);
    profileLinkCopied.value = true;
    setTimeout(() => { profileLinkCopied.value = false; }, 2000);
  } catch {
    // ignore
  }
};

// Account & Identity dialogs
const dialogDisplayName = ref(false);
const dialogUsername = ref(false);
const dialogEmail = ref(false);
const dialogPass = ref(false);

const tempDisplayName = ref('');
const tempUsername = ref('');
const usernameStatus = ref('idle'); // 'idle' | 'checking' | 'available' | 'taken' | 'invalid'
const tempEmail = ref('');
const tempPass = ref('');
const tempPassConfirm = ref('');
const tempOldPass = ref('');
const dialogSaving = ref(false);
const dialogError = ref('');

const newPasswordRef = ref(null);
const newPasswordConfirmRef = ref(null);

const HANDLE_REGEX = /^[a-z0-9][a-z0-9_-]{2,29}$/;
let checkTimer = null;

watch(tempUsername, (val) => {
  clearTimeout(checkTimer);
  const cleaned = (val || '').trim().toLowerCase().replace(/^@/, '');
  if (!cleaned || cleaned === savedUsername.value.toLowerCase()) {
    usernameStatus.value = 'idle';
    return;
  }
  if (!HANDLE_REGEX.test(cleaned)) {
    usernameStatus.value = 'invalid';
    return;
  }
  usernameStatus.value = 'checking';
  checkTimer = setTimeout(async () => {
    try {
      const res = await apiClient.get('/auth/check-username', { params: { username: cleaned } });
      if ((tempUsername.value || '').trim().toLowerCase().replace(/^@/, '') === cleaned) {
        usernameStatus.value = res.data?.available ? 'available' : 'taken';
      }
    } catch {
      usernameStatus.value = 'idle';
    }
  }, 300);
});

const openDisplayNameDialog = () => {
  dialogError.value = '';
  tempDisplayName.value = authStore.user?.pseudo || '';
  dialogDisplayName.value = true;
};

const openUsernameDialog = () => {
  dialogError.value = '';
  tempUsername.value = savedUsername.value || '';
  usernameStatus.value = 'idle';
  dialogUsername.value = true;
};

const openEmailDialog = () => {
  dialogError.value = '';
  tempEmail.value = '';
  tempOldPass.value = '';
  dialogEmail.value = true;
};

const openPassDialog = () => {
  dialogError.value = '';
  tempOldPass.value = '';
  tempPass.value = '';
  tempPassConfirm.value = '';
  dialogPass.value = true;
};

const closeAccountDialogs = () => {
  dialogDisplayName.value = false;
  dialogUsername.value = false;
  dialogEmail.value = false;
  dialogPass.value = false;
  dialogError.value = '';
  tempOldPass.value = '';
  tempPass.value = '';
  tempPassConfirm.value = '';
};

const saveDisplayName = async () => {
  dialogError.value = '';
  const newPseudo = (tempDisplayName.value || '').trim();
  if (!newPseudo) {
    dialogError.value = t('profile.enterUsername');
    return;
  }
  dialogSaving.value = true;
  try {
    await apiClient.put('/auth/update/pseudo', { newPseudo });
    authStore.setUser({ ...authStore.user, pseudo: newPseudo });
    closeAccountDialogs();
    notify(t('settings.displayNameUpdated'));
  } catch (error) {
    dialogError.value = getApiErrorMessage(error, {
      network: t('auth.networkError'),
      generic: t('profile.updateError')
    });
  } finally {
    dialogSaving.value = false;
  }
};

const saveUsername = async () => {
  dialogError.value = '';
  const cleaned = (tempUsername.value || '').trim().toLowerCase().replace(/^@/, '');
  if (!HANDLE_REGEX.test(cleaned)) {
    dialogError.value = t('auth.handleInvalid');
    return;
  }
  if (cleaned === savedUsername.value.toLowerCase()) {
    closeAccountDialogs();
    return;
  }
  dialogSaving.value = true;
  try {
    const res = await apiClient.put('/user/profile-settings', { username: cleaned });
    savedUsername.value = res.data?.username || res.data?.profileCode || cleaned;
    canChangeUsername.value = res.data?.canChangeUsername !== false;
    nextUsernameChangeAt.value = res.data?.nextUsernameChangeAt || null;
    if (authStore.user) {
      authStore.setUser({
        ...authStore.user,
        profileCode: savedUsername.value,
        username: savedUsername.value
      });
    }
    closeAccountDialogs();
    notify(t('settings.usernameUpdated'));
  } catch (error) {
    const msg = error.response?.data?.message || error.response?.data;
    dialogError.value = typeof msg === 'string' && msg ? msg : t('profile.updateError');
  } finally {
    dialogSaving.value = false;
  }
};

const saveEmail = async () => {
  dialogError.value = '';
  const newMail = (tempEmail.value || '').trim();
  const currentPassword = (tempOldPass.value || '').trim();
  if (!newMail) {
    dialogError.value = t('profile.enterEmail');
    return;
  }
  if (!/.+@.+\..+/.test(newMail)) {
    dialogError.value = t('auth.invalidEmail');
    return;
  }
  dialogSaving.value = true;
  try {
    const response = await apiClient.put('/auth/update/mail', { newMail, currentPassword });
    const newToken = response.data.token;
    authStore.setUser({ ...authStore.user, mail: newMail });
    if (newToken) {
      localStorage.setItem('user_token', newToken);
      authStore.token = newToken;
    }
    closeAccountDialogs();
    notify(t('profile.emailUpdated'));
  } catch (error) {
    dialogError.value = getApiErrorMessage(error, {
      network: t('auth.networkError'),
      generic: t('profile.updateError')
    });
  } finally {
    dialogSaving.value = false;
  }
};

const savePass = async () => {
  dialogError.value = '';
  if (!tempOldPass.value || !tempPass.value) {
    dialogError.value = t('profile.fillAll');
    return;
  }
  if (tempPass.value !== tempPassConfirm.value) {
    dialogError.value = t('profile.passwordsMismatch');
    return;
  }
  if (tempPass.value.length < 6) {
    dialogError.value = t('profile.newPasswordLength');
    return;
  }
  dialogSaving.value = true;
  try {
    await apiClient.put('/auth/update/password', {
      oldPassword: tempOldPass.value,
      newPassword: tempPass.value
    });
    closeAccountDialogs();
    notify(t('profile.passwordUpdated'));
  } catch (error) {
    dialogError.value = getApiErrorMessage(error, {
      network: t('auth.networkError'),
      generic: t('profile.changePasswordError')
    });
  } finally {
    dialogSaving.value = false;
  }
};

// Secure Account Deletion Dialog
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

onMounted(fetchProfileSettings);
</script>

<template>
  <v-container class="settings-container py-8 py-md-10">
    <!-- Header -->
    <div class="d-flex flex-column flex-sm-row align-start align-sm-center justify-space-between ga-4 mb-8">
      <div>
        <h1 class="text-h4 font-weight-bold mb-1">{{ $t('profile.settings') }}</h1>
        <p class="text-body-2 opacity-65 mb-0">{{ $t('settings.subtitle') }}</p>
      </div>

      <v-btn
        variant="tonal"
        color="#8C52FF"
        rounded="pill"
        size="small"
        prepend-icon="mdi-account-outline"
        class="text-none font-weight-semibold px-5"
        @click="router.push('/profil')"
      >
        {{ $t('header.profile') }}
      </v-btn>
    </div>

    <v-row>
      <!-- Left Column: Account & Identity + Privacy -->
      <v-col cols="12" md="6" class="d-flex flex-column ga-6">
        <!-- Account & Identity -->
        <v-card class="settings-card rounded-xl pa-6" elevation="0">
          <h2 class="settings-card-title mb-4">{{ $t('settings.accountIdentity') }}</h2>

          <div class="account-rows">
            <!-- Display Name -->
            <div class="account-row">
              <div class="min-w-0">
                <div class="row-label">{{ $t('auth.displayName') }}</div>
                <div class="row-value">{{ authStore.user?.pseudo }}</div>
              </div>
              <v-btn
                variant="tonal"
                color="#8C52FF"
                rounded="pill"
                size="small"
                class="text-none font-weight-semibold flex-shrink-0"
                @click="openDisplayNameDialog"
              >
                {{ $t('profile.editBtn') }}
              </v-btn>
            </div>

            <!-- Unique Username -->
            <div class="account-row">
              <div class="min-w-0">
                <div class="row-label">{{ $t('auth.uniqueUsername') }}</div>
                <div class="row-value">
                  {{ profileSettingsLoading ? '…' : (savedUsername ? `@${savedUsername}` : '—') }}
                </div>
                <div v-if="!canChangeUsername && nextChangeFormatted" class="row-hint">
                  {{ $t('settings.usernameCooldown', { date: nextChangeFormatted }) }}
                </div>
                <div v-else class="row-hint">{{ $t('settings.usernameRateLimitHint') }}</div>
              </div>
              <v-btn
                variant="tonal"
                color="#8C52FF"
                rounded="pill"
                size="small"
                class="text-none font-weight-semibold flex-shrink-0"
                :disabled="profileSettingsLoading || !canChangeUsername"
                @click="openUsernameDialog"
              >
                {{ $t('profile.editBtn') }}
              </v-btn>
            </div>

            <!-- Email -->
            <div class="account-row">
              <div class="min-w-0">
                <div class="row-label">{{ $t('auth.email') }}</div>
                <div class="row-value text-truncate">{{ authStore.user?.mail }}</div>
              </div>
              <v-btn
                variant="tonal"
                color="#8C52FF"
                rounded="pill"
                size="small"
                class="text-none font-weight-semibold flex-shrink-0"
                @click="openEmailDialog"
              >
                {{ $t('profile.editBtn') }}
              </v-btn>
            </div>

            <!-- Password -->
            <div class="account-row">
              <div class="min-w-0">
                <div class="row-label">{{ $t('auth.password') }}</div>
                <div class="row-value">••••••••••••</div>
              </div>
              <v-btn
                variant="tonal"
                color="#8C52FF"
                rounded="pill"
                size="small"
                class="text-none font-weight-semibold flex-shrink-0"
                @click="openPassDialog"
              >
                {{ $t('profile.editBtn') }}
              </v-btn>
            </div>
          </div>
        </v-card>

        <!-- Privacy & Public Profile -->
        <v-card class="settings-card rounded-xl pa-6" elevation="0">
          <h2 class="settings-card-title mb-1">{{ $t('settings.publicProfileTitle') }}</h2>
          <p class="text-caption opacity-60 mb-4">{{ $t('settings.publicProfileSubtitle') }}</p>

          <div class="d-flex align-center justify-space-between ga-4 py-1">
            <div>
              <div class="text-body-2 font-weight-medium">{{ $t('settings.publicProfileToggle') }}</div>
              <div class="text-caption opacity-60">{{ $t('settings.publicProfileToggleHelp') }}</div>
            </div>
            <v-switch
              v-model="publicProfileEnabled"
              color="#8C52FF"
              hide-details
              inset
              :disabled="profileSettingsLoading"
              @update:model-value="togglePublicProfile"
            />
          </div>

          <div v-if="savedUsername" class="public-url-box mt-4">
            <span class="public-url-text text-truncate">{{ publicProfileUrl }}</span>
            <div class="d-flex align-center ga-1 flex-shrink-0">
              <v-btn
                size="x-small"
                variant="tonal"
                color="#8C52FF"
                rounded="pill"
                class="text-none"
                :prepend-icon="profileLinkCopied ? 'mdi-check' : 'mdi-content-copy'"
                @click="copyPublicProfileUrl"
              >
                {{ profileLinkCopied ? $t('publicProfile.linkCopied') : $t('common.copy') }}
              </v-btn>
              <v-btn
                size="x-small"
                variant="text"
                rounded="pill"
                icon="mdi-open-in-new"
                :title="$t('settings.viewPublicProfile')"
                @click="router.push(`/u/${savedUsername}`)"
              />
            </div>
          </div>
        </v-card>
      </v-col>

      <!-- Right Column: Appearance + Experience + Danger Zone -->
      <v-col cols="12" md="6" class="d-flex flex-column ga-6">
        <!-- Appearance & Language -->
        <v-card class="settings-card rounded-xl pa-6" elevation="0">
          <h2 class="settings-card-title mb-5">{{ $t('settings.appearanceLanguage') }}</h2>

          <div class="mb-5">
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
            <div class="text-caption font-weight-medium opacity-70 mb-2">{{ $t('theme.label') }}</div>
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
            <div class="text-caption opacity-55 mt-2">{{ $t('profile.themeHelp') }}</div>
          </div>

          <v-divider class="my-5 opacity-10" />

          <div>
            <div class="text-caption font-weight-medium opacity-70 mb-2">{{ $t('settings.holidayLabel') }}</div>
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
            <div class="text-caption opacity-55 mt-2">{{ $t('settings.holidayHelp') }}</div>
          </div>
        </v-card>

        <!-- Display & Notifications -->
        <v-card class="settings-card rounded-xl pa-6" elevation="0">
          <h2 class="settings-card-title mb-4">{{ $t('settings.experience') }}</h2>

          <div class="d-flex align-center justify-space-between ga-4 py-1">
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

          <div v-if="supportsBrowserNotifs" class="d-flex align-center justify-space-between ga-4 py-1">
            <div>
              <div class="text-body-2 font-weight-medium">{{ $t('notifications.browserAlerts') }}</div>
              <div class="text-caption opacity-60">{{ $t('settings.browserAlertsDesc') }}</div>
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
              <p class="text-caption opacity-70 mb-0">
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

    <!-- Edit Display Name Dialog -->
    <v-dialog v-model="dialogDisplayName" max-width="420">
      <v-card class="pa-6 rounded-xl">
        <h3 class="text-h6 font-weight-bold mb-4">{{ $t('settings.editDisplayName') }}</h3>
        <v-alert v-if="dialogError" type="error" variant="tonal" density="compact" class="mb-4">
          {{ dialogError }}
        </v-alert>
        <v-text-field
          v-model="tempDisplayName"
          :label="$t('auth.displayName')"
          variant="outlined"
          rounded="lg"
          @keydown.enter.prevent="saveDisplayName"
        />
        <v-card-actions class="px-0 pt-2">
          <v-spacer />
          <v-btn variant="text" rounded="pill" @click="closeAccountDialogs">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="#8C52FF" variant="flat" rounded="pill" class="px-5" :loading="dialogSaving" @click="saveDisplayName">
            {{ $t('common.validate') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Edit Unique Username Dialog -->
    <v-dialog v-model="dialogUsername" max-width="440">
      <v-card class="pa-6 rounded-xl">
        <h3 class="text-h6 font-weight-bold mb-1">{{ $t('settings.editUniqueUsername') }}</h3>
        <p class="text-caption opacity-65 mb-4">{{ $t('settings.usernameRateLimitHint') }}</p>
        <v-alert v-if="dialogError" type="error" variant="tonal" density="compact" class="mb-4">
          {{ dialogError }}
        </v-alert>
        <v-text-field
          v-model="tempUsername"
          prefix="@"
          :label="$t('auth.uniqueUsername')"
          variant="outlined"
          rounded="lg"
          :hint="usernameStatus === 'available' ? $t('auth.handleAvailable') : usernameStatus === 'taken' ? $t('auth.handleTaken') : $t('auth.handleHint')"
          persistent-hint
          @keydown.enter.prevent="saveUsername"
        >
          <template #append-inner>
            <v-progress-circular v-if="usernameStatus === 'checking'" indeterminate size="16" width="2" color="#8C52FF" />
            <v-icon v-else-if="usernameStatus === 'available'" size="18" color="success">mdi-check-circle-outline</v-icon>
            <v-icon v-else-if="usernameStatus === 'taken' || usernameStatus === 'invalid'" size="18" color="error">mdi-close-circle-outline</v-icon>
          </template>
        </v-text-field>
        <v-card-actions class="px-0 pt-4">
          <v-spacer />
          <v-btn variant="text" rounded="pill" @click="closeAccountDialogs">{{ $t('common.cancel') }}</v-btn>
          <v-btn
            color="#8C52FF"
            variant="flat"
            rounded="pill"
            class="px-5"
            :loading="dialogSaving"
            :disabled="usernameStatus === 'taken' || usernameStatus === 'invalid' || usernameStatus === 'checking'"
            @click="saveUsername"
          >
            {{ $t('common.validate') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Edit Email Dialog -->
    <v-dialog v-model="dialogEmail" max-width="420">
      <v-card class="pa-6 rounded-xl">
        <h3 class="text-h6 font-weight-bold mb-4">{{ $t('profile.editEmail') }}</h3>
        <v-alert v-if="dialogError" type="error" variant="tonal" density="compact" class="mb-4">
          {{ dialogError }}
        </v-alert>
        <v-text-field
          v-model="tempEmail"
          :label="$t('profile.newEmail')"
          variant="outlined"
          rounded="lg"
          type="email"
          class="mb-2"
        />
        <v-text-field
          v-model="tempOldPass"
          :label="$t('auth.password')"
          type="password"
          variant="outlined"
          rounded="lg"
          @keydown.enter.prevent="saveEmail"
        />
        <v-card-actions class="px-0 pt-2">
          <v-spacer />
          <v-btn variant="text" rounded="pill" @click="closeAccountDialogs">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="#8C52FF" variant="flat" rounded="pill" class="px-5" :loading="dialogSaving" @click="saveEmail">
            {{ $t('common.validate') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Edit Password Dialog -->
    <v-dialog v-model="dialogPass" max-width="420">
      <v-card class="pa-6 rounded-xl">
        <h3 class="text-h6 font-weight-bold mb-4">{{ $t('profile.editPassword') }}</h3>
        <v-alert v-if="dialogError" type="error" variant="tonal" density="compact" class="mb-4">
          {{ dialogError }}
        </v-alert>
        <v-text-field
          v-model="tempOldPass"
          :label="$t('profile.oldPassword')"
          type="password"
          variant="outlined"
          rounded="lg"
          class="mb-2"
          @keydown.enter.prevent="newPasswordRef?.focus()"
        />
        <v-text-field
          ref="newPasswordRef"
          v-model="tempPass"
          :label="$t('profile.newPassword')"
          type="password"
          variant="outlined"
          rounded="lg"
          class="mb-2"
          @keydown.enter.prevent="newPasswordConfirmRef?.focus()"
        />
        <v-text-field
          ref="newPasswordConfirmRef"
          v-model="tempPassConfirm"
          :label="$t('profile.confirmPassword')"
          type="password"
          variant="outlined"
          rounded="lg"
          @keydown.enter.prevent="savePass"
        />
        <v-card-actions class="px-0 pt-2">
          <v-spacer />
          <v-btn variant="text" rounded="pill" @click="closeAccountDialogs">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="#8C52FF" variant="flat" rounded="pill" class="px-5" :loading="dialogSaving" @click="savePass">
            {{ $t('common.validate') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Secure Account Deletion Dialog -->
    <v-dialog v-model="deleteDialog" max-width="460">
      <v-card class="pa-6 rounded-xl">
        <div class="d-flex align-center ga-3 mb-3">
          <v-icon color="error" size="26">mdi-alert-circle-outline</v-icon>
          <h3 class="text-h6 font-weight-bold text-error">{{ $t('media.deleteAccount') }}</h3>
        </div>
        <p class="text-body-2 opacity-85 mb-4">{{ $t('media.deleteAccountQuestion') }}</p>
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
          <v-btn variant="text" rounded="pill" @click="deleteDialog = false">{{ $t('common.cancel') }}</v-btn>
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

    <v-snackbar v-model="snackbar" timeout="3000" color="success" variant="flat" rounded="pill">
      {{ snackbarText }}
    </v-snackbar>
  </v-container>
</template>

<style scoped>
.settings-container {
  max-width: 1120px;
}

.settings-card {
  background: var(--app-surface);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .settings-card {
  border-color: rgba(0, 0, 0, 0.08);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.04) !important;
}

.settings-card-title {
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.account-rows {
  display: flex;
  flex-direction: column;
}

.account-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
}

:root[data-theme='light'] .account-row {
  border-bottom-color: rgba(0, 0, 0, 0.07);
}

.account-row:first-child {
  padding-top: 0;
}

.account-row:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.row-label {
  font-size: 0.74rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  opacity: 0.52;
  margin-bottom: 2px;
}

.row-value {
  font-size: 0.94rem;
  font-weight: 600;
}

.row-hint {
  font-size: 0.74rem;
  opacity: 0.55;
  margin-top: 2px;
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

.theme-option-active {
  border-color: #8C52FF;
  background: rgba(140, 82, 255, 0.14);
  color: #c4b5fd;
}

:root[data-theme='light'] .theme-option-active {
  color: #6d28d9;
}

.public-url-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px 8px 12px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .public-url-box {
  background: rgba(15, 23, 42, 0.04);
  border-color: rgba(15, 23, 42, 0.08);
}

.public-url-text {
  font-size: 0.78rem;
  opacity: 0.8;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
</style>
