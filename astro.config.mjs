// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

// https://astro.build/config
export default defineConfig({
  integrations: [react()],
  // solo para probar en la PC (npm run dev): manda /api/admin al servidor del panel.
  // En el VPS eso lo hace nginx; no afecta el build.
  vite: {
    server: {
      proxy: { '/api/admin': 'http://127.0.0.1:8090' },
    },
  },
});
