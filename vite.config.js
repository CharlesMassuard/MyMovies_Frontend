import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

/**
 * Ensures @mdi/font uses font-display: swap so icon fonts never block text paint.
 */
function mdiFontDisplaySwap() {
  return {
    name: 'mdi-font-display-swap',
    transform(code, id) {
      if (id.includes('@mdi/font') && id.endsWith('.css')) {
        return code.replace(
          /font-style:\s*normal;/g,
          'font-style: normal;\n  font-display: swap;'
        )
      }
      return null
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), mdiFontDisplaySwap()],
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
