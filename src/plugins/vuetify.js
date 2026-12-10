import '@mdi/font/css/materialdesignicons.css'
import 'vuetify/styles'
import { createVuetify } from 'vuetify'
import {
  VAlert,
  VApp,
  VAvatar,
  VBtn,
  VBtnToggle,
  VCard,
  VCardActions,
  VCardText,
  VCardTitle,
  VChip,
  VChipGroup,
  VCol,
  VContainer,
  VDatePicker,
  VDialog,
  VDialogBottomTransition,
  VDivider,
  VExpandTransition,
  VForm,
  VIcon,
  VImg,
  VList,
  VListItem,
  VListItemTitle,
  VMain,
  VMenu,
  VProgressCircular,
  VProgressLinear,
  VRow,
  VScaleTransition,
  VSelect,
  VSheet,
  VSkeletonLoader,
  VSlideGroup,
  VSlideGroupItem,
  VSlideYTransition,
  VSnackbar,
  VSpacer,
  VSwitch,
  VTextField,
  VTextarea,
  VTimeline,
  VTimelineItem,
} from 'vuetify/components'
import { Ripple } from 'vuetify/directives'

const themePreferenceKey = 'mymovies-theme'
const validThemePreferences = ['system', 'light', 'dark']

const getThemePreference = () => {
  const preference = localStorage.getItem(themePreferenceKey)
  return validThemePreferences.includes(preference) ? preference : 'dark'
}

const getSystemTheme = () => (
  globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
)

const vuetify = createVuetify({
  components: {
    VAlert,
    VApp,
    VAvatar,
    VBtn,
    VBtnToggle,
    VCard,
    VCardActions,
    VCardText,
    VCardTitle,
    VChip,
    VChipGroup,
    VCol,
    VContainer,
    VDatePicker,
    VDialog,
    VDialogBottomTransition,
    VDivider,
    VExpandTransition,
    VForm,
    VIcon,
    VImg,
    VList,
    VListItem,
    VListItemTitle,
    VMain,
    VMenu,
    VProgressCircular,
    VProgressLinear,
    VRow,
    VScaleTransition,
    VSelect,
    VSheet,
    VSkeletonLoader,
    VSlideGroup,
    VSlideGroupItem,
    VSlideYTransition,
    VSnackbar,
    VSpacer,
    VSwitch,
    VTextField,
    VTextarea,
    VTimeline,
    VTimelineItem,
  },
  directives: {
    Ripple,
  },
  theme: {
    defaultTheme: 'dark',
    themes: {
      dark: {
        dark: true,
        colors: {
          background: '#0f1015',
          surface: '#171922',
          'surface-variant': '#252936',
          primary: '#8C52FF',
          secondary: '#FF528C',
          'on-background': '#f5f5f7',
          'on-surface': '#f5f5f7',
          'on-surface-variant': '#c5c7d0',
        },
      },
      light: {
        dark: false,
        colors: {
          background: '#ffffff',
          surface: '#ffffff',
          'surface-variant': '#f5f5f5',
          primary: '#8C52FF',
          secondary: '#FF528C',
          'on-background': '#213547',
          'on-surface': '#213547',
          'on-surface-variant': '#5f6368',
        },
      },
    },
  },
})

export const applyHolidayVuetifyColors = (active) => {
  const darkPrimary = active ? '#dc2626' : '#8C52FF'
  const lightPrimary = active ? '#b91c1c' : '#8C52FF'
  const secondary = active ? '#f59e0b' : '#FF528C'

  vuetify.theme.themes.value.dark.colors.primary = darkPrimary
  vuetify.theme.themes.value.dark.colors.secondary = secondary
  vuetify.theme.themes.value.light.colors.primary = lightPrimary
  vuetify.theme.themes.value.light.colors.secondary = secondary
}

export const applyThemePreference = (preference = getThemePreference()) => {
  const normalizedPreference = validThemePreferences.includes(preference) ? preference : 'system'
  const activeTheme = normalizedPreference === 'system' ? getSystemTheme() : normalizedPreference

  vuetify.theme.change(activeTheme)
  document.documentElement.dataset.theme = activeTheme
  const themeColorMeta = document.querySelector('meta[name="theme-color"]')
  if (themeColorMeta) {
    themeColorMeta.setAttribute('content', activeTheme === 'light' ? '#ffffff' : '#0f1015')
  }
}

export const themePreference = () => getThemePreference()

export const setThemePreference = (preference) => {
  const normalizedPreference = validThemePreferences.includes(preference) ? preference : 'system'
  localStorage.setItem(themePreferenceKey, normalizedPreference)
  applyThemePreference(normalizedPreference)
}

const systemThemeMedia = globalThis.matchMedia?.('(prefers-color-scheme: dark)')
systemThemeMedia?.addEventListener('change', () => {
  if (getThemePreference() === 'system') applyThemePreference('system')
})

applyThemePreference()

export default vuetify
