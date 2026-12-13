<script setup>
import { ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import apiClient from '../api/client';
import { useAuthStore } from '../stores/auth';
import { getApiErrorMessage } from '../utils/apiError';
import AuthLayout from '../components/AuthLayout.vue';
import PasswordStrengthMeter from '../components/PasswordStrengthMeter.vue';

const authStore = useAuthStore();
const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const isLogin = ref(route.path !== '/register');
const loading = ref(false);
const showPassword = ref(false);
const showConfirmPassword = ref(false);
const errorMessage = ref('');
const formRef = ref(null);
const handleField = ref(null);
const emailField = ref(null);
const passwordField = ref(null);
const confirmPasswordField = ref(null);

const formData = ref({
  displayName: '',
  handle: '',
  email: '',
  password: '',
  confirmPassword: ''
});

const handleStatus = ref('idle'); // 'idle' | 'checking' | 'available' | 'taken' | 'invalid'
let handleCheckTimer = null;
const HANDLE_REGEX = /^[a-z0-9][a-z0-9_-]{2,29}$/;

watch(
  () => formData.value.handle,
  (val) => {
    clearTimeout(handleCheckTimer);
    if (isLogin.value) return;
    const cleaned = (val || '').trim().toLowerCase().replace(/^@/, '');
    if (!cleaned) {
      handleStatus.value = 'idle';
      return;
    }
    if (!HANDLE_REGEX.test(cleaned)) {
      handleStatus.value = 'invalid';
      return;
    }
    handleStatus.value = 'checking';
    handleCheckTimer = setTimeout(async () => {
      try {
        const res = await apiClient.get('/auth/check-username', { params: { username: cleaned } });
        if ((formData.value.handle || '').trim().toLowerCase().replace(/^@/, '') === cleaned) {
          handleStatus.value = res.data?.available ? 'available' : 'taken';
        }
      } catch {
        handleStatus.value = 'idle';
      }
    }, 320);
  }
);

const rules = {
  required: v => !!v || t('auth.requiredField'),
  handleFormat: v => {
    const cleaned = (v || '').trim().toLowerCase().replace(/^@/, '');
    return HANDLE_REGEX.test(cleaned) || t('auth.handleInvalid');
  },
  handleAvailable: () => handleStatus.value !== 'taken' || t('auth.handleTaken'),
  email: v => /.+@.+\..+/.test(v) || t('auth.invalidEmail'),
  password: v => (v && v.length >= 6) || t('auth.passwordLength'),
  match: v => v === formData.value.password || t('auth.passwordsDoNotMatch')
};

watch(
  () => route.path,
  (newPath) => {
    const nextIsLogin = newPath !== '/register';
    if (nextIsLogin !== isLogin.value) {
      isLogin.value = nextIsLogin;
      errorMessage.value = '';
      formData.value.confirmPassword = '';
      formRef.value?.resetValidation();
    }
  }
);

const setMode = (loginMode) => {
  if (isLogin.value === loginMode) return;
  isLogin.value = loginMode;
  errorMessage.value = '';
  formData.value.confirmPassword = '';
  formRef.value?.resetValidation();
  router.replace({
    path: loginMode ? '/login' : '/register',
    query: route.query
  });
};

const focusField = (fieldInstance) => {
  if (fieldInstance?.focus) {
    fieldInstance.focus();
  } else {
    const input = fieldInstance?.$el?.querySelector('input');
    if (input) input.focus();
  }
};

const handleSubmit = async () => {
  const { valid } = await formRef.value.validate();
  if (!valid) return;

  loading.value = true;
  errorMessage.value = '';

  const endpoint = isLogin.value ? '/auth/login' : '/auth/register';
  const payload = {
    mail: formData.value.email.trim(),
    password: formData.value.password,
    ...(isLogin.value
      ? {}
      : {
          pseudo: formData.value.displayName.trim(),
          username: formData.value.handle.trim().toLowerCase().replace(/^@/, '')
        })
  };

  try {
    const response = await apiClient.post(endpoint, payload);
    authStore.login(response.data.token, response.data.refreshToken, response.data.user);

    if (route.query.redirect) {
      router.push(String(route.query.redirect));
    } else {
      router.push('/');
    }
  } catch (error) {
    errorMessage.value = getApiErrorMessage(error, {
      network: t('auth.networkError'),
      generic: t('auth.generic')
    });
  } finally {
    loading.value = false;
  }
};
</script>

<template>
  <AuthLayout>
    <div class="auth-card rounded-xl pa-6 pa-sm-8">
      <!-- Segmented Mode Switcher -->
      <div class="auth-mode-tabs mb-6" role="tablist">
        <button
          type="button"
          role="tab"
          :aria-selected="isLogin"
          class="auth-mode-tab"
          :class="{ 'auth-mode-tab-active': isLogin }"
          @click="setMode(true)"
        >
          {{ $t('auth.login') }}
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="!isLogin"
          class="auth-mode-tab"
          :class="{ 'auth-mode-tab-active': !isLogin }"
          @click="setMode(false)"
        >
          {{ $t('auth.register') }}
        </button>
      </div>

      <!-- Heading -->
      <div class="mb-6">
        <h1 class="text-h5 font-weight-bold mb-1">
          {{ isLogin ? $t('auth.welcomeBack') : $t('auth.createAccountTitle') }}
        </h1>
        <p class="text-body-2 opacity-65 mb-0">
          {{ isLogin ? $t('auth.welcomeBackSubtitle') : $t('auth.createAccountSubtitle') }}
        </p>
      </div>

      <v-alert
        v-if="errorMessage"
        type="error"
        variant="tonal"
        rounded="lg"
        density="compact"
        closable
        class="mb-5"
        @click:close="errorMessage = ''"
      >
        {{ errorMessage }}
      </v-alert>

      <v-form ref="formRef" @submit.prevent="handleSubmit">
        <v-expand-transition>
          <div v-if="!isLogin">
            <v-text-field
              v-model="formData.displayName"
              :label="$t('auth.displayName')"
              prepend-inner-icon="mdi-account-outline"
              variant="outlined"
              rounded="lg"
              color="#8C52FF"
              autocomplete="name"
              :rules="[rules.required]"
              class="mb-2"
              @keydown.enter.prevent="focusField(handleField)"
            />

            <v-text-field
              ref="handleField"
              v-model="formData.handle"
              :label="$t('auth.uniqueUsername')"
              prefix="@"
              prepend-inner-icon="mdi-at"
              variant="outlined"
              rounded="lg"
              color="#8C52FF"
              autocomplete="username"
              :rules="[rules.required, rules.handleFormat, rules.handleAvailable]"
              :hint="handleStatus === 'available' ? $t('auth.handleAvailable') : $t('auth.handleHint')"
              :persistent-hint="handleStatus === 'available' || !formData.handle"
              class="mb-2"
              @keydown.enter.prevent="focusField(emailField)"
            >
              <template #append-inner>
                <v-progress-circular v-if="handleStatus === 'checking'" indeterminate size="16" width="2" color="#8C52FF" />
                <v-icon v-else-if="handleStatus === 'available'" size="18" color="success">mdi-check-circle-outline</v-icon>
                <v-icon v-else-if="handleStatus === 'taken'" size="18" color="error">mdi-close-circle-outline</v-icon>
              </template>
            </v-text-field>
          </div>
        </v-expand-transition>

        <v-text-field
          ref="emailField"
          v-model="formData.email"
          :label="$t('auth.email')"
          prepend-inner-icon="mdi-email-outline"
          type="email"
          variant="outlined"
          rounded="lg"
          color="#8C52FF"
          autocomplete="email"
          :rules="[rules.required, rules.email]"
          class="mb-2"
          @keydown.enter.prevent="focusField(passwordField)"
        />

        <v-text-field
          ref="passwordField"
          v-model="formData.password"
          :label="$t('auth.password')"
          prepend-inner-icon="mdi-lock-outline"
          :append-inner-icon="showPassword ? 'mdi-eye-off-outline' : 'mdi-eye-outline'"
          :type="showPassword ? 'text' : 'password'"
          variant="outlined"
          rounded="lg"
          color="#8C52FF"
          :autocomplete="isLogin ? 'current-password' : 'new-password'"
          :rules="[rules.required, rules.password]"
          :class="isLogin ? 'mb-1' : 'mb-2'"
          @click:append-inner="showPassword = !showPassword"
          @keydown.enter.prevent="isLogin ? handleSubmit() : focusField(confirmPasswordField)"
        />

        <!-- Password Strength & Confirm Password (Register Only) -->
        <v-expand-transition>
          <div v-if="!isLogin">
            <PasswordStrengthMeter :password="formData.password" />

            <v-text-field
              ref="confirmPasswordField"
              v-model="formData.confirmPassword"
              :label="$t('auth.confirmPasswordShort')"
              prepend-inner-icon="mdi-lock-check-outline"
              :append-inner-icon="showConfirmPassword ? 'mdi-eye-off-outline' : 'mdi-eye-outline'"
              :type="showConfirmPassword ? 'text' : 'password'"
              variant="outlined"
              rounded="lg"
              color="#8C52FF"
              autocomplete="new-password"
              :rules="[rules.required, rules.match]"
              class="mb-4"
              @click:append-inner="showConfirmPassword = !showConfirmPassword"
              @keydown.enter.prevent="handleSubmit"
            />
          </div>
        </v-expand-transition>

        <div v-if="isLogin" class="d-flex justify-end mb-5">
          <router-link to="/forgot-password" class="auth-link text-caption font-weight-semibold">
            {{ $t('auth.forgotPassword') }}
          </router-link>
        </div>

        <v-btn
          color="#8C52FF"
          size="large"
          height="48"
          block
          type="submit"
          :loading="loading"
          variant="flat"
          rounded="pill"
          class="font-weight-bold text-none text-white"
        >
          {{ isLogin ? $t('auth.submitLogin') : $t('auth.submitRegister') }}
        </v-btn>
      </v-form>
    </div>
  </AuthLayout>
</template>

<style scoped>
.auth-card {
  background: var(--app-surface);
  border: 1px solid rgba(255, 255, 255, 0.09);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.3);
}

:root[data-theme='light'] .auth-card {
  border-color: rgba(0, 0, 0, 0.08);
  box-shadow: 0 14px 40px rgba(15, 23, 42, 0.08);
}

.auth-mode-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  padding: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

:root[data-theme='light'] .auth-mode-tabs {
  background: rgba(0, 0, 0, 0.045);
  border-color: rgba(0, 0, 0, 0.07);
}

.auth-mode-tab {
  padding: 9px 14px;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: inherit;
  font-size: 0.86rem;
  font-weight: 600;
  opacity: 0.68;
  cursor: pointer;
  transition: background 0.18s ease, color 0.18s ease, opacity 0.18s ease, box-shadow 0.18s ease;
}

.auth-mode-tab:hover {
  opacity: 1;
}

.auth-mode-tab-active {
  background: #8C52FF;
  color: #ffffff;
  opacity: 1;
  box-shadow: 0 4px 12px rgba(140, 82, 255, 0.35);
}

.auth-link {
  color: #a78bfa;
  text-decoration: none;
  transition: opacity 0.18s ease;
}

.auth-link:hover {
  opacity: 0.82;
  text-decoration: underline;
}

:root[data-theme='light'] .auth-link {
  color: #7030F0;
}
</style>
