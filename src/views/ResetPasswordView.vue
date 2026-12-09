<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import apiClient from '../api/client';
import { getApiErrorMessage } from '../utils/apiError';
import AuthLayout from '../components/AuthLayout.vue';
import PasswordStrengthMeter from '../components/PasswordStrengthMeter.vue';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const loading = ref(false);
const resetSuccess = ref(false);
const countdown = ref(5);
const errorMessage = ref('');
const formRef = ref(null);
const showPassword = ref(false);
const showConfirmPassword = ref(false);
const password = ref('');
const confirmPassword = ref('');
const token = ref('');
const confirmPasswordField = ref(null);
let countdownTimer = null;

onMounted(() => {
  token.value = String(route.query.token || '');
  if (!token.value) {
    errorMessage.value = t('auth.invalidToken');
  }
});

onUnmounted(() => {
  if (countdownTimer) clearInterval(countdownTimer);
});

const rules = {
  required: v => !!v || t('auth.requiredField'),
  password: v => (v && v.length >= 6) || t('auth.passwordLength'),
  match: v => v === password.value || t('auth.passwordsDoNotMatch')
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
  if (!token.value) return;
  const { valid } = await formRef.value.validate();
  if (!valid) return;

  loading.value = true;
  errorMessage.value = '';

  try {
    await apiClient.post('/auth/reset-password', {
      token: token.value,
      password: password.value
    });

    resetSuccess.value = true;
    countdown.value = 5;
    countdownTimer = setInterval(() => {
      countdown.value -= 1;
      if (countdown.value <= 0) {
        clearInterval(countdownTimer);
        countdownTimer = null;
        router.push('/login');
      }
    }, 1000);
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
      <!-- Success State -->
      <div v-if="resetSuccess" class="text-center py-2">
        <div class="auth-emblem auth-emblem-success mx-auto mb-5">
          <v-icon size="30">mdi-check-decagram-outline</v-icon>
        </div>

        <h1 class="text-h5 font-weight-bold mb-2">
          {{ $t('auth.passwordResetSuccessTitle') }}
        </h1>
        <p class="text-body-2 opacity-75 mb-6">
          {{ $t('auth.passwordResetSuccess') }}
        </p>

        <v-btn
          to="/login"
          color="#8C52FF"
          variant="flat"
          rounded="pill"
          size="large"
          height="46"
          block
          class="font-weight-bold text-none text-white mb-3"
        >
          {{ $t('auth.submitLogin') }}
        </v-btn>

        <p class="text-caption opacity-60 mb-0">
          {{ $t('auth.redirectingIn', { seconds: countdown }) }}
        </p>
      </div>

      <!-- Invalid / Missing Token State -->
      <div v-else-if="!token" class="text-center py-2">
        <div class="auth-emblem auth-emblem-error mx-auto mb-5">
          <v-icon size="30">mdi-link-off</v-icon>
        </div>

        <h1 class="text-h5 font-weight-bold mb-2">
          {{ $t('auth.resetPasswordTitle') }}
        </h1>
        <p class="text-body-2 opacity-75 mb-6">
          {{ $t('auth.invalidToken') }}
        </p>

        <v-btn
          to="/forgot-password"
          color="#8C52FF"
          variant="flat"
          rounded="pill"
          size="large"
          height="46"
          block
          class="font-weight-bold text-none text-white mb-4"
        >
          {{ $t('auth.requestNewLink') }}
        </v-btn>

        <router-link to="/login" class="auth-link d-inline-flex align-center text-body-2 font-weight-semibold">
          <v-icon size="16" class="mr-1">mdi-arrow-left</v-icon>
          {{ $t('auth.backToLogin') }}
        </router-link>
      </div>

      <!-- Reset Form -->
      <template v-else>
        <div class="auth-emblem mb-5">
          <v-icon size="28">mdi-shield-key-outline</v-icon>
        </div>

        <h1 class="text-h5 font-weight-bold mb-1">
          {{ $t('auth.resetPasswordTitle') }}
        </h1>
        <p class="text-body-2 opacity-65 mb-6">
          {{ $t('auth.resetPasswordSubtitle') }}
        </p>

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
          <v-text-field
            v-model="password"
            :label="$t('auth.newPassword')"
            prepend-inner-icon="mdi-lock-outline"
            :append-inner-icon="showPassword ? 'mdi-eye-off-outline' : 'mdi-eye-outline'"
            :type="showPassword ? 'text' : 'password'"
            variant="outlined"
            rounded="lg"
            color="#8C52FF"
            autocomplete="new-password"
            :rules="[rules.required, rules.password]"
            class="mb-2"
            @click:append-inner="showPassword = !showPassword"
            @keydown.enter.prevent="focusField(confirmPasswordField)"
          />

          <PasswordStrengthMeter :password="password" />

          <v-text-field
            ref="confirmPasswordField"
            v-model="confirmPassword"
            :label="$t('auth.confirmPassword')"
            prepend-inner-icon="mdi-lock-check-outline"
            :append-inner-icon="showConfirmPassword ? 'mdi-eye-off-outline' : 'mdi-eye-outline'"
            :type="showConfirmPassword ? 'text' : 'password'"
            variant="outlined"
            rounded="lg"
            color="#8C52FF"
            autocomplete="new-password"
            :rules="[rules.required, rules.match]"
            class="mb-5"
            @click:append-inner="showConfirmPassword = !showConfirmPassword"
            @keydown.enter.prevent="handleSubmit"
          />

          <v-btn
            color="#8C52FF"
            size="large"
            height="48"
            block
            type="submit"
            :loading="loading"
            variant="flat"
            rounded="pill"
            class="font-weight-bold text-none text-white mb-5"
          >
            {{ $t('auth.submitReset') }}
          </v-btn>
        </v-form>

        <div class="text-center">
          <router-link to="/login" class="auth-link d-inline-flex align-center text-body-2 font-weight-semibold">
            <v-icon size="16" class="mr-1">mdi-arrow-left</v-icon>
            {{ $t('auth.backToLogin') }}
          </router-link>
        </div>
      </template>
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

.auth-emblem {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(140, 82, 255, 0.14);
  border: 1px solid rgba(140, 82, 255, 0.3);
  color: #c4a7ff;
}

:root[data-theme='light'] .auth-emblem {
  background: rgba(140, 82, 255, 0.1);
  color: #7030F0;
}

.auth-emblem-success {
  background: rgba(34, 197, 94, 0.14) !important;
  border-color: rgba(34, 197, 94, 0.35) !important;
  color: #4ade80 !important;
}

:root[data-theme='light'] .auth-emblem-success {
  color: #16a34a !important;
}

.auth-emblem-error {
  background: rgba(239, 68, 68, 0.14) !important;
  border-color: rgba(239, 68, 68, 0.35) !important;
  color: #f87171 !important;
}

:root[data-theme='light'] .auth-emblem-error {
  color: #dc2626 !important;
}

.auth-link {
  color: #a78bfa;
  text-decoration: none;
  transition: opacity 0.18s ease;
}

.auth-link:hover {
  opacity: 0.82;
}

:root[data-theme='light'] .auth-link {
  color: #7030F0;
}
</style>
