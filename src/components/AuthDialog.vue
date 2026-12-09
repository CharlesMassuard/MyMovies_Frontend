<script setup>
import { useRouter, useRoute } from 'vue-router';

defineProps({
  modelValue: Boolean,
  message: String
});

const emit = defineEmits(['update:modelValue']);
const router = useRouter();
const route = useRoute();

const closeDialog = () => {
  emit('update:modelValue', false);
};

const goToAuth = (path) => {
  emit('update:modelValue', false);
  router.push({ path, query: { redirect: route.fullPath } });
};
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    max-width="420"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card class="auth-dialog-card rounded-xl pa-6 text-center" elevation="12">
      <div class="auth-dialog-emblem mx-auto mb-4">
        <v-icon size="28">mdi-account-lock-outline</v-icon>
      </div>

      <h3 class="text-h6 font-weight-bold mb-2">
        {{ $t('auth.loginRequiredTitle') }}
      </h3>

      <p class="text-body-2 opacity-75 mb-6">
        {{ message || $t('auth.mustLogin') }}
      </p>

      <div class="d-flex flex-column ga-2">
        <v-btn
          block
          color="#8C52FF"
          size="large"
          height="44"
          rounded="pill"
          variant="flat"
          prepend-icon="mdi-login"
          class="font-weight-bold text-none text-white"
          @click="goToAuth('/login')"
        >
          {{ $t('header.login') }}
        </v-btn>

        <v-btn
          block
          color="#8C52FF"
          size="large"
          height="44"
          rounded="pill"
          variant="tonal"
          prepend-icon="mdi-account-plus-outline"
          class="font-weight-semibold text-none"
          @click="goToAuth('/register')"
        >
          {{ $t('auth.createAccountAction') }}
        </v-btn>

        <v-btn
          block
          variant="text"
          rounded="pill"
          size="small"
          class="text-none opacity-70 mt-1"
          @click="closeDialog"
        >
          {{ $t('common.cancel') }}
        </v-btn>
      </div>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.auth-dialog-card {
  background: var(--app-surface) !important;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

:root[data-theme='light'] .auth-dialog-card {
  border-color: rgba(0, 0, 0, 0.08);
}

.auth-dialog-emblem {
  width: 58px;
  height: 58px;
  border-radius: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(140, 82, 255, 0.14);
  border: 1px solid rgba(140, 82, 255, 0.3);
  color: #c4a7ff;
}

:root[data-theme='light'] .auth-dialog-emblem {
  background: rgba(140, 82, 255, 0.1);
  color: #7030F0;
}
</style>
