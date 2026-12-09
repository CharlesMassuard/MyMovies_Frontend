<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import apiClient from '../api/client';
import { getApiErrorMessage } from '../utils/apiError';
import AuthLayout from '../components/AuthLayout.vue';

const { t } = useI18n();

const loading = ref(false);
const sentEmail = ref('');
const errorMessage = ref('');
const formRef = ref(null);
const email = ref('');

const rules = {
  required: v => !!v || t('auth.requiredField'),
  email: v => /.+@.+\..+/.test(v) || t('auth.invalidEmail')
};

const handleSubmit = async () => {
  const { valid } = await formRef.value.validate();
  if (!valid) return;

  loading.value = true;
  errorMessage.value = '';

  const trimmed = email.value.trim();

  try {
    await apiClient.post('/auth/forgot-password', { mail: trimmed });
    sentEmail.value = trimmed;
  } catch (error) {
    errorMessage.value = getApiErrorMessage(error, {
      network: t('auth.networkError'),
      generic: t('auth.generic')
    });
  } finally {
    loading.value = false;
  }
};

const resetForm = () => {
  sentEmail.value = '';
  errorMessage.value = '';
};
</script>

<template>
  <AuthLayout>
    <div class="auth-card rounded-xl pa-6 pa-sm-8">
      <!-- Success State -->
      <div v-if="sentEmail" class="text-center py-2">
        <div class="auth-emblem auth-emblem-success mx-auto mb-5">
          <v-icon size="30">mdi-email-check-outline</v-icon>
        </div>

        <h1 class="text-h5 font-weight-bold mb-2">
          {{ $t('auth.checkInboxTitle') }}
        </h1>
        <p class="text-body-2 opacity-75 mb-6">
          {{ $t('auth.resetLinkSent') }}
          <br />
          <strong class="d-inline-block mt-2">{{ sentEmail }}</strong>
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
          {{ $t('auth.backToLogin') }}
        </v-btn>

        <button type="button" class="auth-link-btn text-caption font-weight-semibold" @click="resetForm">
          {{ $t('auth.tryAnotherEmail') }}
        </button>
      </div>

      <!-- Request Form -->
      <template v-else>
        <div class="auth-emblem mb-5">
          <v-icon size="28">mdi-lock-reset</v-icon>
        </div>

        <h1 class="text-h5 font-weight-bold mb-1">
          {{ $t('auth.forgotPasswordTitle') }}
        </h1>
        <p class="text-body-2 opacity-65 mb-6">
          {{ $t('auth.forgotPasswordInstructions') }}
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
            v-model="email"
            :label="$t('auth.email')"
            prepend-inner-icon="mdi-email-outline"
            type="email"
            variant="outlined"
            rounded="lg"
            color="#8C52FF"
            autocomplete="email"
            :rules="[rules.required, rules.email]"
            class="mb-5"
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
            {{ $t('auth.sendResetLink') }}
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

.auth-link-btn {
  background: transparent;
  border: none;
  color: inherit;
  opacity: 0.68;
  cursor: pointer;
  padding: 6px 10px;
}

.auth-link-btn:hover {
  opacity: 1;
}
</style>
