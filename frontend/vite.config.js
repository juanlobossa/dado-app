import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'La Posada del Dado',
        short_name: 'Posada del Dado',
        description: 'Sistema de gestión - La Posada del Dado',
        theme_color: '#6b3f1f',
        background_color: '#3a210f',
        display: 'standalone',
        orientation: 'any',
        lang: 'es-CL',
        start_url: '/',
        icons: [
          { src: '/logo-mascot.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/logo-mascot.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallbackDenylist: [/^\/api/, /^\/uploads/],
      },
      devOptions: { enabled: false },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4000',
      '/uploads': 'http://localhost:4000',
    },
  },
});
