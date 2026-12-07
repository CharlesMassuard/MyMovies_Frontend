<script setup>
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { isHolidayActive } from '../utils/holidayTheme';

const props = defineProps({
  modelValue: Boolean,
  title: String,
  initialRating: Number,
  initialComment: String,
  placeholder: {
    type: String,
    default: ''
  }
});

const emit = defineEmits(['update:modelValue', 'save']);
const { t } = useI18n();

const editRating = ref(0);
const editComment = ref("");
const showSparkles = ref(false);

const sparkleDots = [
  { dx: '-78px', dy: '-62px', color: '#fbbf24', size: 8, delay: '0ms' },
  { dx: '-42px', dy: '-86px', color: '#ffffff', size: 6, delay: '30ms' },
  { dx: '0px',   dy: '-94px', color: '#ef4444', size: 8, delay: '15ms' },
  { dx: '46px',  dy: '-82px', color: '#fbbf24', size: 7, delay: '45ms' },
  { dx: '80px',  dy: '-56px', color: '#ffffff', size: 6, delay: '20ms' },
  { dx: '92px',  dy: '-8px',  color: '#fbbf24', size: 8, delay: '35ms' },
  { dx: '74px',  dy: '48px',  color: '#ef4444', size: 7, delay: '10ms' },
  { dx: '34px',  dy: '76px',  color: '#fbbf24', size: 6, delay: '50ms' },
  { dx: '-34px', dy: '74px',  color: '#ffffff', size: 6, delay: '25ms' },
  { dx: '-74px', dy: '46px',  color: '#fbbf24', size: 7, delay: '40ms' },
  { dx: '-92px', dy: '-6px',  color: '#ef4444', size: 7, delay: '15ms' },
  { dx: '18px',  dy: '-64px', color: '#fde68a', size: 5, delay: '60ms' }
];

watch(() => props.modelValue, (isOpen) => {
  if (isOpen) {
    editRating.value = (props.initialRating <= 0) ? 5 : props.initialRating;
    editComment.value = props.initialComment || "";
  }
});

const closeDialog = () => {
  emit('update:modelValue', false);
};

const saveRating = () => {
  if (editRating.value < 1 || editRating.value > 10) return;
  if (editComment.value.length > 500) {
    alert(t('media.commentLength'));
    return;
  }
  if (isHolidayActive.value && editRating.value >= 9) {
    showSparkles.value = true;
    setTimeout(() => { showSparkles.value = false; }, 900);
  }
  emit('save', { rating: editRating.value, comment: editComment.value });
  closeDialog();
};
</script>

<template>
  <v-dialog :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)" width="450px">
    <v-card class="pa-4 rounded-xl relative">
      <div class="d-flex align-center justify-center mb-4">
        <v-card-title class="pa-0 font-weight-bold">{{ title }}</v-card-title>
        <v-btn
          icon="mdi-close"
          variant="text"
          density="comfortable"
          position="absolute"
          style="right: 16px; top: 16px"
          @click="closeDialog"
        ></v-btn>
      </div>

      <v-textarea
        v-model="editComment"
        :placeholder="placeholder || $t('media.defaultReview')"
        variant="outlined"
        rounded="lg"
        auto-grow
        rows="4"
        class="mb-6 comment-area"
        hide-details
      ></v-textarea>

      <div class="d-flex justify-space-between mb-8 px-1">
        <v-slide-group
          v-model="editRating"
          class="pa-0 mb-8"
          selected-class="selected-rating"
          mandatory
          center-active
        >
          <v-slide-group-item
            v-for="n in 10"
            :key="n"
            :value="n"
            v-slot="{ isSelected, toggle }"
          >
            <v-card
              :color="isSelected ? '#8C52FF' : 'surface-variant'"
              :class="[
                'ma-2 d-flex align-center justify-center rating-card elevation-2',
                isSelected ? 'text-white' : 'text-high-emphasis'
              ]"
              height="40"
              width="40"
              rounded="lg"
              @click="toggle"
            >
              <span class="text-h6 font-weight-bold">{{ n }}</span>
            </v-card>
          </v-slide-group-item>
        </v-slide-group>
      </div>

      <v-btn
        block
        color="#8C52FF"
        size="large"
        rounded="xl"
        class="text-none font-weight-bold text-white elevation-0"
        @click="saveRating"
      >
        {{ $t('common.validate') }}
      </v-btn>
    </v-card>
  </v-dialog>

  <teleport to="body">
    <div v-if="showSparkles" class="holiday-sparkle-burst" aria-hidden="true">
      <span
        v-for="(s, idx) in sparkleDots"
        :key="idx"
        class="holiday-sparkle-dot"
        :style="{
          '--dx': s.dx,
          '--dy': s.dy,
          backgroundColor: s.color,
          width: `${s.size}px`,
          height: `${s.size}px`,
          animationDelay: s.delay
        }"
      ></span>
    </div>
  </teleport>
</template>

<style scoped>
.comment-area :deep(.v-field__outline) {
  --v-field-border-opacity: 0.1;
}

.selected-rating {
  background-color: #8C52FF !important;
  border-color: #8C52FF !important;
}

.holiday-sparkle-burst {
  position: fixed;
  top: 50%;
  left: 50%;
  width: 0;
  height: 0;
  pointer-events: none;
  z-index: 3000;
}

.holiday-sparkle-dot {
  position: absolute;
  top: 0;
  left: 0;
  border-radius: 50%;
  box-shadow: 0 0 10px currentColor;
  animation: holiday-sparkle-pop 0.85s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

@keyframes holiday-sparkle-pop {
  0% {
    transform: translate3d(0, 0, 0) scale(0.3);
    opacity: 1;
  }
  70% {
    opacity: 1;
  }
  100% {
    transform: translate3d(var(--dx), var(--dy), 0) scale(0);
    opacity: 0;
  }
}
</style>
