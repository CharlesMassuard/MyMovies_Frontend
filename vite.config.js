import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Vuetify built-in MDI icon aliases (from vuetify/lib/iconsets/mdi.js)
const VUETIFY_MDI_ALIASES = [
  'mdi-chevron-up', 'mdi-check', 'mdi-close-circle', 'mdi-close',
  'mdi-check-circle', 'mdi-information', 'mdi-alert-circle',
  'mdi-chevron-left', 'mdi-chevron-right', 'mdi-checkbox-marked',
  'mdi-checkbox-blank-outline', 'mdi-minus-box', 'mdi-circle',
  'mdi-arrow-up', 'mdi-arrow-down', 'mdi-arrow-left', 'mdi-arrow-right',
  'mdi-chevron-down', 'mdi-menu', 'mdi-menu-down', 'mdi-menu-right',
  'mdi-radiobox-marked', 'mdi-radiobox-blank', 'mdi-pencil',
  'mdi-star-outline', 'mdi-star', 'mdi-star-half-full', 'mdi-cached',
  'mdi-page-first', 'mdi-page-last', 'mdi-unfold-more-horizontal',
  'mdi-paperclip', 'mdi-plus', 'mdi-minus', 'mdi-calendar',
  'mdi-eyedropper', 'mdi-cloud-upload', 'mdi-palette',
  'mdi-play', 'mdi-pause', 'mdi-fullscreen', 'mdi-fullscreen-exit',
  'mdi-magnify',
]

function collectUsedMdiIcons(srcDir) {
  const icons = new Set(VUETIFY_MDI_ALIASES)
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(full)
      } else if (/\.(vue|js|ts)$/.test(entry.name)) {
        const content = fs.readFileSync(full, 'utf8')
        const matches = content.match(/mdi-[a-z0-9-]+/g)
        if (matches) matches.forEach((m) => icons.add(m))
      }
    }
  }
  walk(srcDir)
  return icons
}

/**
 * 1. Injects font-display: swap and keeps only modern woff2 format for @mdi/font.
 * 2. Prunes the 7,400+ unused .mdi-*::before rules down to only the icons used in src/ + Vuetify.
 */
function mdiOptimizePlugin() {
  const usedIcons = collectUsedMdiIcons(path.resolve(__dirname, 'src'))

  return {
    name: 'mdi-optimize',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('@mdi/font') || !id.endsWith('.css')) return null

      // Replace legacy multi-format @font-face with modern woff2 + font-display: swap
      let out = code.replace(
        /@font-face\s*\{[\s\S]*?\}/,
        `@font-face {
  font-family: "Material Design Icons";
  src: url("../fonts/materialdesignicons-webfont.woff2?v=7.4.47") format("woff2");
  font-weight: normal;
  font-style: normal;
  font-display: swap;
}`
      )

      // Strip unused .mdi-<name>::before { content: ...; } rules
      out = out.replace(
        /\.(mdi-[a-z0-9-]+)::before\s*\{\s*content:\s*"[^"]+";\s*\}\s*/g,
        (fullMatch, iconName) => (usedIcons.has(iconName) ? fullMatch : '')
      )

      return out
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), mdiOptimizePlugin()],
  build: {
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          'vue-vendor': ['vue', 'vue-router', 'pinia', 'vue-i18n', 'axios'],
          'vuetify-vendor': ['vuetify'],
        },
      },
    },
  },
})
