import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'es2020',
    modulePreload: { polyfill: false },
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 700,
    rollupOptions: { input: { index: 'index.html', admin: 'admin.html' } },
  },
});
