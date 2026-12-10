<script setup>
import { ref, watch, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import apiClient from '../api/client';
import ConfirmationDialog from './ConfirmationDialog.vue';

const props = defineProps({
  modelValue: Boolean,
  mediaId: [Number, String],
  mediaType: {
    type: String,
    default: 'movie'
  },
  defaultTab: {
    type: String,
    default: 'list'
  }
});

const emit = defineEmits(['update:modelValue', 'history-updated']);
const { t, locale } = useI18n();

const isLoading = ref(false);
const isSubmitting = ref(false);
const historyList = ref([]);
const formMode = ref(null); // null | 'add' | 'edit'
const editingItem = ref(null);

const menuDate = ref(false);
const dateObj = ref(new Date());
const isLongAgoDate = ref(false);
const newRating = ref(5);
const newComment = ref('');

// État pour la suppression
const dialogConfirmDelete = ref(false);
const historyIdToDelete = ref(null);

const isLongAgo = (dateString) => Boolean(dateString && String(dateString).startsWith('1970-01-01'));

const displayDate = computed(() => {
  if (isLongAgoDate.value) {
    return props.mediaType === 'movie' ? t('media.watchedLongAgo') : t('media.finishedLongAgo');
  }
  if (!dateObj.value) return '';
  return new Intl.DateTimeFormat(locale.value, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(dateObj.value);
});

const dialogTitle = computed(() => {
  if (formMode.value === 'edit') return t('media.editWatchHistory');
  if (formMode.value === 'add') return t('media.addWatchHistory');
  return t('media.watchHistory');
});

// Date minimale pour les revisionnages (non appliquée lorsqu'on modifie le premier visionnage ou si la 1re date est inconnue)
const minDateForPicker = computed(() => {
  if (formMode.value === 'edit' && editingItem.value?.main) return null;
  if (!historyList.value.length) return null;
  const mainHistory = historyList.value.find(h => h.main);
  if (mainHistory && mainHistory.dateViewed && !isLongAgo(mainHistory.dateViewed)) {
    return new Date(mainHistory.dateViewed);
  }
  return null;
});

const closeDialog = () => {
  emit('update:modelValue', false);
};

const apiEndpointSegment = () => (props.mediaType === 'movie' ? 'movies' : 'series');

const fetchHistory = async () => {
  isLoading.value = true;
  try {
    const response = await apiClient.get(`/user/${apiEndpointSegment()}/history/${props.mediaId}`);
    historyList.value = response.data || [];
  } catch (error) {
    console.error("Erreur lors de la récupération de l'historique", error);
  } finally {
    isLoading.value = false;
  }
};

const startAdd = () => {
  editingItem.value = null;
  formMode.value = 'add';
  dateObj.value = new Date();
  isLongAgoDate.value = false;
  newRating.value = 5;
  newComment.value = '';
};

const startEdit = (item) => {
  editingItem.value = item;
  formMode.value = 'edit';
  if (isLongAgo(item.dateViewed)) {
    isLongAgoDate.value = true;
    dateObj.value = new Date();
  } else {
    isLongAgoDate.value = false;
    dateObj.value = item.dateViewed ? new Date(item.dateViewed) : new Date();
  }
  newRating.value = item.rating >= 1 && item.rating <= 10 ? item.rating : 5;
  newComment.value = item.comment && item.comment !== 'NO_COMMENT' ? item.comment : '';
};

const cancelForm = () => {
  formMode.value = null;
  editingItem.value = null;
  menuDate.value = false;
};

const onDatePicked = () => {
  isLongAgoDate.value = false;
  menuDate.value = false;
};

const submitForm = async () => {
  if (isSubmitting.value) return;
  if (newRating.value < 1 || newRating.value > 10) return;
  if (newComment.value.length > 500) {
    alert(t('media.commentLength'));
    return;
  }

  let formattedIsoDate = '1970-01-01';
  if (!isLongAgoDate.value && dateObj.value) {
    const d = new Date(dateObj.value);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    formattedIsoDate = `${year}-${month}-${day}`;
  }

  isSubmitting.value = true;
  try {
    const endpoint = apiEndpointSegment();

    if (formMode.value === 'edit' && editingItem.value) {
      if (editingItem.value.main) {
        await Promise.all([
          apiClient.put(`/user/${endpoint}/status/${props.mediaId}`, {
            status: 'WATCHED',
            watchedAt: formattedIsoDate
          }),
          apiClient.put(`/user/${endpoint}/rate/${props.mediaId}`, {
            rating: newRating.value,
            comment: newComment.value
          })
        ]);
      } else {
        await apiClient.put(`/user/${endpoint}/rewatch/${props.mediaId}/${editingItem.value.id}`, {
          dateViewed: formattedIsoDate,
          rating: newRating.value,
          comment: newComment.value
        });
      }
    } else {
      await apiClient.post(`/user/${endpoint}/rewatch/${props.mediaId}`, {
        dateViewed: formattedIsoDate,
        rating: newRating.value,
        comment: newComment.value
      });
    }

    const savedRating = newRating.value;
    cancelForm();
    newComment.value = '';
    newRating.value = 5;
    dateObj.value = new Date();
    isLongAgoDate.value = false;
    await fetchHistory();
    emit('history-updated', { rating: savedRating });
  } catch (error) {
    console.error("Erreur lors de l'enregistrement du visionnage", error);
  } finally {
    isSubmitting.value = false;
  }
};

const promptDelete = (id) => {
  historyIdToDelete.value = id;
  dialogConfirmDelete.value = true;
};

const executeDelete = async () => {
  if (!historyIdToDelete.value) return;

  try {
    await apiClient.delete(`/user/${apiEndpointSegment()}/rewatch/${props.mediaId}/${historyIdToDelete.value}`);
    await fetchHistory();
    emit('history-updated');
  } catch (error) {
    console.error("Erreur lors de la suppression", error);
  } finally {
    dialogConfirmDelete.value = false;
    historyIdToDelete.value = null;
  }
};

watch(() => props.modelValue, (isOpen) => {
  if (isOpen) {
    editingItem.value = null;
    formMode.value = props.defaultTab === 'add' ? 'add' : null;
    dateObj.value = new Date();
    isLongAgoDate.value = false;
    newRating.value = 5;
    newComment.value = '';
    if (props.mediaId) fetchHistory();
  }
});

const formatDate = (dateString) => {
  if (!dateString) return '';
  if (isLongAgo(dateString)) {
    return props.mediaType === 'movie' ? t('media.watchedLongAgo') : t('media.finishedLongAgo');
  }
  const d = new Date(dateString);
  return new Intl.DateTimeFormat(locale.value, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(d);
};
</script>

<template>
  <v-dialog :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)" width="460px" scrollable>
    <v-card class="rounded-xl d-flex flex-column" max-height="85vh" style="overflow: hidden;">

      <div class="d-flex align-center justify-center pa-4 shrink position-relative">
        <v-card-title class="pa-0 font-weight-bold">
          {{ dialogTitle }}
        </v-card-title>
        <v-btn
          icon="mdi-close"
          variant="text"
          density="comfortable"
          position="absolute"
          style="right: 16px; top: 50%; transform: translateY(-50%);"
          @click="closeDialog"
        ></v-btn>
      </div>

      <v-divider></v-divider>

      <v-card-text class="pa-4 flex-grow-1" style="overflow-y: auto; overflow-x: hidden;">

        <div v-if="isLoading" class="d-flex justify-center my-6">
          <v-progress-circular indeterminate color="#8C52FF"></v-progress-circular>
        </div>

        <div v-else-if="!formMode">
          <div v-if="historyList.length === 0" class="text-center text-grey my-6">
            {{ $t('media.noHistory') }}
          </div>

          <v-timeline v-else density="compact" side="end" class="mb-2" align="start" truncate-line="both">
            <v-timeline-item v-for="(item, index) in historyList" :key="item.main ? 'main' : item.id || index" dot-color="#8C52FF" size="x-small">
              <div class="d-flex flex-column bg-surface-variant pa-3 rounded-lg">
                <div class="d-flex justify-space-between align-center flex-wrap ga-2 mb-2">
                  <strong class="text-body-1">{{ formatDate(item.dateViewed) }}</strong>
                  <div class="d-flex align-center ga-1">
                    <v-chip
                      v-if="item.rating > 0"
                      size="small"
                      color="#8C52FF"
                      variant="flat"
                      class="text-white font-weight-bold px-3 mr-1"
                      elevation="0"
                    >
                      <v-icon start size="small" class="mr-1">mdi-star</v-icon>
                      <span style="font-size: 0.85rem;">{{ item.rating }}/10</span>
                    </v-chip>
                    <v-btn
                      icon="mdi-pencil-outline"
                      size="small"
                      variant="tonal"
                      color="#8C52FF"
                      density="comfortable"
                      :aria-label="$t('media.editWatchHistory')"
                      @click="startEdit(item)"
                    ></v-btn>
                    <v-btn
                      v-if="!item.main"
                      icon="mdi-trash-can-outline"
                      size="small"
                      variant="tonal"
                      color="error"
                      density="comfortable"
                      :aria-label="$t('common.delete')"
                      @click="promptDelete(item.id)"
                    ></v-btn>
                  </div>
                </div>
                <p v-if="item.comment && item.comment !== 'NO_COMMENT'" class="text-body-2 text-grey-lighten-1 mb-0 italic">
                  "{{ item.comment }}"
                </p>
                <div v-if="item.main" class="text-caption text-grey mt-2">
                  {{ $t('media.firstWatch') }}
                </div>
              </div>
            </v-timeline-item>
          </v-timeline>
        </div>

        <div v-else class="mt-2">
          <v-menu
            v-model="menuDate"
            :close-on-content-click="false"
            transition="scale-transition"
            offset-y
            min-width="auto"
          >
            <template v-slot:activator="{ props: menuProps }">
              <v-text-field
                :model-value="displayDate"
                :label="$t('media.watchDate')"
                prepend-inner-icon="mdi-calendar"
                readonly
                v-bind="menuProps"
                variant="outlined"
                rounded="lg"
                class="mb-6"
                hide-details
              ></v-text-field>
            </template>
            <v-date-picker
              v-model="dateObj"
              color="#8C52FF"
              :max="new Date()"
              :min="minDateForPicker"
              hide-header
              @update:model-value="onDatePicked"
            ></v-date-picker>
          </v-menu>

          <v-textarea
            v-model="newComment"
            :placeholder="$t('media.defaultReview')"
            variant="outlined"
            rounded="lg"
            auto-grow
            rows="4"
            class="mb-6 comment-area"
            hide-details
          ></v-textarea>

          <div class="d-flex justify-space-between mb-2 px-1">
            <v-slide-group
              v-model="newRating"
              class="pa-0 mb-4"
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
        </div>
      </v-card-text>

      <v-divider v-if="!isLoading"></v-divider>

      <div v-if="!isLoading" class="pa-4 shrink bg-background">
        <template v-if="!formMode">
          <v-btn
            block
            color="#6236FF"
            variant="tonal"
            size="large"
            rounded="xl"
            class="text-none font-weight-bold"
            prepend-icon="mdi-plus"
            @click="startAdd"
          >
            {{ $t('media.addWatchHistory') }}
          </v-btn>
        </template>

        <template v-else>
          <v-btn
            block
            color="#6236FF"
            size="large"
            rounded="xl"
            class="text-none font-weight-bold text-white elevation-0 mb-3"
            :loading="isSubmitting"
            :disabled="isSubmitting"
            @click="submitForm"
          >
            {{ $t('common.validate') }}
          </v-btn>
          <v-btn
            v-if="historyList.length > 0"
            block
            variant="text"
            size="large"
            rounded="xl"
            class="text-none font-weight-bold text-grey"
            :disabled="isSubmitting"
            @click="cancelForm"
          >
            {{ $t('common.cancel') }}
          </v-btn>
        </template>
      </div>

    </v-card>
  </v-dialog>

  <ConfirmationDialog
    v-model="dialogConfirmDelete"
    :title="$t('media.deleteHistoryTitle')"
    :message="$t('media.deleteHistoryQuestion')"
    @confirm="executeDelete"
  />
</template>

<style scoped>
.comment-area :deep(.v-field__outline) {
  --v-field-border-opacity: 0.1;
}

.selected-rating {
  background-color: #8C52FF !important;
  border-color: #8C52FF !important;
}

.italic {
  font-style: italic;
}
</style>
